// The conversation's list, as the conversation screen renders it.
import { makeMutable } from "react-native-reanimated";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { Message } from "~/features/conversation/types";
import { createSendCommit } from "~/features/conversation/send-commit";
import { NativeMessageList } from "~/features/native-list/native-message-list";
import { SELF } from "./messages";

/** The same profile object each time, as `useProfileState` gives. */
const profile = { avatarUrl: null, displayName: "Maya" };
function profileOf() {
  return profile;
}
/** A composer laid out once, as on iOS. */
const COMPOSER = {
  bar: { current: null },
  sendCommit: createSendCommit(),
  laidOut: 56,
  live: makeMutable(56),
  sends: 0,
};
/** As the app has around every screen; nothing here queries. */
const QUERIES = new QueryClient();
/** Nobody typing, the same array each time. */
const NOBODY = Object.freeze<string[]>([]);

export function Conversation({ messages }: { messages: readonly Message[] }) {
  return (
    <QueryClientProvider client={QUERIES}>
      <NativeMessageList
        messages={messages}
        self={SELF}
        layout="bubbles"
        profileOf={profileOf}
        showAuthors
        hasNewer={false}
        onLoadOlder={() => undefined}
        onLoadNewer={() => undefined}
        onJumpToLatest={() => undefined}
        bottomInset={0}
        topInset={0}
        composerHeight={COMPOSER}
        typists={NOBODY}
        onToggleReaction={() => undefined}
        onViewReactions={() => undefined}
      />
    </QueryClientProvider>
  );
}
