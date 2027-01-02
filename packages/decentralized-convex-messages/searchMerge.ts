import { getDocumentSize } from "convex/values";

import type { Doc } from "./_generated/dataModel.js";
import type { QueryCtx } from "./_generated/server.js";
import type { MessageFilters } from "./searchShapes.ts";
import { SEARCH_PAGE_SIZE } from "./searchShapes.ts";
import { saysAll } from "./searchWords.ts";

type Row = Doc<"searchText">;
interface Stream {
  conversationId: string;
  since?: string;
  rows: Row[];
  next: number;
  done: boolean;
}

async function read(ctx: QueryCtx, stream: Stream, before?: string) {
  const rows = await ctx.db
    .query("searchText")
    .withIndex("by_conversation_sent", (q) => {
      const chat = q.eq("conversationId", stream.conversationId);
      const range =
        stream.since === undefined ? chat : chat.gte("position", stream.since);
      return before === undefined ? range : range.lt("position", before);
    })
    .order("desc")
    .take(stream.next);
  stream.done = rows.length < stream.next;
  stream.next = Math.min(stream.next * 2, 128);
  stream.rows = rows;
  return rows.reduce((sum, row) => sum + getDocumentSize(row), 0);
}

/** A max-heap of streams by their next row's time. */
class Heap {
  private readonly items: Stream[] = [];
  get size() {
    return this.items.length;
  }
  private newer(left: number, right: number) {
    return (
      (this.items[left]?.rows[0]?.position ?? "") >
      (this.items[right]?.rows[0]?.position ?? "")
    );
  }
  private swap(left: number, right: number) {
    const item = this.items[left];
    const other = this.items[right];
    if (item === undefined || other === undefined) return;
    this.items[left] = other;
    this.items[right] = item;
  }
  push(stream: Stream) {
    this.items.push(stream);
    let at = this.items.length - 1;
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (!this.newer(at, parent)) break;
      this.swap(at, parent);
      at = parent;
    }
  }
  pop() {
    const top = this.items[0];
    const last = this.items.pop();
    if (top === undefined || last === undefined || last === top) return top;
    this.items[0] = last;
    let at = 0;
    for (;;) {
      const left = at * 2 + 1;
      const right = left + 1;
      let newest = at;
      if (left < this.items.length && this.newer(left, newest)) newest = left;
      if (right < this.items.length && this.newer(right, newest))
        newest = right;
      if (newest === at) return top;
      this.swap(at, newest);
      at = newest;
    }
  }
}

async function advance(ctx: QueryCtx, heap: Heap, stream: Stream, row: Row) {
  const bytes =
    !stream.rows.length && !stream.done
      ? await read(ctx, stream, row.position)
      : 0;
  if (stream.rows.length) heap.push(stream);
  return bytes;
}
function exhausted(heap: Heap, stream: Stream) {
  return !heap.size && stream.done && !stream.rows.length;
}
function atLimit(hits: number, scanned: number, bytes: number) {
  return hits >= SEARCH_PAGE_SIZE || scanned >= 8000 || bytes >= 8_000_000;
}

function boundary(time: number) {
  return String(time).padStart(16, "0") + ":";
}

function matches(row: Row, filters: MessageFilters) {
  return (
    (filters.authorId === undefined || filters.authorId === row.authorId) &&
    (filters.mentionId === undefined ||
      row.mentions?.includes(filters.mentionId)) &&
    (!filters.has?.length ||
      filters.has.every((kind) => row.has?.includes(kind)))
  );
}

function bounds({ since, until }: MessageFilters, cursor?: string) {
  const start = since === undefined ? undefined : boundary(since);
  const end = until === undefined ? undefined : boundary(until);
  const before = end && (!cursor || end < cursor) ? end : cursor;
  if (start && before && start >= before) return;
  return { since: start, before };
}

async function startStreams(
  ctx: QueryCtx,
  conversationIds: string[],
  { since, before }: { since?: string; before?: string },
) {
  const streams = conversationIds.map(
    (conversationId): Stream => ({
      conversationId,
      since,
      rows: [],
      next: conversationIds.length === 1 ? 128 : 2,
      done: false,
    }),
  );
  const sizes = await Promise.all(
    streams.map((stream) => read(ctx, stream, before)),
  );
  const bytes = sizes.reduce((sum, n) => sum + n, 0);
  const heap = new Heap();
  for (const stream of streams) if (stream.rows.length) heap.push(stream);
  return { heap, bytes };
}

// Bound both document and byte reads. Leave room for the next refill,
// hydrating the hits and checking memberships. A sparse page can have zero
// matches and a cursor. The cursor is the last row *examined*, not fetched.
export async function readNewestFirst(
  ctx: QueryCtx,
  conversationIds: string[],
  words: string[],
  cursor: string | undefined,
  filters: MessageFilters,
) {
  const range = bounds(filters, cursor);
  if (!range) return { rows: [], next: null };
  const { heap, bytes: initialBytes } = await startStreams(
    ctx,
    conversationIds,
    range,
  );
  let bytes = initialBytes;
  const rows: Row[] = [];
  for (let scanned = 1; heap.size > 0; scanned++) {
    const stream = heap.pop();
    const row = stream?.rows.shift();
    if (!stream || !row) break;
    if (matches(row, filters) && saysAll(row.terms, words)) rows.push(row);
    if (atLimit(rows.length, scanned, bytes)) {
      const more = !exhausted(heap, stream);
      return { rows, next: more ? row.position : null };
    }
    bytes += await advance(ctx, heap, stream, row);
  }
  return { rows, next: null };
}
