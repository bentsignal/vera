import type {
  OpenCropperOptions,
  OpenCropperResult,
} from "@bsky.app/expo-image-crop-tool";
import type { ImagePickerAsset } from "expo-image-picker";
import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

// The crop screen a profile photo opens in on iOS once the picker
// closes. The picker's own editor makes expo-image-picker use the old
// UIImagePickerController, which loads the whole library before it
// appears (about five seconds); without it the system picker opens at
// once. Android keeps the picker's editor, so the module isn't linked
// there (`expo.autolinking` in package.json). It's loaded optionally: a
// build made before it was added crops camera photos in the picker and
// leaves library photos as they are.

interface CropToolModule {
  openCropperAsync: (options: OpenCropperOptions) => Promise<OpenCropperResult>;
}

const cropTool =
  Platform.OS === "ios"
    ? requireOptionalNativeModule<CropToolModule>("ExpoImageCropTool")
    : null;

/** Whether profile photos go through the crop screen after the picker. */
export const cropsAfterPicking = cropTool !== null;

/** Whether a profile photo from `source` crops in the picker's editor. */
export function cropsInPicker(source: "camera" | "library") {
  if (cropsAfterPicking) return false;
  return source === "camera" || Platform.OS === "android";
}

function cancelled(error: unknown) {
  return error instanceof Error && /cancel/i.test(error.message);
}

/**
 * The square part of the image at `uri` the person keeps, or nothing when
 * they cancel. Null without the crop screen.
 */
export async function cropSquare(
  uri: string,
  options: {
    /** Width over height; square unless given. */
    aspectRatio?: number;
    format: "jpeg" | "png";
    shape: "circle" | "rectangle";
  },
) {
  if (cropTool === null) return null;
  return cropTool
    .openCropperAsync({
      aspectRatio: options.aspectRatio ?? 1,
      compressImageQuality: options.format === "jpeg" ? 0.7 : 1,
      format: options.format,
      imageUri: uri,
      rotationControlEnabled: false,
      shape: options.shape,
    })
    .catch((error: unknown) => {
      if (cancelled(error)) return undefined;
      throw error;
    });
}

/**
 * How a photo is cropped: a circle (a profile photo), a square (a space's
 * or channel's), or twice as wide as tall (a banner).
 */
export type PhotoCrop = "circle" | "square" | "wide";

/** The width over height a crop keeps. */
export function cropAspect(crop: PhotoCrop) {
  return crop === "wide" ? 2 : 1;
}

/**
 * The part of `asset` the person keeps from the crop screen, as a JPEG,
 * or nothing when they cancel. Without the crop screen, `asset` itself.
 */
export async function cropPhoto(
  asset: ImagePickerAsset,
  crop: PhotoCrop = "circle",
) {
  const result = await cropSquare(asset.uri, {
    aspectRatio: cropAspect(crop),
    format: "jpeg",
    shape: crop === "circle" ? "circle" : "rectangle",
  });
  if (result === null) return asset;
  if (result === undefined) return undefined;
  return {
    ...asset,
    fileName: "photo.jpg",
    fileSize: result.size,
    height: result.height,
    mimeType: result.mimeType,
    uri: result.path,
    width: result.width,
  } satisfies ImagePickerAsset;
}
