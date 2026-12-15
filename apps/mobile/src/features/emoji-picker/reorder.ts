// Where things go in a grid being reordered by dragging. Worklets, so the
// drag moves everything on the UI thread.

/** `order` with the item at `from` moved to `to`. */
export function moved<Item>(order: readonly Item[], from: number, to: number) {
  "worklet";
  const next = [...order];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

/** Where slot `index` sits in a grid `columns` wide of `cell`-sized cells. */
export function slotPosition(index: number, columns: number, cell: number) {
  "worklet";
  return {
    x: (index % columns) * cell,
    y: Math.floor(index / columns) * cell,
  };
}

/** The slot under a point, among `count` slots. */
export function slotAt(
  x: number,
  y: number,
  { columns, cell, count }: { columns: number; cell: number; count: number },
) {
  "worklet";
  const column = Math.min(columns - 1, Math.max(0, Math.floor(x / cell)));
  const row = Math.max(0, Math.floor(y / cell));
  return Math.min(count - 1, row * columns + column);
}
