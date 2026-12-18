import { ACT_RANGE } from "@/scenes/fractals/similarActs";
import { copyOf, dustOf, sieveOf, snowOf } from "@/scenes/fractals/similarBItems";
import { PER_LEVEL, fitFigure, heightOf, kochOf, modelFit, modelNote, nameGap, traceOf, widthOf } from "@/scenes/fractals/similarKit";
import { rowsOf } from "@/scenes/fractals/similarPanel";
import type { Row } from "@/scenes/fractals/similarPanel";
import { frameBox } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { propsOf } from "@/scenes/stage/parts";
import { plainTo } from "@/scenes/stage/plain";
import { toNumbers, toStage } from "@/scenes/stage/planeAxes";
import type { Plane, PlaneSpec } from "@/scenes/stage/planeAxes";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import {
  COPIES,
  FERN_DEPTH,
  KOCH_HEIGHT,
  KOCH_MOST,
  circlePoints,
  coastLens,
  coastOf,
  dustLength,
  dustPieces,
  fernOf,
  kochLength,
  kochPoints,
  sieveArea,
  SNOWFLAKE_LIMIT,
  snowflakeArea,
  snowflakePerimeter,
  snowflakeRadius,
} from "@/systems/similar";

/**
 * steps 11 to 20 of the page on self-similarity (endless, part, four, term, snow, sieve, dust, nature, back, next): the Koch curve as the limit of its rule and its four
 * copies, the name of the property, the snowflake, the Sierpinski triangle and the Cantor dust with their copies, the fern that is alike only for a few scales, the coast and the
 * curve side by side, and the three figures that length and area do not tell apart. the acts are named like their steps (`similarActs.ts`)
 */

type Where = { wide: Frame; narrow: Frame };
const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);
const pick = <T>(s: Sheet, both: { wide: T; narrow: T }): T => (s.narrow ? both.narrow : both.wide);
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
/** the whole step the level is nearest to */
const whole = (level: number): number => Math.round(level);

// the weights of the lines: the curve, a copy, a frame
const KOCH_WEIGHT = 1;
const COPY_WEIGHT = 2;
const FRAME_WEIGHT = 2;
// the room round the curve that the frame of step 11 keeps, in stage units
const FRAME_PAD = 1;
// the height of the box of a Koch curve over its width: a little over the height of the curve, so a window on a third of it keeps its tooth
const CURVE_ASPECT = 0.36;
// the share of a frame that it leaves beyond a figure on each side
const MARGIN = 0.04;

const KOCH_ITEM = kochOf(ROLE_TONES.one, KOCH_WEIGHT);
const KOCH_ALL = kochPoints(KOCH_MOST);
const QUARTER = (KOCH_ALL.length - 1) / COPIES.koch.copies;
const quarter = (k: number): Point[] => KOCH_ALL.slice(k * QUARTER, (k + 1) * QUARTER + 1);
// the tones of the four copies: each is told apart by its number as well
const COPY_TONES = ["one", "two", "sky", "ink"] as const;
const LEVEL_6 = KOCH_MOST * PER_LEVEL;

// --- step 11, endless ---

// where the curve stands, as on step 10 on a wide stage; on a phone it is narrower, so the height of the frame stands at its side
const CURVE_AT = { wide: { x0: 4, x1: 68, y: 13 }, narrow: { x0: 23, x1: 91, y: 66 } };
// the numbers and the bars of the length beside the curve (under it on a phone)
const NUMBERS_AREA: Where = { wide: [78, 98, 6, 94], narrow: [4, 50, 44, 99] };
const BARS_AREA: Where = { wide: [78, 98, 6, 94], narrow: [54, 96, 44, 99] };
// the share of the room of the bars that the tallest bar takes, the rest being the arrow that goes on over it, and the share of its room that a bar takes
const BAR_SHARE = 0.7;
const BAR_WIDTH_SHARE = 0.7;

function endless(s: Sheet): string[] {
  const { x0, x1, y } = pick(s, CURVE_AT);
  const curve = s.use("koch_curve", KOCH_ITEM, { x0, y0: y, x1, lv: LEVEL_6 });
  const scale = x1 - x0;
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), nameGap(s)];
  // the frame that the curve never leaves, with its width under it and its height at its side
  const [fx0, fy0, fx1, fy1] = [x0 - FRAME_PAD, y - FRAME_PAD, x1 + FRAME_PAD, y + KOCH_HEIGHT * scale + FRAME_PAD];
  s.frame(fx0, fy0, fx1, fy1, { tone: "muted" });
  s.num((fx0 + fx1) / 2, fy0 - gap - num / 2, 1, { whole: true, tone: "ink" });
  s.label("koch.name", (fx0 + fx1) / 2, fy1 + gap + lab / 2, { align: "center", tone: "ink" });
  // the length is endless: the sign stands where the number stood, and the bars of the length by step go on over the top
  const row: Row = { head: "panel.length", kind: "record", start: 0, follow: () => 0, tex: () => "\\infty", chars: 2 };
  const { used } = rowsOf(s, boxOf(s, NUMBERS_AREA), [row]);
  const panel = boxOf(s, BARS_AREA);
  const room: Box = s.narrow ? { ...panel, y0: panel.y0 + num + gap } : { ...panel, y0: panel.y0 + num + gap, y1: panel.y1 - used - gap };
  const count = KOCH_MOST + 1;
  const pitch = (room.x1 - room.x0) / count;
  const unit = ((room.y1 - room.y0) * BAR_SHARE) / kochLength(KOCH_MOST);
  const bars = Array.from({ length: count }, (_, k) => {
    const x = room.x0 + pitch * (k + 0.5);
    const bar = s.bar(x, room.y0, kochLength(k) * unit, pitch * BAR_WIDTH_SHARE, { tone: "one" });
    // the numbers of the steps stand under every second bar, so they never touch where the bars are close
    if (k % 2 === 0) s.num(x, room.y0 - num / 2 - gap, k, { whole: true, tone: "muted" });
    return bar;
  });
  const lastX = room.x0 + pitch * (count - 0.5);
  s.arrow(lastX, room.y0 + kochLength(KOCH_MOST) * unit + gap, lastX, room.y1, { tone: "muted" });
  return [curve, ...bars];
}

// --- step 12, part: a third of the curve laid over the whole ---

const PART_AREA: Where = { wide: [4, 96, 12, 88], narrow: [4, 96, 8, 72] };
const PART_ASPECT = 0.32;
// the frame is a third of the curve wide, then the whole of it, then a third of the enlarged part again: each press enlarges the part by 3 more
const PART_WIDTHS = [1 / 3, 1, 1 / 3];
const partWidth = (v: number): number => {
  const k = Math.max(0, Math.min(PART_WIDTHS.length - 2, Math.floor(v)));
  return PART_WIDTHS[k] + (PART_WIDTHS[k + 1] - PART_WIDTHS[k]) * clamp01(v - k);
};
/** the box the curve of step 12 takes on a stage, which the page needs to tell which third a pointer is on */
export const partBox = (narrow: boolean): Box => fitFigure(frameBox(narrow, narrow ? PART_AREA.narrow : PART_AREA.wide), PART_ASPECT);
/** which third of the curve a stage point is on: 0 is the left one, 1 the right one */
export const thirdAt = (x: number, narrow: boolean): 0 | 1 => {
  const box = partBox(narrow);
  return x < (box.x0 + box.x1) / 2 ? 0 : 1;
};
const PART_COPIES = [copyOf(KOCH_ALL, false, ROLE_TONES.two, COPY_WEIGHT + 1), copyOf(KOCH_ALL, true, ROLE_TONES.two, COPY_WEIGHT + 1)];
const SIDES: (0 | 1)[] = [0, 1];

function part(s: Sheet): string[] {
  const box = fitFigure(boxOf(s, PART_AREA), PART_ASPECT);
  const width = box.x1 - box.x0;
  const curve = s.use("koch_curve", KOCH_ITEM, { x0: box.x0, y0: box.y0, x1: box.x1, lv: LEVEL_6 });
  // the frame of each third at the width the presses have made it: a third of the curve, the whole of it, a third again
  const frameAt = (side: 0 | 1, v: number): { x0: number; y0: number; x1: number; y1: number } => {
    const w = partWidth(v) * width;
    const m = MARGIN * w;
    const [x0, x1] = side === 0 ? [box.x0 - m, box.x0 + w + m] : [box.x1 - w - m, box.x1 + m];
    return { x0, x1, y0: box.y0 - m, y1: box.y0 + KOCH_HEIGHT * w + m };
  };
  // the copy of a third, seen through a window that narrows by 3 with each press and keeps the end of the curve its third stands at, so the copy lies over the whole; from the
  // second press it is the third of the third, so what the neighbouring third spills into the window is not drawn
  const copyAt = (side: 0 | 1, v: number): Record<string, number> => {
    const vw = 3 ** -v;
    return { vx: side === 0 ? vw / 2 : 1 - vw / 2, vy: (vw * PART_ASPECT) / 2, vw, lvl: Math.max(1, v) };
  };
  const start = ACT_RANGE.part.start;
  const frames = SIDES.map((side) => {
    const at = frameAt(side, start);
    return s.frame(at.x0, at.y0, at.x1, at.y1, { tone: "two", weight: FRAME_WEIGHT, off: true });
  });
  const copies = SIDES.map((side) => s.own(`copy${side}`, PART_COPIES[side], { ...propsOf(box), ...copyAt(side, start) }, { off: true }));
  // the presses set how big the frame is and how much the copy is enlarged; the switch sets which third has them
  s.act("part", (v) => Object.fromEntries(SIDES.flatMap((side) => [[frames[side], frameAt(side, v)], [copies[side], copyAt(side, v)]])));
  const shown = (side: 0 | 1, v: number): number => (side === 0 ? 1 - clamp01(v) : clamp01(v));
  s.act("partAt", (v) => Object.fromEntries(SIDES.flatMap((side) => [[frames[side], { alpha: shown(side, v) }], [copies[side], { alpha: shown(side, v) }]])));
  return [curve, ...copies];
}

// --- step 13, four: the four copies, told apart by number ---

const FOUR_AREA: Where = { wide: [14, 86, 6, 62], narrow: [4, 96, 4, 52] };
const SMALL_AREA: Where = { wide: [14, 36, 76, 94], narrow: [28, 72, 66, 78] };
// the place of the number of each copy in the unit of the width of the curve: over the tooth of the first and of the last, at the side of the slanted two
const NUMBER_AT: Point[] = [[1 / 6, 0], [0.3, 0.22], [0.7, 0.22], [5 / 6, 0]];
const COPY_ITEMS = COPY_TONES.map((tone, k) => traceOf(quarter(k), ROLE_TONES[tone], COPY_WEIGHT));

function four(s: Sheet): string[] {
  const box = fitFigure(boxOf(s, FOUR_AREA), CURVE_ASPECT);
  const width = box.x1 - box.x0;
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), nameGap(s)];
  const parts = COPY_ITEMS.map((item, k) => s.own(`copy_${COPY_TONES[k]}`, item, { ...propsOf(box), vx: 0.5, vy: CURVE_ASPECT / 2, vw: 1 }));
  NUMBER_AT.forEach(([u, v], k) => {
    const end = k === 0 || k === NUMBER_AT.length - 1;
    const up = end ? KOCH_HEIGHT / COPIES.koch.ratio + (num / 2 + gap) / width : v;
    s.num(box.x0 + u * width, box.y0 + up * width, k + 1, { whole: true, tone: COPY_TONES[k] });
  });
  // the whole curve, small, under the four, and what the four are
  const small = fitFigure(boxOf(s, SMALL_AREA), CURVE_ASPECT);
  s.own("koch_small", KOCH_ITEM, { x0: small.x0, y0: small.y0, x1: small.x1, lv: LEVEL_6 });
  const note = widthOf(s, s.book.word("koch.copies"), "label");
  if (s.narrow) s.caption("koch.copies", (small.x0 + small.x1) / 2, small.y0 - gap - lab / 2, 2, { tone: "ink" });
  else s.caption("koch.copies", small.x1 + gap + note / 2, (small.y0 + small.y1) / 2, 1, { tone: "ink" });
  return parts;
}

// --- step 14, term: the whole, a third and a ninth, each the same picture ---

// the curve with its three frames, and the three equal pictures of what the frames hold: beside it on a wide stage, under it on a phone
const TERM_CURVE: Where = { wide: [5, 62, 22, 84], narrow: [8, 92, 12, 50] };
const TERM_PICTURES: Where[] = [
  { wide: [70, 98, 8, 32], narrow: [3, 34, 64, 86] },
  { wide: [70, 98, 36, 60], narrow: [35, 66, 64, 86] },
  { wide: [70, 98, 64, 88], narrow: [67, 98, 64, 86] },
];
// the three frames: the whole curve, its left third, and the right third of that: where each starts, in widths of the curve, and how wide it is
const TERM_FRAMES: { from: number; width: number }[] = [
  { from: 0, width: 1 },
  { from: 0, width: 1 / 3 },
  { from: (COPIES.koch.copies - 2) / (COPIES.koch.ratio ** 2), width: 1 / COPIES.koch.ratio ** 2 },
];
// what each frame holds is the curve itself, the first copy of it, and the last copy of that: each is the shape of the whole, so the three pictures are one picture
const TERM_PARTS = [KOCH_ALL, quarter(0), quarter(0).slice(((COPIES.koch.copies - 1) * QUARTER) / COPIES.koch.copies)];
const TERM_TRACES = TERM_PARTS.map((points) => traceOf(points, ROLE_TONES.two, COPY_WEIGHT));
// the frame of a part is as high as the curve is in its width, with the same room round it, so what each frame holds has one shape
const TERM_SHAPE = (KOCH_HEIGHT + 2 * MARGIN) / (1 + 2 * MARGIN);

function term(s: Sheet): string[] {
  const box = fitFigure(boxOf(s, TERM_CURVE), CURVE_ASPECT);
  const width = box.x1 - box.x0;
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const curve = s.use("koch_curve", KOCH_ITEM, { x0: box.x0, y0: box.y0, x1: box.x1, lv: LEVEL_6 });
  TERM_FRAMES.forEach(({ from, width: w }) => {
    const [side, m] = [w * width, MARGIN * w * width];
    s.frame(box.x0 + from * width - m, box.y0 - m, box.x0 + from * width + side + m, box.y0 + KOCH_HEIGHT * side + m, { tone: "two", weight: FRAME_WEIGHT });
  });
  const placed = TERM_PICTURES.map((where) => fitFigure(boxOf(s, where), TERM_SHAPE));
  const pictures = TERM_FRAMES.map(({ from, width: w }, k) => {
    const at = placed[k];
    s.frame(at.x0, at.y0, at.x1, at.y1, { tone: "muted" });
    return s.own(`term_picture${k}`, TERM_TRACES[k], { ...propsOf(at), vx: from + w / 2, vy: (w * KOCH_HEIGHT) / 2, vw: w * (1 + 2 * MARGIN) });
  });
  s.label("fractal.name", (box.x0 + box.x1) / 2, box.y0 + (KOCH_HEIGHT + MARGIN) * width + 2 * gap + lab / 2, { align: "center", tone: "ink" });
  s.label("similar.name", (Math.min(...placed.map((p) => p.x0)) + Math.max(...placed.map((p) => p.x1))) / 2, Math.max(...placed.map((p) => p.y1)) + gap + lab / 2, { align: "center", tone: "ink" });
  return [curve, ...pictures];
}

// --- step 15, snow: an endless boundary round a finite area ---

const SNOW_AREA: Where = { wide: [4, 48, 6, 94], narrow: [4, 96, 2, 52] };
const SNOW_PANEL: Where = { wide: [54, 98, 8, 92], narrow: [4, 96, 54, 99] };
const SNOW_RING = traceOf(circlePoints(), ROLE_TONES.muted, 1);
const SNOW_ITEM = snowOf(ROLE_TONES.one, 1.5);
// the width of the record of the area and its limit in glyphs: 1,55 → 1,6
const AREA_CHARS = 8;

function snow(s: Sheet): string[] {
  const box = fitFigure(boxOf(s, SNOW_AREA), 1);
  const radius = snowflakeRadius();
  s.own("snow_ring", SNOW_RING, { ...propsOf(box), vx: 0.5, vy: 0.5, vw: 1 });
  const flake = s.own("snowflake", SNOW_ITEM, { cx: (box.x0 + box.x1) / 2, cy: (box.y0 + box.y1) / 2, w: (box.x1 - box.x0) / (2 * radius), lv: ACT_RANGE.snow.start * PER_LEVEL });
  s.act("snow", (v) => ({ [flake]: { lv: v * PER_LEVEL } }));
  const level = (read: Read<Items>): number => whole(read.value(flake, "lv") / PER_LEVEL);
  // the area reads with its limit beside it: 1,33 → 1,6
  const areaTex = (area: number): string => `${plainTo(area, 2)}\\to ${plainTo(SNOWFLAKE_LIMIT, 1)}`;
  const rows: Row[] = [
    { head: "panel.step", kind: "number", start: ACT_RANGE.snow.start, follow: level, whole: true },
    { head: "perimeter.name", kind: "number", start: snowflakePerimeter(ACT_RANGE.snow.start), follow: (read) => snowflakePerimeter(level(read)), digits: 2 },
    { head: "panel.area", kind: "record", start: snowflakeArea(ACT_RANGE.snow.start), follow: (read) => snowflakeArea(level(read)), tex: areaTex, chars: AREA_CHARS },
  ];
  rowsOf(s, boxOf(s, SNOW_PANEL), rows);
  return [flake];
}

// --- step 16, sieve: three copies, each half as big ---

const SIEVE_AREA: Where = { wide: [4, 50, 8, 92], narrow: [14, 86, 1, 53] };
const SIEVE_PANEL: Where = { wide: [56, 98, 8, 60], narrow: [4, 96, 55, 81] };
const SIEVE_NOTE: Where = { wide: [56, 98, 66, 90], narrow: [4, 96, 83, 99] };
const SIEVE_ITEM = sieveOf(ROLE_TONES.one);
// the three corner triangles of the starting one, as one line that goes round each in turn, by the corners and the middles of the sides
const ROOT3_2 = Math.sqrt(3) / 2;
const SIEVE_CORNERS = traceOf(
  [[0, 0], [0.5, 0], [0.25, ROOT3_2 / 2], [0, 0], [0.5, 0], [1, 0], [0.75, ROOT3_2 / 2], [0.5, 0], [0.25, ROOT3_2 / 2], [0.75, ROOT3_2 / 2], [0.5, ROOT3_2], [0.25, ROOT3_2 / 2]],
  ROLE_TONES.two,
  COPY_WEIGHT,
);
// the middles of the three corner triangles: a third of the way up each
const SIEVE_CENTRES: Point[] = [[0.25, ROOT3_2 / 6], [0.75, ROOT3_2 / 6], [0.5, (2 * ROOT3_2) / 3]];

/** the approved text of a count of copies, in two lines at the top of the room of its area, centred */
function copiesNote(s: Sheet, id: string, area: Where): void {
  const box = boxOf(s, area);
  s.caption(id, (box.x0 + box.x1) / 2, box.y1 - heightOf(s, "label") / 2, 2, { tone: "ink" });
}

function sieve(s: Sheet): string[] {
  const box = fitFigure(boxOf(s, SIEVE_AREA), ROOT3_2);
  const width = box.x1 - box.x0;
  const cut = s.own("sieve", SIEVE_ITEM, { x0: box.x0, y0: box.y0, x1: box.x1, lv: ACT_RANGE.sieve.start * PER_LEVEL });
  const corners = s.own("sieve_corners", SIEVE_CORNERS, { ...propsOf(box), vx: 0.5, vy: ROOT3_2 / 2, vw: 1 });
  SIEVE_CENTRES.forEach(([u, v], k) => s.num(box.x0 + u * width, box.y0 + v * width, k + 1, { whole: true, tone: "two" }));
  s.act("sieve", (v) => ({ [cut]: { lv: v * PER_LEVEL } }));
  const level = (read: Read<Items>): number => whole(read.value(cut, "lv") / PER_LEVEL);
  const rows: Row[] = [
    { head: "panel.step", kind: "number", start: ACT_RANGE.sieve.start, follow: level, whole: true },
    { head: "panel.area", kind: "number", start: sieveArea(ACT_RANGE.sieve.start), follow: (read) => sieveArea(level(read)), digits: 2 },
  ];
  rowsOf(s, boxOf(s, SIEVE_PANEL), rows);
  copiesNote(s, "sieve.copies", SIEVE_NOTE);
  return [cut, corners];
}

// --- step 17, dust: two copies, each a third as big ---

const DUST_AREA: Where = { wide: [4, 66, 12, 72], narrow: [6, 94, 4, 38] };
const DUST_PANEL: Where = { wide: [72, 98, 8, 60], narrow: [4, 96, 43, 81] };
const DUST_NOTE: Where = { wide: [72, 98, 66, 90], narrow: [4, 96, 83, 99] };
const DUST_ITEM = dustOf(ROLE_TONES.one, 3);
// the rows under the segment: one for each step of the rule
const DUST_ROWS = ACT_RANGE.dust.max;

function dust(s: Sheet): string[] {
  const box = boxOf(s, DUST_AREA);
  const pieces = s.own("dust", DUST_ITEM, { x0: box.x0, y0: box.y1, x1: box.x1, gap: (box.y1 - box.y0) / DUST_ROWS, lv: ACT_RANGE.dust.start * PER_LEVEL });
  s.act("dust", (v) => ({ [pieces]: { lv: v * PER_LEVEL } }));
  const level = (read: Read<Items>): number => whole(read.value(pieces, "lv") / PER_LEVEL);
  const rows: Row[] = [
    { head: "panel.step", kind: "number", start: ACT_RANGE.dust.start, follow: level, whole: true },
    { head: "panel.parts", kind: "number", start: dustPieces(ACT_RANGE.dust.start), follow: (read) => dustPieces(level(read)), whole: true },
    { head: "panel.total", kind: "number", start: dustLength(ACT_RANGE.dust.start), follow: (read) => dustLength(level(read)), digits: 2 },
  ];
  rowsOf(s, boxOf(s, DUST_PANEL), rows);
  copiesNote(s, "dust.copies", DUST_NOTE);
  return [pieces];
}

// --- step 18, nature: the same picture for three scales, and then it is over ---

const NATURE_FRAMES: Where[] = [
  { wide: [3, 33, 6, 76], narrow: [3, 34, 8, 60] },
  { wide: [35, 65, 6, 76], narrow: [35, 66, 8, 60] },
  { wide: [67, 97, 6, 76], narrow: [67, 98, 8, 60] },
];
const NATURE_NOTE: Where = { wide: [3, 97, 80, 96], narrow: [3, 97, 66, 90] };
const NATURE_INSET = 1;
const FERN_DEPTHS = [FERN_DEPTH, FERN_DEPTH - 1, FERN_DEPTH - 2];
const FERN_ITEMS = FERN_DEPTHS.map((depth) => traceOf(fernOf(depth).pts, ROLE_TONES.one, KOCH_WEIGHT));

function nature(s: Sheet): string[] {
  const pictures = NATURE_FRAMES.map((where, k) => {
    const frame = boxOf(s, where);
    s.frame(frame.x0, frame.y0, frame.x1, frame.y1, { tone: "muted" });
    const fern = fernOf(FERN_DEPTHS[k]);
    const placed = fitFigure({ x0: frame.x0 + NATURE_INSET, y0: frame.y0 + NATURE_INSET, x1: frame.x1 - NATURE_INSET, y1: frame.y1 - NATURE_INSET }, fern.aspect);
    return s.own(`fern${k}`, FERN_ITEMS[k], { ...propsOf(placed), vx: 0.5, vy: fern.aspect / 2, vw: 1 });
  });
  const note = boxOf(s, NATURE_NOTE);
  s.caption("nature.note", (note.x0 + note.x1) / 2, note.y1 - heightOf(s, "label") / 2, s.narrow ? 2 : 1, { tone: "ink" });
  return pictures;
}

// --- step 19, back: the coast and the curve, each with its frame of magnification ---

type Row2 = { figure: Where; zoom: Where; note: Where };
const BACK_ROWS: Row2[] = [
  { note: { wide: [3, 48, 4, 11], narrow: [4, 96, 1, 8] }, figure: { wide: [3, 48, 12, 50], narrow: [4, 49, 9, 48] }, zoom: { wide: [54, 98, 12, 50], narrow: [51, 96, 9, 48] } },
  { note: { wide: [3, 48, 52, 59], narrow: [4, 96, 50, 57] }, figure: { wide: [3, 48, 60, 98], narrow: [4, 49, 58, 97] }, zoom: { wide: [54, 98, 60, 98], narrow: [51, 96, 58, 97] } },
];
const BACK_WIDTH = 0.3;
const COAST = coastOf();
type Figure = { aspect: number; trace: ReturnType<typeof traceOf>; zoom: ReturnType<typeof traceOf>; at: Point; width: number; name: string };
const COAST_ROW: Figure = { aspect: COAST.aspect, trace: traceOf(COAST.pts, ROLE_TONES.one, KOCH_WEIGHT + 1), zoom: traceOf(COAST.pts, ROLE_TONES.one, COPY_WEIGHT), at: coastLens(), width: BACK_WIDTH, name: "coast" };
// the frame on the curve stands on its left third, its bottom a little under the base, so its tooth is inside
const CURVE_ROW: Figure = {
  aspect: CURVE_ASPECT,
  trace: traceOf(KOCH_ALL, ROLE_TONES.one, KOCH_WEIGHT + 1),
  // the part in the frame is the first copy of the curve: what the neighbouring copy spills into the frame is left out, so the part is the whole exactly
  zoom: traceOf(quarter(0), ROLE_TONES.one, COPY_WEIGHT),
  at: [1 / (2 * COPIES.koch.ratio), (CURVE_ASPECT / COPIES.koch.ratio) * 0.35],
  width: 1 / COPIES.koch.ratio,
  name: "koch",
};

/** a figure with a frame on it and what the frame holds beside it, the same for the coast and for the curve, under the note that says how it is alike */
function backRow(s: Sheet, row: Row2, figure: Figure, note: string): string[] {
  // a phone has no room on the line of the note of the row: the note of the model coast stands over the figure, which and the enlargement then stand level, in what is left of the room
  const over = figure.name === "coast" && s.narrow;
  const fit = over ? modelFit : (_: Sheet, area: Box, aspect: number): Box => fitFigure(area, aspect);
  const box = fit(s, boxOf(s, row.figure), figure.aspect);
  const target = fit(s, boxOf(s, row.zoom), figure.aspect);
  const spec: PlaneSpec = { xMin: 0, xMax: 1, yMin: 0, yMax: figure.aspect };
  const plane: Plane = { box, axes: "", toStage: (at) => toStage(box, spec, at), toNumbers: (at, keep) => toNumbers(box, spec, at, keep) };
  const shown = s.own(`${figure.name}_row`, figure.trace, { ...propsOf(box), vx: 0.5, vy: figure.aspect / 2, vw: 1 });
  const lens = s.lens(plane, spec, { x: figure.at[0], y: figure.at[1], w: figure.width }, { to: target });
  const zoomed = s.own(`${figure.name}_row_zoom`, figure.zoom, { ...propsOf(target), vx: figure.at[0], vy: figure.at[1], vw: figure.width });
  const area = boxOf(s, row.note);
  s.label(note, area.x0, (area.y0 + area.y1) / 2, { align: "left", tone: "ink" });
  // the note that the coast is the model coast stands on the line of the note of the row, over the enlargement, where the line is free
  if (over) modelNote(s, box);
  else if (figure.name === "coast") s.label("model.note", (target.x0 + target.x1) / 2, (area.y0 + area.y1) / 2, { align: "center", tone: "ink" });
  return [shown, zoomed, lens.frame];
}

function back(s: Sheet): string[] {
  const coast = backRow(s, BACK_ROWS[0], COAST_ROW, "mean.note");
  const curve = backRow(s, BACK_ROWS[1], CURVE_ROW, "exact.note");
  return [...coast, ...curve];
}

// --- step 20, next: three figures that length and area do not tell apart ---

const NEXT_COLUMNS: Where[] = [
  { wide: [3, 33, 8, 74], narrow: [2, 34, 8, 70] },
  { wide: [35, 65, 8, 74], narrow: [34, 66, 8, 70] },
  { wide: [67, 97, 8, 74], narrow: [66, 98, 8, 70] },
];
const NEXT_QUESTION: Where = { wide: [3, 97, 84, 97], narrow: [2, 98, 86, 98] };
// the share of its column that a figure is wide, the level the three are drawn at, and the rows the dust is drawn in
const NEXT_SHARE = 0.86;
const NEXT_LEVEL = 5;
const NEXT_ITEMS = { sieve: sieveOf(ROLE_TONES.one), dust: dustOf(ROLE_TONES.one, 3) };

function next(s: Sheet): string[] {
  const [lab, num, main, gap] = [heightOf(s, "label"), heightOf(s, "number"), heightOf(s, "main"), nameGap(s)];
  const boxes = NEXT_COLUMNS.map((where) => boxOf(s, where));
  const size = Math.min(...boxes.map((b) => b.x1 - b.x0)) * NEXT_SHARE;
  const lefts = boxes.map((b) => (b.x0 + b.x1) / 2 - size / 2);
  // the three figures are as wide as each other and stand on one line, under the top of the room
  const base = boxes[0].y1 - size * ROOT3_2 - 2 * gap;
  const koch = s.own("next_koch", KOCH_ITEM, { x0: lefts[0], y0: base, x1: lefts[0] + size, lv: NEXT_LEVEL * PER_LEVEL });
  const triangle = s.own("next_sieve", NEXT_ITEMS.sieve, { x0: lefts[1], y0: base, x1: lefts[1] + size, lv: NEXT_LEVEL * PER_LEVEL });
  const rows = s.own("next_dust", NEXT_ITEMS.dust, { x0: lefts[2], y0: base + size * ROOT3_2, x1: lefts[2] + size, gap: (size * ROOT3_2) / NEXT_LEVEL, lv: NEXT_LEVEL * PER_LEVEL });
  // under each figure its own number: the length of the curve is endless, the area of the triangle and the length of the dust are nothing
  ["panel.length", "panel.area", "panel.length"].forEach((head, k) => {
    const x = (boxes[k].x0 + boxes[k].x1) / 2;
    const headY = base - 2 * gap - lab / 2;
    s.label(head, x, headY, { align: "center", tone: "ink" });
    if (k === 0) s.formula(() => "\\infty", x, headY - lab / 2 - gap - main / 2, { chars: 2 }, { tone: "ink" });
    else s.num(x, headY - lab / 2 - gap - num / 2, 0, { whole: true, tone: "ink" });
  });
  const question = boxOf(s, NEXT_QUESTION);
  s.label("which.note", (question.x0 + question.x1) / 2, (question.y0 + question.y1) / 2, { align: "center", tone: "ink" });
  return [koch, triangle, rows];
}

export const SECOND: Plan[] = [
  { id: "endless", layout: "pair", build: endless },
  { id: "part", layout: "solo", acts: ["part", "partAt"], build: part },
  { id: "four", layout: "solo", build: four },
  { id: "term", layout: "pair", build: term },
  { id: "snow", layout: "pair", acts: ["snow"], build: snow },
  { id: "sieve", layout: "pair", acts: ["sieve"], build: sieve },
  { id: "dust", layout: "pair", acts: ["dust"], build: dust },
  { id: "nature", layout: "solo", build: nature },
  { id: "back", layout: "solo", build: back },
  { id: "next", layout: "solo", build: next },
];

export const SECOND_START: Record<string, number> = {
  part: ACT_RANGE.part.start,
  partAt: ACT_RANGE.partAt.start,
  snow: ACT_RANGE.snow.start,
  sieve: ACT_RANGE.sieve.start,
  dust: ACT_RANGE.dust.start,
};
