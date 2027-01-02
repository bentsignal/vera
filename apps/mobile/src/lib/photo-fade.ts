// Photos already shown since the app opened. They come back from the
// cache at once, where a fade only dims them for a moment.
const shown = new Set<string>();

/**
 * An `expo-image` photo's fade-in: the first time it loads, it fades in;
 * every time after, it shows at once.
 */
export function photoFade(uri: string) {
  return {
    onLoad: () => shown.add(uri),
    transition: shown.has(uri) ? 0 : 180,
  };
}
