import type { ReactNode } from "react";
import { Platform, StyleSheet, TextInput, View } from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, {
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";

import type { ComposerReport } from "./composer-height";
import type { ComposerProps } from "./composer-props";
import { GesturePressable } from "~/components/gesture-pressable";
import { SymbolIcon } from "~/components/symbol-icon";
import { useEmojiGap } from "~/features/dev/emoji-gap";
import { EmojiGapPicker } from "~/features/dev/emoji-gap-picker";
import { useSendProbe } from "~/features/dev/send-timing";
import { ComposerLayout } from "~/features/native-list/composer-layout";
import { cn } from "~/lib/cn";
import { PASTE_IMAGES_NATIVE_ID } from "~/lib/paste-images";
import { AttachMenu } from "./attach-menu";
import { useComposerCommit } from "./composer-commit";
import { reportedChanges, useDraft } from "./composer-draft";
import { useComposerInput } from "./composer-input";
import { composerSubmission } from "./composer-submission";
import { EmojiButton } from "./emoji-button";
import { Suggestions } from "./emoji-suggestions";
import { FieldEmoji } from "./field-emoji";
import { inFieldEmoji } from "./field-emoji-support";
import { GlassField, useFieldGlass } from "./field-glass";
import { CONTROL, SEND, useFieldText, withEmojiButton } from "./field-text";
import { FieldTop } from "./field-top";
import { canSendNow } from "./use-editing";
import { useEmojiEntry } from "./use-emoji-entry";

const StyledTextInput = withUniwind(TextInput);
/**
 * On iOS the controls sit this far from the screen's sides and, on phones
 * with a home indicator, its bottom, like Messages: low and inside the
 * rounded corners.
 */
const IOS_EDGE = 28;
/**
 * While typing on iOS the controls widen to this, a little, moving with the
 * keyboard so the change is barely noticed.
 */
const IOS_TYPING_EDGE = 16;
const ANDROID_EDGE = 12;
/** The bar's padding above and below the controls. */
const PADDING = 8;

/**
 * Space to leave below the composer bar for the home indicator or the
 * navigation bar. On iOS it tucks into the home indicator's inset, so the
 * field ends `IOS_EDGE` from the bottom.
 */
export function useComposerBottomInset() {
  const { bottom } = useSafeAreaInsets();
  if (Platform.OS !== "ios") return bottom;
  return bottom === 0 ? 0 : IOS_EDGE - PADDING;
}

/**
 * Always in the field's bottom right, where people look for it, and dimmed
 * until there's something to send.
 */
function SendButton({
  enabled,
  saves,
  onPress,
}: {
  enabled: boolean;
  /** It saves an edit rather than sending. */
  saves: boolean;
  onPress: () => void;
}) {
  return (
    <View
      collapsable={false}
      style={{ bottom: (CONTROL - SEND) / 2, position: "absolute", right: 4 }}
    >
      <GesturePressable
        accessibilityRole="button"
        accessibilityLabel={saves ? "Save" : "Send"}
        accessibilityState={{ disabled: !enabled }}
        disabled={!enabled}
        onPress={onPress}
        className={cn(
          "bg-accent items-center justify-center rounded-full",
          !enabled && "opacity-40",
        )}
        pressedClassName="opacity-80"
        style={{ height: SEND, width: SEND }}
      >
        <SymbolIcon
          name={
            saves
              ? { android: "check", ios: "checkmark" }
              : { android: "arrow_upward", ios: "arrow.up" }
          }
          size={15}
          weight="bold"
          tintColorClassName="accent-on-accent"
        />
      </GesturePressable>
    </View>
  );
}

/** The bar's sides, which widen a little while typing on iOS. */
function useSides() {
  const keyboard = useReanimatedKeyboardAnimation();
  return useAnimatedStyle(() => ({
    // eslint-disable-next-line vera/no-layout-animation -- Known: re-lays out the composer on each frame of the keyboard; to be fixed in its own PR.
    paddingHorizontal:
      Platform.OS === "ios"
        ? interpolate(
            keyboard.progress.value,
            [0, 1],
            [IOS_EDGE, IOS_TYPING_EDGE],
          )
        : ANDROID_EDGE,
  }));
}

/** What the composer can be asked to do. */
export interface ComposerHandle {
  /** Puts the cursor in the field, bringing the keyboard up. */
  focus: () => void;
}

/**
 * The bar the field and its "+" menu sit in, moving in from the sides a
 * little on iOS while the keyboard is up.
 */
function Bar({
  bottomInset,
  report: { bar, onHeight },
  above,
  children,
}: {
  bottomInset: number;
  /** Its height, for the list (see `useComposerHeight`). */
  report: Pick<ComposerReport, "bar" | "onHeight">;
  /** For now: the emoji gap picker, counted in the bar's height. */
  above: ReactNode;
  children: ReactNode;
}) {
  const sides = useSides();
  return (
    <Animated.View
      ref={bar}
      onLayout={(event) => onHeight(event.nativeEvent.layout.height)}
      className={cn(
        // No glass on Android: a solid bar, down through the navigation
        // bar, keeps messages from showing through behind the field or the
        // system buttons.
        Platform.OS === "android" && "bg-background border-separator",
      )}
      style={[
        {
          paddingBottom: PADDING + bottomInset,
          paddingTop: PADDING,
          ...(Platform.OS === "android" && {
            borderTopWidth: StyleSheet.hairlineWidth,
          }),
        },
        sides,
      ]}
    >
      {above}
      <View className="flex-row items-end gap-2">{children}</View>
    </Animated.View>
  );
}

/**
 * The message field with its "+" menu and the attachments picked or pasted
 * for the message, which upload only once it's sent. In a group or channel,
 * typing `@` lists the people in it, above the field, to mention. Unsent
 * text and its mentions are kept as a draft on this device (see
 * `drafts.ts`).
 */
export function Composer({
  ref,
  draftKey,
  staged,
  mentionable,
  onSend,
  onPick,
  onPaste,
  onRemoveStaged,
  onChangeText,
  report,
  bottomInset,
  replyingTo,
  onCancelReply,
  edit,
  emoji,
  placeholder = "Message",
}: ComposerProps) {
  const input = useComposerInput(ref, onPaste);
  const editing = edit?.editing;
  const { draft, clear, change, mention, pick, put, sent, saved } = useDraft(
    editing === undefined || edit === undefined ? draftKey : edit.editDraftKey,
    input,
    reportedChanges(onChangeText, editing !== undefined),
    { mentionable, offered: inFieldEmoji(emoji?.offered) },
  );
  const { glass, settle, focus } = useFieldGlass(report);
  const submission = useComposerCommit(
    report,
    clear,
    staged.map((file) => file.id),
  );
  const fieldText = useFieldText(draft);
  const gap = useEmojiGap();
  const entry = useEmojiEntry(draft, mention.cursor, emoji, { input, put });
  const canSend = canSendNow(draft, staged, editing);
  const saves = editing !== undefined;
  const hint = staged.length > 0 || saves ? "Add a message" : placeholder;
  const probe = useSendProbe(report, glass.field, input, { draft, hint });

  const send = composerSubmission(
    { canSend, edit, onSend },
    { draft, clear, sent, saved },
    report.sendCommit,
    { settle, staged, begin: probe.begin },
  );

  return (
    <View>
      <Suggestions people={mention.people} onMention={pick} entry={entry} />
      <ComposerLayout
        owner={report.sendCommit.owner}
        sequence={submission.sequence}
      >
        <Bar
          bottomInset={bottomInset}
          report={probe.report}
          above={<EmojiGapPicker shown={emoji !== undefined} />}
        >
          {/* An edit changes only the text. */}
          {editing === undefined && <AttachMenu onPick={onPick} />}
          <GlassField {...glass} minHeight={CONTROL}>
            <FieldTop
              draftKey={draftKey}
              edit={edit}
              replyingTo={replyingTo}
              onCancelReply={() => onCancelReply?.()}
              staged={staged}
              onRemoveStaged={onRemoveStaged}
              send={submission.sequence}
            />
            <View>
              <StyledTextInput
                ref={input}
                nativeID={PASTE_IMAGES_NATIVE_ID}
                {...focus}
                multiline
                value={draft}
                onChangeText={change}
                onSelectionChange={mention.onSelectionChange}
                placeholder={hint}
                accessibilityLabel="Message"
                // A message field never needs AutoFill suggestions.
                autoComplete="off"
                textContentType="none"
                className="text-body text-foreground pl-4"
                {...fieldText}
                style={withEmojiButton(
                  fieldText.style,
                  emoji !== undefined,
                  gap,
                )}
                placeholderTextColorClassName="accent-muted"
                cursorColorClassName="accent-accent"
              />
              <FieldEmoji emoji={emoji?.offered} />
            </View>
            {/* Beside the field's text, not over it: on Android the text
                field under a button took its taps. */}
            <EmojiButton shown={emoji !== undefined} onPress={entry.open} />
            <SendButton enabled={canSend} saves={saves} onPress={send} />
          </GlassField>
        </Bar>
      </ComposerLayout>
    </View>
  );
}
