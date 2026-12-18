import { Pressable, Text, View } from "react-native";

import type { MessageHit } from "./use-message-search";
import { SymbolIcon } from "~/components/symbol-icon";
import { formatInboxTimestamp } from "~/lib/format";
import { snippetOf } from "./snippet";

const MESSAGE_ICON = { android: "chat", ios: "text.bubble" } as const;

/**
 * A message a search found: its chat (or with `inConversation`, its
 * author) and when, then the text around what matched, the searched words
 * in bold.
 */
export function MessageHitRow({
  hit,
  inConversation = false,
  words,
  onPress,
}: {
  hit: MessageHit;
  inConversation?: boolean;
  /** The search's words, as `searchWordsOf` gives them. */
  words: readonly string[];
  onPress: () => void;
}) {
  const parts = snippetOf(hit.message.body, words);
  return (
    <Pressable
      onPress={onPress}
      className="active:bg-fill flex-row items-center gap-3 pl-4"
    >
      <SymbolIcon
        name={MESSAGE_ICON}
        size={22}
        tintColorClassName="accent-accent"
      />
      <View className="border-b-hairline border-separator flex-1 gap-0.5 py-3 pr-4">
        <View className="flex-row items-baseline gap-2">
          <Text numberOfLines={1} className="text-body text-foreground flex-1">
            {inConversation ? hit.author : hit.title}
          </Text>
          <Text className="text-footnote text-muted">
            {formatInboxTimestamp(new Date(hit.message.sentAt))}
          </Text>
        </View>
        <Text numberOfLines={2} className="text-subhead text-muted">
          {!inConversation && `${hit.author}: `}
          {parts.map((part, index) =>
            part.match ? (
              <Text
                // Parts are fixed for a row's text, in order.
                key={index}
                className="text-foreground font-semibold"
              >
                {part.text}
              </Text>
            ) : (
              part.text
            ),
          )}
        </Text>
      </View>
    </Pressable>
  );
}
