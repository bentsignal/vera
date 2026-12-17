import { useRef } from "react";
import { Text, View } from "react-native";
import {
  Stack,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from "expo-router";

import type { ComposerHandle } from "~/features/conversation/composer";
import type { ComposerHeight } from "~/features/conversation/composer-height";
import type { MessageListHandle } from "~/features/native-list/list-props";
import { Pending } from "~/components/pending";
import { useComposerBottomInset } from "~/features/conversation/composer";
import { useComposerHeight } from "~/features/conversation/composer-height";
import { FloatingComposer } from "~/features/conversation/floating-composer";
import { mentionableIn } from "~/features/conversation/mentionable";
import { usePacedMessages } from "~/features/conversation/paced-messages";
import {
  THREAD_HEADER_HEIGHT,
  ThreadHeader,
} from "~/features/conversation/thread-header";
import { useEditing } from "~/features/conversation/use-editing";
import { useReactionsSheet } from "~/features/conversation/use-reactions-sheet";
import { useDevConversation } from "~/features/dev/dev-conversation";
import { useDevTools } from "~/features/dev/dev-tools";
import { markShown } from "~/features/dev/open-timing";
import { spaceOf } from "~/features/emoji-picker/use-custom-emoji";
import { AccountScope, useAccount } from "~/features/messaging/account";
import { useConversation } from "~/features/messaging/conversations";
import { useMessages } from "~/features/messaging/messages";
import { useStayLive } from "~/features/messaging/stay-live";
import {
  useMarkThreadRead,
  useThreadState,
} from "~/features/messaging/threads";
import { useTypingReporter, useTypists } from "~/features/messaging/typing";
import { ConversationGestureArea } from "~/features/native-list/conversation-gesture-area";
import { authorsShownIn } from "~/features/native-list/list-props";
import { NativeMessageList } from "~/features/native-list/native-message-list";
import { useActiveThread } from "~/features/notifications/push";
import { useMessageLayout } from "~/features/preferences/store";
import { useAccountPending } from "~/features/saved/offline-pill";

/** The conversation's name from the opening screen, until it loads. */
function headingFor(title: string, initialTitle: string | undefined) {
  return title === "" ? (initialTitle ?? "") : title;
}

/** Whether a stack screen's route params name this conversation. */
function namesConversation(params: unknown, conversationId: string) {
  return (
    typeof params === "object" &&
    params !== null &&
    Reflect.get(params, "conversationId") === conversationId
  );
}

/**
 * Opens the conversation a thread is in: back to it when the thread was
 * opened from there, or at the thread's original message otherwise (from
 * the Inbox, Activity, or a push), so the stack never holds it twice.
 */
function useOpenConversation(
  conversationId: string,
  threadId: string,
  title: string,
) {
  const router = useRouter();
  const navigation = useNavigation();
  const { address } = useAccount();
  return () => {
    const { index, routes } = navigation.getState() ?? { index: 0, routes: [] };
    const below = routes[index - 1];
    const cameFrom =
      below?.name === "conversation/[conversationId]" &&
      namesConversation(below.params, conversationId);
    if (cameFrom) {
      router.back();
      return;
    }
    router.push({
      params: { account: address, conversationId, messageId: threadId, title },
      pathname: "/conversation/[conversationId]",
    });
  };
}

/**
 * What the list needs before it shows: the thread and who's typing there
 * (`parts`) loaded with everyone's names, and the composer laid out (the
 * list leaves room for it).
 */
function shownList<Layout, Root>({
  parts,
  profilesLoaded,
  root,
  layout,
  composerHeight,
}: {
  parts: readonly { isLoading: boolean }[];
  profilesLoaded: boolean;
  root: Root | undefined;
  layout: Layout | undefined;
  composerHeight: ComposerHeight;
}) {
  const loading = parts.some(({ isLoading }) => isLoading) || !profilesLoaded;
  if (loading || root === undefined || layout === undefined) return null;
  if (composerHeight.laidOut === undefined) return null;
  return { composerHeight, layout, root };
}

/** The composer, its draft, and editing through it. */
function useDraft(conversationId: string, threadId: string) {
  const composer = useRef<ComposerHandle>(null);
  // A thread's draft is its own, apart from the conversation's.
  const draftId = `${conversationId} thread:${threadId}`;
  const editing = useEditing({ composer, conversationId, draftId });
  return { composer, draftId, editing };
}

/**
 * What an open thread keeps up: its read state, push and dev, and staying
 * live a while after it closes.
 */
function useWhileOpen(
  conversationId: string,
  threadId: string,
  thread: ReturnType<typeof useMessages>,
) {
  useMarkThreadRead(conversationId, threadId, thread.newestSentAt);
  useActiveThread(threadId, conversationId);
  useStayLive(conversationId, threadId);
  useDevConversation(conversationId, thread, threadId);
}

/** The messages a thread shows: its original, then its replies. */
function shownMessages<Message>({
  messages,
  root,
}: {
  messages: readonly Message[];
  root?: Message;
}) {
  return root === undefined ? messages : [root, ...messages];
}

/** Who else is typing in a thread, and the reporting of this device's. */
function useThreadTyping(
  conversationId: string,
  threadId: string,
  messages: Parameters<typeof useTypists>[1]["messages"],
) {
  const { isLoading, typists } = useTypists(conversationId, {
    messages,
    threadId,
  });
  const report = useTypingReporter(conversationId, threadId);
  return { isLoading, report, typists };
}

/**
 * A thread: the message it answers on top, its replies under it like
 * comments, and a composer for the next reply. Its bell turns its
 * notifications off or back on.
 */
interface ThreadProps {
  conversationId: string;
  threadId: string;
  initialTitle?: string;
  target: { readonly anchor?: string; readonly anchorSentAt?: number };
}

function Thread({
  conversationId,
  threadId,
  initialTitle,
  target,
}: ThreadProps) {
  const composerBottomInset = useComposerBottomInset();
  const { address } = useAccount();
  const devTools = useDevTools();
  const thread = useMessages(conversationId, { ...target, threadId });
  const viewReactions = useReactionsSheet(conversationId, thread);
  const { conversation, profileOf, profilesLoaded, title } = useConversation(
    conversationId,
    shownMessages(thread),
  );
  const layout = useMessageLayout(conversation?.kind);
  const state = useThreadState(conversationId, threadId);
  // Others' new replies, paced in a busy thread (see `usePacedMessages`).
  const replies = usePacedMessages(thread.messages, address);
  const typing = useThreadTyping(conversationId, threadId, replies);
  const { composerHeight, report } = useComposerHeight();
  const list = useRef<MessageListHandle>(null);
  const { composer, draftId, editing } = useDraft(conversationId, threadId);
  useWhileOpen(conversationId, threadId, thread);

  const heading = headingFor(title, initialTitle);
  const toConversation = useOpenConversation(conversationId, threadId, heading);
  const missing = !thread.isLoading && thread.root === undefined;
  const shown = shownList({
    composerHeight,
    layout,
    parts: [thread, typing],
    profilesLoaded,
    root: thread.root,
  });

  const pending = useAccountPending(shown === null && !missing);
  markShown("thread", shown !== null, pending === "ready");

  return (
    <View className="bg-background flex-1">
      <Stack.Title>Thread</Stack.Title>
      {missing && (
        <View className="flex-1 items-center justify-center">
          <Text className="text-body text-muted">
            This message doesn't exist.
          </Text>
        </View>
      )}
      <ConversationGestureArea>
        <Pending phase={pending} />
        {shown !== null && pending === "ready" && (
          <NativeMessageList
            ref={list}
            key={thread.viewKey}
            anchorId={thread.anchor}
            thread={{ replyCount: thread.replyCount, root: shown.root }}
            messages={replies}
            self={address}
            layout={shown.layout}
            profileOf={profileOf}
            {...authorsShownIn(conversation)}
            space={spaceOf(conversation)}
            hasNewer={thread.hasNewer}
            onLoadOlder={thread.loadOlder}
            onLoadNewer={thread.loadNewer}
            onJumpToLatest={thread.jumpToLatest}
            bottomInset={composerBottomInset}
            topInset={THREAD_HEADER_HEIGHT}
            composerHeight={shown.composerHeight}
            typists={typing.typists}
            onToggleReaction={thread.toggleReaction}
            editing={editing}
            onViewReactions={viewReactions}
          />
        )}
      </ConversationGestureArea>
      <ThreadHeader
        title={heading}
        following={state.following}
        onOpenConversation={toConversation}
        onToggleFollowing={state.toggle}
      />
      {thread.root !== undefined && (
        <FloatingComposer
          ref={composer}
          draftId={draftId}
          placeholder="Reply"
          edit={editing}
          mentionable={mentionableIn(conversation, address, profileOf)}
          space={spaceOf(conversation)}
          report={report}
          onChangeText={typing.report}
          onSend={(draft) => {
            const messageId = thread.sendMessage(draft);
            list.current?.scrollToLatest();
            devTools.replyToMe(conversationId, threadId);
            return messageId;
          }}
        />
      )}
    </View>
  );
}

export default function ThreadScreen() {
  const { account, conversationId, threadId, title, messageId, targetSentAt } =
    useLocalSearchParams<{
      /** The signed-in account this thread is opened as. */
      account?: string;
      conversationId: string;
      threadId: string;
      /** The conversation's name, shown until it loads. */
      title?: string;
      messageId?: string;
      targetSentAt?: string;
    }>();
  return (
    <AccountScope address={account}>
      <Thread
        key={`${account ?? ""}:${conversationId}:${threadId}:${messageId ?? ""}:${targetSentAt ?? ""}`}
        conversationId={conversationId}
        threadId={threadId}
        initialTitle={title}
        target={{
          anchor: messageId,
          anchorSentAt:
            targetSentAt === undefined ? undefined : Number(targetSentAt),
        }}
      />
    </AccountScope>
  );
}
