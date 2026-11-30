import type { EventEmitter } from "expo";
import { Alert } from "react-native";
import { requireOptionalNativeModule } from "expo";
import { deleteAsync } from "expo-file-system/legacy";
import { MAX_VIDEO_SECONDS } from "@vera/backend/upload-limits";

import type { StagedFile } from "./attachments";
import { posterFor, problemWith, TOO_LONG } from "./attachments";

// Photos and videos picked from the library show in the composer the
// moment the picker closes, while the phone copies them over (downloading
// them from iCloud or the cloud first when it has to), with progress and a
// way to cancel (`modules/media-tools`, LibraryPicker). A video turns out
// too long only once it's here, since the app has no access to the photo
// library to read its length sooner. Builds without the module use the
// picker in attachments.ts, which shows nothing until everything is here.

/** Something picked that's still on its way. */
export interface IncomingItem {
  readonly id: string;
  readonly kind: "image" | "video";
  readonly name: string;
  /** From 0 to 1, or null when the phone can't say. */
  readonly progress: number | null;
}

interface PickedFile {
  readonly durationMs?: number;
  readonly height?: number;
  readonly mimeType: string;
  readonly size: number;
  readonly uri: string;
  readonly width?: number;
}

// A `Record`, not an interface, so it fits `EventEmitter`'s events map.
type PickEvents = Record<
  "onPickFailed" | "onPickProgress" | "onPickReady",
  (event: {
    file?: PickedFile;
    fraction?: number;
    id: string;
    message?: string;
  }) => void
>;

type PickerModule = InstanceType<typeof EventEmitter<PickEvents>> & {
  cancelPickAsync?: (id: string) => Promise<void>;
  pickLibraryAsync?: (
    limit: number,
  ) => Promise<Omit<IncomingItem, "progress">[] | null>;
};

const picker = requireOptionalNativeModule<PickerModule>("VeraMediaTools");

interface Handlers {
  /** An item's progress changed (null: the phone can't say). */
  readonly onProgress: (id: string, progress: number | null) => void;
  /** An item arrived, ready to stage; or null when it can't be sent. */
  readonly onSettled: (id: string, file: StagedFile | null) => void;
}

/** A video longer than the app sends, allowing for rounding. */
function tooLong({ durationMs = 0 }: PickedFile) {
  return durationMs > MAX_VIDEO_SECONDS * 1000 + 500;
}

async function staged(item: Omit<IncomingItem, "progress">, file: PickedFile) {
  const video = item.kind === "video";
  return {
    durationMs: file.durationMs,
    height: file.height,
    id: item.id,
    kind: item.kind,
    mimeType: file.mimeType,
    name: item.name.includes(".")
      ? item.name
      : `${item.name}.${file.uri.split(".").pop() ?? (video ? "mov" : "jpg")}`,
    poster: video ? await posterFor(file.uri) : undefined,
    size: file.size,
    uri: file.uri,
    width: file.width,
  } satisfies StagedFile;
}

/** Why a picked item can't be sent, said once for the whole pick. */
function turnAway(problem: { message: string; title: string }) {
  Alert.alert(problem.title, problem.message);
}

async function settle(
  item: Omit<IncomingItem, "progress">,
  file: PickedFile,
  onSettled: Handlers["onSettled"],
) {
  if (item.kind === "video" && tooLong(file)) {
    void deleteAsync(file.uri, { idempotent: true }).catch(() => undefined);
    turnAway(TOO_LONG);
    onSettled(item.id, null);
    return;
  }
  const ready = await staged(item, file);
  const problem = problemWith(ready);
  if (problem !== undefined) turnAway(problem);
  onSettled(item.id, problem === undefined ? ready : null);
}

type PickEvent = Parameters<PickEvents["onPickReady"]>[0];

/**
 * Opens the photo library picker and returns what was picked as soon as
 * it closes, still on its way, with `cancel` to stop one; `handlers` hear
 * as each moves along and arrives. Null when this build or phone can't,
 * to use the other picker.
 */
export async function pickIncoming(limit: number, handlers: Handlers) {
  const pick = picker?.pickLibraryAsync;
  if (picker === null || pick === undefined) return null;
  const module = picker;
  // Listening before the picker answers: a photo already on the phone can
  // be ready before its answer arrives, so events wait for it.
  const early = new Array<{ event: PickEvent; name: keyof PickEvents }>();
  const waiting = new Map<string, Omit<IncomingItem, "progress">>();
  let answered = false;
  const subscriptions = new Array<{ remove: () => void }>();
  function stopListening() {
    for (const subscription of subscriptions) subscription.remove();
  }
  function settled(id: string) {
    waiting.delete(id);
    if (waiting.size === 0) stopListening();
  }
  function handle(name: keyof PickEvents, event: PickEvent) {
    if (!answered) {
      early.push({ event, name });
      return;
    }
    const item = waiting.get(event.id);
    if (item === undefined) return;
    if (name === "onPickProgress") {
      const fraction = event.fraction ?? -1;
      handlers.onProgress(item.id, fraction < 0 ? null : fraction);
    } else if (name === "onPickReady" && event.file !== undefined) {
      settled(item.id);
      void settle(item, event.file, handlers.onSettled);
    } else if (name === "onPickFailed") {
      settled(item.id);
      turnAway({
        message: "Try picking it again.",
        title: "Couldn't Add That",
      });
      handlers.onSettled(item.id, null);
    }
  }
  for (const name of [
    "onPickProgress",
    "onPickReady",
    "onPickFailed",
  ] as const) {
    subscriptions.push(
      module.addListener(name, (event) => handle(name, event)),
    );
  }
  const items = await pick.call(module, limit).catch(() => null);
  if (items === null || items.length === 0) {
    stopListening();
    return items === null ? null : { cancel: () => undefined, items: [] };
  }
  for (const item of items) waiting.set(item.id, item);
  answered = true;
  for (const { event, name } of early.splice(0)) handle(name, event);
  return {
    /** Stops an item on its way, and forgets it. */
    cancel: (id: string) => {
      if (!waiting.has(id)) return;
      settled(id);
      void module.cancelPickAsync?.(id).catch(() => undefined);
    },
    items: items.map(
      (item) => ({ ...item, progress: null }) satisfies IncomingItem,
    ),
  };
}
