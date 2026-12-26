import type {
  ActivityConversation,
  Message,
} from "@decentralized-convex/messages";
import { useState } from "react";
import { SEARCH_PAGE_SIZE } from "@decentralized-convex/messages";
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

/** A page of an account's search results. */
interface Page {
  readonly account: string;
  readonly cursor: string | undefined;
  readonly found: {
    readonly conversations: readonly ActivityConversation[];
    readonly messages: readonly Message[];
    readonly next: string | null;
  };
}

/** A page to ask an account for: its first, or the one after `cursor`. */
interface PageRequest {
  readonly account: string;
  readonly cursor?: string;
}

/**
 * The pages to ask for next: the one after each account's latest, for
 * those with more, unless it's been asked for already.
 */
function nextPages(pages: readonly Page[], asked: readonly PageRequest[]) {
  const latest = new Map(pages.map((page) => [page.account, page]));
  return [...latest.values()].flatMap(({ account, found }) =>
    found.next === null ||
    asked.some(
      (request) => request.account === account && request.cursor === found.next,
    )
      ? []
      : [{ account, cursor: found.next }],
  );
}

/**
 * The hits it's safe to show in order: with several accounts, those no
 * older than what every account with more pages has loaded to, as an
 * account's next page may have newer ones than another's oldest.
 */
function inOrder(
  pages: readonly Page[],
  hits: readonly Omit<MessageHit, "author" | "title">[],
) {
  const latest = new Map(pages.map((page) => [page.account, page]));
  let cutoff = -Infinity;
  for (const [account, { found }] of latest) {
    if (found.next === null) continue;
    const oldest = Math.min(
      ...hits
        .filter((hit) => hit.account === account)
        .map((hit) => hit.message.sentAt),
    );
    if (Number.isFinite(oldest)) cutoff = Math.max(cutoff, oldest);
  }
  return hits.filter((hit) => hit.message.sentAt >= cutoff);
}

function hitsIn(pages: readonly Page[]) {
  const seen = new Set<string>();
  return pages.flatMap(({ account, found }) => {
    const conversations = new Map(
      found.conversations.map((each) => [each.conversationId, each]),
    );
    return found.messages.flatMap((message) => {
      const conversation = conversations.get(message.conversationId);
      const key = `${account} ${message.messageId}`;
      if (conversation === undefined || seen.has(key)) return [];
      seen.add(key);
      return [{ account, conversation, key, message }];
    });
  });
}

/**
 * Every page of a search asked for so far, across `accounts`, with more
 * pages asked for as `loadMore` is called, and on their own while fewer
 * than a page of messages have been found.
 */
function useSearchPages(
  query: string,
  accounts: readonly string[],
  within: { readonly conversationId: string } | undefined,
) {
  const text = normalizeSearch(query);
  const [more, setMore] = useState<{
    readonly requests: readonly PageRequest[];
    readonly text: string;
  }>({ requests: [], text: "" });
  const extra = more.text === text ? more.requests : [];
  const requests = [
    ...accounts.map((account): PageRequest => ({ account })),
    ...extra,
  ];
  const answer = useSearchQueries({
    queries: requests.map(({ account, cursor }) =>
      pdsQuery({
        args: {
          text,
          ...(cursor === undefined ? {} : { cursor }),
          ...(within === undefined
            ? {}
            : { conversationId: within.conversationId }),
        },
        options: {
          enabled: searchWordsOf(text).length > 0,
          // A PDS without message search (an older one) finds nothing.
          select: (result): Page | null => {
            const found = pdsResultOr(result, null)?.[0];
            if (found == null) return null;
            // An older PDS's results don't say whether there are more.
            const next = "next" in found ? found.next : null;
            return { account, cursor, found: { ...found, next } };
          },
        },
        query: pds.messages.searchMessages,
        session: account,
      }),
    ),
    query,
  });
  const pages = (answer.data ?? []).filter((page) => page != null);
  const next = answer.query === query ? nextPages(pages, requests) : [];
  const found = hitsIn(pages);
  function loadMore() {
    if (next.length > 0) setMore({ requests: [...extra, ...next], text });
  }
  if (found.length < SEARCH_PAGE_SIZE) loadMore();
  return {
    complete: pages.every((page) => nextPages([page], []).length === 0),
    found: inOrder(pages, found),
    loadMore,
    ready: answer.data !== undefined,
    shownQuery: answer.query,
  };
}

/**
 * Messages that say every word of the debounced `query`, newest first,
 * across the visible accounts, or with `within`, in that one conversation.
 * Each account's home PDS searches the messages it stores (see
 * `searchMessages`), a page at a time: `loadMore` asks for the next. The
 * last answer stays up while the next loads, with `query` the search it
 * answers. Rows wait for their names the first time, so they never switch
 * from usernames to names.
 */
export function useMessageSearch(
  query: string,
  within?: { readonly account: string; readonly conversationId: string },
) {
  const visible = useVisibleAccounts().map(({ address }) => address);
  const accounts = within === undefined ? visible : [within.account];
  const search = useSearchPages(query, accounts, within);
  const profiles = useProfileState(
    search.found.flatMap((hit) => peopleIn(hit.account, hit)),
  );
  const [loaded, setLoaded] = useState(false);
  const ready = loaded || (search.ready && !profiles.isLoading);
  if (ready && !loaded) setLoaded(true);
  const hits = search.found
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
    /** Whether every message has been searched: no more pages to load. */
    complete: search.complete,
    /** Undefined until the first answer and its names have loaded. */
    hits: ready ? hits : undefined,
    /** Asks for the next page, when there is one. */
    loadMore: search.loadMore,
    /** The search the hits answer. */
    query: search.shownQuery,
  };
}
