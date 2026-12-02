import { Stack } from "expo-router";

import { SendProgressPreview } from "~/features/dev/send-progress-preview";

/**
 * Development only: `/dev-send-progress`, the corner pie a send shows, with
 * ways for it to come and go and made-up sends to play
 * (features/dev/send-progress-preview.tsx). Opened from More → the account
 * → Developer → Corner Pie Preview. Remove before merge.
 */
export default function DevSendProgress() {
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: "Corner Pie" }} />
      <SendProgressPreview />
    </>
  );
}
