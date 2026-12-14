import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { READING_REFRESH } from "@decentralized-convex/messages";
import { pds } from "@vera/backend/pds";

import { useAccount } from "~/features/messaging/account";

/**
 * Tells the PDS while the conversation, or with `threadId`, that thread,
 * is on screen with the app in front: when it opens or the app comes
 * back to it, and every `READING_REFRESH`. A push for a new message there
 * then waits for this app to mark it read instead of arriving after the
 * message showed here (see `setReading`).
 */
export function useReadingReporter(conversationId: string, threadId?: string) {
  const { session } = useAccount();
  useFocusEffect(() => {
    function say() {
      if (AppState.currentState !== "active") return;
      // Best effort: a missed one lapses on its own, and an older PDS
      // doesn't know it.
      void session.pds
        .mutate(pds.messages.setReading({ conversationId, threadId }))
        .catch(() => null);
    }
    say();
    const timer = setInterval(say, READING_REFRESH);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") say();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  });
}
