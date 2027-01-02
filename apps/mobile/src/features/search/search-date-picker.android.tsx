import { useState } from "react";
import { Pressable, Text } from "react-native";
import { DateTimePicker } from "@expo/ui/community/datetime-picker";

import type { SearchDatePickerProps } from "./search-date-picker";

export function SearchDatePicker({ date, change }: SearchDatePickerProps) {
  const [open, setOpen] = useState(false);
  // Material reports a calendar day as midnight UTC. Preserve the
  // selected day when converting back to local search boundaries.
  const value = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  function choose(next: Date) {
    setOpen(false);
    change(
      new Date(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate()),
    );
  }
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        className="bg-fill rounded-lg px-3 py-2"
      >
        <Text className="text-body text-accent">
          {date.toLocaleDateString(undefined, { dateStyle: "medium" })}
        </Text>
      </Pressable>
      {open && (
        <DateTimePicker
          mode="date"
          value={value}
          onDismiss={() => setOpen(false)}
          onValueChange={(_, next) => choose(next)}
        />
      )}
    </>
  );
}
