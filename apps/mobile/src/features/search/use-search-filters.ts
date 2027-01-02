import type { RefObject } from "react";
import type { SearchBarCommands } from "react-native-screens";
import { useRef, useState } from "react";

import type { Filter, Operator, Token } from "./filters";
import type { Directory } from "./use-search";
import { useProfileState } from "~/features/messaging/profiles";
import {
  addFilter,
  contents,
  filterKey,
  kinds,
  operators,
  resolve,
  without,
} from "./filters";
import { useSearchText } from "./use-search-query";

function chats(directory: Directory) {
  const result = new Map<string, Filter>();
  for (const chat of directory.conversations) {
    result.set(chat.key, {
      op: "in",
      value: chat.id,
      account: chat.account,
      label: chat.title,
      detail: chat.spaceName ?? chat.account,
    });
  }
  for (const space of directory.spaces) {
    for (const channel of space.channels) {
      result.set(space.account + " " + channel.conversationId, {
        op: "in",
        account: space.account,
        value: channel.conversationId,
        label: "#" + channel.name,
        detail: space.name,
      });
    }
  }
  return [...result.values()];
}

interface Within {
  account: string;
  members: readonly string[];
}

function useChoices(tokens: Token[], source: Directory | Within) {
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
  const { profileOf, isLoading } = useProfileState([...addresses]);
  const options = new Array<Filter>(...contents, ...kinds);
  if (global && tokens.some((item) => item.op === "in"))
    options.push(...chats(source));
  for (const op of ["from", "mentions"] as const) {
    if (!tokens.some((token) => token.op === op)) continue;
    options.push({ op, label: "Me", value: "me" });
    for (const address of addresses)
      options.push({
        op,
        label: profileOf(address).displayName,
        value: address,
        detail: address,
      });
  }
  return { options, isLoading };
}

export function useSearchFilters(
  bar: RefObject<SearchBarCommands | null>,
  source: Directory | Within,
) {
  const field = useSearchText();
  const latest = useRef("");
  const [selected, setSelected] = useState<Filter[]>([]);
  const tokens = operators(field.query);
  const { options, isLoading } = useChoices(tokens, source);
  const typed = new Map<string, Token>();
  let filters = selected;
  let pending: { token: Token; choices: Filter[] } | undefined;
  for (const token of tokens) {
    const result = resolve(token, options);
    if (result.match) {
      filters = addFilter(filters, result.match);
      typed.set(filterKey(result.match), token);
    } else {
      pending = { token, choices: result.options };
      break;
    }
  }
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
