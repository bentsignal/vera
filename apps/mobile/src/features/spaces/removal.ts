// Noticing when someone is removed from a space while they're looking at
// something in it. Plain functions, so they're tested without the app.

/** The params of the screen in front (`useGlobalSearchParams`). */
export type ScreenParams = Readonly<Record<string, unknown>>;

/** The space a screen is inside, as one of the app's accounts. */
export interface ScreenSpace {
  readonly account: string;
  readonly spaceId: string;
}

/**
 * The space the screen in front is inside, if any: the one its route
 * names (`spaceId`), or the space of the channel it names
 * (`conversationId`, which threads, channel info and the like carry too),
 * as `spaceOfChannel` knows it. As the route's account, or `fallback`
 * (the account a screen without one shows). Each channel is looked up on
 * its own, so it doesn't matter how many channels or spaces there are.
 */
export function screenSpace(
  params: ScreenParams,
  fallback: string,
  spaceOfChannel: (account: string, conversationId: string) => unknown,
) {
  const account =
    typeof params.account === "string" ? params.account : fallback;
  const spaceId =
    typeof params.spaceId === "string"
      ? params.spaceId
      : typeof params.conversationId === "string"
        ? spaceOfChannel(account, params.conversationId)
        : undefined;
  return typeof spaceId === "string"
    ? ({ account, spaceId } satisfies ScreenSpace)
    : null;
}

/**
 * Whether the account lost the space: its last answer had the space and
 * this one says there's none (removed, or the space was deleted). Not
 * yet answered, or still loading, isn't losing it.
 */
export function wasRemoved(before: unknown, after: unknown) {
  return before != null && after === null;
}

// Spaces the person is leaving themselves, as "<account> <spaceId>": those
// go without an alert.
const leaving = new Set<string>();

/** Notes that the account is leaving the space on its own. */
export function markLeaving(account: string, spaceId: string) {
  leaving.add(`${account} ${spaceId}`);
}

/** Whether the account left the space itself, forgetting it once asked. */
export function leftOnPurpose(account: string, spaceId: string) {
  return leaving.delete(`${account} ${spaceId}`);
}
