import type { Doc, Id } from "./_generated/dataModel.js";
import type { QueryCtx } from "./_generated/server.js";

// Reading the word index (messageWords.ts) newest first across many
// conversations at once: each conversation's rows for one word start come
// in sent order, so they're merged, reading more from a conversation
// only as its rows come up. A word in few messages costs a read per
// conversation that finds nothing; a word in many reads little more than
// the messages shown.

type Row = Doc<"messageWords">;

/** Where a search left off: before this time, minus messages already read at it. */
export interface Position {
  readonly before: number;
  readonly read: readonly Id<"messages">[];
}

/** Rows each conversation reads first; more come as they're used. */
const FIRST_READ = 2;
/** The most rows a conversation reads at once. */
const MOST_READ = 128;

/** One conversation's rows for the word start, newest first, read as needed. */
interface Stream {
  readonly conversationId: string;
  rows: Row[];
  done: boolean;
  /** How many rows the next read asks for. */
  next: number;
  /**
   * The oldest time read so far (or where the search starts), and the
   * messages already read at it.
   */
  oldest: number | undefined;
  readAtOldest: Set<string>;
}

async function readMore(ctx: QueryCtx, word: string, stream: Stream) {
  const bound = stream.oldest;
  const skip = stream.readAtOldest;
  const rows = await ctx.db
    .query("messageWords")
    .withIndex("by_conversation_word_sent", (index) => {
      const range = index
        .eq("conversationId", stream.conversationId)
        .eq("word", word);
      return bound === undefined ? range : range.lte("sentAt", bound);
    })
    .order("desc")
    .take(stream.next + skip.size);
  stream.done = rows.length < stream.next + skip.size;
  stream.next = Math.min(stream.next * 2, MOST_READ);
  const fresh = rows.filter(
    (row) => !(row.sentAt === bound && skip.has(row.message)),
  );
  for (const row of fresh) {
    if (row.sentAt !== stream.oldest) {
      stream.oldest = row.sentAt;
      stream.readAtOldest = new Set();
    }
    stream.readAtOldest.add(row.message);
  }
  stream.rows.push(...fresh);
  if (fresh.length === 0 && !stream.done) await readMore(ctx, word, stream);
}

/** A max-heap of streams by their next row's time. */
class Heap {
  private readonly items: Stream[] = [];
  get size() {
    return this.items.length;
  }
  private newer(left: number, right: number) {
    return (
      (this.items[left]?.rows[0]?.sentAt ?? 0) >
      (this.items[right]?.rows[0]?.sentAt ?? 0)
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

/** The next `wanted` rows, newest first, reading more as streams run out. */
async function nextRows(
  ctx: QueryCtx,
  { heap, word }: { heap: Heap; word: string },
  wanted: number,
) {
  const batch: Row[] = [];
  while (batch.length < wanted) {
    const stream = heap.pop();
    if (stream === undefined) break;
    const row = stream.rows.shift();
    if (row !== undefined) batch.push(row);
    if (stream.rows.length === 0 && !stream.done) {
      await readMore(ctx, word, stream);
    }
    if (stream.rows.length > 0) heap.push(stream);
  }
  return batch;
}

/** Where a search stands after reading `batch`, from `position`. */
function after(position: Position | null, batch: readonly Row[]) {
  const last = batch.at(-1);
  if (last === undefined) return position;
  const read = position?.before === last.sentAt ? [...position.read] : [];
  for (const row of batch) {
    if (row.sentAt === last.sentAt) read.push(row.message);
  }
  return { before: last.sentAt, read };
}

/**
 * Reads the rows for `word` in `conversationIds`, newest first, from
 * `from` on, handing them to `take` a batch at a time until it says to
 * stop or every row is read. `take` answers how many rows it wants
 * next. Returns where it stopped, or null when every row has been read.
 */
export async function readNewestFirst(
  ctx: QueryCtx,
  {
    conversationIds,
    from,
    word,
  }: {
    conversationIds: readonly string[];
    from: Position | null;
    word: string;
  },
  take: (rows: readonly Row[]) => Promise<number | "stop">,
): Promise<Position | null> {
  const first = conversationIds.length === 1 ? MOST_READ : FIRST_READ;
  const streams = conversationIds.map(
    (conversationId): Stream => ({
      conversationId,
      done: false,
      next: first,
      oldest: from?.before,
      readAtOldest: new Set(from?.read),
      rows: [],
    }),
  );
  await Promise.all(streams.map((stream) => readMore(ctx, word, stream)));
  const heap = new Heap();
  for (const stream of streams) if (stream.rows.length > 0) heap.push(stream);
  let position = from;
  let wanted = await take([]);
  while (wanted !== "stop" && heap.size > 0) {
    const batch = await nextRows(ctx, { heap, word }, wanted);
    position = after(position, batch);
    wanted = await take(batch);
  }
  return heap.size === 0 ? null : position;
}
