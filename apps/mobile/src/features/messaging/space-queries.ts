import { useQueryClient } from "@tanstack/react-query";
import { pdsQuery } from "@decentralized-convex/tanstack-query";
import { pds } from "@vera/backend/pds";

import { pdsResult, pdsResultOr } from "./results";

/** An account's spaces, as Home lists them. */
export function spacesQuery(session: string) {
  return pdsQuery({
    args: {},
    options: { select: pdsResult },
    query: pds.messages.spaces,
    session,
  });
}

/** One space; null when it isn't visible to the account. */
export function spaceQuery(session: string, spaceId: string) {
  return pdsQuery({
    args: { spaceId },
    // One home PDS answers.
    options: { select: (result) => pdsResult(result)?.[0] },
    query: pds.messages.space,
    session,
  });
}

/** A space's invite links that the account may see and turn off. */
export function spaceInviteLinksQuery(session: string, spaceId: string) {
  return pdsQuery({
    args: { spaceId },
    options: { select: (result) => pdsResultOr(result, []) },
    query: pds.messages.spaceInviteLinks,
    session,
  });
}

/** A space's roles; undefined while they load, or from a host without. */
export function spaceRolesQuery(session: string, spaceId: string) {
  return pdsQuery({
    args: { spaceId },
    options: { select: (result) => pdsResult(result)?.[0]?.roles },
    query: pds.messages.spaceRoles,
    session,
  });
}

/** Starts loading a space the moment a finger lands on its row. */
export function usePrefetchSpace() {
  const queryClient = useQueryClient();
  return (session: string, spaceId: string) => {
    void queryClient.prefetchQuery(spaceQuery(session, spaceId));
    void queryClient.prefetchQuery(spaceInviteLinksQuery(session, spaceId));
    void queryClient.prefetchQuery(spaceRolesQuery(session, spaceId));
  };
}
