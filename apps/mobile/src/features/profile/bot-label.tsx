import { Text, View } from "react-native";

/**
 * "Bot" beside the name of an account a program runs: a bot someone made
 * (Settings › Bots) or Vera's own assistant. Its server says so in its
 * profile; the label claims nothing more, so any server's word is taken.
 */
export function BotLabel() {
  return (
    <View
      accessible
      accessibilityLabel="Bot"
      className="bg-fill rounded-full px-1.5 py-px"
    >
      <Text className="text-caption text-muted font-semibold">Bot</Text>
    </View>
  );
}
