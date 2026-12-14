import { useRef, useState } from "react";
import { Alert } from "react-native";
import { Stack, useRouter } from "expo-router";
import { Button, FieldGroup, Text } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { TextInput } from "~/components/text-input";
import { errorCode, useBotActions } from "~/features/bots/owned-bots";
import { TokenSection } from "~/features/bots/token-section";
import { dismissKeyboardOnScroll, linkButton } from "~/lib/ui-modifiers";

/** What to tell the owner when the server won't make the bot. */
function refusal(code: string | null) {
  switch (code ?? "") {
    case "BOT_USERNAME_SUFFIX":
      return [
        "Username Must End in “bot”",
        "For example, homebot or assistant_bot.",
      ];
    case "INVALID_USERNAME":
      return [
        "Invalid Username",
        "Use 3 to 32 lowercase letters, numbers, and underscores.",
      ];
    case "USERNAME_TAKEN":
      return ["Username Taken", "Choose another username."];
    case "BOT_LIMIT":
      return ["Too Many Bots", "You can have up to 5 bots."];
    case "INVALID_DISPLAY_NAME":
      return ["Invalid Name", "Use a name of 1 to 80 characters."];
    default:
      return ["Couldn't Create Bot", "Try again in a moment."];
  }
}

/**
 * Makes a bot: its username and name, then its token, shown this once to
 * copy into the bot's program.
 */
export default function NewBotScreen() {
  const router = useRouter();
  const { create } = useBotActions();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [creating, setCreating] = useState(false);
  const [made, setMade] = useState<{ address: string; token: string } | null>(
    null,
  );
  // A second tap while the server works must not make another bot.
  const submitted = useRef(false);

  function submit() {
    if (submitted.current) return;
    submitted.current = true;
    setCreating(true);
    // Waits for the server: only it can make the bot's token.
    create(username.trim().toLowerCase(), displayName.trim())
      .then(setMade)
      .catch((error: unknown) => {
        const [title, message] = refusal(errorCode(error));
        Alert.alert(title ?? "", message);
      })
      .finally(() => {
        submitted.current = false;
        setCreating(false);
      });
  }

  if (made !== null) {
    return (
      <>
        <Stack.Screen options={{ headerLargeTitleEnabled: false }} />
        <Stack.Title>New Bot</Stack.Title>
        <NativeHost style={{ flex: 1 }}>
          <FieldList>
            <FieldGroup.Section title="Address">
              <Text>{made.address}</Text>
            </FieldGroup.Section>
            <TokenSection token={made.token} />
            <FieldGroup.Section>
              <Button
                label="Done"
                variant="text"
                modifiers={linkButton}
                onPress={() => router.back()}
              />
            </FieldGroup.Section>
          </FieldList>
        </NativeHost>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerLargeTitleEnabled: false }} />
      <Stack.Title>New Bot</Stack.Title>
      <NativeHost style={{ flex: 1 }}>
        <FieldList modifiers={dismissKeyboardOnScroll}>
          <FieldGroup.Section title="Username">
            <TextInput
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={32}
              placeholder="homebot"
              onChangeText={setUsername}
            />
          </FieldGroup.Section>
          <FieldGroup.Section title="Display Name">
            <TextInput
              maxLength={80}
              placeholder="Home"
              onChangeText={setDisplayName}
            />
          </FieldGroup.Section>
          <FieldGroup.Section>
            <Button
              label={creating ? "Creating Bot…" : "Create Bot"}
              variant="text"
              modifiers={linkButton}
              disabled={
                username.trim().length === 0 || displayName.trim().length === 0
              }
              onPress={submit}
            />
          </FieldGroup.Section>
        </FieldList>
      </NativeHost>
    </>
  );
}
