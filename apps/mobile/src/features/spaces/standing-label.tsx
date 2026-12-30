import { Text, View } from "react-native";

import type { Standing } from "./standing";

/** A member's role (or Owner) at their row's end, with its color. */
export function StandingLabel({ standing }: { standing: Standing }) {
  return (
    <>
      {standing.color !== undefined && (
        <View
          className="size-2 rounded-full"
          style={{ backgroundColor: standing.color }}
        />
      )}
      <Text className="text-subhead text-muted">{standing.label}</Text>
    </>
  );
}
