import { useSyncExternalStore } from "react";
import { AppState } from "react-native";

function subscribe(onChange: () => void) {
  const subscription = AppState.addEventListener("change", onChange);
  return () => subscription.remove();
}

function isActive() {
  return AppState.currentState === "active";
}

/** Whether the app is in front (not in the background, the app switcher, or behind Control Center). */
export function useAppActive() {
  return useSyncExternalStore(subscribe, isActive);
}
