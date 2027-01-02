import type { SpaceMember } from "@decentralized-convex/messages";
import { pdsQuery } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import { useAccount } from "~/features/messaging/account";
import { pdsResultOr } from "~/features/messaging/results";
import { normalizeSearch } from "~/features/search/debounce";
import { useSearchQuery } from "~/features/search/use-search-query";

// Searching a big space's channels and members: its host matches channel
// names and member addresses (`spaceChannels` and `spaceMembers` with
// `search`), so people find ones that aren't loaded yet.

/**
 * A space's channels whose names match the debounced `query`, best first.
 * `data` is undefined without a search, and the last answer stays up
 * while the next loads.
 */
export function useChannelSearch(spaceId: string, query: string) {
  const { address } = useAccount();
  const search = normalizeSearch(query);
  return useSearchQuery({
    options: pdsQuery({
      args: { search, spaceId },
      options: {
        enabled: search.length > 0,
        select: (result) => {
          const answer = pdsResultOr(result, null);
          // Nothing until its PDS answers: an empty list there showed "No
          // Results" for a moment before the results.
          return answer === undefined
            ? undefined
            : (answer?.[0]?.channels ?? []);
        },
      },
      query: pds.messages.spaceChannels,
      session: address,
    }),
    query,
  });
}

/** A space's members whose addresses match `query` (see `useChannelSearch`). */
export function useMemberSearch(spaceId: string, query: string) {
  const { address } = useAccount();
  const search = normalizeSearch(query);
  return useSearchQuery({
    options: pdsQuery({
      args: { search, spaceId },
      options: {
        enabled: search.length > 0,
        select: (result) => {
          const answer = pdsResultOr(result, null);
          // Nothing until its PDS answers: an empty list there showed "No
          // Results" for a moment before the results.
          return answer === undefined
            ? undefined
            : (answer?.[0]?.members ?? []);
        },
      },
      query: pds.messages.spaceMembers,
      session: address,
    }),
    query,
  });
}

/**
 * The members a search shows: the host's matches, then members already
 * loaded whose names (which live on their own servers) `match`.
 */
export function searchedMembers({
  found,
  loaded,
  matches,
}: {
  found: readonly SpaceMember[];
  loaded: readonly SpaceMember[];
  matches: (address: string) => boolean;
}) {
  const seen = new Set(found.map((member) => member.accountId));
  return [
    ...found,
    ...loaded.filter(
      (member) => !seen.has(member.accountId) && matches(member.accountId),
    ),
  ];
}
