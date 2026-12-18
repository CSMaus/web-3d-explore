import { ACT_RANGE } from "@/scenes/fractals/dimensionActs";
import { SHAPES, boxOf, extentOf, fitFigure, heightOf, inRole, lineOf, nameGap, numberLine, texFixed, widthOf } from "@/scenes/fractals/dimensionKit";
import type { LineProps, Where } from "@/scenes/fractals/dimensionKit";
import {
  COAST_MARKS,
  DUST_HEIGHT,
  DUST_ONE,
  DUST_TWO,
  FIGURE_MARKS,
  KOCH_ONE,
  SIEVE_HEIGHT,
  SIEVE_ONE,
  SIEVE_TWO,
  gridOn,
  markedAxis,
  pictureOf,
  pictureSize,
  pointAt,
} from "@/scenes/fractals/dimensionBParts";
import type { AxisLine } from "@/scenes/fractals/dimensionBParts";
import { COAST_LINES, KOCH_AREA } from "@/scenes/fractals/dimensionParts";
import { counterOf } from "@/scenes/stage/cells";
import type { Counter } from "@/scenes/stage/cells";
import { frameBox, unitsOf } from "@/scenes/stage/frames";
import { numberOf } from "@/scenes/stage/items";
import { rasterOf } from "@/scenes/stage/raster";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { plainTo } from "@/scenes/stage/plain";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import type { CustomItem } from "@/scenes/stage/types";
import { REAL_COASTS, coastOfReal, dimensionOf, growthOf } from "@/systems/dimension";
import { BOX_COAST_SEED, BOX_HALVINGS, boxesDimensionOf, figureOf, holds, sideAt } from "@/systems/dimensionBoxes";
import type { BoxFigure } from "@/systems/dimensionBoxes";

/**
 * steps 11 to 20 of the page on dimension (sieve, dust, scale, boxes, finer, slope, coasts, test, rough, next): the same count on the Sierpinski triangle and the Cantor dust,
 * every figure on one axis of dimension, the count of boxes on the model coast (the grid, the cells halved, the dimension from them), the real coasts, the check on the Koch
 * curve where the answer is known, all the figures and the coasts on one axis, and the fern with its row of dimension. the numbers are worked out in `src/systems/dimension.ts`
 * and `src/systems/dimensionBoxes.ts`; the first ten steps are in `dimensionA.ts`
 */

// --- what the steps share ---

// the room between a figure and its enlargement for the arrow, and the gap the arrow keeps from each, in stage units
const ROOM = 9;
const SPACE = 1.2;
// the room of the formulas of a count of copies beside the pair (under it on a phone), and the shares of its height where the two formulas stand
const PANEL_AREA: Where = { wide: [70, 98, 8, 92], narrow: [4, 96, 38, 99] };
const FORMULA_ROWS = { wide: [0.3, 0.68], narrow: [0.2, 0.62] };
const COPIES_CHARS = 7;
const LOG_CHARS = 13;

/** the two formulas of a count of copies: the enlargement to the power D is the copies, and D as the logarithm of the copies over that of the enlargement */
function copyFormulas(s: Sheet, zoom: number, copies: number): string[] {
  const panel = boxOf(s, PANEL_AREA);
  const [x, h] = [(panel.x0 + panel.x1) / 2, panel.y1 - panel.y0];
  const rows = s.narrow ? FORMULA_ROWS.narrow : FORMULA_ROWS.wide;
  const power = dimensionOf(copies, zoom);
  const main = s.formula(() => `${inRole("sky", String(zoom))}^{${inRole("ink", "D")}}=${inRole("two", String(copies))}`, x, panel.y1 - h * rows[0], { chars: COPIES_CHARS });
  const answer = s.formula(
    () => `${inRole("ink", "D")}=\\frac{\\log ${inRole("two", String(copies))}}{\\log ${inRole("sky", String(zoom))}}=${inRole("ink", texFixed(power, 2))}`,
    x,
    panel.y1 - h * rows[1],
    { chars: LOG_CHARS, rows: 2 },
  );
  return [main, answer];
}

// --- step 11: the Sierpinski triangle ---

// the room of the triangle and its enlargement: a little taller on a phone, where the number of the upper copy stands beside it and not over it
const SIEVE_AREA: Where = { wide: KOCH_AREA.wide, narrow: [4, 96, 1, 37] };

function sieve(s: Sheet): string[] {
  const area = boxOf(s, SIEVE_AREA);
  const [num, gap, lab] = [heightOf(s, "number"), nameGap(s), heightOf(s, "label")];
  const [w, h] = [area.x1 - area.x0, area.y1 - area.y0];
  // the enlargement is two edges wide and two triangles high, with the numbers of its lower copies under it and the number of the upper one at its right
  const edge = Math.min((w - ROOM - 2 * num) / 3, (h - (num + 2 * gap)) / (2 * SIEVE_HEIGHT));
  const left = area.x0 + (w - (3 * edge + ROOM + 2 * num)) / 2;
  const cy = (area.y0 + area.y1) / 2;
  const bigX = left + edge + ROOM;
  const base = cy - SIEVE_HEIGHT * edge;
  s.own("sieve_one", SIEVE_ONE, { x0: left, y0: cy - (SIEVE_HEIGHT * edge) / 2, x1: left + edge });
  // the three copies: the lower left, the lower right and the upper one
  const spots = [[0, 0], [1, 0], [0.5, 1]] as const;
  const copies = spots.map(([i, j]) => s.own("sieve_two", SIEVE_TWO, { x0: bigX + i * edge, y0: base + j * SIEVE_HEIGHT * edge, x1: bigX + i * edge + edge }));
  s.arrow(left + edge + SPACE, cy, bigX - SPACE, cy, { tone: "sky", weight: 1.5 });
  s.lit(left + edge + ROOM / 2, cy + gap + lab / 2, "×2", { tone: "sky", align: "center" });
  s.num(bigX + edge / 2, base - gap - num / 2, 1, { whole: true, tone: "two" });
  s.num(bigX + (3 * edge) / 2, base - gap - num / 2, 2, { whole: true, tone: "two" });
  s.num(bigX + 1.25 * edge + gap + num / 2, base + 1.5 * SIEVE_HEIGHT * edge, 3, { whole: true, tone: "two" });
  return [...copies, ...copyFormulas(s, 2, 3)];
}

// --- step 12: the Cantor dust ---

function dust(s: Sheet): string[] {
  const area = boxOf(s, KOCH_AREA);
  const [num, gap, lab] = [heightOf(s, "number"), nameGap(s), heightOf(s, "label")];
  const w = area.x1 - area.x0;
  // the enlargement is three widths wide, and made of the two copies at its ends
  const edge = (w - ROOM) / 4;
  const left = area.x0 + (w - (4 * edge + ROOM)) / 2;
  const cy = (area.y0 + area.y1) / 2;
  const bigX = left + edge + ROOM;
  const y0 = cy - (DUST_HEIGHT * edge) / 2;
  s.own("dust_one", DUST_ONE, { x0: left, y0, x1: left + edge });
  const copies = [0, 2].map((i) => s.own("dust_two", DUST_TWO, { x0: bigX + i * edge, y0, x1: bigX + i * edge + edge }));
  // the length the enlargement takes, under its copies: the middle third of it is empty
  const under = y0 - 2 * gap;
  const cap = unitsOf(s.narrow, 5);
  s.seg(bigX, under, bigX + 3 * edge, under, { tone: "muted" });
  for (const x of [bigX, bigX + 3 * edge]) s.seg(x, under - cap, x, under + cap, { tone: "muted" });
  s.arrow(left + edge + SPACE, cy, bigX - SPACE, cy, { tone: "sky", weight: 1.5 });
  s.lit(left + edge + ROOM / 2, cy + gap + lab / 2, "×3", { tone: "sky", align: "center" });
  [0, 2].forEach((i, k) => s.num(bigX + (i + 0.5) * edge, y0 + DUST_HEIGHT * edge + 2 * gap + num / 2, k + 1, { whole: true, tone: "two" }));
  return [...copies, ...copyFormulas(s, 3, 2)];
}

// --- steps 13 and 19: the axis of dimension ---

// the line of the axis of step 13 and of step 19, in the field in percent: horizontal on a wide stage, vertical on a phone
const SCALE_LINE: Where = { wide: [10, 90, 82, 82], narrow: [56, 56, 9, 91] };
const ROUGH_LINE: Where = { wide: [10, 90, 50, 50], narrow: [50, 50, 9, 91] };
// the room of the figure picked on step 13, shown large over the axis, and the width of the pictures on the axis in stage units on each stage
const BIG_AREA: Where = { wide: [28, 72, 3, 38], narrow: [4, 46, 14, 56] };
const BIG_READOUT: Where = { wide: [28, 72, 44, 44], narrow: [4, 46, 62, 62] };
const PICTURE = { wide: 9, narrow: 11 };
// the share of the room that the figure picked takes
const BIG_SHARE = 0.9;
const RANGE_0_2 = { from: 0, to: 2 };

/** the line of an axis on a stage: from its bottom to its top on a phone, from its left to its right on a wide stage */
function lineIn(narrow: boolean, where: Where): AxisLine {
  const b = frameBox(narrow, narrow ? where.narrow : where.wide);
  const [cx, cy] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  return narrow ? { x0: cx, y0: b.y0, x1: cx, y1: b.y1 } : { x0: b.x0, y0: cy, x1: b.x1, y1: cy };
}

/** where the marks of the axis of step 13 stand along it on a stage: across the page on a wide stage, up the page on a phone; the page picks a figure by the nearest of them */
export function scaleMarksAt(narrow: boolean): number[] {
  const line = lineIn(narrow, SCALE_LINE);
  return FIGURE_MARKS.map((m) => pointAt(line, RANGE_0_2.from, RANGE_0_2.to, m.value)[narrow ? 1 : 0]);
}

/** the name of the axis: at the left end under a horizontal axis, over the top of a vertical one */
function nameAxis(s: Sheet, line: AxisLine): string {
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const tick = unitsOf(s.narrow, 5);
  const width = widthOf(s, s.book.word("axis.dim"), "label");
  return s.narrow ? s.label("axis.dim", line.x0 - tick - gap - width / 2, line.y1, { align: "center" }) : s.label("axis.dim", line.x0 + widthOf(s, s.book.word("axis.dim"), "label") / 2, line.y0 - tick - gap - lab / 2, { align: "center" });
}

function scale(s: Sheet): string[] {
  const line = lineIn(s.narrow, SCALE_LINE);
  const size = s.narrow ? PICTURE.narrow : PICTURE.wide;
  const { axis, placed } = markedAxis(s, line, RANGE_0_2, FIGURE_MARKS.map((mark) => ({ mark, side: 1 as const })), size);
  nameAxis(s, line);
  const start = ACT_RANGE.scale.start;
  const dot = s.dot(placed[start].at[0], placed[start].at[1], { tone: "two", size: 7, trail: 0, solo: true });
  // the figure picked, large over the axis: every figure is there, and the act shows the one it names
  const area = boxOf(s, BIG_AREA);
  const [cx, cy] = [(area.x0 + area.x1) / 2, (area.y0 + area.y1) / 2];
  const bigs = FIGURE_MARKS.map((m) => pictureOf(s, m.kind, cx, cy, pictureSize(area, m.kind) * BIG_SHARE, { off: true, solo: true, dot: 12 }));
  const at = boxOf(s, BIG_READOUT);
  const readout = s.num((at.x0 + at.x1) / 2, (at.y0 + at.y1) / 2, FIGURE_MARKS[start].value, { digits: 2, tone: "ink", solo: true });
  s.act("scale", (v) => {
    const k = Math.round(v);
    const pose: Record<string, object> = { [dot]: { x: placed[k].at[0], y: placed[k].at[1] }, [readout]: { value: FIGURE_MARKS[k].value } };
    bigs.forEach((name, i) => {
      pose[name] = { alpha: i === k ? 1 : 0 };
    });
    return pose;
  });
  return [...bigs, axis];
}

function rough(s: Sheet): string[] {
  const line = lineIn(s.narrow, ROUGH_LINE);
  const size = s.narrow ? PICTURE.narrow : PICTURE.wide;
  const marks = [...FIGURE_MARKS.map((mark) => ({ mark, side: 1 as const })), ...COAST_MARKS.map((mark) => ({ mark, side: -1 as const }))];
  const { axis } = markedAxis(s, line, RANGE_0_2, marks, size);
  nameAxis(s, line);
  return [axis];
}

// --- the boxes: the grid over a figure, the cells that hold it, the counts ---

const COAST = figureOf("coast", 1.25, BOX_COAST_SEED);
const KOCH = figureOf("koch");
const FERN = figureOf("fern");
const rangeOf = (f: BoxFigure) => ({ xMin: 0, xMax: f.width, yMin: 0, yMax: f.height });
const holdsIn = (f: BoxFigure): Counter => counterOf(rangeOf(f), holds(f));
const COAST_COUNTER = holdsIn(COAST);
const KOCH_COUNTER = holdsIn(KOCH);
const COAST_ITEM = lineOf(COAST.pts, ROLE_TONES.one, 2);
// the cell sides of the grid, from the first to the finest: their cells are worked out a step ahead
const SIDES = Array.from({ length: BOX_HALVINGS + 1 }, (_, k) => sideAt(k));
// the room of the figure under its grid, and of the panel of numbers beside it (under it on a phone), in the field in percent
const FIGURE_AREA: Where = { wide: [3, 66, 4, 46], narrow: [4, 96, 2, 32] };
const PANEL_ROWS: Where = { wide: [70, 98, 8, 92], narrow: [4, 96, 34, 62] };
// the distance between the rows of the panel in heights of a number
const ROW_PITCH = { wide: 3.2, narrow: 2.1 };
// the first cell side, and the fraction a side is written as
const SIDE_NUMBER = numberOf(ROLE_TONES.ink, "right", (v) => `1/${Math.round(1 / v)}`);
const GROWTH_NUMBER = numberOf(ROLE_TONES.ink, "left", (v) => `×${plainTo(v, 1)}`);
// a figure on a line: the segment lies at this height of its square, inside a row of cells at every side
const SEGMENT_AT = 4 / 7;
const UNIT_RANGE = { xMin: 0, xMax: 1, yMin: 0, yMax: 1 };
const SEGMENT_COUNTER = counterOf(UNIT_RANGE, (x0, y0, x1) => Math.round(y0 / (x1 - x0)) === Math.floor(SEGMENT_AT / (x1 - x0) + 1e-9));
const SQUARE_COUNTER = counterOf(UNIT_RANGE, () => true);

/** the figure with its grid: the grid first, so the figure is drawn over its cells; the same items on every step that names them */
function gridFigure(s: Sheet, figure: BoxFigure, counter: Counter, item: CustomItem<LineProps>, name: string) {
  const box = fitFigure(boxOf(s, FIGURE_AREA), figure.height / figure.width);
  const cells = gridOn(s, `cells_${name}`, box, rangeOf(figure), counter, sideAt(0), { sizes: SIDES, fill: "two" });
  const drawn = s.use(name, item, { x0: box.x0, y0: box.y0, x1: box.x0 + (box.x1 - box.x0) / figure.width });
  return { box, cells, drawn };
}

/** the middle of a row of the panel of numbers: the rows go down from its top */
function rowAt(s: Sheet, k: number): { y: number; x0: number; x1: number } {
  const panel = boxOf(s, PANEL_ROWS);
  return { y: panel.y1 - (s.narrow ? ROW_PITCH.narrow : ROW_PITCH.wide) * heightOf(s, "number") * (k + 0.6), x0: panel.x0, x1: panel.x1 };
}

/** a number of a row of the panel with its label: the label at the left of the panel, the number at its right */
function tallied(s: Sheet, k: number, id: string, o: { off?: boolean } = {}): { y: number; x: number; label: string } {
  const row = rowAt(s, k);
  return { y: row.y, x: row.x1, label: s.label(id, row.x0, row.y, { align: "left", ...o }) };
}

/** the count of the cells that hold the figure, as a number that follows the grid: it is read from the drawn grid, so it can never disagree with it */
function countOf(s: Sheet, k: number, counter: Counter, grid: string): string {
  const { y, x } = tallied(s, k, "boxes.count");
  const count = s.num(x, y, 0, { whole: true, tone: "ink", align: "right", solo: true });
  s.link(count, "value", (read) => counter.count(read.value(grid, "size")));
  return count;
}

function boxes(s: Sheet): string[] {
  const { cells, drawn } = gridFigure(s, COAST, COAST_COUNTER, COAST_ITEM, "boxes_coast");
  return [cells.grid, drawn, countOf(s, 0, COAST_COUNTER, cells.grid)];
}

/** the three numbers of the panel of a grid: the side of a cell, the cells that hold the figure, and how many times as many they are as with cells twice as large */
function panelOf(s: Sheet, counter: Counter, grid: string): { grew: string[]; side: string; count: string } {
  const side = (() => {
    const { y, x } = tallied(s, 0, "boxes.side");
    const name = s.own("side_number", SIDE_NUMBER, { x, y, value: sideAt(0) }, { solo: true });
    s.link(name, "value", (read) => read.value(grid, "size"));
    return name;
  })();
  const count = countOf(s, 1, counter, grid);
  const { y, x, label } = tallied(s, 2, "boxes.grew", { off: true });
  const grew = s.num(x, y, 0, { digits: 1, tone: "ink", align: "right", solo: true, off: true });
  s.link(grew, "value", (read) => counter.count(read.value(grid, "size")) / counter.count(read.value(grid, "size") * 2));
  return { grew: [label, grew], side, count };
}

// the room of the small pictures of a segment and of a square under the figure, in the field in percent
const SMALL_AREAS: Where[] = [
  { wide: [3, 34, 54, 96], narrow: [4, 50, 62, 98] },
  { wide: [36, 66, 54, 96], narrow: [52, 96, 62, 98] },
];

/** a small picture with the grid of the same cells beside the figure: the grid, the count of its cells and how many times as many they are than with cells twice as large */
function small(s: Sheet, where: Where, counter: Counter, segment: boolean): { grid: string; grew: string } {
  const name = segment ? "cells_segment" : "cells_square";
  const area = boxOf(s, where);
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const side = Math.min(area.y1 - area.y0, area.x1 - area.x0 - widthOf(s, "16384", "number") - 2 * gap);
  const cy = (area.y0 + area.y1) / 2;
  const box = { x0: area.x0, y0: cy - side / 2, x1: area.x0 + side, y1: cy + side / 2 };
  const cells = gridOn(s, name, box, UNIT_RANGE, counter, sideAt(0), { sizes: SIDES, fill: "two" });
  if (segment) s.seg(box.x0, box.y0 + SEGMENT_AT * side, box.x1, box.y0 + SEGMENT_AT * side, { tone: "one", weight: 2 });
  const count = s.num(box.x1 + gap, cy + num, 0, { whole: true, tone: "ink", align: "left", solo: true });
  s.link(count, "value", (read) => counter.count(read.value(cells.grid, "size")));
  const grew = s.own("growth_number", GROWTH_NUMBER, { x: box.x1 + gap, y: cy - num, value: 2 }, { solo: true, off: true });
  s.link(grew, "value", (read) => counter.count(read.value(cells.grid, "size")) / counter.count(read.value(cells.grid, "size") * 2));
  return { grid: cells.grid, grew };
}

/** what the button of a step that halves the cells does: the grids take the side of the number of halvings, and the growth shows from the first halving on */
function halving(s: Sheet, act: string, grids: string[], grows: string[]): void {
  s.act(act, (v) => {
    const pose: Record<string, object> = {};
    for (const grid of grids) pose[grid] = { size: sideAt(v) };
    for (const grew of grows) pose[grew] = { alpha: Math.round(v) >= 1 ? 1 : 0 };
    return pose;
  });
}

function finer(s: Sheet): string[] {
  const { cells, drawn } = gridFigure(s, COAST, COAST_COUNTER, COAST_ITEM, "boxes_coast");
  const panel = panelOf(s, COAST_COUNTER, cells.grid);
  const [segment, square] = [small(s, SMALL_AREAS[0], SEGMENT_COUNTER, true), small(s, SMALL_AREAS[1], SQUARE_COUNTER, false)];
  halving(s, "finer", [cells.grid, segment.grid, square.grid], [...panel.grew, segment.grew, square.grew]);
  return [cells.grid, drawn, panel.count];
}

// --- step 16: the same count as with the copies ---

const SLOPE_ROWS: Where = { wide: [4, 96, 4, 70], narrow: [4, 96, 3, 74] };
const SLOPE_ANSWER: Where = { wide: [4, 96, 76, 96], narrow: [4, 96, 80, 98] };
const SLOPE_COLUMNS = { wide: { figure: 0.15, formula: 0.48 }, narrow: { figure: 0.15, formula: 0.5 } };
const SLOPE_CHARS = 7;
// the share of a row that its figure takes
const SLOPE_FIGURE = 0.5;

/** the formula of a row: the halving of the cells to the power, the growth of the count */
const slopeTex = (power: string, growth: string): string => `${inRole("sky", "2")}^{${inRole("ink", power)}}=${inRole("two", growth)}`;

function slope(s: Sheet): string[] {
  const area = boxOf(s, SLOPE_ROWS);
  const [w, h] = [area.x1 - area.x0, area.y1 - area.y0];
  const cols = s.narrow ? SLOPE_COLUMNS.narrow : SLOPE_COLUMNS.wide;
  const pitch = h / 3;
  const edge = pitch * SLOPE_FIGURE;
  const dimension = boxesDimensionOf(COAST) ?? 0;
  // the segment, the coast and the square, in the order of their growth: the coast stands between the two
  const rows = [
    { power: "1", growth: "2" },
    { power: "D", growth: texFixed(growthOf(dimension), 1) },
    { power: "2", growth: "4" },
  ];
  const y = (i: number): number => area.y1 - pitch * (i + 0.5);
  const x = area.x0 + cols.figure * w;
  s.own("rule1", SHAPES.rule, { x0: x - edge / 2, y0: y(0), size: edge, n: 1 });
  const coastWidth = Math.min(edge, (pitch * SLOPE_FIGURE) / COAST.height);
  s.own("coast_slope", COAST_ITEM, { x0: x - coastWidth / 2, y0: y(1) - (COAST.height * coastWidth) / 2, x1: x + coastWidth / 2 });
  const e = extentOf("square");
  s.own("square1", SHAPES.square, { x0: x - (e.w * edge) / 2, y0: y(2) - (e.h * edge) / 2, size: edge, n: 1 });
  const formulas = rows.map((row, i) => s.formula(() => slopeTex(row.power, row.growth), area.x0 + cols.formula * w, y(i), { chars: SLOPE_CHARS }));
  const answer = boxOf(s, SLOPE_ANSWER);
  s.formula(() => `${inRole("ink", "D")}\\approx ${inRole("ink", texFixed(dimension, 2))}`, (answer.x0 + answer.x1) / 2, (answer.y0 + answer.y1) / 2, { chars: SLOPE_CHARS });
  return formulas;
}

// --- step 17: the real coasts ---

// the coasts over the axis (wide) or one under another beside their names (phone), the axis of dimension from 1 to 2, and the note of the source
const COAST_BAND: Where = { wide: [4, 96, 24, 52], narrow: [4, 96, 2, 50] };
const COAST_CAPTIONS: Where = { wide: [4, 96, 5, 19], narrow: [4, 96, 2, 50] };
const COAST_AXIS: Where = { wide: [8, 92, 56, 56], narrow: [8, 92, 56, 56] };
const COAST_NOTE: Where = { wide: [4, 96, 82, 86], narrow: [4, 96, 82, 84] };
// the share of the length of the axis that a coast is wide on a wide stage (the marks are a fifth of it apart), and of the width of the page on a phone
const COAST_ACROSS = { wide: 0.2, narrow: 0.38 };
// the share of a row that a coast takes on a phone
const COAST_ROW_SHARE = 0.9;
// where the name of a coast stands across its row on a phone, as a share of the width
const NAME_AT = 0.7;

function coasts(s: Sheet): string[] {
  const band = boxOf(s, COAST_BAND);
  const caps = boxOf(s, COAST_CAPTIONS);
  const axis = boxOf(s, COAST_AXIS);
  const at = (value: number): number => axis.x0 + (value - 1) * (axis.x1 - axis.x0);
  const drawn = REAL_COASTS.map((c) => coastOfReal(c.id));
  // one scale for the three, so the roughness is what differs: as wide as the room across and the tallest of them allow
  const rowHeight = (band.y1 - band.y0) / REAL_COASTS.length;
  const across = s.narrow ? (band.x1 - band.x0) * COAST_ACROSS.narrow : (axis.x1 - axis.x0) * COAST_ACROSS.wide;
  const high = s.narrow ? rowHeight * COAST_ROW_SHARE : band.y1 - band.y0;
  const width = Math.min(across, ...drawn.map((c) => high / c.aspect));
  const shown: string[] = [];
  REAL_COASTS.forEach((c, i) => {
    // a wide stage: the coast over its mark with its name over it; a phone: the coast in its row at the left with its name at the right
    const cx = s.narrow ? band.x0 + width / 2 : at(c.dimension);
    const cy = s.narrow ? band.y1 - rowHeight * (i + 0.5) : (band.y0 + band.y1) / 2;
    shown.push(s.own(`coast_${c.id}`, COAST_LINES[c.id], { x0: cx - width / 2, y0: cy - (drawn[i].aspect * width) / 2, x1: cx + width / 2 }));
    if (s.narrow) s.caption(`coast.${c.id}`, band.x0 + (band.x1 - band.x0) * NAME_AT, cy, 1, { tone: "ink" });
    else s.caption(`coast.${c.id}`, at(c.dimension), (caps.y0 + caps.y1) / 2, 2, { tone: "ink" });
  });
  numberLine(s, 1, 2, axis.x0, axis.x1, (axis.y0 + axis.y1) / 2, REAL_COASTS.map((c) => c.dimension), { named: "axis.dim" });
  const note = boxOf(s, COAST_NOTE);
  s.caption("coast.note", (note.x0 + note.x1) / 2, (note.y0 + note.y1) / 2, s.narrow ? 3 : 2);
  return shown;
}

// --- step 18: the check on the Koch curve ---

function test(s: Sheet): string[] {
  const { cells, drawn } = gridFigure(s, KOCH, KOCH_COUNTER, KOCH_ONE, "test_koch");
  const panel = panelOf(s, KOCH_COUNTER, cells.grid);
  const answer = boxesDimensionOf(KOCH) ?? 0;
  // the dimension from the boxes shows when the cells have been halved as far as the grids go, and the exact answer stands beside it
  const found = tallied(s, 3, "boxes.dim", { off: true });
  const dim = s.num(found.x, found.y, answer, { digits: 2, tone: "ink", align: "right", solo: true, off: true });
  tallied(s, 4, "exact.dim");
  halving(s, "test", [cells.grid], panel.grew);
  s.act("test", (v) => ({ [found.label]: { alpha: Math.round(v) >= BOX_HALVINGS ? 1 : 0 }, [dim]: { alpha: Math.round(v) >= BOX_HALVINGS ? 1 : 0 } }));
  return [cells.grid, drawn, panel.count, dim];
}

// --- step 20: the fern and its row of dimension ---

// the room of the fern, and of the row of dimension under it, in the field in percent
const FERN_AREA: Where = { wide: [8, 60, 6, 78], narrow: [10, 90, 2, 80] };
const FERN_ROW: Where = { wide: [8, 60, 84, 84], narrow: [10, 90, 88, 88] };
// the cells across the layer of the fern; its rows follow its shape
const FERN_COLS = 96;
const FERN_ROWS = Math.round((FERN_COLS * FERN.height) / FERN.width);

/** the bytes of a colour as the canvas reads it, so any colour the theme gives is turned into the bytes of a layer */
function bytesOf(colour: string): [number, number, number] {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [0, 0, 0];
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

const FERN_LAYER = rasterOf<Uint16Array>({
  cols: FERN_COLS,
  rows: FERN_ROWS,
  compute: () => {
    const counts = new Uint16Array(FERN_COLS * FERN_ROWS);
    for (const [x, y] of FERN.pts) {
      const [i, j] = [Math.min(FERN_COLS - 1, Math.floor((x / FERN.width) * FERN_COLS)), Math.min(FERN_ROWS - 1, Math.floor((y / FERN.height) * FERN_ROWS))];
      counts[(FERN_ROWS - 1 - j) * FERN_COLS + i] += 1;
    }
    return counts;
  },
  colour: (counts, cells) => {
    const [r, g, b] = bytesOf(ROLE_TONES.one());
    counts.forEach((count, k) => {
      if (count === 0) return;
      cells.set([r, g, b, 255], k * 4);
    });
  },
  stamp: () => ROLE_TONES.one(),
});

function next(s: Sheet): string[] {
  const box = fitFigure(boxOf(s, FERN_AREA), FERN.height / FERN.width);
  const layer = s.layer(box, FERN_LAYER);
  // the row of dimension as the pages of the following chapters have it: the name at its left, the number from the count of boxes at its right
  const row = boxOf(s, FERN_ROW);
  const [cx, cy] = [(box.x0 + box.x1) / 2, (row.y0 + row.y1) / 2];
  const half = Math.max(widthOf(s, s.book.word("readout.dim"), "label"), (box.x1 - box.x0) / 2);
  const name = s.label("readout.dim", cx - half, cy, { align: "left" });
  const number = s.num(cx + half, cy, boxesDimensionOf(FERN) ?? 0, { digits: 2, tone: "ink", align: "right" });
  return [layer, name, number];
}

/** the steps of the second half of the page, in the order of the chapter */
export const SECOND: Plan[] = [
  { id: "sieve", layout: "pair", build: sieve },
  { id: "dust", layout: "pair", build: dust },
  { id: "scale", layout: "solo", acts: ["scale"], build: scale },
  { id: "boxes", layout: "pair", build: boxes },
  { id: "finer", layout: "pair", acts: ["finer"], build: finer },
  { id: "slope", layout: "rows", build: slope },
  { id: "coasts", layout: "solo", build: coasts },
  { id: "test", layout: "pair", acts: ["test"], build: test },
  { id: "rough", layout: "solo", build: rough },
  { id: "next", layout: "pair", build: next },
];

/** the value each act of the second half starts at */
export const SECOND_START: Record<string, number> = { scale: ACT_RANGE.scale.start, finer: ACT_RANGE.finer.start, test: ACT_RANGE.test.start };
