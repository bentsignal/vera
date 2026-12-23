import { ActivityIndicator, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { SymbolIcon } from "~/components/symbol-icon";
import { cn } from "~/lib/cn";

/** The camera in a picture's corner that says tapping changes it. */
export function CameraBadge({ className }: { className?: string }) {
  return (
    <View
      className={cn(
        "bg-accent absolute size-7 items-center justify-center rounded-full border-2",
        className,
      )}
    >
      <SymbolIcon
        name={{ android: "photo_camera", ios: "camera.fill" }}
        size={13}
        tintColor="#ffffff"
      />
    </View>
  );
}

/** Dims a picture under a spinner while its new one uploads. */
export function UploadingCover({ radius }: { radius: number }) {
  return (
    <Animated.View
      entering={FadeIn.duration(220)}
      exiting={FadeOut.duration(220)}
      accessibilityLabel="Uploading photo"
      className="absolute inset-0 items-center justify-center bg-black/40"
      style={{ borderCurve: "continuous", borderRadius: radius }}
    >
      <ActivityIndicator color="#ffffff" />
    </Animated.View>
  );
}
