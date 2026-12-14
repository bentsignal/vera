import Animated, { FadeIn } from "react-native-reanimated";
import { Stack, useRouter } from "expo-router";
import { Button, FieldGroup, Text } from "@expo/ui";

import { FieldList } from "~/components/field-list";
import { ListItem } from "~/components/list-item";
import { NativeHost } from "~/components/native-host";
import { SymbolIcon } from "~/components/symbol-icon";
import { useOwnedBots } from "~/features/bots/owned-bots";
import { secondaryTextStyle } from "~/lib/colors";
import { linkButton } from "~/lib/ui-modifiers";

/** The bots you own, each opening its settings, and a button for a new one. */
export default function BotsScreen() {
  const router = useRouter();
  const bots = useOwnedBots();
  return (
    <>
      <Stack.Screen options={{ headerLargeTitleEnabled: false }} />
      <Stack.Title>Bots</Stack.Title>
      {bots !== undefined && (
        <Animated.View entering={FadeIn.duration(220)} style={{ flex: 1 }}>
          <NativeHost style={{ flex: 1 }}>
            <FieldList>
              <FieldGroup.Section>
                {bots.map((bot) => (
                  <ListItem
                    key={bot.address}
                    leading={
                      <SymbolIcon
                        name={{ android: "smart_toy", ios: "cpu" }}
                        size={20}
                        tintColorClassName="accent-accent"
                      />
                    }
                    trailing={
                      <SymbolIcon
                        name={{
                          android: "chevron_right",
                          ios: "chevron.right",
                        }}
                        size={14}
                        weight="semibold"
                        tintColorClassName="accent-subtle"
                      />
                    }
                    supportingText={
                      <Text textStyle={secondaryTextStyle}>
                        {bot.hasToken
                          ? bot.address
                          : `${bot.address} · Token revoked`}
                      </Text>
                    }
                    onPress={() =>
                      router.push({
                        params: { bot: bot.address },
                        pathname: "/more/bot",
                      })
                    }
                  >
                    <Text>{bot.displayName}</Text>
                  </ListItem>
                ))}
                <Button
                  label="New Bot"
                  variant="text"
                  modifiers={linkButton}
                  onPress={() => router.push("/more/new-bot")}
                />
              </FieldGroup.Section>
            </FieldList>
          </NativeHost>
        </Animated.View>
      )}
    </>
  );
}
