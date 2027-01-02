import { useState } from "react";
import { Modal, Pressable, Text, TextInput, View } from "react-native";

import type { DateMode, Filter } from "./filters";
import { dateFilter } from "./filters";
import { SearchDatePicker } from "./search-date-picker";

function day(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function DateField({
  label,
  date,
  change,
}: {
  label: string;
  date: Date;
  change: (date: Date) => void;
}) {
  return (
    <View className="flex-row items-center justify-between py-2">
      <Text className="text-body text-foreground">{label}</Text>
      <SearchDatePicker date={date} change={change} />
    </View>
  );
}

function YearField({
  label,
  value,
  change,
}: {
  label: string;
  value: string;
  change: (text: string) => void;
}) {
  return (
    <View className="flex-row items-center justify-between py-2">
      <Text className="text-body text-foreground">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        selectTextOnFocus
        keyboardType="number-pad"
        maxLength={4}
        onChangeText={change}
        className="bg-fill text-body text-foreground w-24 rounded-lg py-2 text-center"
      />
    </View>
  );
}

function dateChoice({
  mode,
  start,
  end,
  from,
  to,
}: {
  mode: DateMode;
  start: Date;
  end: Date;
  from: string;
  to: string;
}) {
  if (mode === "Between years") return dateFilter(from + ".." + to);
  if (mode === "Between dates") return dateFilter(day(start) + ".." + day(end));
  const prefix = mode === "Before" ? "<" : mode === "After" ? ">" : "";
  return dateFilter(prefix + day(start));
}

export function SearchDates({
  mode,
  close,
  select,
}: {
  mode: DateMode;
  close: () => void;
  select: (item: Filter) => void;
}) {
  const [start, setStart] = useState(() => new Date());
  const [end, setEnd] = useState(() => new Date());
  const [from, setFrom] = useState(String(start.getFullYear() - 1));
  const [to, setTo] = useState(String(end.getFullYear()));
  const years = mode === "Between years";
  const range = mode === "Between dates";
  const choice = dateChoice({ mode, start, end, from, to });
  return (
    <Modal transparent animationType="fade" onRequestClose={close}>
      <View
        className={
          years
            ? "flex-1 items-center justify-center bg-black/30 px-6 pb-40"
            : "flex-1 items-center justify-center bg-black/30 px-6 pb-16"
        }
      >
        <Pressable
          accessibilityLabel="Close"
          className="absolute inset-0"
          onPress={close}
        />
        <View className="bg-background-elevated w-full max-w-sm rounded-3xl p-5">
          <Text className="text-headline text-foreground mb-2 font-semibold">
            {range || years ? mode : "Date"}
          </Text>
          {years ? (
            <>
              <YearField label="From" value={from} change={setFrom} />
              <YearField label="To" value={to} change={setTo} />
            </>
          ) : (
            <>
              <DateField
                label={range ? "From" : mode}
                date={start}
                change={setStart}
              />
              {range && <DateField label="To" date={end} change={setEnd} />}
            </>
          )}
          {!choice && (
            <Text className="text-footnote text-destructive mt-2">
              {years && Math.min(from.length, to.length) < 4
                ? "Enter four-digit years."
                : "End must be on or after start."}
            </Text>
          )}
          <View className="mt-4 flex-row items-center justify-end gap-6">
            <Pressable hitSlop={8} onPress={close}>
              <Text className="text-accent text-body">Cancel</Text>
            </Pressable>
            <Pressable
              disabled={!choice}
              onPress={() => {
                if (choice) select(choice);
                close();
              }}
              className="bg-accent rounded-full px-5 py-2 disabled:opacity-40"
            >
              <Text className="text-body text-on-accent font-semibold">
                Apply
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
