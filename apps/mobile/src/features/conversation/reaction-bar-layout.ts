import { EDGE } from "./menu-layout";

/** Each button in the reaction bar. */
export const BAR_CELL = 44;
export const BAR_PADDING = 5;
export const BAR_HEIGHT = BAR_CELL + BAR_PADDING * 2;

/**
 * The reaction bar's width for `count` quick reactions and the button for
 * every emoji: all of them, or the screen's width, past which they scroll.
 */
export function barWidth(screenWidth: number, count: number) {
  return Math.min(
    screenWidth - EDGE * 2,
    (count + 1) * BAR_CELL + BAR_PADDING * 2,
  );
}
