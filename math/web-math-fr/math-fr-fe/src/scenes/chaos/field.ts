import type { Pen } from "@/components/Plot";
import { GROUND, INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { STAGE_H, STAGE_W, lerp, ramp, sBox, sDot, sLine, sRing, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Act, Fade, Set, Top } from "@/storylines/chaos/field";
import { integrate } from "@/systems/flow";
import type { Field } from "@/systems/flow";

type Point = [number, number];
type Paced = Fade;
type Shift = { from: number; to: number; s: number };
export type Room = { w: number; h: number };
type Walk = { pts: Point[]; at: (t: number) => number };
export type Space = { gap: number; pad: number };

export type Values = { h: number; start: number; go: number };
export const DEFAULTS: Values = { h: 0.25, start: 10, go: 0 };
export type Data = { values: Values };

/** the lengths of a step the slider offers, in hours; each divides the hour, so every walk ends at one hour */
export const LENGTHS = [1, 0.5, 0.25, 0.125, 0.0625];

// the decay rule of the page: the amount falls at K times itself per hour
const K = 0.8;
const HIGH = 10;
const LOW = 5;
const WALK_H = 0.5;
// the walks end and the error is measured at this time, in hours
const SPAN = 1;
const T_MAX = 2.5;
const X_MAX = 11;
export const START_MIN = 0.5;
export const START_MAX = 10.5;
const START_PLACES = 10;
const OTHERS = [2, 4, 6, 8];
// three made-up futures from 10, drawn before the rule is
const GUESSES: ((t: number) => number)[] = [(t) => HIGH - 5 * t, (t) => HIGH - 1.2 * t, (t) => HIGH / (1 + 4 * t)];

const CURVE_N = 250;
const DT = T_MAX / CURVE_N;
const AT_SPAN = Math.round(SPAN / DT);
const SAMPLES = 16;

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;

const PLOT = { x0: 12, y0: 16, x1: 94, y1: 68 };
const SX = (PLOT.x1 - PLOT.x0) / T_MAX;
const SY = (PLOT.y1 - PLOT.y0) / X_MAX;
const TICK_T = 0.5;
const TICK_DOWN = 3.5;
const TICK_LEFT = 4.8;
const NAME_UP = 2.5;
const SIZE = 2.2;
const CALC_SIZE = 2.3;
const THIN = 1;

const BAR_X = [36, 62];
const BAR_W = 8;
const AXIS_W = 0.5;
const ARROW_OFF = 7;
const LABEL_OFF = 2;
const LABEL_DOWN = 3;
const RISES: [number, number][] = [[0.1, 0.4], [0.7, 1]];
const ARROWS: [number, number][] = [[0.4, 0.7], [1, 1.3]];
const LABELS: [number, number][] = [[0.6, 0.8], [1.2, 1.4]];
// the opening step counts as on show once the axes have folded back this far, where the columns start to return
const OPEN = 0.6;

const T_S = 1.2;
const SHORT = 4;
const STROKE_LEN = 10;
const STROKE_WEIGHT = 2.5;
const STROKE_LABEL = 6;
const HEAD = 1.6;
const HEAD_ANGLE = 0.5;
const DOWN = -Math.PI / 2;

const COLS = 14;
const ROWS = 10;
const ROW_GAP = 0.07;
const FIELD_LEN = 3.4;
const FIELD_ALPHA = 0.75;
const NEAR = 6;
const NEXT_DIM = 0.5;

const DASH = [6, 5];
const CURVE_WEIGHT = 2.5;
const OTHER_WEIGHT = 1.5;
const WALK_WEIGHT = 2;
const DOT = 3;
const POINT = 5;
const HANDLE = 2.2;
const CALC_DX = 8;
const CALC_DY = 2.6;
const PAD = 0.6;
const BRACKET_DX = 1.4;
const BRACKET_TICK = 0.8;
const BRACKET_WEIGHT = 1.6;
// the clear space kept between a label's plate and a point, a curve or another label
const GAP = 1;
// the least clear space, plate margin and bracket tick in pixels, which hold where stage units shrink on a phone
const GAP_PX = 3;
const PAD_PX = 2;
const TICK_PX = 4;
// the least size of text in pixels (scenes/kit sText), which makes labels taller than their size on a phone
const LEAST = 9;
const ROW_Y = [8, 3.5];
// the least space between two labels on one line, in heights of a line, so they do not read as one
const SIDE_GAP = 2;
// the name of the time axis stands under its marks, where no curve passes
const NAME_DOWN = 8;

const GLIDE = 0.6;
const SPLIT = 0.9;
const SLIDE_TIME = 1.5;

const decay: Field = ([x]) => [-K * x];
const speedAt = (v: number) => decay([v], 0)[0];
const X = (t: number) => PLOT.x0 + t * SX;
const Y = (v: number) => PLOT.y0 + v * SY;
/** the direction of the rule's stroke at a height, as an angle on the stage */
const angleAt = (v: number) => Math.atan2(speedAt(v) * SY, SX);
const trim = (v: number) => String(Number(v.toFixed(2)));
const fixed = (v: number) => v.toFixed(2);
const lerpPoint = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** an eased fade read back as the share of its time passed, so steps inside one entry keep an even pace */
const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));

function pacedOf(fade: Fade): Paced {
  return {
    axes: paced(fade.axes),
    stroke: paced(fade.stroke),
    field: paced(fade.field),
    follow: paced(fade.follow),
    walk: paced(fade.walk),
    error: paced(fade.error),
    shorter: paced(fade.shorter),
    starts: paced(fade.starts),
    next: paced(fade.next),
  };
}

/** the exact curve from a start, worked out by the page's own integrator with a fine Runge-Kutta step */
function curveOf(start: number): Float64Array {
  return integrate(decay, [start], DT, CURVE_N + 1, "rk4").xs;
}

function onCurve(xs: Float64Array, t: number): number {
  const u = Math.max(0, Math.min(CURVE_N, t / DT));
  const i = Math.min(CURVE_N - 1, Math.floor(u));
  return lerp(xs[i], xs[i + 1], u - i);
}

/** the computer's walk from a start with steps of h hours, by Euler's method, up to one hour */
export function walkOf(start: number, h: number): number[] {
  return Array.from(integrate(decay, [start], h, Math.round(SPAN / h) + 1, "euler").xs);
}

function onWalk(w: number[], h: number, t: number): number {
  const i = Math.max(0, Math.min(w.length - 2, Math.floor(t / h)));
  return lerp(w[i], w[i + 1], t / h - i);
}

/** the exact amount after one hour, the walk's amount, and the gap between them */
export function errorOf(start: number, h: number): { truth: number; end: number; gap: number } {
  const truth = curveOf(start)[AT_SPAN];
  const w = walkOf(start, h);
  const end = w[w.length - 1];
  return { truth, end, gap: Math.abs(end - truth) };
}

/** a start amount held to its range, in tenths */
export function clampStart(v: number): number {
  return Math.max(START_MIN, Math.min(START_MAX, Math.round(v * START_PLACES) / START_PLACES));
}

/** a pointer height on the stage, as a start amount */
export function startAt(sy: number): number {
  return clampStart((sy - PLOT.y0) / SY);
}

export function build(values: Values): Data {
  return { values };
}

export function applyAct(set: Set, values: Values, act: Act | null): Set {
  if (act === "go") return { ...set, go: values.go };
  if (act === "step") return { ...set, h: values.h };
  if (act === "start") return { ...set, start: values.start };
  return set;
}

export function onStep(): Values {
  return DEFAULTS;
}

export function topLine(top: Top, _data: Data, set: Set): string {
  switch (top) {
    case "rule":
      return `${K} × ${HIGH} = ${trim(-speedAt(HIGH))}. ${K} × ${LOW} = ${trim(-speedAt(LOW))}`;
    case "stroke":
      return L("At {{a}}: {{s}} an hour. At {{b}}: {{t}} an hour", { a: HIGH, s: trim(-speedAt(HIGH)), b: LOW, t: trim(-speedAt(LOW)) });
    case "follow":
    case "starts":
      return L("Start: {{x}}", { x: trim(set.start) });
    case "walk": {
      const w = walkOf(set.start, set.h);
      return L("Step: {{h}} h. {{a}} → {{b}} → {{c}}", { h: set.h, a: trim(w[0]), b: trim(w[1]), c: trim(w[w.length - 1]) });
    }
    case "error": {
      const e = errorOf(set.start, set.h);
      return L("True {{c}}. Steps {{w}}. Error {{e}}", { c: trim(e.truth), w: trim(e.end), e: trim(e.gap) });
    }
    case "shorter": {
      const e = errorOf(set.start, set.h);
      return L("Step {{h}} h: {{w}}, error {{e}}", { h: set.h, w: fixed(e.end), e: fixed(e.gap) });
    }
    case "next":
      return L("Step: {{h}} h. Error: {{e}}", { h: set.h, e: fixed(errorOf(set.start, set.h).gap) });
  }
}

// whether the opening step was on show at the last frame, and the clock time it came on show
const opened = { on: false, at: 0 };

/** the seconds since the opening step came on show, so its order plays on every entry; a still picture shows it whole */
function openAge(p: Paced, t: number, playing?: boolean): number {
  const on = p.axes < OPEN;
  if ((on && !opened.on) || t < opened.at) opened.at = t;
  opened.on = on;
  return playing === false ? Infinity : t - opened.at;
}

// the start of the main curve as last aimed at, where it glided from, and when
const held = { aim: HIGH, from: HIGH, at: -Infinity };
const heldAt = (t: number) => lerp(held.from, held.aim, ramp(t - held.at, 0, GLIDE));

function startOf(aim: number, t: number, playing?: boolean): number {
  if (playing === false || t < held.at) {
    Object.assign(held, { aim, from: aim, at: -Infinity });
    return aim;
  }
  if (aim !== held.aim) {
    held.from = heldAt(t);
    held.aim = aim;
    held.at = t;
  }
  return heldAt(t);
}

// the length of a step as last aimed at, the one before, and the clock time of the change
const moved = { aim: WALK_H, from: WALK_H, at: -Infinity };

function shiftOf(aim: number, t: number, playing?: boolean): Shift {
  if (playing === false || t < moved.at) {
    Object.assign(moved, { aim, from: aim, at: -Infinity });
    return { from: aim, to: aim, s: 1 };
  }
  if (aim !== moved.aim) {
    moved.from = moved.aim;
    moved.aim = aim;
    moved.at = t;
  }
  return { from: moved.from, to: moved.aim, s: ramp(t - moved.at, 0, SPLIT) };
}

// the count of presses of the point's button, and the clock time of the last
const pressed = { go: 0, at: -Infinity };

/** how far along the curve the point has slid, in hours: with the step's entry, or again from 0 after each press */
function slideOf(go: number, p: Paced, t: number, playing?: boolean): number {
  if (go === 0 || playing === false) {
    pressed.go = go;
    return p.follow * T_MAX;
  }
  if (go !== pressed.go || t < pressed.at) {
    pressed.go = go;
    pressed.at = t;
  }
  return Math.min(T_MAX, ((t - pressed.at) / SLIDE_TIME) * T_MAX);
}

/** the width and height of a text on the stage, in stage units, in the font sText draws it with */
export function roomOf(pen: Pen, st: Stage, s: string, size: number): Room {
  sText(pen, st, "", 0, 0, INK, "left", size);
  return { w: pen.ctx.measureText(s).width / st.unit, h: Math.max(LEAST, Math.round(size * st.unit)) / st.unit };
}

/** a length on the stage that never falls below a size in pixels */
export const fit = (st: Stage, stage: number, pixels: number) => Math.max(stage, pixels / st.unit);
export const spaceOf = (st: Stage): Space => ({ gap: fit(st, GAP, GAP_PX), pad: fit(st, PAD, PAD_PX) });
/** half the width of a line of this many pixels, on the stage */
export const half = (st: Stage, weight: number) => weight / 2 / st.unit;

/** text on a plate of the page's ground, so strokes behind it do not cross it */
export function plate(pen: Pen, st: Stage, s: string, x: number, y: number, align: CanvasTextAlign, size = SIZE, colour = INK) {
  const { w, h } = roomOf(pen, st, s, size);
  const { pad } = spaceOf(st);
  const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
  sBox(pen, st, left - pad, y - h / 2 - pad, left + w + pad, y + h / 2 + pad, GROUND);
  sText(pen, st, s, x, y, colour, align, size);
}

/** the centre height of a plate whose top stays a gap below a line, so the plate never covers it */
export const under = (line: number, h: number, sp: Space) => line - sp.gap - sp.pad - h / 2;
/** the centre height of a plate whose bottom stays a gap above a line */
export const over =(line: number, h: number, sp: Space) => line + sp.gap + sp.pad + h / 2;

export type Box = { x0: number; y0: number; x1: number; y1: number };
/** what a label keeps clear of: a point or a line through points, r stage units thick on each side, or a box */
export type Mark = { pts: Point[]; r: number } | { box: Box };
/** where a label may stand: the point its text is drawn at and how it is aligned there */
export type Spot = { x: number; y: number; align: CanvasTextAlign };
export type Side = "right" | "left" | "above" | "below" | "right above" | "right below" | "left above" | "left below";
export const SIDES: Side[] = ["right", "below", "above", "left", "right above", "right below", "left above", "left below"];
const STAGE_BOX: Box = { x0: 0, y0: 0, x1: STAGE_W, y1: STAGE_H };
// a diagonal spot stands this share of the clear space along each axis, so its corner keeps the space
const SLANT = Math.SQRT1_2;
// the distances a label may stand from its point, in multiples of the clear space asked for
const FAR = [1, 2, 3];
const ROUND_OFF = 1e-9;

/** the box a plate of this text covers when drawn at a spot, its margin included */
export function plateBox(pen: Pen, st: Stage, s: string, spot: Spot, size = SIZE): Box {
  const { w, h } = roomOf(pen, st, s, size);
  const { pad } = spaceOf(st);
  const left = spot.align === "right" ? spot.x - w : spot.align === "center" ? spot.x - w / 2 : spot.x;
  return { x0: left - pad, y0: spot.y - h / 2 - pad, x1: left + w + pad, y1: spot.y + h / 2 + pad };
}

/**
 * the spots around a point whose plate keeps a clear space d from it, in the order of the sides asked
 * for; then the same at twice and three times the space, for a point inside a ring or among other marks
 */
export function spotsAround(pen: Pen, st: Stage, s: string, at: Point, d: number, sides: Side[] = SIDES, size = SIZE): Spot[] {
  const { h } = roomOf(pen, st, s, size);
  const { pad } = spaceOf(st);
  const across = (side: Side, k: number) => (side.startsWith("right") ? at[0] + k * d + pad : side.startsWith("left") ? at[0] - k * d - pad : at[0]);
  const up = (side: Side, k: number) => (side.endsWith("above") ? at[1] + k * d + pad + h / 2 : side.endsWith("below") ? at[1] - k * d - pad - h / 2 : at[1]);
  return FAR.flatMap((far) =>
    sides.map((side) => {
      const k = (side.includes(" ") ? SLANT : 1) * far;
      const align: CanvasTextAlign = side.startsWith("right") ? "left" : side.startsWith("left") ? "right" : "center";
      return { x: across(side, k), y: up(side, k), align };
    }),
  );
}

const outside = (b: Box, p: Point) => Math.hypot(Math.max(b.x0 - p[0], 0, p[0] - b.x1), Math.max(b.y0 - p[1], 0, p[1] - b.y1));

/** whether a segment passes through a box, by clipping it to the box's four sides */
function crosses(b: Box, p: Point, q: Point): boolean {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  let lo = 0;
  let hi = 1;
  for (const [a, c] of [[-dx, p[0] - b.x0], [dx, b.x1 - p[0]], [-dy, p[1] - b.y0], [dy, b.y1 - p[1]]]) {
    if (a === 0) {
      if (c < 0) return false;
      continue;
    }
    const r = c / a;
    if (a < 0) lo = Math.max(lo, r);
    else hi = Math.min(hi, r);
    if (lo > hi) return false;
  }
  return true;
}

function toSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const k = dx * dx + dy * dy ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy);
}

/** the clear space between a box and a mark; zero or less when they touch */
export function clearance(b: Box, m: Mark): number {
  if ("box" in m) {
    const o = m.box;
    const dx = Math.max(o.x0 - b.x1, b.x0 - o.x1);
    const dy = Math.max(o.y0 - b.y1, b.y0 - o.y1);
    return dx < 0 && dy < 0 ? Math.max(dx, dy) : Math.hypot(Math.max(0, dx), Math.max(0, dy));
  }
  if (m.pts.length === 1) return outside(b, m.pts[0]) - m.r;
  const corners: Point[] = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]];
  let least = Infinity;
  for (let i = 0; i + 1 < m.pts.length; i += 1) {
    const [p, q] = [m.pts[i], m.pts[i + 1]];
    if (crosses(b, p, q)) return -m.r;
    least = Math.min(least, outside(b, p), outside(b, q), ...corners.map((c) => toSegment(c, p, q)));
  }
  return least - m.r;
}

const within = (b: Box, area: Box) => b.x0 >= area.x0 && b.y0 >= area.y0 && b.x1 <= area.x1 && b.y1 <= area.y1;
const leastOf = (b: Box, marks: Mark[]) => marks.reduce((a, m) => Math.min(a, clearance(b, m)), Infinity);

/**
 * the first spot whose plate stays on the stage and keeps a clear space from every mark, hard and
 * soft; failing that, the first that keeps it from the hard marks; failing that, the spot farthest
 * from them. a label drawn there covers no point, ring or line it is placed next to
 */
export function placeOf(pen: Pen, st: Stage, s: string, spots: Spot[], hard: Mark[], soft: Mark[] = [], size = SIZE): { spot: Spot; box: Box } {
  // a spot asked to stand exactly a clear space away counts as clear, whatever the rounding
  const gap = spaceOf(st).gap - ROUND_OFF;
  const tries = spots.map((spot) => {
    const box = plateBox(pen, st, s, spot, size);
    return { spot, box, on: within(box, STAGE_BOX), hard: leastOf(box, hard), soft: leastOf(box, soft) };
  });
  const best =
    tries.find((t) => t.on && t.hard >= gap && t.soft >= gap) ??
    tries.find((t) => t.on && t.hard >= gap) ??
    tries.reduce((a, t) => (Number(t.on) * 1e6 + t.hard > Number(a.on) * 1e6 + a.hard ? t : a));
  return { spot: best.spot, box: best.box };
}

/** the centre of the amount marks, left of the axis and clear of the start ring that stands on it */
function markX(pen: Pen, st: Stage): number {
  const wide = roomOf(pen, st, String(HIGH), SIZE).w;
  return PLOT.x0 - Math.max(TICK_LEFT, HANDLE + half(st, WALK_WEIGHT) + spaceOf(st).gap + wide / 2);
}

/** how far right of the point's centre the bracket stands, so its ticks keep a gap from the point */
function bracketDx(st: Stage): number {
  return Math.max(BRACKET_DX, (POINT + BRACKET_WEIGHT + GAP_PX) / st.unit + fit(st, BRACKET_TICK, TICK_PX));
}
/** the time at a point across the stage */
const timeAt = (x: number) => (x - PLOT.x0) / SX;

/** a segment through a centre at an angle, with an arrow head at its far end of this much opacity */
function drawArrow(pen: Pen, st: Stage, centre: Point, angle: number, len: number, head: number) {
  if (len <= 0) return;
  const dx = (Math.cos(angle) * len) / 2;
  const dy = (Math.sin(angle) * len) / 2;
  const tip: Point = [centre[0] + dx, centre[1] + dy];
  sLine(pen, st, [[centre[0] - dx, centre[1] - dy], tip], SKY, STROKE_WEIGHT);
  withAlpha(pen, head, () => {
    for (const side of [-1, 1]) {
      const a = angle + Math.PI + side * HEAD_ANGLE;
      sLine(pen, st, [tip, [tip[0] + Math.cos(a) * HEAD, tip[1] + Math.sin(a) * HEAD]], SKY, STROKE_WEIGHT);
    }
  });
}

/** the height of a line of marks, and how far under the time axis its marks and its name stand */
function timeMarks(pen: Pen, st: Stage): { tall: number; down: number; name: number } {
  const { gap } = spaceOf(st);
  const tall = roomOf(pen, st, "0", SIZE).h;
  const down = Math.max(TICK_DOWN, tall / 2 + gap);
  return { tall, down, name: Math.max(NAME_DOWN, down + tall + gap) };
}

/**
 * the axes and their marks. the time marks stand a gap under the axis and the time name a gap under
 * them; the amount name stands a gap above the axis and above the start ring at its highest start
 */
function drawAxes(pen: Pen, st: Stage, p: Paced) {
  const slide = ramp(p.axes, 0, 0.5);
  const grow = ramp(p.axes, 0.4, 0.8);
  const { gap } = spaceOf(st);
  const { tall, down, name } = timeMarks(pen, st);
  const top = Math.max(PLOT.y1, Y(START_MAX) + HANDLE + half(st, WALK_WEIGHT));
  const up = Math.max(PLOT.y1 + NAME_UP, top + gap + tall / 2);
  sLine(pen, st, [[lerp(BAR_X[0] - BAR_W, PLOT.x0, slide), PLOT.y0], [lerp(BAR_X[1] + BAR_W, PLOT.x1, grow), PLOT.y0]], MUTED, THIN);
  withAlpha(pen, slide, () => sLine(pen, st, [[PLOT.x0, PLOT.y0], [PLOT.x0, lerp(Y(HIGH), PLOT.y1, grow)]], MUTED, THIN));
  withAlpha(pen, grow, () => {
    for (let t = 0; t <= T_MAX + 1e-9; t += TICK_T) sText(pen, st, trim(t), X(t), PLOT.y0 - down, MUTED, "center", SIZE);
    sText(pen, st, "0", markX(pen, st), PLOT.y0, MUTED, "center", SIZE);
    sText(pen, st, L("Time, hours"), PLOT.x1, PLOT.y0 - name, MUTED, "right", SIZE);
    sText(pen, st, L("Amount"), PLOT.x0 + NAME_UP, up, MUTED, "left", SIZE);
  });
}

/** the two columns of the opening step, which slide left and thin into the axis of amounts; their heights become its marks */
function drawBars(pen: Pen, st: Stage, p: Paced, clock: number) {
  const slide = ramp(p.axes, 0, 0.5);
  const mark = markX(pen, st);
  [HIGH, LOW].forEach((v, i) => {
    const rise = ramp(clock, RISES[i][0], RISES[i][1]);
    const x = lerp(BAR_X[i], PLOT.x0, slide);
    const w = lerp(BAR_W, AXIS_W, slide);
    withAlpha(pen, 1 - ramp(p.axes, 0.45, 0.6), () => sBox(pen, st, x - w / 2, PLOT.y0, x + w / 2, PLOT.y0 + v * SY * rise, SKY));
    withAlpha(pen, Math.max(rise, slide), () => {
      const lx = lerp(BAR_X[i], mark, slide);
      const ly = lerp(Y(v) + NAME_UP, Y(v), slide);
      sText(pen, st, String(v), lx, ly, slide < 1 ? INK : MUTED, "center", SIZE);
    });
  });
}

/**
 * the two speed arrows: beside their columns at first, short and upright beside the axes next,
 * then turned along the rule into the two strokes, which the field takes in
 */
function drawSpeeds(pen: Pen, st: Stage, p: Paced, clock: number) {
  const a = ramp(p.axes, 0, 0.6);
  const b = ramp(p.stroke, 0, 0.6);
  const gone = 1 - ramp(p.field, 0.6, 1);
  const { gap } = spaceOf(st);
  const off = Math.max(LABEL_OFF, half(st, STROKE_WEIGHT) + gap);
  const beside = Math.max(STROKE_LABEL, STROKE_LEN / 2 + half(st, STROKE_WEIGHT) + gap);
  [HIGH, LOW].forEach((v, i) => {
    const speed = -speedAt(v);
    const grow = ramp(clock, ARROWS[i][0], ARROWS[i][1]);
    const tail: Point = [BAR_X[i] + ARROW_OFF, Y(v)];
    const ruleLen = speed * SY * grow;
    const rule: Point = [tail[0], tail[1] - ruleLen / 2];
    const at: Point = [X(T_S), Y(v)];
    const centre = lerpPoint(lerpPoint(rule, at, a), at, b);
    const len = lerp(lerp(ruleLen, SHORT, a), STROKE_LEN, b);
    withAlpha(pen, gone, () => drawArrow(pen, st, centre, lerp(DOWN, angleAt(v), b), len, 1 - b));
    withAlpha(pen, ramp(clock, LABELS[i][0], LABELS[i][1]) * (1 - ramp(p.axes, 0, 0.3)), () => {
      sText(pen, st, `${K} × ${v} = ${trim(speed)}`, tail[0] + off, tail[1] - LABEL_DOWN, INK, "left", SIZE);
    });
    withAlpha(pen, ramp(p.stroke, 0.5, 1) * gone, () => {
      sText(pen, st, L("{{n}} down an hour", { n: trim(speed) }), at[0] + beside, at[1], INK, "left", SIZE);
    });
  });
}

function drawGuesses(pen: Pen, st: Stage, p: Paced) {
  const out = 1 - ramp(p.field, 0, 0.4);
  pen.ctx.setLineDash(DASH);
  GUESSES.forEach((g, i) => {
    const grow = ramp(p.axes, 0.5 + 0.1 * i, 0.8 + 0.1 * i);
    if (grow <= 0) return;
    const pts: Point[] = [];
    for (let k = 0; k <= SAMPLES * 4; k += 1) {
      const t = (k / (SAMPLES * 4)) * T_MAX * grow;
      const v = g(t);
      if (v < 0) break;
      pts.push([X(t), Y(v)]);
    }
    withAlpha(pen, out, () => sLine(pen, st, pts, MUTED, THIN));
  });
  pen.ctx.setLineDash([]);
}

/** the direction field, row by row from the top; strokes near the sliding point are lit */
function drawField(pen: Pen, st: Stage, p: Paced, near: Point | null, dim: number) {
  for (let r = 0; r < ROWS; r += 1) {
    const show = ramp(p.field, 0.05 + r * ROW_GAP, 0.25 + r * ROW_GAP);
    if (show <= 0) continue;
    const v = (X_MAX * (ROWS - r - 0.5)) / ROWS;
    const angle = angleAt(v);
    const dx = (Math.cos(angle) * FIELD_LEN * show) / 2;
    const dy = (Math.sin(angle) * FIELD_LEN * show) / 2;
    for (let c = 0; c < COLS; c += 1) {
      const x = X((T_MAX * (c + 0.5)) / COLS);
      const y = Y(v);
      const lit = near !== null && Math.hypot(x - near[0], y - near[1]) < NEAR;
      withAlpha(pen, (lit ? 1 : FIELD_ALPHA) * dim, () => sLine(pen, st, [[x - dx, y - dy], [x + dx, y + dy]], lit ? SKY : MUTED, lit ? WALK_WEIGHT : THIN));
    }
  }
}

function curvePoints(xs: Float64Array, upTo: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i * DT < upTo; i += 1) pts.push([X(i * DT), Y(xs[i])]);
  pts.push([X(upTo), Y(onCurve(xs, upTo))]);
  return pts;
}

/** the curves from other starts, which grow out of the axis, then glide into the main curve and fade */
function drawOthers(pen: Pen, st: Stage, p: Paced, start: number) {
  const merge = ramp(p.next, 0, 0.6);
  OTHERS.forEach((s, i) => {
    const grow = ramp(p.starts, 0.2 + 0.1 * i, 0.6 + 0.1 * i);
    if (grow <= 0) return;
    const from = lerp(s, start, merge);
    withAlpha(pen, grow * (1 - merge), () => {
      sLine(pen, st, curvePoints(curveOf(from), grow * T_MAX), SKY, OTHER_WEIGHT);
      sDot(pen, st, X(0), Y(from), DOT, SKY);
    });
  });
}

/** the walk drawn up to a time: the polyline of the old step length turning into the new one */
function walkPoints(start: number, shift: Shift, upTo: number): Walk {
  const wf = walkOf(start, shift.from);
  const wt = walkOf(start, shift.to);
  const at = (t: number) => lerp(onWalk(wf, shift.from, t), onWalk(wt, shift.to, t), shift.s);
  const pts: Point[] = [];
  for (let k = 0; k <= SAMPLES && (k / SAMPLES) * SPAN < upTo; k += 1) pts.push([X((k / SAMPLES) * SPAN), Y(at((k / SAMPLES) * SPAN))]);
  pts.push([X(upTo), Y(at(upTo))]);
  return { pts, at };
}

function drawWalk(pen: Pen, st: Stage, walk: Walk, shift: Shift, upTo: number) {
  sLine(pen, st, walk.pts, TWO, WALK_WEIGHT);
  for (const [h, alpha] of [[shift.from, 1 - shift.s], [shift.to, shift.s]]) {
    withAlpha(pen, alpha, () => {
      for (let j = 0; j * h <= upTo + 1e-9; j += 1) sDot(pen, st, X(j * h), Y(walk.at(j * h)), DOT, TWO);
    });
  }
}

/**
 * the sum written beside each segment of the half-hour walk, once the walk has drawn it. the first
 * stands right of its segment's end, above the curve; the later ones stand centred under their
 * segment's end, below the point and below the curve over their whole width
 */
function drawCalcs(pen: Pen, st: Stage, start: number, upTo: number, alpha: number) {
  const w = walkOf(start, WALK_H);
  const xs = curveOf(start);
  const r = POINT / st.unit;
  const sp = spaceOf(st);
  for (let i = 0; i + 1 < w.length; i += 1) {
    const shown = ramp(upTo / WALK_H, i + 0.6, i + 1) * alpha;
    if (shown <= 0) continue;
    const text = `${trim(w[i])} − ${trim(WALK_H)} × ${trim(-speedAt(w[i]))} = ${trim(w[i + 1])}`;
    const x = X((i + 1) * WALK_H);
    const { w: wide, h } = roomOf(pen, st, text, CALC_SIZE);
    if (i === 0) {
      const curve = Y(onCurve(xs, timeAt(x + CALC_DX - sp.pad))) + half(st, CURVE_WEIGHT);
      withAlpha(pen, shown, () => plate(pen, st, text, x + CALC_DX, Math.max(Y(w[i + 1]) + CALC_DY, over(curve, h, sp)), "left", CALC_SIZE));
      continue;
    }
    const right = x + wide / 2 + sp.pad;
    const y = under(Math.min(Y(w[i + 1]) - r, Y(onCurve(xs, timeAt(right))) - half(st, CURVE_WEIGHT)), h, sp);
    withAlpha(pen, shown, () => plate(pen, st, text, x, y, "center", CALC_SIZE));
  }
}

/**
 * the bracket between the end of the walk and the true curve at one hour, with the three values:
 * the walk's end left of the point and under the walk, the true value above the curve and the
 * point, the error right of the bracket and under the point and the curve over its whole width
 */
function drawError(pen: Pen, st: Stage, p: Paced, start: number, walk: Walk, h: number, alpha: number) {
  const xs = curveOf(start);
  const truth = xs[AT_SPAN];
  const end = walk.at(SPAN);
  const grow = ramp(p.error, 0.2, 0.7);
  const show = (v: number) => (h === WALK_H ? trim(v) : fixed(v));
  withAlpha(pen, ramp(p.error, 0, 0.3) * alpha, () => {
    pen.ctx.setLineDash(DASH);
    sLine(pen, st, [[X(SPAN), PLOT.y0], [X(SPAN), Y(Math.max(truth, end))]], MUTED, THIN);
    pen.ctx.setLineDash([]);
  });
  const bx = X(SPAN) + bracketDx(st);
  withAlpha(pen, grow * alpha, () => {
    const tick = fit(st, BRACKET_TICK, TICK_PX);
    const top = lerp(Y(end), Y(truth), grow);
    sLine(pen, st, [[bx - tick, Y(end)], [bx, Y(end)], [bx, top], [bx - tick, top]], INK, BRACKET_WEIGHT);
  });
  const labels = ramp(p.error, 0.5, 1) * alpha;
  if (labels < 0.01) return;
  const r = POINT / st.unit;
  const sp = spaceOf(st);
  const error = L("Error {{e}}", { e: show(Math.abs(end - truth)) });
  const room = roomOf(pen, st, error, SIZE);
  const left = bx + half(st, BRACKET_WEIGHT) + sp.gap + sp.pad;
  const low = Math.min(Y(end) - r, Y(onCurve(xs, timeAt(left + room.w + sp.pad))) - half(st, CURVE_WEIGHT));
  const right = X(SPAN) - r - sp.gap - sp.pad;
  const walkLow = Y(walk.at(timeAt(right + sp.pad))) - DOT / st.unit;
  withAlpha(pen, labels, () => {
    plate(pen, st, error, left, under(low, room.h, sp), "left");
    plate(pen, st, show(end), right, Math.min(Y(end), under(walkLow, room.h, sp)), "right");
    plate(pen, st, trim(truth), bx, over(Math.max(Y(truth) + half(st, CURVE_WEIGHT), Y(end) + r), room.h, sp), "left");
  });
}

/**
 * the two lines under the picture: the half-hour step and its error, then the chosen step and its
 * error. when a line would reach the name of the time axis beside it, both lines move under that name
 */
function drawRows(pen: Pen, st: Stage, start: number, h: number, alpha: number) {
  const rows = [WALK_H, h].map((each) => L("Step {{h}} h: error {{e}}", { h: each, e: fixed(errorOf(start, each).gap) }));
  const { gap } = spaceOf(st);
  const { tall, down, name } = timeMarks(pen, st);
  const wide = Math.max(...rows.map((s) => roomOf(pen, st, s, SIZE).w));
  const nameLeft = PLOT.x1 - roomOf(pen, st, L("Time, hours"), SIZE).w;
  const clash = PLOT.x0 + wide + SIDE_GAP * tall > nameLeft;
  const first = Math.min(ROW_Y[0], PLOT.y0 - (clash ? name : down) - tall - gap);
  const apart = Math.max(ROW_Y[0] - ROW_Y[1], tall + gap);
  withAlpha(pen, alpha, () => {
    rows.forEach((s, i) => sText(pen, st, s, PLOT.x0, first - i * apart, i === 0 ? MUTED : INK, "left", SIZE));
  });
}

export function draw(pen: Pen, _data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const p = pacedOf(fade);
  const clock = openAge(p, t, playing);
  const start = startOf(set.start, t, playing);
  const shift = shiftOf(set.h, t, playing);
  const slid = slideOf(set.go, p, t, playing);
  const main = curveOf(start);

  const kept = Math.max(1 - ramp(p.starts, 0, 0.3), ramp(p.next, 0.4, 1));
  const back = ramp(p.walk, 0, 0.3);
  const upTo = ramp(p.walk, 0.3, 0.9) * SPAN;
  const walk = walkPoints(start, shift, upTo);
  const end = walk.at(SPAN);

  let point: Point = [X(lerp(slid, 0, back)), Y(onCurve(main, lerp(slid, 0, back)))];
  if (back >= 1) point = [X(upTo), Y(walk.at(upTo))];
  point = lerpPoint(lerpPoint(point, [X(0), Y(start)], ramp(p.starts, 0, 0.4)), [X(SPAN), Y(end)], ramp(p.next, 0.4, 1));
  const near = p.follow > 0 && back < 1 ? point : null;

  drawField(pen, st, p, near, lerp(1, NEXT_DIM, ramp(p.next, 0, 0.5)));
  drawGuesses(pen, st, p);
  drawBars(pen, st, p, clock);
  drawOthers(pen, st, p, start);
  if (slid > 0) sLine(pen, st, curvePoints(main, slid), ONE, CURVE_WEIGHT);
  drawAxes(pen, st, p);
  if (upTo > 0) withAlpha(pen, kept, () => drawWalk(pen, st, walk, shift, upTo));
  drawError(pen, st, p, start, walk, set.h, kept);
  drawSpeeds(pen, st, p, clock);
  drawCalcs(pen, st, start, upTo, 1 - ramp(p.error, 0, 0.3));
  withAlpha(pen, ramp(p.follow, 0, 0.1), () => sDot(pen, st, point[0], point[1], POINT, INK));
  withAlpha(pen, ramp(p.starts, 0.5, 1) * (1 - ramp(p.next, 0, 0.5)), () => {
    sDot(pen, st, X(0), Y(start), DOT, ONE);
    sRing(pen, st, X(0), Y(start), HANDLE, INK, WALK_WEIGHT);
  });
  drawRows(pen, st, start, set.h, ramp(p.shorter, 0.3, 0.8) * (1 - ramp(p.starts, 0, 0.3)));
}
