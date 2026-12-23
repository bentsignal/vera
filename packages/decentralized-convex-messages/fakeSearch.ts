import type { fakeCtx } from "./fakeCtx.ts";

// Tests only: `fakeCtx` with a search index, matching as Convex does,
// loosely: any of the words, the last as a prefix, ignoring case. Results
// come newest first rather than by relevance.

type Row = Record<string, unknown>;

function valueAt(row: Row, path: string) {
  let value: unknown = row;
  for (const key of path.split(".")) {
    value =
      typeof value === "object" && value !== null
        ? Reflect.get(value, key)
        : undefined;
  }
  return value;
}

/** A search index's query, as a list of filters. */
function searchRange() {
  const filters: ((row: Row) => boolean)[] = [];
  const builder = {
    eq: (field: string, value: unknown) => {
      filters.push((row) => valueAt(row, field) === value);
      return builder;
    },
    search: (field: string, text: string) => {
      const words = text.toLowerCase().split(/\s+/).filter(Boolean);
      filters.push((row) => {
        const said = String(valueAt(row, field))
          .toLowerCase()
          .split(/[^\p{L}\p{N}]+/u);
        return words.some((word, index) =>
          said.some((each) =>
            index === words.length - 1 ? each.startsWith(word) : each === word,
          ),
        );
      });
      return builder;
    },
    filters,
  };
  return builder;
}

/** `fake`'s context, whose queries also take `withSearchIndex`. */
export function withSearch(fake: ReturnType<typeof fakeCtx>) {
  const { db } = fake.ctx;
  function query(table: string) {
    return {
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- The fake's tables are named freely.
      ...db.query(table as "messages"),
      withSearchIndex: (
        _index: string,
        build: (builder: ReturnType<typeof searchRange>) => unknown,
      ) => {
        const builder = searchRange();
        build(builder);
        const found = fake
          .rows(table)
          .filter((row) => builder.filters.every((filter) => filter(row)))
          .reverse();
        return {
          take: (most: number) => Promise.resolve(found.slice(0, most)),
        };
      },
    };
  }
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- A partial fake of the Convex database.
  return { ...fake.ctx, db: { ...db, query } } as unknown as typeof fake.ctx;
}
