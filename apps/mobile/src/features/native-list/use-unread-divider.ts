import type { RefObject } from "react";
import { useEffect, useRef } from "react";

import type { UnreadDivider } from "./list-props";
import type { MessageListViewMethods, Row } from "./native";
import { UNREAD_ROW_ID } from "~/features/conversation/build-rows";

/**
 * How many rows below "New messages" a far jump lands before gliding the
 * rest of the way. Animating the whole way through dozens of rows lays
 * out a screenful of new ones every frame, and drops frames.
 */
const APPROACH_ROWS = 8;

/**
 * Scrolls to "New messages" when asked (`reveal`), and says whether it's
 * been seen as what's on screen changes: it, or any row older, which
 * comes after it in `rows` (newest first). Where it isn't drawn, the
 * oldest unread message stands in for it.
 */
export function useUnreadDivider(
  unread: UnreadDivider | undefined,
  rows: readonly Row[],
  view: RefObject<MessageListViewMethods | null>,
) {
  const drawn = rows.findIndex((row) => row.id === UNREAD_ROW_ID);
  const divider =
    drawn >= 0 ? drawn : rows.findIndex((row) => row.id === unread?.from);
  const shown = drawn >= 0;
  const reachable = divider >= 0;
  const approach = shown ? rows[divider - APPROACH_ROWS]?.id : undefined;
  const reveal = unread?.reveal === true;
  const revealed = useRef(false);
  /** Something on screen is within `APPROACH_ROWS` of the divider. */
  const near = useRef(false);
  // eslint-disable-next-line no-restricted-syntax -- Native knows a row only once the render that adds it has committed (an older page's, after the pill's tap), so scrolling to it waits for that.
  useEffect(() => {
    if (!reveal || !shown || revealed.current) return;
    revealed.current = true;
    const list = view.current;
    if (list === null) return;
    function glide() {
      // Rejected once the list has gone (it reopened elsewhere).
      list?.scrollToRow(UNREAD_ROW_ID, true).catch(() => undefined);
    }
    if (near.current || approach === undefined) {
      requestAnimationFrame(glide);
      return;
    }
    // The cut lays out a screenful of rows; the glide starts a frame
    // after that's drawn, so it doesn't share the cut's frame.
    function afterCut() {
      requestAnimationFrame(() => requestAnimationFrame(glide));
    }
    void list.scrollToRow(approach, false).then(afterCut, afterCut);
  }, [approach, reveal, shown, view]);
  return (rowIds: readonly string[]) => {
    if (unread === undefined || rowIds.length === 0) return;
    const order = new Map(rows.map((row, index) => [row.id, index]));
    function reach(limit: number) {
      return reachable && rowIds.some((id) => (order.get(id) ?? -1) >= limit);
    }
    near.current = reach(divider - APPROACH_ROWS);
    unread.onShown(reach(divider));
  };
}
