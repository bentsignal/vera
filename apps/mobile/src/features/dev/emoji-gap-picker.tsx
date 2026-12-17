import { Text, View } from "react-native";

import { GesturePressable } from "~/components/gesture-pressable";
import { cn } from "~/lib/cn";
import {
  EMOJI_GAPS,
  setEmojiGap,
  useEmojiGap,
  useEmojiGapPicker,
} from "./emoji-gap";

/** For now: the emoji button's five gaps, over the composer's right end. */
export function EmojiGapPicker({ shown }: { shown: boolean }) {
  const gap = useEmojiGap();
  const picker = useEmojiGapPicker();
  if (!shown || !picker) return null;
  return (
    <View className="flex-row gap-1.5 self-end pb-2">
      {EMOJI_GAPS.map((each) => (
        <GesturePressable
          key={each}
          accessibilityRole="button"
          accessibilityLabel={`Emoji gap ${each}`}
          accessibilityState={{ selected: each === gap }}
          onPress={() => setEmojiGap(each)}
          className={cn(
            "h-8 w-10 items-center justify-center rounded-full",
            each === gap ? "bg-accent" : "bg-fill",
          )}
          pressedClassName="opacity-70"
        >
          <Text
            className={cn(
              "text-footnote font-semibold",
              each === gap ? "text-on-accent" : "text-foreground",
            )}
          >
            {each}
          </Text>
        </GesturePressable>
      ))}
    </View>
  );
}
