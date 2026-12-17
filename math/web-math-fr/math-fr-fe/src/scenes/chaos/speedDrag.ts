import { TITLES, heightOf, nameGap, unitOf, widthOf } from "@/scenes/chaos/speedKit";
import { BALL_BAND, BALL_RATE, GLYPH, RATE, ROAD, WAY, WAY_BAND, chartOf, middleOf } from "@/scenes/chaos/speedSpecs";
import { TEXT_SIZES, unitPx } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn, roomNear } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { plainTo } from "@/scenes/stage/plain";
import { SWEEP_AT, SWEEP_JUMP, SWEEP_OVER, layOf } from "@/scenes/stage/sheet";
import type { Box, Lay, Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { MOMENT, brakeSpeed, brakeWay, hillHeight, hillSlope, throwHeight, throwSpeed } from "@/systems/derivative";

/**
 * steps 6 to 9 of the page on the derivative (tangent, function, sign, slope): the reader moves a point along a curve with the mouse or a finger, and
 * the tangent, the number and the second graph follow it. the dot of each step is moved by the value of an act named like the step; what stands on
 * it is read from the picture as it is drawn (`Sheet.moving`), so it follows the dot while it goes over the curve by itself, too
 */

// the tangent is this share of the width of its graph on each side of its point, so it is longer than half the graph; on the graphs of a stack and
// of the road it is kept to the half length that fits
const TANGENT_SHARE = 0.3;
const TANGENT_HALF_STACK = 11;
const ROAD_HALF = 14;
// the gap between a record that follows a point and the lines near it, in stage units
const RECORD_GAP = 1.5;
// the moment the ball stands at its highest, and the mark of the road the step slope starts at
const VERTEX = MOMENT;
const HILL_START = 100;
// the run of the triangle of the step slope: one hundred metres, and the rise it gives there
const RUN = 100;
// the digits the readouts show after the point
const DIGITS = { speed: 1, slope: 3, percent: 0 };
// where the words rise and fall stand under the curve of the ball: the moments and the height, in metres
const WORDS_AT = { rise: 1.25, fall: 2.75, height: 4.5 };
// the sign of the road: its widest text in glyphs and the room round it in pixels
const SIGN = { glyphs: 4, room: 14, rows: 1.8 };
// the record of a derivative, ds/dt = 10 м/с: its width in glyphs and its rows of text
const RECORD = { chars: 13, rows: 2 };
// the notations of the derivative, ds/dt = s′ = ṡ, with the width in glyphs of each part: the formula is wrapped between them where the row does not fit
const NOTES = [
  { tex: () => "\\frac{ds}{dt}", chars: 3 },
  { tex: () => "=s'", chars: 3 },
  { tex: () => "=\\dot{s}", chars: 4 },
];
// the time the tie of the two dots of a pair of graphs waits after the dot has passed the title of the lower graph on its first pass, in seconds
const TIE_AFTER_TITLE = 0.25;
// the room the notations keep from the corner of the graph they stand in, in stage units
const NOTES_PAD = 1.5;

type Read0 = Read<Items>;
const frameOf = (read: Read0, axes: string): Box => ({ x0: read.value(axes, "x0"), y0: read.value(axes, "y0"), x1: read.value(axes, "x1"), y1: read.value(axes, "y1") });

/** a record of a derivative of this many glyphs and rows of the main text, on this sheet's stage: its width and height in stage units */
const roomOfRecord = (s: Sheet): { w: number; h: number } => ({ w: RECORD.chars * 0.5 * heightOf(s, "main"), h: RECORD.rows * 1.2 * heightOf(s, "main") });

/** the slope of the line through the point of a curve at the moment `t` as the page draws it, as a unit step of the plot: the way the tangent runs */
function directionAt(box: Box, spec: AxesSpec, fn: (t: number) => number, t: number): Point {
  const [xMin, xMax] = [spec.xMin ?? 0, spec.xMax];
  const rate = (fn(t + 1e-4) - fn(t - 1e-4)) / 2e-4;
  const [dx, dy] = [(box.x1 - box.x0) / (xMax - xMin), ((box.y1 - box.y0) / (spec.yMax - spec.yMin)) * rate];
  const length = Math.hypot(dx, dy) || 1;
  return [dx / length, dy / length];
}

/**
 * the record `rate` of a curve that stands beside the point the reader moves: the number in it is the derivative at the moment of the point, read from the
 * picture, and its place is the free place nearest beside the point, clear of the curve and of the tangent the point stands on
 */
function recordBeside(s: Sheet, c: { box: Box; spec: AxesSpec; fn: (t: number) => number; half: number }, point: { moment: (read: Read0) => number }, act: string, from: number, tex: (v: number) => string, rate: (t: number) => number): string {
  const { box, spec, fn, half } = c;
  const [xMin, xMax] = [spec.xMin ?? 0, spec.xMax];
  const size = roomOfRecord(s);
  const curve = Array.from({ length: 41 }, (_, i): Point => mapIn(box, spec, xMin + ((xMax - xMin) * i) / 40, fn(xMin + ((xMax - xMin) * i) / 40)));
  // the places already found, by the moment to a thousandth: the act is read many times a frame, and the search looks at every place of a grid
  const kept = new Map<number, Point>();
  const place = (value: number): Point => {
    const t = Math.max(xMin, Math.min(xMax, value));
    const key = Math.round(t * 1000);
    const known = kept.get(key);
    if (known) return known;
    const at = mapIn(box, spec, t, fn(t));
    const [ux, uy] = directionAt(box, spec, fn, t);
    const line: Point[] = [[at[0] - ux * half, at[1] - uy * half], [at[0] + ux * half, at[1] + uy * half]];
    const found = roomNear(at, size, box, [curve, line], RECORD_GAP);
    if (kept.size > 400) kept.clear();
    kept.set(key, found);
    return found;
  };
  const [x, y] = place(from);
  const record = s.record(tex, rate(from), (read) => rate(point.moment(read)), x, y, RECORD);
  s.follow(record, act, place);
  return record;
}

// --- step 6, tangent ---

function tangent(s: Sheet): string[] {
  const box = s.lay.chartF;
  const axes = s.graph(box, WAY, TITLES);
  const curve = s.curve(box, WAY, brakeWay);
  const half = TANGENT_SHARE * (box.x1 - box.x0);
  const point = s.moving(box, WAY, brakeWay, axes, { act: "tangent", from: MOMENT }, { half });
  s.say(point.line, "tangent.name");
  const value = recordBeside(s, { box, spec: WAY, fn: brakeWay, half }, point, "tangent", MOMENT, (v) => `\\frac{ds}{dt}=${plainTo(v, DIGITS.speed)}\\ \\text{${unitOf(s, "ms")}}`, brakeSpeed);
  return [axes, curve, point.line, point.dot, value];
}

// --- steps 7 and 8, the graph of a curve over the graph of its derivative ---

/** the plots of the upper and the lower graph and the room of the record that goes with them, from the builder's layout of a stack */
function twoGraphs(lay: Lay, o: { equal?: boolean; full?: boolean }): [Box, Box, Box] {
  const [upper, lower] = lay.stack(2, o);
  return [upper, lower, lay.note];
}

/** the dot on the lower graph that stands under the moving dot of the upper one, with the vertical line that joins them */
function below(s: Sheet, upper: { dot: string; moment: (read: Read0) => number }, graph: { axes: string; spec: AxesSpec; box: Box }, fn: (t: number) => number, from: number): string {
  const start = mapIn(graph.box, graph.spec, from, fn(from));
  const low = s.dot(start[0], start[1], { solo: true, tone: "two", trail: 0 });
  s.link(low, "x", (read) => mapIn(frameOf(read, graph.axes), graph.spec, upper.moment(read), 0)[0]);
  s.link(low, "y", (read) => mapIn(frameOf(read, graph.axes), graph.spec, upper.moment(read), fn(upper.moment(read)))[1]);
  return low;
}

/**
 * the seconds after the entry of the step that the dot has gone by on its first pass over the whole curve past the title of the lower graph: a line that
 * joins the two dots stands from then on, so it never crosses the title that stands over the left end of the lower graph
 */
function afterTitle(s: Sheet, bottom: Box, vertical: string): number {
  const [title, plot] = [widthOf(s, s.book.word(vertical), "label"), bottom.x1 - bottom.x0];
  return SWEEP_AT + SWEEP_JUMP + (Math.min(1, title / plot) * SWEEP_OVER) + TIE_AFTER_TITLE;
}

function derived(s: Sheet): string[] {
  const [top, bottom] = twoGraphs(s.lay, { full: !s.lay.narrow });
  const axesU = s.graph(top, WAY_BAND, { vertical: "axis.path" });
  s.curve(top, WAY_BAND, brakeWay);
  const axesL = s.graph(bottom, RATE, { vertical: "axis.rate", time: "axis.time", wrapTitle: true });
  const point = s.moving(top, WAY_BAND, brakeWay, axesU, { act: "function", from: MOMENT, sweep: true }, { half: TANGENT_HALF_STACK });
  const trace = s.curve(bottom, RATE, brakeSpeed, { solo: true, tone: "two", upTo: MOMENT });
  s.link(trace, "upTo", (read) => point.moment(read));
  const low = below(s, point, { axes: axesL, spec: RATE, box: bottom }, brakeSpeed, MOMENT);
  s.tie(point.dot, mapIn(top, WAY_BAND, MOMENT, brakeWay(MOMENT)), low, mapIn(bottom, RATE, MOMENT, brakeSpeed(MOMENT)), { tone: "muted", at: afterTitle(s, bottom, "axis.rate") });
  // the three notations of the derivative, set as one formula: on a wide stage in the free corner of the upper graph over its curve, on a phone under the graphs
  const [w, h] = [NOTES.reduce((n, part) => n + part.chars, 0) * 0.5 * heightOf(s, "main"), 2 * 1.2 * heightOf(s, "main")];
  const [cx, cy] = s.lay.narrow ? middleOf(s.lay.note) : [top.x0 + NOTES_PAD + w / 2, top.y1 - NOTES_PAD - h / 2];
  s.wrapped(NOTES, cx, cy, { rows: 2 });
  return [trace, low, point.dot];
}

function sign(s: Sheet): string[] {
  const [top, bottom, note] = twoGraphs(s.lay, { equal: true });
  const axesU = s.graph(top, BALL_BAND, { vertical: "axis.ball" });
  s.curve(top, BALL_BAND, throwHeight);
  const axesL = s.graph(bottom, BALL_RATE, { vertical: "axis.rate", time: "axis.time", wrapTitle: true });
  const line = s.curve(bottom, BALL_RATE, throwSpeed, { tone: "two" });
  const zero = mapIn(bottom, BALL_RATE, 0, 0)[1];
  s.seg(bottom.x0, zero, bottom.x1, zero, { tone: "ink", weight: 2 });
  const point = s.moving(top, BALL_BAND, throwHeight, axesU, { act: "sign", from: VERTEX }, { half: TANGENT_HALF_STACK });
  const low = below(s, point, { axes: axesL, spec: BALL_RATE, box: bottom }, throwSpeed, VERTEX);
  s.tie(point.dot, mapIn(top, BALL_BAND, VERTEX, throwHeight(VERTEX)), low, mapIn(bottom, BALL_RATE, VERTEX, throwSpeed(VERTEX)), { tone: "muted" });
  const [rise, fall] = [mapIn(top, BALL_BAND, WORDS_AT.rise, WORDS_AT.height), mapIn(top, BALL_BAND, WORDS_AT.fall, WORDS_AT.height)];
  s.label("rise.name", rise[0], rise[1], { align: "center" });
  s.label("fall.name", fall[0], fall[1], { align: "center" });
  const [cx, cy] = middleOf(note);
  const value = s.record((v) => `\\frac{dh}{dt}=${plainTo(v, DIGITS.speed)}\\ \\text{${unitOf(s, "ms")}}`, throwSpeed(VERTEX), (read) => throwSpeed(point.moment(read)), cx, cy, RECORD);
  return [point.dot, point.line, line, value];
}

// --- step 9, slope ---

function slope(s: Sheet): string[] {
  const box = s.lay.narrow ? s.lay.chart : s.lay.chartF;
  const c = chartOf(box, ROAD);
  const axes = s.graph(box, ROAD, { vertical: "axis.height", time: "axis.dist" });
  const curve = s.curve(box, ROAD, hillHeight);
  // the triangle of the road at the mark 100: a run of 100 metres forward, and the rise of the road over it, both numbers at their legs on both stages
  const [start, end] = [c.at(HILL_START, hillHeight(HILL_START)), c.at(HILL_START + RUN, hillHeight(HILL_START) + hillSlope(HILL_START) * RUN)];
  const legH = s.seg(start[0], start[1], end[0], start[1], { tone: "muted" });
  const legV = s.seg(end[0], start[1], end[0], end[1], { tone: "one", weight: 2 });
  const [label, gap] = [heightOf(s, "label"), nameGap(s)];
  s.lit((start[0] + end[0]) / 2, start[1] - label / 2 - gap, `${RUN} ${unitOf(s, "m")}`, { align: "center", tone: "muted" });
  s.lit(end[0] - gap, (start[1] + end[1]) / 2, `${hillSlope(HILL_START) * RUN} ${unitOf(s, "m")}`, { align: "right", tone: "one" });
  // the scale of the picture: a metre of height is drawn larger than a metre of distance, so the road is steeper to the eye than it is; the words stand over the
  // road, at the top of the graph, right of the record on a wide stage, where nothing else is
  s.caption("slope.scale", box.x0 + (s.narrow ? 0.34 : 0.64) * (box.x1 - box.x0), box.y1 - 2.4 * gap - label / 2, 2);
  const point = s.moving(box, ROAD, hillHeight, axes, { act: "slope", from: HILL_START }, { half: ROAD_HALF });
  // the record of the slope and the road sign: in the free corner of the graph over the road on a wide stage, in the panel under the graph on a phone
  const sizes = roomOfRecord(s);
  const px = unitPx(s.narrow);
  const [signW, signH] = [(SIGN.glyphs * GLYPH * TEXT_SIZES.number + SIGN.room) / px, (TEXT_SIZES.number * SIGN.rows) / px];
  const area = s.lay.side;
  const [recordAt, signAt]: Point[] = s.narrow
    ? [[area.x0 + (area.x1 - area.x0) * 0.3, (area.y0 + area.y1) / 2], [area.x0 + (area.x1 - area.x0) * 0.78, (area.y0 + area.y1) / 2]]
    : [[box.x0 + sizes.w / 2 + 2, box.y1 - sizes.h / 2 - 1], [box.x0 + sizes.w + 4 + signW / 2, box.y1 - sizes.h / 2 - 1]];
  const value = s.record((v) => `\\frac{dh}{dx}=${plainTo(v, DIGITS.slope)}`, hillSlope(HILL_START), (read) => hillSlope(point.moment(read)), recordAt[0], recordAt[1], RECORD);
  s.frame(signAt[0] - signW / 2, signAt[1] - signH / 2, signAt[0] + signW / 2, signAt[1] + signH / 2, { tone: "ink", weight: 2 });
  const percent = s.num(signAt[0], signAt[1], hillSlope(HILL_START) * 100, { tone: "ink", align: "center", unit: "%", digits: DIGITS.percent, solo: true });
  s.link(percent, "value", (read) => hillSlope(point.moment(read)) * 100);
  return [legH, legV, point.line, point.dot, curve, value];
}

export const DRAG: Plan[] = [
  { id: "tangent", layout: "pair", acts: ["tangent"], build: tangent },
  { id: "function", layout: "stack", acts: ["function"], build: derived },
  { id: "sign", layout: "stack", acts: ["sign"], build: sign },
  { id: "slope", layout: "pair", acts: ["slope"], build: slope },
];

/** the graph a step lets the reader drag a point along: its plot on a stage and the range it stands for */
const DRAGGED: Record<string, (lay: Lay) => { box: Box; spec: AxesSpec }> = {
  tangent: (lay) => ({ box: lay.chartF, spec: WAY }),
  function: (lay) => ({ box: twoGraphs(lay, { full: !lay.narrow })[0], spec: WAY_BAND }),
  sign: (lay) => ({ box: twoGraphs(lay, { equal: true })[0], spec: BALL_BAND }),
  slope: (lay) => ({ box: lay.narrow ? lay.chart : lay.chartF, spec: ROAD }),
};

/** the moment, or the mark of the road, that a point of the stage at x is over on the graph a step lets the reader drag along, kept inside the graph */
export function momentAt(step: string, x: number, narrow: boolean): number {
  const graph = DRAGGED[step]?.(layOf(narrow));
  if (!graph) return 0;
  const [from, to] = [graph.spec.xMin ?? 0, graph.spec.xMax];
  return Math.max(from, Math.min(to, from + ((x - graph.box.x0) / (graph.box.x1 - graph.box.x0)) * (to - from)));
}

// the number of steps of the slider that stands for dragging the point, for a reader with no pointer: it runs over the whole graph
const SLIDER_STEPS = 200;

/** the range of the slider that does what dragging the point of a step does: the whole graph, in steps of its two-hundredth */
export function dragRange(step: string): { min: number; max: number; step: number } {
  const spec = DRAGGED[step]?.(layOf(false)).spec ?? WAY;
  const [min, max] = [spec.xMin ?? 0, spec.xMax];
  return { min, max, step: (max - min) / SLIDER_STEPS };
}

/** the steps that hand the reader a point to drag, and the value each act starts at */
export const DRAG_START: Record<string, number> = { tangent: MOMENT, function: MOMENT, sign: VERTEX, slope: HILL_START };
