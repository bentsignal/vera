import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import type { MarkState } from "./read-marks";
import { useAppActive } from "~/lib/use-app-active";
import { nextMark } from "./read-marks";

/**
 * Calls `mark` with the newest message's time as it changes while the app
 * is in front, at most once every `MARK_READ_EVERY_MS`, and at once on
 * leaving or putting the app away if one is waiting.
 */
export function useMarkUpTo(
  newest: number | undefined,
  mark: (readAt: number) => void,
) {
  const state = useRef<MarkState>({ markedAt: 0, readAt: 0 });
  const waiting = useRef<number | undefined>(undefined);
  const markRef = useRef(mark);
  const active = useAppActive();
  // eslint-disable-next-line no-restricted-syntax -- Read state lives on the server and must follow messages arriving while the screen is open, paced by a timer.
  useEffect(() => {
    markRef.current = mark;
    // Messages that arrive in the background aren't read until the app
    // comes back to them.
    if (newest === undefined || !active) return undefined;
    function markNow(readAt: number) {
      state.current = { markedAt: Date.now(), readAt };
      waiting.current = undefined;
      mark(readAt);
    }
    const next = nextMark(state.current, newest, Date.now());
    if (next === undefined) return undefined;
    const readAt = newest;
    if (next === "now") {
      markNow(readAt);
      return undefined;
    }
    waiting.current = readAt;
    const timer = setTimeout(
      () => markNow(readAt),
      Math.max(0, next - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [active, mark, newest]);
  // eslint-disable-next-line no-restricted-syntax -- Leaving or putting the app away with a mark still waiting sends it at once, so the last messages seen count as read: timers stop in the background, and their pushes would come anyway.
  useEffect(() => {
    function sendWaiting() {
      const readAt = waiting.current;
      if (readAt === undefined) return;
      state.current = { markedAt: Date.now(), readAt };
      waiting.current = undefined;
      markRef.current(readAt);
    }
    const subscription = AppState.addEventListener("change", (next) => {
      if (next !== "active") sendWaiting();
    });
    return () => {
      subscription.remove();
      sendWaiting();
    };
  }, []);
}
