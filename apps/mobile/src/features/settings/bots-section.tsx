import { useRouter } from "expo-router";
import { FieldGroup } from "@expo/ui";

import { NavigationRow } from "~/components/navigation-row";

/** Opens the bots you own (Settings › Bots). */
export function BotsSection() {
  const router = useRouter();
  return (
    <FieldGroup.Section>
      <NavigationRow
        icon={{ android: "smart_toy", ios: "cpu" }}
        label="Bots"
        onPress={() => router.push("/more/bots")}
      />
    </FieldGroup.Section>
  );
}
