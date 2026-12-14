import type { RefObject } from "react";
import { useEffect, useRef } from "react";

import type { UnreadDivider } from "./list-props";
import type { MessageListViewMethods, Row } from "./native";
import { UNREAD_ROW_ID } from "~/features/conversation/build-rows";

/**
 * Scrolls to "New messages" when asked (`reveal`), and says whether it's
 * been seen as what's on screen changes: it, or any row older, which
 * comes after it in `rows` (newest first).
 */
export function useUnreadDivider(
  unread: UnreadDivider | undefined,
  rows: readonly Row[],
  view: RefObject<MessageListViewMethods | null>,
) {
  const divider = rows.findIndex((row) => row.id === UNREAD_ROW_ID);
  const shown = divider >= 0;
  const reveal = unread?.reveal === true;
  const revealed = useRef(false);
  // eslint-disable-next-line no-restricted-syntax -- Native knows a row only once the render that adds it has committed (an older page's, after the pill's tap), so scrolling to it waits for that.
  useEffect(() => {
    if (!reveal || !shown || revealed.current) return;
    revealed.current = true;
    requestAnimationFrame(() => {
      void view.current?.scrollToRow(UNREAD_ROW_ID, true);
    });
  }, [reveal, shown, view]);
  return (rowIds: readonly string[]) => {
    if (unread === undefined) return;
    const order = new Map(rows.map((row, index) => [row.id, index]));
    unread.onShown(
      shown && rowIds.some((id) => (order.get(id) ?? -1) >= divider),
    );
  };
}
