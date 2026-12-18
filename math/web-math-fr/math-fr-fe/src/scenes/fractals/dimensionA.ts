import { ACT_RANGE } from "@/scenes/fractals/dimensionActs";
import { SHAPES, boxOf, extentOf, heightOf, inRole, lineOf, nameGap, numberLine, texFixed, widthOf } from "@/scenes/fractals/dimensionKit";
import type { ShapeKind, Where } from "@/scenes/fractals/dimensionKit";
import { COAST_LINES, KOCH_DRAWN, KOCH_HEIGHT, copyNumbers, kochPair, stayLabel } from "@/scenes/fractals/dimensionParts";
import { numberOf } from "@/scenes/stage/items";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { KOCH_COPIES, KOCH_ZOOM, SHAPE_DIMS, TRY_REACHED, coastOfReal, dimensionOf, tryValue } from "@/systems/dimension";
import { kochPoints } from "@/systems/similar";

/**
 * steps 1 to 10 of the page on dimension (ask, line, square, cube, power, check, koch, try, log, between): the question of a number for how rough a coast is, the copies an
 * enlargement of a segment, a square and a cube is made of, the power that is the dimension, the same count on the Koch curve, the power found by trying, by the logarithm, and
 * where the Koch curve stands between the line and the area. the numbers are worked out in `src/systems/dimension.ts`
 */

// --- step 1, ask ---

// the room of each of the two coasts with its empty number, in percent of the field
const COAST_ROWS = [
  { id: "za", area: { wide: [3, 97, 6, 46], narrow: [3, 97, 2, 47] } },
  { id: "no", area: { wide: [3, 97, 54, 94], narrow: [3, 97, 53, 98] } },
] as const satisfies readonly { id: "za" | "no"; area: Where }[];
// the empty place of the number: its width in stage units, its height over its width, and the gap between the coast and it
const SLOT_WIDTH = 22;
const SLOT_SHAPE = 0.5;
const SLOT_GAP = 6;
const QUESTION = "?";

function ask(s: Sheet): string[] {
  const rows = COAST_ROWS.map((row) => ({ id: row.id, box: boxOf(s, row.area), coast: coastOfReal(row.id) }));
  const room = rows[0].box.x1 - rows[0].box.x0;
  // both coasts are as wide as the room across and the tallest of them allow, so the two are drawn at one scale
  const width = Math.min(room - SLOT_WIDTH - SLOT_GAP, ...rows.map((r) => (r.box.y1 - r.box.y0) / r.coast.aspect));
  const left = rows[0].box.x0 + (room - (width + SLOT_GAP + SLOT_WIDTH)) / 2;
  return rows.map((r) => {
    const cy = (r.box.y0 + r.box.y1) / 2;
    const drawn = s.own(`coast_${r.id}`, COAST_LINES[r.id], { x0: left, y0: cy - (r.coast.aspect * width) / 2, x1: left + width });
    const [sx, high] = [left + width + SLOT_GAP, SLOT_WIDTH * SLOT_SHAPE];
    s.frame(sx, cy - high / 2, sx + SLOT_WIDTH, cy + high / 2, { tone: "muted" });
    s.lit(sx + SLOT_WIDTH / 2, cy, QUESTION, { tone: "ink", align: "center", role: "main" });
    return drawn;
  });
}

// --- steps 2, 3 and 4: an enlargement of three times cut into copies ---

const FIGURE_AREA: Where = { wide: [4, 96, 8, 90], narrow: [4, 96, 6, 88] };
// the room between a figure and its enlargement for the arrow, and the gap the arrow keeps from each, in stage units
const ARROW_ROOM = 9;
const ARROW_SPACE = 1.2;
const ENLARGE = KOCH_ZOOM;

/**
 * a figure and its enlargement of three times cut into copies, side by side, the enlargement as large as the room lets it be; the count of the copies is written under it.
 * `numbers` says how the copies are numbered: along a segment, over the cells of a square, or not at all
 */
function enlarged(s: Sheet, kind: ShapeKind, count: string, numbers: "along" | "cells" | null): string[] {
  const area = boxOf(s, FIGURE_AREA);
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), nameGap(s)];
  const e = extentOf(kind);
  const [w, h] = [area.x1 - area.x0, area.y1 - area.y0];
  const room = lab + 2 * gap;
  // a segment is a line: its marks reach half their height either side of it, so its block is as high as its marks and the room of its numbers
  const high = kind === "rule" ? 2 * e.h : e.h;
  const edge = Math.min((w - ARROW_ROOM) / ((1 + ENLARGE) * e.w), (h - room - (numbers === "along" ? num + gap : 0)) / (high * ENLARGE));
  const [big, left] = [ENLARGE * edge, area.x0 + (w - ((1 + ENLARGE) * e.w * edge + ARROW_ROOM)) / 2];
  const block = high * big + room + (numbers === "along" ? num + gap : 0);
  // the bottom of the enlargement: its lowest line, which for a segment is the line itself, a mark's height over the bottom of its block
  const y0 = (area.y0 + area.y1) / 2 - block / 2 + room + (kind === "rule" ? e.h * big : 0);
  const bigX = left + e.w * edge + ARROW_ROOM;
  const small = s.own(`${kind}1`, SHAPES[kind], { x0: left, y0, size: edge, n: 1 });
  const whole = s.own(`${kind}${ENLARGE}`, SHAPES[kind], { x0: bigX, y0, size: big, n: ENLARGE });
  const arrowY = y0 + (kind === "rule" ? 0 : (e.h * edge) / 2);
  s.arrow(left + e.w * edge + ARROW_SPACE, arrowY, bigX - ARROW_SPACE, arrowY, { tone: "sky", weight: 1.5 });
  s.lit(left + e.w * edge + ARROW_ROOM / 2, arrowY + gap + lab / 2, `×${ENLARGE}`, { tone: "sky", align: "center" });
  if (numbers === "along") {
    for (let i = 0; i < ENLARGE; i += 1) s.num(bigX + (i + 0.5) * edge, y0 + e.h * big + gap + num / 2, i + 1, { whole: true, tone: "two" });
  }
  if (numbers === "cells") {
    for (let r = 0; r < ENLARGE; r += 1) for (let c = 0; c < ENLARGE; c += 1) s.num(bigX + (c + 0.5) * edge, y0 + big - (r + 0.5) * edge, r * ENLARGE + c + 1, { whole: true, tone: "two" });
  }
  s.label(count, bigX + (e.w * big) / 2, y0 - (kind === "rule" ? e.h * big : 0) - gap - lab / 2, { align: "center", tone: "ink" });
  return [whole, small];
}

const line = (s: Sheet): string[] => enlarged(s, "rule", "copies.three", "along");
const square = (s: Sheet): string[] => enlarged(s, "square", "copies.nine", "cells");
const cube = (s: Sheet): string[] => enlarged(s, "cube", "copies.cube", null);

// --- steps 5 and 6: the three figures with the power of each ---

// the three rows, the room of the general formula under them, and where the columns stand as shares of the width of the room
const ROWS_AREA: Where = { wide: [4, 96, 4, 68], narrow: [4, 96, 3, 72] };
const GENERAL_AREA: Where = { wide: [4, 96, 74, 96], narrow: [4, 96, 78, 98] };
const COLUMNS = { wide: { figure: 0.15, formula: 0.48, word: 0.66 }, narrow: { figure: 0.1, formula: 0.34, word: 0.52 } };
// the share of a row that the height of a figure takes
const FIGURE_SHARE = 0.62;
const ROWS = [
  { kind: "rule", power: SHAPE_DIMS[0], word: "dim.one" },
  { kind: "square", power: SHAPE_DIMS[1], word: "dim.two" },
  { kind: "cube", power: SHAPE_DIMS[2], word: "dim.three" },
] as const;
// the enlargement of the rows of step 5, and the width of a row's formula in characters
const ROW_ZOOM = 3;
const ROW_CHARS = 6;

/** the formula of a row, `z ^ d = z ^ d` worked out: the enlargement in the role of an enlargement, the power in that of the answer, the copies in that of a copy */
const rowTex = (zoom: number, power: number): string => `${inRole("sky", String(zoom))}^{${inRole("ink", String(power))}}=${inRole("two", String(zoom ** power))}`;

type RowPlace = { x: number; y: number };
/** the figures and the words of the three rows, the same items on step 5 and step 6, and where the formula of each row stands */
function powerRows(s: Sheet): RowPlace[] {
  const area = boxOf(s, ROWS_AREA);
  const [w, h] = [area.x1 - area.x0, area.y1 - area.y0];
  const cols = s.narrow ? COLUMNS.narrow : COLUMNS.wide;
  const pitch = h / ROWS.length;
  // one edge for the three figures: the cube, the tallest, fills its share of a row
  const edge = (pitch * FIGURE_SHARE) / extentOf("cube").h;
  return ROWS.map((row, i) => {
    const y = area.y1 - pitch * (i + 0.5);
    const e = extentOf(row.kind);
    s.use(`fig_${row.kind}`, SHAPES[row.kind], { x0: area.x0 + cols.figure * w - (e.w * edge) / 2, y0: y - (row.kind === "rule" ? 0 : (e.h * edge) / 2), size: edge, n: 1 });
    stayLabel(s, `dim_${row.kind}`, row.word, area.x0 + cols.word * w, y, { tone: "ink", align: "left" });
    return { x: area.x0 + cols.formula * w, y };
  });
}

/** the approved text of a label, asked for as a label so the check of the labels of a step sees it: for a word that stands inside a formula */
export function wordOf(s: Sheet, id: string): string {
  s.book.words.add(id);
  s.words.add(id);
  return s.book.word(id);
}

function power(s: Sheet): string[] {
  const places = powerRows(s);
  const formulas = ROWS.map((row, i) => s.formula(() => rowTex(ROW_ZOOM, row.power), places[i].x, places[i].y, { chars: ROW_CHARS }));
  // the general formula, in the words of the labels: the number of copies is the enlargement to the power D; on a phone it is wrapped between its two parts
  const general = boxOf(s, GENERAL_AREA);
  const [copies, zoom] = [wordOf(s, "copies.name"), wordOf(s, "zoom.choice")];
  s.wrapped(
    [
      { tex: () => inRole("two", `\\text{${copies}}`), chars: copies.length },
      { tex: () => `=${inRole("sky", `\\text{${zoom}}`)}^{${inRole("ink", "D")}}`, chars: zoom.length + 3 },
    ],
    (general.x0 + general.x1) / 2,
    (general.y0 + general.y1) / 2,
  );
  return formulas;
}

function check(s: Sheet): string[] {
  const places = powerRows(s);
  // the number of the enlargement, which the switch of step 6 sets, stands over an arrow of enlargement that runs from the figures to the formulas, on the middle row
  const area = boxOf(s, ROWS_AREA);
  const cols = s.narrow ? COLUMNS.narrow : COLUMNS.wide;
  const [w, pitch] = [area.x1 - area.x0, (area.y1 - area.y0) / ROWS.length];
  const edge = (pitch * FIGURE_SHARE) / extentOf("cube").h;
  const [from, to] = [area.x0 + cols.figure * w + (extentOf("square").w * edge) / 2 + ARROW_SPACE, places[1].x - widthOf(s, "x".repeat(ROW_CHARS), "main") / 2 - ARROW_SPACE];
  s.arrow(from, places[1].y, to, places[1].y, { tone: "sky", weight: 1.5 });
  const zoom = s.own("zoom", numberOf(ROLE_TONES.sky, "center", (v) => `×${Math.round(v)}`), { x: (from + to) / 2, y: places[1].y + nameGap(s) + heightOf(s, "number") / 2, value: ACT_RANGE.check.start }, { solo: true });
  s.act("check", (v) => ({ [zoom]: { value: v } }));
  const zoomOf = (read: Read<Items>): number => Math.round(read.value(zoom, "value"));
  return ROWS.map((row, i) => s.record((v) => rowTex(Math.round(v), row.power), ACT_RANGE.check.start, zoomOf, places[i].x, places[i].y, { chars: ROW_CHARS }));
}

// --- step 7: the Koch curve and its four copies ---

// the room of the formulas of the step beside the curve (under it on a phone), and the shares of its height where the four formulas stand
const PANEL_AREA: Where = { wide: [70, 98, 8, 92], narrow: [4, 96, 38, 99] };
const KOCH_ROWS = { wide: [0.14, 0.38, 0.64, 0.86], narrow: [0.12, 0.34, 0.6, 0.84] };
const KOCH_CHARS = 7;

function koch(s: Sheet): string[] {
  const pair = kochPair(s);
  copyNumbers(s, pair);
  const panel = boxOf(s, PANEL_AREA);
  const [x, h] = [(panel.x0 + panel.x1) / 2, panel.y1 - panel.y0];
  const at = (k: number): number => panel.y1 - h * (s.narrow ? KOCH_ROWS.narrow : KOCH_ROWS.wide)[k];
  // the power is unknown: its letter stands in the colour of the answer with a question mark after it
  const main = s.formula(() => `${inRole("sky", String(KOCH_ZOOM))}^{${inRole("ink", "D")}}=${inRole("two", String(KOCH_COPIES))}`, x, at(0), { chars: KOCH_CHARS });
  s.formula(() => `${inRole("ink", "D")}=\\,${inRole("ink", "?")}`, x, at(1), { chars: KOCH_CHARS });
  // the line and the plane for company, as side items: the Koch curve stands between them
  s.formula(() => rowTex(KOCH_ZOOM, SHAPE_DIMS[0]), x, at(2), { chars: ROW_CHARS }, { side: 1 });
  s.formula(() => rowTex(KOCH_ZOOM, SHAPE_DIMS[1]), x, at(3), { chars: ROW_CHARS }, { side: 1 });
  return [pair.big, main];
}

// --- step 8: the power found by trying ---

// the line of numbers from 3 to 9 in the room of the panel, inset from its sides, and the shares of the height of the panel where the record and the line stand
const TRY_INSET = { wide: 2, narrow: 4 };
const TRY_AT = { wide: { record: 0.2, line: 0.62 }, narrow: { record: 0.15, line: 0.5 } };
const [TRY_MIN, TRY_MAX] = [KOCH_ZOOM, KOCH_ZOOM ** 2];
const TRY_TICKS = [3, 4, 5, 6, 7, 8, 9];
const TRY_CHARS = 13;
// the sizes of the dots on the line of numbers: the moving value, the goal, and the glow of the goal when it is reached
const DOT = { value: 6, goal: 4, glow: 12 };

/** the power D a value of `3 ^ D` on the line of numbers stands for */
const powerOf = (value: number): number => dimensionOf(value, KOCH_ZOOM);

function tryStep(s: Sheet): string[] {
  kochPair(s, { side: 1 });
  const panel = boxOf(s, PANEL_AREA);
  const [inset, at] = s.narrow ? [TRY_INSET.narrow, TRY_AT.narrow] : [TRY_INSET.wide, TRY_AT.wide];
  const high = panel.y1 - panel.y0;
  const line = numberLine(s, TRY_MIN, TRY_MAX, panel.x0 + inset, panel.x1 - inset, panel.y1 - high * at.line, TRY_TICKS, { ink: [KOCH_COPIES] });
  const goal = KOCH_COPIES;
  const glow = s.dot(line.at(goal), line.y, { tone: "ink", size: DOT.glow, trail: 0, off: true });
  s.dot(line.at(goal), line.y, { tone: "ink", size: DOT.goal, trail: 0 });
  const value = s.dot(line.at(tryValue(ACT_RANGE.try.start)), line.y, { tone: "two", size: DOT.value, trail: 0 });
  // the slider sets the power; the value of 3 to it, and the glow when it is the goal, follow it
  s.act("try", (v) => ({ [value]: { x: line.at(tryValue(v)) }, [glow]: { alpha: Math.abs(tryValue(v) - goal) < TRY_REACHED ? 1 : 0 } }));
  // the record is read from the drawn dot: the number of the line it stands at, and the power that number stands for
  const read = (r: Read<Items>): number => {
    const [x0, x1] = [r.value(line.axis, "x0"), r.value(line.axis, "x1")];
    return TRY_MIN + ((r.value(value, "x") - x0) / (x1 - x0)) * (TRY_MAX - TRY_MIN);
  };
  const tex = (v: number): string => `${inRole("sky", String(KOCH_ZOOM))}^{${inRole("ink", texFixed(powerOf(v), 2))}}=${inRole("two", texFixed(v, 2))}`;
  const record = s.record(tex, tryValue(ACT_RANGE.try.start), read, (panel.x0 + panel.x1) / 2, panel.y1 - high * at.record, { chars: TRY_CHARS });
  return [record, line.axis, value];
}

// --- step 9: the logarithm ---

const LOG_ROWS = { wide: [0.3, 0.68], narrow: [0.2, 0.62] };
const LOG_CHARS = 13;
// the question is wider with the two words under its numbers, which are set small so the formula stays inside the room of the panel
const QUESTION_CHARS = 16;

function log(s: Sheet): string[] {
  kochPair(s, { side: 1 });
  const panel = boxOf(s, PANEL_AREA);
  const [x, h] = [(panel.x0 + panel.x1) / 2, panel.y1 - panel.y0];
  const rows = s.narrow ? LOG_ROWS.narrow : LOG_ROWS.wide;
  const [copiesWord, zoomWord] = [wordOf(s, "copies.name"), wordOf(s, "zoom.choice")];
  // a number with its word under it, both in the colour of the role of the number: the colours are read when the formula is made, so they follow the theme
  const named = (tone: "sky" | "two", value: number, word: string): string => inRole(tone, `\\underset{\\text{\\scriptsize ${word}}}{${value}}`);
  const [zoom, copies] = [() => inRole("sky", String(KOCH_ZOOM)), () => inRole("two", String(KOCH_COPIES))];
  // what power of 3 is 4: the question, with the 3 and the 4 named by the words of the picture, then the answer as the log of the copies over the log of the enlargement
  const question = s.formula(() => `{${named("sky", KOCH_ZOOM, zoomWord)}}^{${inRole("ink", "?")}}=${named("two", KOCH_COPIES, copiesWord)}`, x, panel.y1 - h * rows[0], { chars: QUESTION_CHARS, rows: 2 });
  const answer = s.formula(() => `${inRole("ink", "D")}=\\frac{\\log ${copies()}}{\\log ${zoom()}}=${inRole("ink", texFixed(dimensionOf(KOCH_COPIES, KOCH_ZOOM), 2))}`, x, panel.y1 - h * rows[1], { chars: LOG_CHARS, rows: 2 });
  return [question, answer];
}

// --- step 10: between the line and the area ---

// the three figures in equal frames, above the line of dimension from 1 to 2 they stand over: the room of the frames and the height of the line, in percent of the field
const BETWEEN_FRAMES: Where = { wide: [8, 92, 8, 44], narrow: [8, 92, 22, 46] };
const BETWEEN_LINE: Where = { wide: [8, 92, 70, 70], narrow: [8, 92, 54, 54] };
const BETWEEN_TICKS = [1, dimensionOf(KOCH_COPIES, KOCH_ZOOM), 2];
// the share of its frame that a figure takes, how far the frames stand along the line as shares of its length, and the share of the line that a frame is wide
const FIGURE_IN_FRAME = 0.7;
const FRAME_AT = [1 / 6, 1 / 2, 5 / 6];
const FRAME_SHARE = 0.27;
const KOCH_IN_FRAME = lineOf(kochPoints(KOCH_DRAWN), ROLE_TONES.one, 1.5);

function between(s: Sheet): string[] {
  const area = boxOf(s, BETWEEN_FRAMES);
  const place = boxOf(s, BETWEEN_LINE);
  const line = numberLine(s, 1, 2, place.x0, place.x1, (place.y0 + place.y1) / 2, BETWEEN_TICKS, { named: "axis.dim" });
  const [w, cy] = [place.x1 - place.x0, (area.y0 + area.y1) / 2];
  const side = Math.min(w * FRAME_SHARE, area.y1 - area.y0);
  const inner = side * FIGURE_IN_FRAME;
  const marks = BETWEEN_TICKS.map((t) => line.at(t));
  const centres = FRAME_AT.map((share) => place.x0 + w * share);
  centres.forEach((cx, i) => {
    s.frame(cx - side / 2, cy - side / 2, cx + side / 2, cy + side / 2, { tone: "muted" });
    // each frame is joined to its place on the line by a straight line, which crosses nothing
    s.seg(cx, cy - side / 2, marks[i], line.y, { tone: "muted" });
  });
  const segment = s.own("rule1", SHAPES.rule, { x0: centres[0] - inner / 2, y0: cy, size: inner, n: 1 });
  const curve = s.own("koch_frame", KOCH_IN_FRAME, { x0: centres[1] - inner / 2, y0: cy - (KOCH_HEIGHT * inner) / 2, x1: centres[1] + inner / 2 });
  const filled = s.bar(centres[2], cy - inner / 2, inner, inner, { tone: "one" });
  return [segment, curve, filled];
}

/** the names of the items a step stands on are the first half's; the second half names its own */
export const FIRST: Plan[] = [
  { id: "ask", layout: "pair", build: ask },
  { id: "line", layout: "pair", build: line },
  { id: "square", layout: "pair", build: square },
  { id: "cube", layout: "pair", build: cube },
  { id: "power", layout: "rows", build: power },
  { id: "check", layout: "rows", acts: ["check"], build: check },
  { id: "koch", layout: "pair", build: koch },
  { id: "try", layout: "pair", acts: ["try"], build: tryStep },
  { id: "log", layout: "pair", build: log },
  { id: "between", layout: "pair", build: between },
];
