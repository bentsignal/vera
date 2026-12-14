import type { TextInputRef } from "@expo/ui";
import { useRef, useState } from "react";
import { Alert, Platform } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Stack, useLocalSearchParams } from "expo-router";
import { Button, FieldGroup, Row, Spacer, Text } from "@expo/ui";

import type { BotAccess, OwnedBot } from "~/features/bots/owned-bots";
import { FieldList } from "~/components/field-list";
import { NativeHost } from "~/components/native-host";
import { OptimisticChoice } from "~/components/optimistic-choice";
import { TextInput } from "~/components/text-input";
import {
  errorCode,
  useBotActions,
  useOwnedBot,
} from "~/features/bots/owned-bots";
import { TokenSection } from "~/features/bots/token-section";
import { useAccount } from "~/features/messaging/account";
import { KeywordsSection as AddressList } from "~/features/settings/keywords-section";
import { nativeColors } from "~/lib/colors";
import {
  destructive,
  editingList,
  fillRow,
  hideKeyboardOnScroll,
  linkButton,
} from "~/lib/ui-modifiers";

const ACCESS_CHOICES = [
  { label: "Only People I Allow", value: "allowed" },
  { label: "Anyone", value: "anyone" },
] satisfies { label: string; value: BotAccess }[];

/** `maya` or `maya@domain` as a full address on `self`'s server. */
function fullAddress(text: string, self: string) {
  const trimmed = text.trim().toLowerCase().replace(/^@/, "");
  return trimmed.includes("@")
    ? trimmed
    : `${trimmed}${self.slice(self.lastIndexOf("@"))}`;
}

/** Asks before `button` does what it says. */
function confirm(
  title: string,
  message: string,
  button: { onPress: () => void; style?: "destructive"; text: string },
) {
  Alert.alert(title, message, [{ style: "cancel", text: "Cancel" }, button]);
}

/**
 * The bot's token: a new one shown once, its status otherwise, and
 * buttons to replace or revoke it.
 */
function TokenSections({ bot }: { bot: OwnedBot }) {
  const actions = useBotActions();
  const [token, setToken] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);
  // A second tap while the server makes a token must not make another.
  const issuingRef = useRef(false);

  function issueToken() {
    if (issuingRef.current) return;
    issuingRef.current = true;
    setIssuing(true);
    // Waits for the server: only it can make the token.
    actions
      .newToken(bot.address)
      .then(setToken)
      .catch(() =>
        Alert.alert("Couldn't Make a Token", "Try again in a moment."),
      )
      .finally(() => {
        issuingRef.current = false;
        setIssuing(false);
      });
  }

  function revoke() {
    setToken(null);
    actions
      .revokeToken(bot.address)
      .catch(() =>
        Alert.alert("Couldn't Revoke Token", "Try again in a moment."),
      );
  }

  return (
    <>
      {token !== null && <TokenSection token={token} />}
      <FieldGroup.Section title={token === null ? "Token" : undefined}>
        {token === null && (
          <Row alignment="center" modifiers={fillRow}>
            <Text>Status</Text>
            <Spacer flexible />
            <Text textStyle={{ color: nativeColors.secondaryLabel }}>
              {bot.hasToken ? "Active" : "Revoked"}
            </Text>
          </Row>
        )}
        <Button
          label={issuing ? "Making Token…" : "New Token"}
          variant="text"
          modifiers={linkButton}
          onPress={() => {
            if (!bot.hasToken) issueToken();
            else
              confirm(
                "Make a New Token?",
                "The bot's current token stops working at once.",
                { onPress: issueToken, text: "New Token" },
              );
          }}
        />
        {bot.hasToken && (
          <Button
            label="Revoke Token"
            variant="text"
            modifiers={destructive}
            onPress={() =>
              confirm(
                "Revoke Token?",
                "The bot stops working until you make a new token.",
                { onPress: revoke, style: "destructive", text: "Revoke" },
              )
            }
          />
        )}
      </FieldGroup.Section>
    </>
  );
}

/** Who can message the bot: everyone it allows, or anyone. */
function AccessSection({ bot }: { bot: OwnedBot }) {
  const actions = useBotActions();
  return (
    <FieldGroup.Section>
      <OptimisticChoice<BotAccess>
        label="Who Can Message"
        value={bot.access}
        choices={ACCESS_CHOICES}
        onChange={(access) =>
          actions
            .setAccess(bot.address, access)
            .catch(() => Alert.alert("Couldn't Save", "Try again in a moment."))
        }
      />
    </FieldGroup.Section>
  );
}

function allowFailure(error: unknown) {
  const code = errorCode(error);
  if (code === "INVALID_ADDRESS") {
    Alert.alert(
      "Can't Allow That Address",
      "Bots can only talk to people on your server.",
    );
  } else if (code === "ALLOWED_LIMIT") {
    Alert.alert("Too Many People", "Remove someone to allow another.");
  } else {
    Alert.alert("Couldn't Allow It", "Try again in a moment.");
  }
}

/** The people the bot allows: a field to add one, and the list. */
function AllowedSections({ bot }: { bot: OwnedBot }) {
  const { address: self } = useAccount();
  const actions = useBotActions();
  const input = useRef<TextInputRef>(null);

  function add(text: string) {
    input.current?.clear();
    // iOS ends editing on return; the keyboard stays up for the next one.
    input.current?.focus();
    if (text.trim().length === 0) return;
    const accountId = fullAddress(text, self);
    if (accountId === self || bot.allowed.includes(accountId)) return;
    actions.allow(bot.address, accountId).catch(allowFailure);
  }

  return (
    <>
      <FieldGroup.Section title="Allowed">
        <TextInput
          ref={input}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Add Username"
          // Android's Done hides the keyboard before `add` runs; Go does
          // nothing of its own.
          returnKeyType={Platform.OS === "android" ? "go" : "done"}
          onSubmitEditing={add}
        />
      </FieldGroup.Section>
      <AddressList
        keywords={bot.allowed}
        onRemove={(removed) => {
          for (const accountId of removed) {
            actions
              .disallow(bot.address, accountId)
              .catch(() =>
                Alert.alert("Couldn't Remove It", "Try again in a moment."),
              );
          }
        }}
      />
    </>
  );
}

/**
 * One bot's settings: its address, its token (a new one shown once, or
 * revoked), who can message it, and the people it allows.
 */
export default function BotScreen() {
  const { bot: address } = useLocalSearchParams<{ bot: string }>();
  const bot = useOwnedBot(address);
  return (
    <>
      <Stack.Screen options={{ headerLargeTitleEnabled: false }} />
      <Stack.Title>{bot?.displayName ?? ""}</Stack.Title>
      {bot !== undefined && (
        <Animated.View entering={FadeIn.duration(220)} style={{ flex: 1 }}>
          <NativeHost style={{ flex: 1 }}>
            <FieldList modifiers={[...hideKeyboardOnScroll, ...editingList]}>
              <FieldGroup.Section title="Address">
                <Text>{bot.address}</Text>
              </FieldGroup.Section>
              <TokenSections bot={bot} />
              <AccessSection bot={bot} />
              <AllowedSections bot={bot} />
            </FieldList>
          </NativeHost>
        </Animated.View>
      )}
    </>
  );
}
