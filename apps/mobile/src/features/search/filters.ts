import type { MessageFilters } from "@decentralized-convex/messages";

export const labels = {
  from: "From",
  in: "In",
  is: "Is",
  has: "Has",
  date: "Date",
  mentions: "Mentions",
};

export type Operator = keyof typeof labels;
type Content = NonNullable<MessageFilters["has"]>[number];

interface Choice {
  label: string;
  detail?: string;
}

export type Filter = Choice &
  (
    | { op: "from" | "mentions"; value: string }
    | { op: "in"; value: string; account: string }
    | { op: "is"; value: NonNullable<MessageFilters["kind"]> }
    | { op: "has"; value: Content }
    | { op: "date"; value: string; since?: number; until?: number }
  );

export const dateModes = [
  "On",
  "Before",
  "After",
  "Between dates",
  "Between years",
] as const;
export type DateMode = (typeof dateModes)[number];

export const kinds = [
  { op: "is", value: "direct", label: "DM" },
  { op: "is", value: "group", label: "Group" },
  { op: "is", value: "channel", label: "Channel" },
] satisfies Filter[];
export const contents = [
  { op: "has", value: "image", label: "Image" },
  { op: "has", value: "video", label: "Video" },
  { op: "has", value: "file", label: "File" },
  { op: "has", value: "link", label: "Link" },
] satisfies Filter[];

export function filterKey(filter: Filter) {
  return filter.op === "has" ? filter.op + ":" + filter.value : filter.op;
}

export function addFilter(filters: Filter[], filter: Filter) {
  return [
    ...filters.filter((item) => filterKey(item) !== filterKey(filter)),
    filter,
  ];
}

/** Calendar boundaries in the phone's time zone. Midnight tomorrow can
 * be 23 or 25 hours away on a clock change. */
function period(value: string) {
  if (!/^\d{4}(-\d\d-\d\d)?$/.test(value)) return;
  const [year = 0, month = 1, day = 1] = value.split("-").map(Number);
  const start = new Date(year, month - 1, day);
  if (year < 1000 || start.getMonth() !== month - 1 || start.getDate() !== day)
    return;
  const whole = value.length === 4;
  const end = whole
    ? new Date(year + 1, 0, 1)
    : new Date(year, month - 1, day + 1);
  return {
    start: start.getTime(),
    end: end.getTime(),
    label: whole
      ? value
      : start.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
  };
}

/** A single date or year, a closed range, or a strict before / after. */
export function dateFilter(value: string) {
  const prefix = /^[<>]/.exec(value)?.[0];
  const [left = "", right, ...rest] = value.slice(prefix ? 1 : 0).split("..");
  const first = period(left);
  if (!first || rest.length || (prefix && right !== undefined)) return;
  const base = {
    op: "date" as const,
    value,
    since: undefined,
    until: undefined,
  };
  if (prefix === "<")
    return { ...base, label: "Before " + first.label, until: first.start };
  if (prefix === ">")
    return { ...base, label: "After " + first.label, since: first.end };
  return dateSpan(value, first, right);
}

function dateSpan(
  value: string,
  first: NonNullable<ReturnType<typeof period>>,
  right?: string,
) {
  const last = right === undefined ? first : period(right);
  if (!last || last.start < first.start) return;
  const label =
    last.label === first.label ? first.label : first.label + " – " + last.label;
  return {
    op: "date" as const,
    value,
    label,
    since: first.start,
    until: last.end,
  };
}

export function requestFilters(filters: Filter[], account: string) {
  function person(value: string) {
    return value === "me" ? account : value;
  }
  return filters.reduce<MessageFilters>((result, item) => {
    switch (item.op) {
      case "from":
        result.authorId = person(item.value);
        break;
      case "mentions":
        result.mentionId = person(item.value);
        break;
      case "is":
        result.kind = item.value;
        break;
      case "has":
        (result.has ??= []).push(item.value);
        break;
      case "date":
        result.since = item.since;
        result.until = item.until;
        break;
      case "in":
        break; // The conversation and account scope the request itself.
    }
    return result;
  }, {});
}

export interface Token {
  op: Operator;
  value: string;
  start: number;
  end: number;
}

/** Only explicit operators at word boundaries. Quoting keeps spaces
 * inside a name. Leave URLs, ordinary names and unknown operators alone. */
export function operators(input: string) {
  const tokens = new Array<Token>();
  const pattern =
    /(?<!\S)(from|mentions|in|is|has|date):(?:"([^"]*)"?|(\S*))/gi;
  for (const match of input.matchAll(pattern)) {
    const op = Object.keys(labels).find(
      (key): key is Operator => key === match[1]?.toLowerCase(),
    );
    if (op)
      tokens.push({
        op,
        value: match[2] ?? match[3] ?? "",
        start: match.index,
        end: match.index + match[0].length,
      });
  }
  return tokens;
}

/** A tap can arrive while the last keystroke is still being debounced.
 * Remove the operator as it is now, preserving any new keywords. */
export function without(input: string, token: Token) {
  const current = operators(input).find(
    (item) =>
      item.op === token.op &&
      (item.start === token.start || item.value === token.value),
  );
  if (!current) return input;
  return [input.slice(0, current.start).trim(), input.slice(current.end).trim()]
    .filter(Boolean)
    .join(" ");
}

export function resolve(token: Token, choices: Filter[]) {
  const needle = token.value.toLowerCase();
  const options = choices.filter((choice) => choice.op === token.op);
  if (token.op === "date") return { match: dateFilter(needle), options: [] };
  const matching = options.filter((choice) =>
    [choice.label, choice.value, choice.detail].some((s) =>
      s?.toLowerCase().includes(needle),
    ),
  );
  const exact = matching.filter(
    (choice) =>
      choice.value.toLowerCase() === needle ||
      choice.label.toLowerCase() === needle ||
      (choice.op === "in" && choice.label.toLowerCase() === "#" + needle),
  );
  const firstName = matching.filter(
    (choice) => choice.label.toLowerCase().split(" ")[0] === needle,
  );
  const matches = exact.length ? exact : firstName;
  let match = matches.length === 1 ? matches[0] : undefined;
  if (
    (token.op === "from" || token.op === "mentions") &&
    /^[^@\s]+@[^@\s]+$/.test(needle)
  ) {
    match ??= { op: token.op, label: needle, value: needle };
  }
  return { match, options: matching };
}

/** Resolve the whole field so a completed operator can narrow a picker
 * even when it comes later in the text, as in "in: from:Maya". */
export function resolveFilters(
  tokens: Token[],
  selected: Filter[],
  options: Filter[],
) {
  const typed = new Map<string, Token>();
  let filters = selected;
  let pending: { token: Token; choices: Filter[] } | undefined;
  for (const token of tokens) {
    const result = resolve(token, options);
    if (result.match) {
      filters = addFilter(filters, result.match);
      typed.set(filterKey(result.match), token);
    } else {
      pending ??= { token, choices: result.options };
    }
  }
  return { typed, filters, pending };
}
