import { useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useKeyboardState } from "react-native-keyboard-controller";
import { MenuView } from "@expo/ui/community/menu";

import type { DateMode, Filter } from "./filters";
import type { FilterState } from "./use-search-filters";
import { ScreenList } from "~/components/screen-list";
import { SymbolIcon } from "~/components/symbol-icon";
import { contents, dateModes, filterKey, labels } from "./filters";
import { SearchDates } from "./search-dates";

function Pill({ text, active = false }: { text: string; active?: boolean }) {
  return (
    <View
      className={
        active
          ? "bg-accent h-8 flex-row items-center gap-1.5 rounded-full px-3"
          : "bg-fill h-8 flex-row items-center gap-1 rounded-full px-3"
      }
    >
      <Text
        numberOfLines={1}
        className={
          active
            ? "text-subhead text-on-accent max-w-64 font-medium"
            : "text-subhead text-foreground font-medium"
        }
      >
        {text}
      </Text>
      <SymbolIcon
        name={
          active
            ? { ios: "xmark", android: "close" }
            : { ios: "chevron.down", android: "keyboard_arrow_down" }
        }
        size={active ? 12 : 13}
        tintColorClassName={active ? "accent-on-accent" : "accent-muted"}
      />
    </View>
  );
}

function Choices({
  text,
  items,
  state,
}: {
  text: string;
  items: Filter[];
  state: FilterState;
}) {
  return (
    <MenuView
      actions={items.map((item) => ({
        title: item.label,
        id: item.value,
        state: state.filters.some(
          (other) =>
            filterKey(other) === filterKey(item) && other.value === item.value,
        )
          ? "on"
          : "off",
      }))}
      onPressAction={({ nativeEvent }) => {
        const item = items.find((i) => i.value === nativeEvent.event);
        if (item) {
          if (state.filters.some((f) => filterKey(f) === filterKey(item)))
            state.remove(item);
          else state.select(item);
        }
      }}
    >
      <Pill text={text} />
    </MenuView>
  );
}

/** At most nine chips: four content types and one per other operator. */
function ActiveFilters({
  filters,
  remove,
}: Pick<FilterState, "filters" | "remove">) {
  return filters.map((item) => (
    <Pressable
      key={filterKey(item)}
      accessibilityLabel={"Remove " + labels[item.op] + " " + item.label}
      accessibilityRole="button"
      onPress={() => remove(item)}
    >
      <Pill
        active
        text={
          item.op === "date" ? item.label : labels[item.op] + ": " + item.label
        }
      />
    </Pressable>
  ));
}

export function FilterBar({ state }: { state: FilterState }) {
  const row = useRef<ScrollView>(null);
  const [mode, setMode] = useState<DateMode>();
  const { filters, scoped, select } = state;
  const active = new Set(filters.map((item) => item.op));
  function trigger(op: "from" | "in" | "mentions") {
    if (active.has(op) || (scoped && op === "in")) return null;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={labels[op]}
        hitSlop={4}
        onPress={() => state.begin(op)}
      >
        <Pill text={labels[op]} />
      </Pressable>
    );
  }
  return (
    <>
      <ScrollView
        ref={row}
        onContentSizeChange={() =>
          row.current?.scrollTo({ x: 0, animated: false })
        }
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerClassName="items-center gap-2 px-4 py-2"
        style={{ flexGrow: 0 }}
      >
        <ActiveFilters filters={filters} remove={state.remove} />
        {trigger("from")}
        {trigger("in")}
        {!scoped &&
          !active.has("is") &&
          !active.has("in") &&
          state.availableKinds.length > 0 && (
            <Choices text="Is" items={state.availableKinds} state={state} />
          )}
        <Choices text="Has" items={contents} state={state} />
        {!active.has("date") && (
          <MenuView
            actions={dateModes.map((title) => ({ title }))}
            onPressAction={({ nativeEvent }) =>
              setMode(dateModes.find((value) => value === nativeEvent.event))
            }
          >
            <Pill text="Date" />
          </MenuView>
        )}
        {trigger("mentions")}
      </ScrollView>
      {mode && (
        <SearchDates
          mode={mode}
          close={() => setMode(undefined)}
          select={select}
        />
      )}
    </>
  );
}

export function FilterSuggestions({ state }: { state: FilterState }) {
  const { pending, loadMore } = state;
  // The native search field can already have focus when the list mounts.
  const height = useKeyboardState((keyboard) =>
    keyboard.isVisible ? keyboard.height : 0,
  );
  if (!pending) return null;
  return (
    <ScreenList
      data={pending.choices}
      keyboardDismissMode="none"
      ListFooterComponent={<View style={{ height }} />}
      keyboardShouldPersistTaps="always"
      ListHeaderComponent={
        <View className="flex-row items-center justify-between px-4 py-3">
          <Text className="text-foreground text-headline font-semibold">
            {labels[pending.token.op]}
          </Text>
          <View className="flex-row items-center gap-6">
            {height > 0 && (
              <Pressable
                accessibilityLabel="Hide keyboard"
                accessibilityRole="button"
                hitSlop={8}
                onPress={state.hideKeyboard}
              >
                <SymbolIcon
                  name={{
                    ios: "keyboard.chevron.compact.down",
                    android: "keyboard_hide",
                  }}
                  size={22}
                  tintColorClassName="accent-accent"
                />
              </Pressable>
            )}
            <Pressable onPress={state.cancel} hitSlop={8}>
              <Text className="text-accent text-body">Cancel</Text>
            </Pressable>
          </View>
        </View>
      }
      keyExtractor={(item) =>
        JSON.stringify([
          item.op,
          item.value,
          item.op === "in" ? item.account : null,
        ])
      }
      onEndReached={loadMore}
      ListEmptyComponent={
        state.isLoading ? null : (
          <Text className="text-body text-muted pt-12 text-center">
            {pending.token.op === "date"
              ? "YYYY-MM-DD or YYYY..YYYY"
              : "No results"}
          </Text>
        )
      }
      renderItem={({ item }) => (
        <Pressable
          onPress={() => state.select(item)}
          className="active:bg-fill px-4"
        >
          <View className="border-b-hairline border-separator gap-0.5 py-3">
            <Text className="text-body text-foreground">{item.label}</Text>
            {item.detail && (
              <Text numberOfLines={1} className="text-subhead text-muted">
                {item.detail}
              </Text>
            )}
          </View>
        </Pressable>
      )}
    />
  );
}
