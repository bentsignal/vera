import type { PickerItem, PickerSection } from "./emoji-catalog";

// The picker's grid as a list of lines: each section's title, then its
// items in rows, with every line's height fixed so the list can jump to a
// section without measuring.

/** A cell's size; rows fit as many as the width allows. */
export const CELL = 46;
export const HEADER_HEIGHT = 34;
/** The least space beside the rows. */
export const PADDING = 12;

/** A line of the grid: a section's title, or a row of its items. */
/** A line of the picker: a section's title, or a row of its emoji. */
export type Line =
  | {
      readonly kind: "header";
      readonly key: string;
      readonly section: string;
      readonly title: string;
    }
  | {
      readonly kind: "row";
      readonly key: string;
      readonly section: string;
      readonly items: readonly PickerItem[];
      /** Ends with the cell that adds a custom emoji (`addable`). */
      readonly adds: boolean;
    };

export function heightOf(line: Line) {
  return line.kind === "header" ? HEADER_HEIGHT : CELL;
}

/** How many cells fit across `width`, and the space beside them. */
export function gridOf(width: number) {
  const columns = Math.max(1, Math.floor((width - PADDING * 2) / CELL));
  return { columns, inset: Math.max(PADDING, (width - columns * CELL) / 2) };
}

/**
 * The sections as lines, `columns` items to a row, with where each line
 * and each section starts. An untitled section (a search's results) has
 * no title line.
 */
export function linesOf(sections: readonly PickerSection[], columns: number) {
  const lines = new Array<Line>();
  const offsets = new Array<number>();
  const starts = new Array<{ key: string; index: number; offset: number }>();
  let offset = 0;
  function add(line: Line) {
    lines.push(line);
    offsets.push(offset);
    offset += heightOf(line);
  }
  for (const section of sections) {
    starts.push({ index: lines.length, key: section.key, offset });
    if (section.title !== "") {
      add({
        key: section.key,
        kind: "header",
        section: section.key,
        title: section.title,
      });
    }
    const cells = section.items.length + (section.addable ? 1 : 0);
    for (let index = 0; index < cells; index += columns) {
      add({
        adds: section.addable === true && index + columns >= cells,
        items: section.items.slice(index, index + columns),
        key: `${section.key}-${String(index)}`,
        kind: "row",
        section: section.key,
      });
    }
  }
  return { lines, offsets, starts };
}

/** Where line `index` sits in the list, for `getItemLayout`. */
export function lineLayout(
  data: ArrayLike<Line> | null | undefined,
  index: number,
  offsets: readonly number[],
) {
  const line = data?.[index];
  return {
    index,
    length: line === undefined ? 0 : heightOf(line),
    offset: offsets[index] ?? 0,
  };
}

/**
 * The section bar's buttons: a section each, but one for each group, its
 * first section's; and which is current, the group's for a section in it.
 */
export function barOf(sections: readonly PickerSection[], current?: string) {
  const buttons = sections.filter(
    (section, index) =>
      section.group === undefined ||
      sections.findIndex((other) => other.group === section.group) === index,
  );
  const group = sections.find((section) => section.key === current)?.group;
  return {
    buttons,
    current:
      group === undefined
        ? current
        : buttons.find((button) => button.group === group)?.key,
  };
}
