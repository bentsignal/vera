import type { MutationCtx } from "./_generated/server.js";
import { INDEXES } from "./fakeIndexes.ts";

// Tests only: just enough of Convex's database for the queries and writes
// the tests exercise, over in-memory rows.

type Row = Record<string, unknown> & { _creationTime: number; _id: string };
type Filter = (row: Row) => boolean;

/** A row's field, or a nested one (`quote.authorId`). */
function valueAt(row: Record<string, unknown>, path: string) {
  let value: unknown = row;
  for (const key of path.split(".")) {
    value =
      typeof value === "object" && value !== null
        ? Reflect.get(value, key)
        : undefined;
  }
  return value;
}

/** Whether an index value is past a bound; a missing one never is. */
function inRange(
  value: unknown,
  bound: number | string,
  op: "gt" | "gte" | "lt" | "lte",
) {
  if (value === undefined) return op === "lt" || op === "lte";
  const order = compare(value, bound);
  if (op === "gt") return order > 0;
  if (op === "gte") return order >= 0;
  if (op === "lt") return order < 0;
  return order <= 0;
}

function compare(left: unknown, right: unknown) {
  // Convex orders a missing field before any value.
  if (left === undefined || right === undefined) {
    return (left === undefined ? 0 : 1) - (right === undefined ? 0 : 1);
  }
  if (typeof left === "number" && typeof right === "number") {
    return left - right;
  }
  return JSON.stringify(left).localeCompare(JSON.stringify(right));
}

/** Documents read, as Convex counts them: each one a query returns. */
interface ReadCount {
  documents: number;
}

function results(found: Row[], count: ReadCount) {
  function read(rows: Row[]) {
    count.documents += rows.length;
    return rows;
  }
  return {
    [Symbol.asyncIterator]: async function* () {
      for (const row of found) {
        count.documents += 1;
        yield row;
      }
      await Promise.resolve();
    },
    collect: () => Promise.resolve(read(found)),
    first: () => Promise.resolve(read(found.slice(0, 1))[0] ?? null),
    paginate: ({
      cursor,
      numItems,
    }: {
      cursor: string | null;
      numItems: number;
    }) => {
      const start = cursor === null ? 0 : Number(cursor);
      const page = read(found.slice(start, start + numItems));
      const end = start + page.length;
      return Promise.resolve({
        continueCursor: String(end),
        isDone: end >= found.length,
        page,
      });
    },
    order: (direction: "asc" | "desc") =>
      results(direction === "desc" ? [...found].reverse() : found, count),
    take: (most: number) => Promise.resolve(read(found.slice(0, most))),
    unique: () => {
      if (found.length > 1) throw new Error("Not unique");
      return Promise.resolve(read(found)[0] ?? null);
    },
  };
}

/** An index range, as a list of filters. */
function range() {
  const filters: Filter[] = [];
  const builder = {
    eq: (field: string, value: unknown) => {
      filters.push((row) => valueAt(row, field) === value);
      return builder;
    },
    gt: (field: string, value: number | string) => {
      filters.push((row) => inRange(valueAt(row, field), value, "gt"));
      return builder;
    },
    gte: (field: string, value: number | string) => {
      filters.push((row) => inRange(valueAt(row, field), value, "gte"));
      return builder;
    },
    lt: (field: string, value: number | string) => {
      filters.push((row) => inRange(valueAt(row, field), value, "lt"));
      return builder;
    },
    lte: (field: string, value: number | string) => {
      filters.push((row) => inRange(valueAt(row, field), value, "lte"));
      return builder;
    },
    filters,
  };
  return builder;
}

/**
 * A search index's filter: every word searched for starts a word of the
 * field (Convex ranks by relevance; tests only check what matches).
 */
function searchFilter() {
  const filters: Filter[] = [];
  function words(text: unknown) {
    return String(text)
      .toLowerCase()
      .split(/[^a-z0-9]+/u)
      .filter(Boolean);
  }
  const builder = {
    eq: (field: string, value: unknown) => {
      filters.push((row) => valueAt(row, field) === value);
      return builder;
    },
    search: (field: string, text: string) => {
      filters.push((row) =>
        words(text).every((word) =>
          words(valueAt(row, field)).some((have) => have.startsWith(word)),
        ),
      );
      return builder;
    },
    filters,
  };
  return builder;
}

/** A scheduler that notes each call rather than running it. */
function recorder(scheduled: { args: unknown; delay: number }[]) {
  return {
    runAfter: (delay: number, _fn: unknown, args: unknown) => {
      scheduled.push({ args, delay });
      return Promise.resolve();
    },
  };
}

/**
 * A fake context holding `tables`. It reads and writes like a mutation's,
 * so it also stands in for a query's. `rows` reads a table back.
 */
export function fakeCtx(tables: Record<string, Record<string, unknown>[]>) {
  let clock = 0;
  const rows: Record<string, Row[]> = {};
  // Every write after setup, as "<table> <insert|patch|delete>".
  const writes: string[] = [];
  const reads: ReadCount = { documents: 0 };
  const scheduled: { args: unknown; delay: number }[] = [];
  function insert(table: string, value: Record<string, unknown>) {
    const row = { _creationTime: (clock += 1), _id: `${table}:${clock}` };
    (rows[table] ??= []).push({ ...row, ...value });
    return row._id;
  }
  for (const [table, values] of Object.entries(tables)) {
    for (const value of values) insert(table, value);
  }

  function select(table: string, index: string, filters: Filter[]) {
    const fields = INDEXES[table]?.[index];
    if (fields === undefined) throw new Error(`No index ${table}.${index}`);
    return (rows[table] ?? [])
      .filter((row) => filters.every((filter) => filter(row)))
      .sort((left, right) => {
        for (const field of [...fields, "_creationTime"]) {
          const order = compare(valueAt(left, field), valueAt(right, field));
          if (order !== 0) return order;
        }
        return 0;
      });
  }

  /** Changes a row, or with null, deletes it. */
  function update(id: string, kind: string, change: (row: Row) => Row | null) {
    const table = id.slice(0, id.indexOf(":"));
    writes.push(`${table} ${kind}`);
    rows[table] = (rows[table] ?? []).flatMap((row) =>
      row._id === id ? (change(row) ?? []) : [row],
    );
    return Promise.resolve();
  }

  const ctx = {
    // Scheduled work (pushes, link previews) doesn't run in tests; it's
    // noted, so tests can see what would.
    scheduler: recorder(scheduled),
    db: {
      delete: (id: string) => update(id, "delete", () => null),
      normalizeId: (table: string, id: string) =>
        id.startsWith(table + ":") ? id : null,
      get: (id: string) => {
        const table = id.slice(0, id.indexOf(":"));
        return Promise.resolve(
          (rows[table] ?? []).find((row) => row._id === id) ?? null,
        );
      },
      patch: (id: string, value: Record<string, unknown>) =>
        update(id, "patch", (row) => ({ ...row, ...value })),
      replace: (id: string, value: Record<string, unknown>) =>
        update(id, "replace", (row) => ({
          ...value,
          _creationTime: row._creationTime,
          _id: id,
        })),
      insert: (table: string, value: Record<string, unknown>) => {
        writes.push(`${table} insert`);
        return Promise.resolve(insert(table, value));
      },
      query: (table: string) => ({
        // The whole table, in insertion order.
        paginate: (options: { cursor: string | null; numItems: number }) =>
          results([...(rows[table] ?? [])], reads).paginate(options),
        withIndex: (
          index: string,
          build: (builder: ReturnType<typeof range>) => unknown,
        ) => {
          const builder = range();
          build(builder);
          return results(select(table, index, builder.filters), reads);
        },
        withSearchIndex: (
          _index: string,
          build: (builder: ReturnType<typeof searchFilter>) => unknown,
        ) => {
          const builder = searchFilter();
          build(builder);
          return results(
            (rows[table] ?? []).filter((row) =>
              builder.filters.every((filter) => filter(row)),
            ),
            reads,
          );
        },
      }),
    },
  };
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- A partial fake of the Convex database.
  const fake = ctx as unknown as MutationCtx;
  return {
    ctx: fake,
    rows: (table: string) => rows[table] ?? [],
    /** The writes made since setup, as "<table> <insert|patch|delete>". */
    writes: () => [...writes],
    /** Deletes a row by its ID, as `ctx.db.delete` does. */
    deleteRow: (id: string) => ctx.db.delete(id),
    /** Patches a row by its ID, as `ctx.db.patch` does. */
    patchRow: (id: string, value: Record<string, unknown>) =>
      ctx.db.patch(id, value),
    /** Scheduled work, in order: each call's arguments and delay. */
    scheduled: () => [...scheduled],
    /** How many documents have been read since setup. */
    documentsRead: () => reads.documents,
  };
}
