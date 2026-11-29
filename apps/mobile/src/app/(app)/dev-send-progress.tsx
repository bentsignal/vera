import { Stack } from "expo-router";

import { SendProgressPreview } from "~/features/dev/send-progress-preview";

/**
 * Development only: `/dev-send-progress`, ways a send could show its
 * progress, to choose one (features/dev/send-progress-preview.tsx). Opened
 * from More → the account → Developer → Send Progress Styles. Remove once
 * a style is chosen.
 */
export default function DevSendProgress() {
  return (
    <>
      <Stack.Screen
        options={{ headerShown: true, title: "Send Progress Styles" }}
      />
      <SendProgressPreview />
    </>
  );
}
