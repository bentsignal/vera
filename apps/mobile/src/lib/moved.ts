/**
 * `order` with the item at `from` moved to `to`. A worklet, so a drag can
 * move things on the UI thread.
 */
export function moved<Item>(order: readonly Item[], from: number, to: number) {
  "worklet";
  const next = [...order];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}
