import type { ComponentType, ReactNode, Ref } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { Platform } from "react-native";
import { requireNativeView, requireOptionalNativeModule } from "expo";

import type {
  ComposerHost,
  MessageListViewMethods,
  MessageListViewProps,
  NativeSupport,
} from "./contract";

export * from "./contract";

// The native message list (see src/contract.ts and
// .plans/native-message-list.md). The module is `MessageList` on both
// platforms; its view is `MessageListView`.

const module = requireOptionalNativeModule<{
  support: NativeSupport;
  setUploadProgress?: (id: string, fraction: number) => Promise<void>;
  endUpload?: (id: string, sent: boolean) => Promise<void>;
}>("MessageList");

/**
 * How far a sending item has come, from 0 to 1, for its corner pie, by its
 * upload ID (a media item's `id`, a file's `uploadId`). Older binaries
 * pulse instead and ignore this.
 */
export function reportUploadProgress(id: string, fraction: number) {
  void module?.setUploadProgress?.(id, fraction).catch(() => undefined);
}

/** A sending item's upload ended: its pie fills and goes, or just goes. */
export function reportUploadEnd(id: string, sent: boolean) {
  void module?.endUpload?.(id, sent).catch(() => undefined);
}

/**
 * What the installed binary can draw, or null without the module (tests).
 * Updates reach every binary on the same runtime version, including ones
 * built before a compatible native change, so check this before using
 * anything newer than version 1.
 */
export const nativeSupport =
  Platform.OS === "web" ? null : (module?.support ?? null);

/** The view's props in React: the contract's, a ref, and a style. */
type ViewProps = MessageListViewProps & {
  ref?: Ref<MessageListViewMethods>;
  style?: StyleProp<ViewStyle>;
  /** Custom rows drawn by React (`MessageListRow`), on `customRows` binaries. */
  children?: ReactNode;
};

/** The native list view, once `nativeSupport` says it's there. */
export const MessageListView =
  nativeSupport === null ? null : requireNativeView<ViewProps>("MessageList");

export type MessageListViewComponent = ComponentType<ViewProps>;

/**
 * A custom row's React content, as a child of `MessageListView`
 * (`CustomRow` in the contract), or null when the binary can't host one.
 */
export const MessageListRow =
  nativeSupport?.features?.includes("customRows") === true
    ? requireNativeView<{
        rowId: string;
        style?: StyleProp<ViewStyle>;
        children?: ReactNode;
      }>("MessageList", "MessageListRow")
    : null;

/**
 * Draws a message field's custom emoji as images (`fieldEmoji`), or null
 * when the binary can't, and the field shows their `:name:`.
 */
export const MessageListFieldEmoji =
  nativeSupport?.features?.includes("fieldEmoji") === true
    ? requireNativeView<{
        /** The field's `nativeID`. */
        field: string;
        /** Each custom emoji's character in the field, and its image. */
        emoji: readonly { character: string; url: string }[];
        style?: StyleProp<ViewStyle>;
      }>("MessageList", "MessageListFieldEmoji")
    : null;

/** Transparent bar host. Never request this named view from an older binary. */
export const MessageListComposer =
  nativeSupport?.features?.includes("composerLayout") === true
    ? requireNativeView<
        ComposerHost & {
          style?: StyleProp<ViewStyle>;
          children?: ReactNode;
          collapsable?: boolean;
          accessible?: boolean;
        }
      >("MessageList", "MessageListComposer")
    : null;
