/**
 * the five layouts of a step as functions: each takes the field and the parts to place, with the size each part has
 * when its scale is 1, and returns, for each part by its item name, where its centre stands and the scale `k` to
 * draw it at. a scene puts these in the pose of a step. all values are in stage units, the field's origin at its
 * bottom left
 */
export type Field = { w: number; h: number };
export type Part = { item: string; w: number; h: number };
export type Place = { x: number; y: number; k: number };
export type Layout = Record<string, Place>;

// the share of the field the placed parts fill on the longer side, which leaves the margin the camera asks for
export const FILL = 0.88;
// the share of the field's height the main record of a `source` layout takes at most
export const SOURCE_SHARE = 0.3;
// the space between parts, in the units of the parts at scale 1
const PART_GAP = 4;
// the space between rows of a table, in heights of its text
const ROW_GAP = 1.2;
// the space between graphs of a stack, in the units of the graphs at scale 1
const GRAPH_GAP = 6;

type Region = { x: number; y: number; w: number; h: number };

const whole = (f: Field): Region => ({ x: f.w / 2, y: f.h / 2, w: f.w, h: f.h });

/** parts one after another, left to right or top to bottom, as large as the region lets them be, centred in it */
function lineIn(region: Region, parts: Part[], down: boolean, gap: number): Layout {
  const along = (p: Part) => (down ? p.h : p.w);
  const across = (p: Part) => (down ? p.w : p.h);
  const total = parts.reduce((s, p) => s + along(p), 0) + gap * (parts.length - 1);
  const thick = Math.max(...parts.map(across));
  const room = down ? [region.w, region.h] : [region.h, region.w];
  const k = Math.min((room[0] * FILL) / thick, (room[1] * FILL) / total);
  const out: Layout = {};
  let at = down ? region.y + (k * total) / 2 : region.x - (k * total) / 2;
  for (const p of parts) {
    const size = k * along(p);
    const mid = down ? at - size / 2 : at + size / 2;
    out[p.item] = down ? { x: region.x, y: mid, k } : { x: mid, y: region.y, k };
    at = down ? at - size - k * gap : at + size + k * gap;
  }
  return out;
}

/** one main part on the whole field, as large as it will go; its labels stand close to it, placed by the engine */
export function soloOf(field: Field, main: Part): Layout {
  return lineIn(whole(field), [main], false, 0);
}

/** two parts side by side or one under the other, whichever lets them be larger */
export function pairOf(field: Field, a: Part, b: Part): Layout {
  const across = lineIn(whole(field), [a, b], false, PART_GAP);
  const down = lineIn(whole(field), [a, b], true, PART_GAP);
  return across[a.item].k >= down[a.item].k ? across : down;
}

/** the main record large on top, at most a share of the field tall; the parts it stands for in a row under it */
export function sourceOf(field: Field, record: Part, below: Part[]): Layout {
  const top = Math.min(field.h * SOURCE_SHARE, (field.w * record.h) / record.w);
  const head: Region = { x: field.w / 2, y: field.h - top / 2, w: field.w, h: top };
  const rest: Region = { x: field.w / 2, y: (field.h - top) / 2, w: field.w, h: field.h - top };
  return { ...lineIn(head, [record], false, 0), ...lineIn(rest, below, false, PART_GAP) };
}

/** the rows of a table one under the other on the whole field, the same scale for each; `text` is the height of a row's text at scale 1 */
export function rowsOf(field: Field, rows: Part[], text: number): Layout {
  return lineIn(whole(field), rows, true, text * ROW_GAP);
}

/** graphs one under the other that share their horizontal axis: each is as wide as the widest, so their axes line up */
export function stackOf(field: Field, graphs: Part[]): Layout {
  const width = Math.max(...graphs.map((g) => g.w));
  return lineIn(whole(field), graphs.map((g) => ({ ...g, w: width })), true, GRAPH_GAP);
}
