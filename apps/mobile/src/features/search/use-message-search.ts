import type {
  ActivityConversation,
  Message,
} from "@decentralized-convex/messages";
import { useState } from "react";
import { SEARCH_PAGE_SIZE } from "@decentralized-convex/messages";
import { pdsQuery } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import type { Filter } from "./filters";
import type { Page, RequestPage } from "./message-pages";
import { useVisibleAccounts } from "~/features/messaging/account";
import { conversationTitle } from "~/features/messaging/conversations";
import { useProfileState } from "~/features/messaging/profiles";
import { pdsResultOr } from "~/features/messaging/results";
import { normalizeSearch } from "./debounce";
import { requestFilters } from "./filters";
import { hitsIn, mergePages, stableOrder } from "./message-pages";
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

function useSearchPages(
  query: string,
  accounts: string[],
  filters: Filter[],
  within?: { conversationId: string },
) {
  const text = normalizeSearch(query);
  const key = JSON.stringify([accounts, within?.conversationId, text, filters]);
  const enabled = filters.length > 0 || searchWordsOf(text).length > 0;
  const [more, setMore] = useState<{
    key: string;
    requests: RequestPage[];
    target: number;
  }>({
    key: "",
    requests: [],
    target: SEARCH_PAGE_SIZE,
  });
  const { target, requests: extra } =
    more.key === key ? more : { target: SEARCH_PAGE_SIZE, requests: [] };
  const requests = [
    ...accounts.map((account): RequestPage => ({ account })),
    ...extra,
  ];
  const answer = useSearchQueries({
    queries: requests.map(({ account, ...rest }) =>
      pdsQuery({
        args: {
          text,
          filters: filters.length
            ? requestFilters(filters, account)
            : undefined,
          conversationId: within?.conversationId,
          ...rest,
        },
        options: {
          enabled,
          select: (result): Page | null | undefined => {
            const found = pdsResultOr(result, null);
            if (found === undefined) return undefined;
            const page = found?.[0];
            return page ? { account, ...rest, found: page } : null;
          },
        },
        query: pds.messages.searchMessages,
        session: account,
      }),
    ),
  });
  const pages = answer.data.filter((page) => page != null);
  const { scopes, next, through } = mergePages(pages, requests);
  const found = hitsIn(pages, through);
  // A continuation can contain no hits. Keep advancing until we have
  // another page to show, even when scrolling can't fire a second time.
  const needed = scopes.length ? scopes : found.length < target ? next : [];
  if (!answer.isLoading && needed.length) {
    setMore({ key, target, requests: [...extra, ...needed] });
  }
  const ready = !answer.isLoading && !needed.length;
  function loadMore() {
    if (ready && next.length) {
      setMore({
        key,
        target: found.length + SEARCH_PAGE_SIZE,
        requests: [...extra, ...next],
      });
    }
  }
  return { found, loadMore, complete: next.length === 0, ready };
}

function useFilteredPages(
  query: string,
  filters: Filter[],
  visible: string[],
  within?: { account: string; conversationId: string },
) {
  const chat = filters.find((item) => item.op === "in");
  const accounts = within
    ? [within.account]
    : visible.filter((account) => !chat || chat.account === account);
  const selected =
    within ?? (chat ? { conversationId: chat.value } : undefined);
  return useSearchPages(query, accounts, filters, selected);
}

/** One committed order per search. Never insert above an existing row
 * when older matches arrive or a subscription refreshes. Revoked hits
 * disappear and edits keep their live content. */
interface Shown {
  query: string;
  scope: string;
  filterKey: string;
  hits: MessageHit[];
  complete: boolean;
}

/**
 * Keyword hits, newest first, for one debounced query,
 * across the visible accounts, or with `within`, in that one conversation.
 * Each account's home PDS searches the messages it stores (see
 * `searchMessages`), a page at a time: `loadMore` asks for the next. The
 * last answer stays up while the next loads, with `query` the search it
 * answers. Rows wait for their names the first time, so they never switch
 * from usernames to names.
 */
export function useMessageSearch(
  query: string,
  filters: Filter[],
  within?: { readonly account: string; readonly conversationId: string },
) {
  const visible = useVisibleAccounts().map(({ address }) => address);
  const search = useFilteredPages(query, filters, visible, within);
  const filterKey = JSON.stringify(filters);
  const profiles = useProfileState(
    search.found.flatMap((hit) => peopleIn(hit.account, hit)),
  );

  const scope = JSON.stringify([within ?? visible]);
  const [shown, setShown] = useState<Shown>({
    scope,
    filterKey: "[]",
    query: "",
    hits: [],
    complete: true,
  });
  const ready = search.ready && !profiles.isLoading;
  const hits = search.found.map(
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
  );
  const current = {
    scope,
    filterKey,
    query,
    hits:
      shown.query === query &&
      shown.scope === scope &&
      shown.filterKey === filterKey
        ? stableOrder(shown.hits, hits)
        : hits,
    complete: search.complete,
  };
  if (ready && changed(shown, current)) setShown(current);
  const result = ready ? current : shown;
  const visibleResult =
    result.scope === scope ? result : { hits: undefined, query: "" };
  return {
    complete: result.complete,
    filtered: result.filterKey !== "[]",
    searching: !ready,
    hits: visibleResult.hits,
    loadMore: search.loadMore,
    query: visibleResult.query,
  };
}

function changed(shown: Shown, current: Shown) {
  return (
    shown.query !== current.query ||
    shown.filterKey !== current.filterKey ||
    shown.scope !== current.scope ||
    shown.complete !== current.complete ||
    shown.hits.length !== current.hits.length ||
    current.hits.some((hit, i) => {
      const prior = shown.hits[i];
      return (
        hit.key !== prior?.key ||
        hit.message.body !== prior.message.body ||
        hit.author !== prior.author ||
        hit.title !== prior.title
      );
    })
  );
}
