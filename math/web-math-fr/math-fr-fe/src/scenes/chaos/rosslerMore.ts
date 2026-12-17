import {
  BEGIN,
  HEIGHT_N,
  HUMP_OVER,
  HUMP_SPEC,
  KNOB,
  MARKS_N,
  PEAKS_OVER,
  STRIP_SPEC,
  TOP_SECONDS,
  TOP_SPAN,
  WINDOW,
  X_SPEC,
  axisLetters,
  boxOf,
  chartWithStrips,
  heightOf,
  plotOf,
  timeNumbers,
  titleOver,
  widthOf,
} from "@/scenes/chaos/rosslerKit";
import { LOOP_TIME, chartOf, humpOf, peakSpot, spaceItem, stripOf, topItem } from "@/scenes/chaos/rosslerParts";
import { settingText } from "@/scenes/chaos/rosslerText";
import { prepareView } from "@/scenes/chaos/rosslerView";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn, propsOf, valueRow } from "@/scenes/stage/parts";
import { plain, plainTo } from "@/scenes/stage/plain";
import { lazyOf } from "@/scenes/stage/prepare";
import { splitEven } from "@/scenes/stage/sheet";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { CHAOS, CS, PAIRS, peaksOf, seriesOf } from "@/systems/rosslerRun";

/**
 * steps 7 to 13 of the page on stretching and folding (peaks, knob, one, double, chaos, hump, next): the heights of the throws as numbers, the setting c that
 * decides how far the point may go, the heights at the four settings as marks on a line, and each peak against the next one on a curve with a single hump
 */

// the setting of the steps that choose between settings: one, the two of the step double, and the chaotic one
const [ONE_C, TWO_C, FOUR_C, CHAOS_C] = CS;
// the second picture of the step double stands behind the first with this share of its strength
const BEHIND = 0.4;
// the index of a peak stands over its dot, in heights of a number, and its height stands in the list with the same index, in this many digits after the sign
const INDEX_RISE = 1.3;
const LIST_DIGITS = 1;
// the list of the heights stands in rows of this many cells; the room it takes in the side box (the head, then the rows), from the bottom of the box, in stage units on a
// wide stage and on a phone: where its head stands, the step between its rows, and the middle of its first cell with the step between its cells
const LIST_ROWS = 2;
const LIST = {
  wide: { head: 21, row: 5.4, left: 6, cell: 11, floor: 15 },
  narrow: { head: 29, row: 7, left: 16, cell: 31, floor: 21 },
};
// the share of the side box on a wide stage the picture of the path keeps over the list, from its bottom
const SPACE_OVER_LIST = 24;
// the seconds a name or a number comes in
const COMES_OVER = 0.3;
// the width of a record in glyphs: `c=2,5`, and the room between the record and the name that stands beside it, in stage units
const SETTING_CHARS = 7;
const BESIDE = 2;
// the place of the record of c over the chart, as a share of the chart's width from its left end
const RECORD_AT = 0.45;
// the place of the record of c on the plot of each peak against the next, in the values of the plot: under the curve of the points, clear of them and of the titles
const RECORD_CORNER = [6.5, 3] as const;
// the lines the name of the heights is set in over a strip on a phone, where a line of it is wider than the room beside the record of c; the room a plate keeps
// over the end of a line, and the step of the lines of a text in heights of the text
const HEADING_ROWS = { wide: 1, narrow: 2 };
const HEADING_GAP = 1.4;
const LINE_STEP = 1.25;
// the settings of the step double, and the loop of the other one that stands behind the chosen one
const PAIR_C = [TWO_C, FOUR_C];

const HUMP = humpOf(HUMP_SPEC);
const CHART = chartOf(X_SPEC);
const STRIP = stripOf(STRIP_SPEC);

/** the picture of the path in space in the box beside the chart: at a setting c over the time the chart covers; `o` adds the second setting and the side look */
function space(s: Sheet, c: number, o: { side?: number; second?: number; other?: number; to?: number; over?: number; hide?: boolean; tall?: boolean } = {}): string {
  const side = boxOf(s, o.tall ? "sideC" : "side");
  // `over` keeps the room of a list under the picture, on a wide stage
  const zone = o.over !== undefined && !s.narrow ? { ...side, y0: side.y0 + o.over } : side;
  const props = { ...zone, c, from: 0, to: o.to ?? LOOP_TIME, head: 1, c2: o.other ?? c, second: o.second ?? 0 };
  return s.use("space", spaceItem, props, { ...(o.side === undefined ? {} : { side: o.side }), ...(o.hide ? { hide: true } : {}) });
}

/** the chart of x against time with the numbers of a graph round it and its two letters; the chart item is the same on every step that shows it */
function chart(s: Sheet, box: Box, c: number, upTo: number): string {
  s.graph(box, X_SPEC);
  axisLetters(s, box, "x", "t");
  timeNumbers(s, box, X_SPEC);
  return s.use("xt", CHART, { ...propsOf(box), c, upTo, dots: 1 });
}

/** the height of the first line of a text of this many lines that stands just over a plot's top edge, clear of the lines that end there */
function overTop(s: Sheet, top: number, rows: number): number {
  const label = heightOf(s, "label");
  return top + HEADING_GAP + label / 2 + (rows - 1) * label * LINE_STEP;
}

/** the name of the heights of the peaks, over the right end of the strips of a chart: in one line on a wide stage and two on a phone */
function heading(s: Sheet, x: number, top: number): string {
  const rows = s.narrow ? HEADING_ROWS.narrow : HEADING_ROWS.wide;
  // its lines are centred, so the centre stands half the widest line left of the right end
  const widest = Math.max(...splitEven(s.book.word("peak.name"), rows).map((line) => line.length));
  return s.caption("peak.name", x - widthOf(s, widest, "label") / 2, overTop(s, top, rows), rows);
}

/** the record of the setting c that the picture shows now, over the chart, as a formula with its number, read from the chart */
function setting(s: Sheet, box: Box, item: string): string {
  const x = box.x0 + RECORD_AT * (box.x1 - box.x0);
  return s.record((value) => settingText(value).replace(" = ", "="), CHAOS_C, (read: Read<Items>) => read.value(item, "c" as "x0"), x, titleOver(s, box), { chars: SETTING_CHARS });
}

// --- step 7, peaks ---

function peaks(s: Sheet): string[] {
  s.need(lazyOf(prepareView));
  const box = plotOf(s, "chart");
  // the path in space is a side item on a wide stage, over the list; a phone has no room for it
  const sp = space(s, CHAOS, { to: 0, over: SPACE_OVER_LIST, hide: true });
  s.cue(sp, "to", WINDOW, BEGIN, PEAKS_OVER);
  const xt = chart(s, box, CHAOS, 0);
  s.cue(xt, "upTo", WINDOW, BEGIN, PEAKS_OVER);
  // each peak has its index over its dot, and its height stands in the list under the same index, coming as the path reaches the peak
  const list = peaksOf(seriesOf(CHAOS), 0).slice(0, HEIGHT_N);
  const em = heightOf(s, "number");
  const cells = list.map((peak, i) => `${i + 1}: ${plainTo(peak.v, LIST_DIGITS)}`);
  const times = list.map((peak) => BEGIN + (peak.t / WINDOW) * PEAKS_OVER);
  list.forEach((_, i) => {
    const at: Point = peakSpot(X_SPEC, box, CHAOS, i);
    const index = s.num(at[0], at[1] + em * INDEX_RISE, i + 1, { tone: "two", whole: true, off: true });
    s.cue(index, "alpha", 1, times[i], COMES_OVER);
  });
  // the list: its head, then its cells in rows of the same length
  const side = boxOf(s, "side");
  const at = s.narrow ? LIST.narrow : LIST.wide;
  const perRow = Math.ceil(list.length / LIST_ROWS);
  s.label("peak.name", side.x0, side.y0 + at.head, { align: "left" });
  for (let row = 0; row < LIST_ROWS; row += 1) {
    const [from, to] = [row * perRow, Math.min(list.length, (row + 1) * perRow)];
    valueRow(s, () => cells.slice(from, to), side.x0 + at.left, side.y0 + at.floor - row * at.row, at.cell, "two", times.slice(from, to));
  }
  return [xt];
}

// --- step 8, knob ---

function knob(s: Sheet): string[] {
  s.need(lazyOf(() => seriesOf(KNOB.start)));
  const frame = boxOf(s, "chart");
  const main = heightOf(s, "main");
  // the top view takes the frame less the room of the record of c at its top
  const top = s.own("top", topItem, { ...frame, y1: frame.y1 - 2 * main, c: KNOB.start, t: 0 }, { solo: true });
  s.link(top, "t", (read: Read<Items>) => read.loop(TOP_SECONDS) * TOP_SPAN);
  const sp = space(s, KNOB.start);
  s.act("knob", (value) => ({ [top]: { c: value }, [sp]: { c: value } }));
  // the record of the setting, and its name beside it
  const x = (frame.x0 + frame.x1) / 2;
  const y = frame.y1 - main;
  const record = s.record((value) => settingText(value).replace(" = ", "="), KNOB.start, (read: Read<Items>) => read.value(top, "c" as "x0"), x, y, { chars: SETTING_CHARS });
  s.label("knob.name", x + (SETTING_CHARS * 0.5 * main) / 2 + BESIDE, y, { align: "left", tone: "sky" });
  // the circle is named: it is the path seen from above, in the lower left corner of its frame, clear of the record and of the crossing lines
  s.label("view.top", frame.x0 + 1.5, frame.y0 + heightOf(s, "label"), { align: "left" });
  return [top, record];
}

// --- steps 9 to 11, one, double, chaos ---

/** a step that chooses a setting c: the chart of x at it with its peaks, one strip of the heights of the peaks for each setting named, and the path in space */
function choose(s: Sheet, act: string, start: number, strips: number[]): string[] {
  s.need(lazyOf(() => strips.map((c) => seriesOf(c))));
  const { chart: box, strips: boxes } = chartWithStrips(s, strips.length);
  const xt = chart(s, box, start, WINDOW);
  const two = strips.length > 1;
  const sp = space(s, start, two ? { tall: true, second: BEHIND, other: PAIR_C.find((c) => c !== start) } : { tall: true });
  const marks = strips.map((c, i) => s.own(`strip${i}`, STRIP, { ...propsOf(boxes[i]), c, n: MARKS_N }));
  // the heights of the peaks are named once over the strip, or the setting each strip stands for is named over it
  if (two) strips.forEach((c, i) => s.lit((boxes[i].x0 + boxes[i].x1) / 2, overTop(s, box.y1, 1), plain(c), { tone: "two", align: "center" }));
  else heading(s, boxes[0].x1, box.y1);
  const record = setting(s, box, xt);
  s.act(act, (value) => ({ [xt]: { c: value }, [sp]: { c: value, ...(two ? { c2: PAIR_C.find((c) => c !== value) ?? value } : {}) } }));
  return [xt, ...marks, record];
}

// --- steps 12 and 13, hump and next ---

/** the plot of each peak against the next one, on the plane of the two: `n` pairs are there at the start, and `grow` brings the rest in one by one */
function hump(s: Sheet, n: number, grow: boolean): string[] {
  s.need(lazyOf(prepareView));
  const box = plotOf(s, "chart");
  s.graph(box, HUMP_SPEC, { vertical: "axis.following", time: "axis.this" });
  const plot = s.use("hump", HUMP, { ...propsOf(box), n });
  if (grow) {
    s.cue(plot, "n", PAIRS, BEGIN, HUMP_OVER);
    space(s, CHAOS, { side: 1 });
    // the setting the points were made at, written as on the step chaos, in the empty part of the plot under the points
    const [x, y] = mapIn(box, HUMP_SPEC, RECORD_CORNER[0], RECORD_CORNER[1]);
    s.formula(() => settingText(CHAOS_C).replace(" = ", "="), x, y, { chars: SETTING_CHARS });
  }
  return [plot];
}

function next(s: Sheet): string[] {
  const hero = hump(s, PAIRS + 1, false);
  // the rule of the chapter handed on: each peak is a function of the one before it
  const side = boxOf(s, "side");
  s.formula(() => "x_{n+1}=f(x_n)", (side.x0 + side.x1) / 2, (side.y0 + side.y1) / 2, { chars: 9 });
  return hero;
}

export const MORE: Plan[] = [
  { id: "peaks", layout: "pair", build: peaks },
  { id: "knob", layout: "pair", acts: ["knob"], build: knob },
  { id: "one", layout: "pair", acts: ["cOne"], build: (s) => choose(s, "cOne", ONE_C, [ONE_C]) },
  { id: "double", layout: "pair", acts: ["cTwo"], build: (s) => choose(s, "cTwo", TWO_C, PAIR_C) },
  { id: "chaos", layout: "pair", acts: ["cChaos"], build: (s) => choose(s, "cChaos", CHAOS_C, [CHAOS_C]) },
  { id: "hump", layout: "pair", build: (s) => hump(s, 0, true) },
  { id: "next", layout: "pair", build: next },
];
