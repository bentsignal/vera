import { Alert } from "react-native";

import type { PhotoCrop } from "~/features/messaging/crop-photo";
import { showActionSheet } from "~/components/action-sheet";
import { usePhotoChange } from "~/features/settings/use-photo-change";

/**
 * Changing a space's or channel's photo or banner: Take Photo, Choose
 * from Library, and Remove. The new one shows from the device right away
 * while it uploads to your home server's media.
 */
export function usePictureEditor({
  crop,
  noun,
  save,
  url,
}: {
  crop: PhotoCrop;
  /** "Photo" or "Banner", for Remove. */
  noun: string;
  /** Saves an uploaded picture's address, or with null, removes it. */
  save: (url: string | null) => Promise<unknown>;
  url: string | undefined;
}) {
  const photo = usePhotoChange({ avatarUrl: url ?? null, crop, save });
  const actions = [
    { label: "Take Photo", onPress: () => void photo.change("camera") },
    {
      label: "Choose from Library",
      onPress: () => void photo.change("library"),
    },
    ...(photo.avatarUrl === null
      ? []
      : [
          {
            destructive: true,
            label: `Remove ${noun}`,
            onPress: () => {
              photo.forget();
              void save(null).catch(() =>
                Alert.alert(
                  `Couldn't Remove ${noun}`,
                  "Try again in a moment.",
                ),
              );
            },
          },
        ]),
  ];
  return {
    edit: () => showActionSheet(actions),
    shown: photo.avatarUrl,
    uploading: photo.uploading,
  };
}
