import { fixedOf, heightOf, nameGap, widthOf } from "@/scenes/fractals/similarKit";
import { unitsOf } from "@/scenes/stage/frames";
import { numberOf } from "@/scenes/stage/items";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";

/**
 * the panel of live numbers of a step: rows one under another, each a head (a label of the page) and a value that follows the drawn picture through a link, as a
 * number or as a record with its calculation, such as 16/9 = 1,78. on a wide stage a head stands over its value; on a phone a number stands on the line of its head,
 * in a column of its own, and a record under its head
 */
type Follow = (read: Read<Items>) => number;
export type Row =
  | { head: string; kind: "number"; start: number; follow: Follow; digits?: number; whole?: boolean; unit?: string }
  | { head: string; kind: "record"; start: number; follow: Follow; tex: (value: number) => string; chars: number; rows?: number };

// the share of the room between two rows that a gap takes, in heights of a number, and the room above the first row in the same
const ROW_GAP = 0.9;
const TOP_GAP = 0.6;
// the gap between the head of a row and its value on a phone, in name gaps
const HEAD_GAPS = 2;
// the gap between a head and the value under it, in pixels
const LINE_GAP_PX = 14;
// the width of a glyph of a record in heights of its text
const RECORD_GLYPH = 0.5;
// the height of a row of a record in heights of its text
const RECORD_ROW = 1.2;

/** the names of the values of the rows, and the height of the panel they take, from the top of the box down */
export function rowsOf(s: Sheet, box: Box, rows: Row[], o: Base = {}): { values: string[]; used: number } {
  const [lab, num, main] = [heightOf(s, "label"), heightOf(s, "number"), heightOf(s, "main")];
  const heads = rows.map((row) => widthOf(s, s.book.word(row.head), "label"));
  const column = box.x0 + Math.max(...heads) + HEAD_GAPS * nameGap(s);
  // the room between a head and the value under it: the plates of the two keep a clear space
  const lineGap = unitsOf(s.narrow, LINE_GAP_PX);
  let y = box.y1 - TOP_GAP * num;
  const values: string[] = [];
  for (const row of rows) {
    const record = row.kind === "record";
    const recordHigh = (row.kind === "record" ? (row.rows ?? 1) : 1) * RECORD_ROW * main;
    // a wide stage, and the record of a phone, put the value under its head; a number on a phone stands on its head's line
    const under = !s.narrow || record;
    s.label(row.head, box.x0, y - lab / 2, { ...o, align: "left" });
    const high = record ? recordHigh : num;
    const valueY = under ? y - lab - lineGap - high / 2 : y - lab / 2;
    if (row.kind === "number") {
      const x = under ? box.x0 : column;
      // a number of fixed digits keeps its trailing zeros (6,00); the others are written as they are
      values.push(
        row.digits === undefined
          ? s.num(x, valueY, row.start, { ...o, align: "left", tone: "ink", whole: row.whole, unit: row.unit, solo: true })
          : s.own(`fixed${row.digits}`, numberOf(ROLE_TONES.ink, "left", fixedOf(row.digits)), { x, y: valueY, value: row.start }, { ...o, solo: true }),
      );
    } else {
      const x = box.x0 + (row.chars * RECORD_GLYPH * main) / 2;
      values.push(s.record(row.tex, row.start, row.follow, x, valueY, { chars: row.chars, rows: row.rows ?? 1 }, { ...o, solo: true }));
    }
    if (row.kind === "number") s.link(values[values.length - 1], "value", row.follow);
    y -= (under ? lab + lineGap + high : Math.max(lab, high)) + ROW_GAP * num;
  }
  return { values, used: box.y1 - y };
}
