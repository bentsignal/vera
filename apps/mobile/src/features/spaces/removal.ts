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

/** A space that went away while the screen in front was inside it. */
export interface LostSpace extends ScreenSpace {
  readonly name: string;
}

/** What the watcher knows of the screen's space (see `nextWatch`). */
export interface Watch {
  /** "<account> <spaceId>" of the space watched, or null for none. */
  readonly scope: string | null;
  /** Its last answer: the space, or null when it isn't (or is no more). */
  readonly known: { readonly name: string } | null | undefined;
  /** It was lost with the latest answer. */
  readonly lost: LostSpace | null;
}

export const NOT_WATCHING = {
  known: undefined,
  lost: null,
  scope: null,
} satisfies Watch;

/**
 * The watch after the screen's space (`space`) answered `answer`. Answers
 * are compared only within one account and space: moving to another
 * starts afresh, so a space that's already gone there isn't counted as
 * lost here. No answer (loading, reconnecting) keeps what was known.
 * The same watch comes back when nothing changed.
 */
export function nextWatch(
  watch: Watch,
  space: ScreenSpace | null,
  answer: { readonly name: string } | null | undefined,
) {
  const scope = space === null ? null : `${space.account} ${space.spaceId}`;
  if (scope !== watch.scope) {
    return { known: answer, lost: null, scope } satisfies Watch;
  }
  if (space === null || answer === undefined || answer === watch.known) {
    return watch;
  }
  const lost =
    watch.known != null && wasRemoved(watch.known, answer)
      ? { ...space, name: watch.known.name }
      : null;
  return { known: answer, lost, scope } satisfies Watch;
}

// Spaces the person is leaving themselves, as "<account> <spaceId>", with
// when: those go without an alert. A mark lasts `LEAVING_FOR`, so one the
// watcher never asked about (the screen closed first) can't hide a real
// removal after they join again.
const leaving = new Map<string, number>();

/** How long leaving on purpose is remembered. */
export const LEAVING_FOR = 60_000;

/** Notes that the account is leaving the space on its own. */
export function markLeaving(
  account: string,
  spaceId: string,
  now = Date.now(),
) {
  leaving.set(`${account} ${spaceId}`, now);
}

/** Whether the account just left the space itself, forgetting it once asked. */
export function leftOnPurpose(
  account: string,
  spaceId: string,
  now = Date.now(),
) {
  const key = `${account} ${spaceId}`;
  const at = leaving.get(key);
  leaving.delete(key);
  return at !== undefined && now - at < LEAVING_FOR;
}
