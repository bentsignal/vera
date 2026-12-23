import type {
  ActivityConversation,
  Message,
} from "@decentralized-convex/messages";
import { useState } from "react";
import { pdsQuery } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import { useVisibleAccounts } from "~/features/messaging/account";
import { conversationTitle } from "~/features/messaging/conversations";
import { useProfileState } from "~/features/messaging/profiles";
import { pdsResultOr } from "~/features/messaging/results";
import { normalizeSearch } from "./debounce";
import { searchWordsOf } from "./snippet";
import { useSearchQueries } from "./use-search-query";

/** A message a search found, with what its row shows. */
export interface MessageHit {
  /** The account that can read it, which opens it. */
  readonly account: string;
  readonly author: string;
  readonly conversation: ActivityConversation;
  readonly key: string;
  readonly message: Message;
  readonly title: string;
}

/** The people a hit's row names: its author, and who titles its chat. */
function peopleIn(account: string, hit: Omit<MessageHit, "author" | "title">) {
  const { kind, members, name } = hit.conversation;
  const titled =
    kind === "direct" || (kind === "group" && name === null)
      ? members.filter((member) => member !== account)
      : [];
  return [hit.message.authorId, ...titled];
}

/** A hit's chat: a channel with its space, as channels share names. */
function titleOf(
  conversation: ActivityConversation,
  account: string,
  displayName: (address: string) => string,
) {
  const title = conversationTitle(conversation, account, displayName);
  return conversation.spaceName === undefined
    ? title
    : `${title} · ${conversation.spaceName}`;
}

/**
 * Messages that say every word of the debounced `query`, newest first,
 * across the visible accounts, or with `within`, in that one conversation.
 * Each account's home PDS searches the messages it stores (see
 * `searchMessages`). The last answer stays up while the next loads, with
 * `query` the search it answers. Rows wait for their names the first
 * time, so they never switch from usernames to names.
 */
export function useMessageSearch(
  query: string,
  within?: { readonly account: string; readonly conversationId: string },
) {
  const visible = useVisibleAccounts().map(({ address }) => address);
  const accounts = within === undefined ? visible : [within.account];
  const text = normalizeSearch(query);
  const answer = useSearchQueries({
    queries: accounts.map((session) =>
      pdsQuery({
        args: {
          text,
          ...(within === undefined
            ? {}
            : { conversationId: within.conversationId }),
        },
        options: {
          enabled: searchWordsOf(text).length > 0,
          // A PDS without message search (an older one) finds nothing.
          select: (result) => pdsResultOr(result, null)?.[0] ?? null,
        },
        query: pds.messages.searchMessages,
        session,
      }),
    ),
    query,
  });
  const found = (answer.data ?? []).flatMap((data, index) => {
    const account = accounts[index] ?? "";
    if (data == null) return [];
    const conversations = new Map(
      data.conversations.map((each) => [each.conversationId, each]),
    );
    return data.messages.flatMap((message) => {
      const conversation = conversations.get(message.conversationId);
      return conversation === undefined
        ? []
        : [
            {
              account,
              conversation,
              key: `${account} ${message.messageId}`,
              message,
            },
          ];
    });
  });
  const profiles = useProfileState(
    found.flatMap((hit) => peopleIn(hit.account, hit)),
  );
  const [loaded, setLoaded] = useState(false);
  const ready = loaded || (answer.data !== undefined && !profiles.isLoading);
  if (ready && !loaded) setLoaded(true);
  const hits = found
    .filter((hit) => peopleIn(hit.account, hit).every(profiles.isLoaded))
    .map(
      (hit): MessageHit => ({
        ...hit,
        author:
          hit.message.authorId === hit.account
            ? "You"
            : profiles.profileOf(hit.message.authorId).displayName,
        title: titleOf(
          hit.conversation,
          hit.account,
          (address) => profiles.profileOf(address).displayName,
        ),
      }),
    )
    .sort((left, right) => right.message.sentAt - left.message.sentAt);
  return {
    /** Undefined until the first answer and its names have loaded. */
    hits: ready ? hits : undefined,
    /** The search the hits answer. */
    query: answer.query,
  };
}
