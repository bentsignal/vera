import type { RefObject } from "react";
import type { SearchBarCommands } from "react-native-screens";
import { useRef, useState } from "react";

import type { Filter, Operator, Token } from "./filters";
import type { Directory } from "./use-search";
import { useProfileState } from "~/features/messaging/profiles";
import { chatChoices, compatibleChoices } from "./filter-choices";
import {
  addFilter,
  contents,
  filterKey,
  kinds,
  operators,
  resolveFilters,
  without,
} from "./filters";
import { useSearchText } from "./use-search-query";

interface Within {
  account: string;
  members: readonly string[];
}

function peopleFor(tokens: Token[], source: Directory | Within) {
  const global = "spaces" in source;
  const people = tokens.some(
    (item) => item.op === "from" || item.op === "mentions",
  );
  const addresses = new Set(
    people
      ? global
        ? [
            ...source.people.keys(),
            ...source.spaces.flatMap((s) => s.members.map((m) => m.accountId)),
          ]
        : source.members
      : [],
  );
  for (const own of global ? source.mine : [source.account])
    addresses.delete(own);
  return [...addresses];
}

function chatOptions(
  tokens: Token[],
  selected: Filter[],
  source: Directory | Within,
) {
  if (!("spaces" in source)) return {};
  const needed =
    tokens.some((t) => ["from", "in", "is"].includes(t.op)) ||
    selected.some((f) => f.op === "from");
  return {
    chats: needed ? chatChoices(source) : undefined,
    hasMore: source.hasMore,
  };
}

function useChoices(
  tokens: Token[],
  source: Directory | Within,
  selected: Filter[],
) {
  const addresses = peopleFor(tokens, source);
  const { profileOf, isLoading } = useProfileState(addresses);
  const options = new Array<Filter>(...contents, ...kinds);
  const { chats, hasMore } = chatOptions(tokens, selected, source);
  if (chats && tokens.some((item) => item.op === "in"))
    for (const chat of chats.values()) options.push(chat.option);
  for (const op of new Set(tokens.map((token) => token.op))) {
    if (op !== "from" && op !== "mentions") continue;
    options.push({ op, label: "Me", value: "me" });
    for (const address of addresses)
      options.push({
        op,
        label: profileOf(address).displayName,
        value: address,
        detail: address,
      });
  }
  return {
    options,
    isLoading,
    chats,
    hasMore,
  };
}

export function useSearchFilters(
  bar: RefObject<SearchBarCommands | null>,
  source: Directory | Within,
) {
  const field = useSearchText();
  const latest = useRef("");
  const [selected, setSelected] = useState<Filter[]>([]);
  const tokens = operators(field.query);
  const { options, isLoading, chats, hasMore } = useChoices(
    tokens,
    source,
    selected,
  );
  const { typed, filters, pending } = resolveFilters(tokens, selected, options);
  if (pending && chats)
    pending.choices = compatibleChoices(pending.choices, filters, chats);
  const availableKinds =
    chats && !hasMore ? compatibleChoices(kinds, filters, chats) : kinds;
  function replace(text: string) {
    latest.current = text;
    bar.current?.setText(text);
    field.replace(text);
  }
  function begin(op: Operator) {
    const text = latest.current.trim();
    replace((text ? text + " " : "") + op + ":");
    bar.current?.focus();
  }
  function removeToken(token: Token) {
    replace(without(latest.current, token));
  }
  function select(item: Filter) {
    if (pending?.token.op === item.op) removeToken(pending.token);
    setSelected(addFilter(selected, item));
  }
  function remove(item: Filter) {
    const key = filterKey(item);
    const token = typed.get(key);
    if (token) removeToken(token);
    setSelected(selected.filter((prev) => filterKey(prev) !== key));
  }
  function onChangeText(text: string) {
    latest.current = text;
    field.onChangeText(text);
  }
  const text = tokens
    .reduceRight(
      (value, token) => value.slice(0, token.start) + value.slice(token.end),
      field.query,
    )
    .trim();
  return {
    filters,
    availableKinds,
    hideKeyboard: () => bar.current?.blur(),
    text,
    begin,
    select,
    remove,
    pending,
    onChangeText,
    isLoading,
    scoped: "members" in source,
    loadMore:
      "loadMore" in source && source.hasMore ? source.loadMore : undefined,
    cancel: () => {
      if (pending) removeToken(pending.token);
    },
  };
}
export type FilterState = ReturnType<typeof useSearchFilters>;
