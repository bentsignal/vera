import type { MutationCtx } from "./_generated/server.js";

// Tests only: just enough of Convex's database for the queries and writes
// the tests exercise, over in-memory rows.

type Row = Record<string, unknown> & { _creationTime: number; _id: string };
type Filter = (row: Row) => boolean;

const INDEXES: Record<string, Record<string, string[]>> = {
  assistants: { by_account: ["accountId"] },
  activitySightings: {
    by_account_key: ["accountId", "key", "seenAt"],
    by_account_seen: ["accountId", "seenAt"],
  },
  chatSequence: {
    by_conversation_deleted_seq: ["conversationId", "deleted", "seq"],
    by_conversation_sent: ["conversationId", "sentAt"],
    by_conversation_seq: ["conversationId", "seq"],
    by_message: ["messageId"],
  },
  conversationChanges: { by_conversation: ["conversationId"] },
  conversations: {
    by_conversation: ["conversationId"],
    by_space: ["spaceId"],
    by_space_position: ["spaceId", "position"],
  },
  inboxBumps: { by_conversation: ["conversationId"] },
  inboxEntries: {
    by_account_conversation: ["accountId", "conversationId"],
    by_account_pinned: ["accountId", "pinnedAt"],
    by_account_section_activity: ["accountId", "section", "activityAt"],
    by_account_space: ["accountId", "spaceId"],
    by_conversation: ["conversationId"],
  },
  linkPreviewCache: { by_url: ["url"] },
  linkPreviewWaits: { by_message: ["messageId"], by_url: ["url"] },
  memberEvents: { by_conversation_at: ["conversationId", "at"] },
  members: {
    by_account: ["accountId"],
    by_conversation_account: ["conversationId", "accountId"],
  },
  mentions: {
    by_account_conversation_sent: ["accountId", "conversationId", "sentAt"],
    by_account_sent: ["accountId", "sentAt"],
  },
  messages: {
    by_chat_sent: ["conversationId", "threadOnly", "sentAt"],
    by_conversation_sent: ["conversationId", "sentAt"],
    by_message: ["messageId"],
    by_quote_author_conversation_sent: [
      "quote.authorId",
      "conversationId",
      "sentAt",
    ],
    by_quote_author_sent: ["quote.authorId", "sentAt"],
    by_thread_sent: ["threadId", "sentAt"],
  },
  notificationSettings: { by_account: ["accountId"] },
  customEmoji: {
    by_emoji: ["emojiId"],
    by_owner_name: ["owner", "name"],
  },
  quickReactions: { by_account: ["accountId"] },
  pushBadges: { by_account: ["accountId"] },
  prefetchLimits: { by_account: ["accountId"] },
  pushTokens: { by_account: ["accountId"] },
  reactions: {
    by_author_conversation_reacted: [
      "messageAuthorId",
      "conversationId",
      "reactedAt",
    ],
    by_author_reacted: ["messageAuthorId", "reactedAt"],
    by_conversation_reacted: ["conversationId", "reactedAt"],
    by_message: ["messageId"],
    by_message_account: ["messageId", "accountId"],
  },
  sequencing: { by_key: ["key"] },
  readStates: {
    by_conversation_account: ["conversationId", "accountId"],
  },
  readers: {
    by_account_conversation: ["accountId", "conversationId"],
  },
  spaceInviteLinks: { by_code: ["code"], by_space: ["spaceId"] },
  spaceInvites: {
    by_account: ["accountId"],
    by_space_account: ["spaceId", "accountId"],
  },
  spaceRemovals: { by_space_account: ["spaceId", "accountId"] },
  spaceMembers: {
    by_account: ["accountId"],
    by_space_account: ["spaceId", "accountId"],
  },
  spaceRoles: {
    by_role: ["roleId"],
    by_space_position: ["spaceId", "position"],
  },
  spaces: { by_space: ["spaceId"] },
  threadMembers: {
    by_account_reply: ["accountId", "lastReplyAt"],
    by_thread_account: ["threadId", "accountId"],
  },
  threads: {
    by_conversation_reply: ["conversationId", "lastReplyAt"],
    by_thread: ["threadId"],
  },
  typing: {
    by_account_conversation: ["accountId", "conversationId"],
    by_conversation: ["conversationId", "typedAt"],
    by_conversation_thread_typed: ["conversationId", "threadId", "typedAt"],
  },
};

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
