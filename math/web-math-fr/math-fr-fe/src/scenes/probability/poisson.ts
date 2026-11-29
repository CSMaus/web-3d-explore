import type { Pen } from "@/components/Plot";
import { INK, MUTED, ONE, SKY } from "@/lib/draw";
import { L } from "@/lib/lang";
import { num } from "@/lib/storyline";
import { lerp, ramp, sBox, sDot, sFrame, sLine, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Act, Fade, Set, Top } from "@/storylines/probability/poisson";
import { rngFrom } from "@/systems/probability";

type Point = [number, number];
type Box = { x0: number; y0: number; x1: number; y1: number };
type Lay = { x0: number; top: number; s: number };
type Paced = Fade;
export type Tape = { calls: number[]; silent: number[] };

export type Values = { mean: number; cuts: number };
export type Data = { values: Values; tape: Tape; free: Tape };

const MINUTES = 20;
const PER_ROW = 10;
const SEED = 11;
const MEAN = 3;
const PIECES = [6, 60, 600, 6000, 60000, 600000];
const FIRST_CUTS = 4;
export const MOST_CUTS = PIECES.length - FIRST_CUTS;

export const DEFAULTS: Values = { mean: MEAN, cuts: 0 };
export const RANGE = { min: 0.5, max: 6, step: 0.5 };

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;

const CELL_W = 8.4;
const CELL_H = 9;
const ROW_PITCH = 14;
const START: Lay = { x0: 8, top: 51, s: 1 };
const CENTER: Lay = { x0: 8, top: 57, s: 1 };
const BAND: Lay = { x0: 33.2, top: 72.5, s: 0.4 };
const UPPER: Lay = { x0: 18.5, top: 72, s: 0.75 };
const LABEL_FROM_S = 0.4;
const LABEL_SPAN_S = 0.35;
const STRIP: Box = { x0: 6, y0: 46, x1: 94, y1: 56 };
const GRAPH: Box = { x0: 14, y0: 8, x1: 92, y1: 36 };
const SMALL: Box = { x0: 62, y0: 6, x1: 94, y1: 24 };
const CHAIN_X = [14, 38, 62, 86];
const CHAIN_Y = 43;
const CHAIN_GAP = 7;
const SIGN_UP = 3;

const THIN = 1;
const CUT_WEIGHT = 1.5;
const CALL_WEIGHT = 1.5;
const RING_WEIGHT = 2.5;
const CURVE_WEIGHT = 2;
const GAP_WEIGHT = 2;
const SILENT_ALPHA = 0.35;
const STRIP_ALPHA = 0.2;
const FINE_ALPHA = [0.4, 0.25, 0.1, 0.1];
const HEAD = 1.25;
const MARK_R = 3.5;
const CURVE_POINTS = 60;
const DASH = [4, 4];
const SIZE = 2.2;
const UNDER = 2.6;
const TICK_DOWN = 3;
const ZERO_LEFT = 1.5;
const LABEL_UP = 2.6;
const LABEL_LEFT = 1.5;
// the width of one character of the monospaced font, in font sizes, and the smallest font in pixels (scenes/kit sText)
const CHAR_W = 0.6;
const MIN_FONT = 9;
const PRODUCT_DOWN = 7.5;
const SIGN_DOWN = 3;
const TOP_UP = 3;
const GAP_LOW = 0.3;
const GAP_HIGH = 0.7;
const SHIFT = 2;
const TWO_CALLS = [22, 27];
const SECONDS = 60;
const FLICKS = 5;
const EVEN_CHANCE = 0.5;
const TICK_FROM = 0.2;
const TICK_SPAN = 0.6;
const BIG_E = 5;

const SWEEP_FROM = 0.1;
const SWEEP_TIME = 1.2;
const PRESS_TIME = 0.6;
const MOVE_TIME = 0.45;
const POUR_TIME = 0.6;

const lerpLay = (a: Lay, b: Lay, t: number): Lay => ({ x0: lerp(a.x0, b.x0, t), top: lerp(a.top, b.top, t), s: lerp(a.s, b.s, t) });
const lerpBox = (a: Box, b: Box, t: number): Box => ({ x0: lerp(a.x0, b.x0, t), y0: lerp(a.y0, b.y0, t), x1: lerp(a.x1, b.x1, t), y1: lerp(a.y1, b.y1, t) });

/** an eased fade read back as the share of its time passed, so steps inside one entry keep an even pace */
const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));

const FULL_P: Paced = { cut: 1, piece: 1, flaw: 1, finer: 1, limit: 1, e: 1, rate: 1, next: 1 };

function pacedOf(fade?: Fade): Paced {
  if (!fade) return FULL_P;
  return {
    cut: paced(fade.cut),
    piece: paced(fade.piece),
    flaw: paced(fade.flaw),
    finer: paced(fade.finer),
    limit: paced(fade.limit),
    e: paced(fade.e),
    rate: paced(fade.rate),
    next: paced(fade.next),
  };
}

/** the chance that a minute cut into n pieces is silent, each piece holding a call with chance mean / n */
export function silence(n: number, mean: number): number {
  return n > mean ? (1 - mean / n) ** n : 0;
}

/** 20 minutes of calls at random moments, from one seed: the moments in minutes and the minutes with no call */
export function tapeOf(mean: number): Tape {
  const rng = rngFrom(SEED);
  const calls: number[] = [];
  let t = 0;
  while (t < MINUTES) {
    t += -Math.log(1 - rng()) / mean;
    if (t < MINUTES) calls.push(t);
  }
  const busy = new Set(calls.map((m) => Math.floor(m)));
  const silent = Array.from({ length: MINUTES }, (_, m) => m).filter((m) => !busy.has(m));
  return { calls, silent };
}

const TAPE = tapeOf(MEAN);
const SILENT = TAPE.silent[0] ?? 0;

export function build(values: Values): Data {
  return { values, tape: TAPE, free: values.mean === MEAN ? TAPE : tapeOf(values.mean) };
}

/** one press of the button: the minute cut ten times finer */
export function cutMore(values: Values): Values {
  return { ...values, cuts: Math.min(MOST_CUTS, values.cuts + 1) };
}

export function canCut(values: Values): boolean {
  return values.cuts < MOST_CUTS;
}

/** the slider sets the average on its own step, and the later steps keep the reader's number */
export function applyAct(set: Set, values: Values, act: Act | null): Set {
  return act === "rate" || set.own === 1 ? { ...set, mean: values.mean } : set;
}

/** the cuts made and the average chosen stay from step to step */
export function onStep(values: Values): Values {
  return values;
}

// the presses of the button as last seen, and the clock time of the last press
const pressed = { count: 0, from: 0, at: 0 };

function pressOf(values: Values, t?: number, playing?: boolean) {
  if (t === undefined || playing === false) {
    Object.assign(pressed, { count: values.cuts, from: values.cuts });
    return { from: values.cuts, to: values.cuts, age: Infinity };
  }
  if (values.cuts !== pressed.count || t < pressed.at) {
    pressed.from = t < pressed.at ? values.cuts : pressed.count;
    pressed.count = values.cuts;
    pressed.at = t;
  }
  return { from: pressed.from, to: pressed.count, age: t - pressed.at };
}

// the average as last seen, and the clock time of its last change
const moved = { mean: MEAN, from: MEAN, at: -Infinity };

/** the average shown, eased over a short time after a change, and how far the tape has poured since */
function meanAt(mean: number, t?: number, playing?: boolean) {
  if (t === undefined || playing === false) {
    Object.assign(moved, { mean, from: mean, at: -Infinity });
    return { mean, pour: 1 };
  }
  if (mean !== moved.mean || t < moved.at) {
    moved.from = t < moved.at ? mean : moved.mean;
    moved.mean = mean;
    moved.at = t;
  }
  return { mean: lerp(moved.from, mean, ramp(t - moved.at, 0, MOVE_TIME)), pour: ramp(t - moved.at, 0, POUR_TIME) };
}

/** how far the first tape has filled, timed by the clock from the start of the story */
function sweepOf(t?: number, playing?: boolean): number {
  if (t === undefined || (playing === false && t === 0)) return 1;
  return ramp(t, SWEEP_FROM, SWEEP_FROM + SWEEP_TIME);
}

/** how far each point of the graph has come in: 0 not yet, 1 there */
function pointsOf(p: Paced, values: Values, t?: number, playing?: boolean): number[] {
  const press = pressOf(values, t, playing);
  return PIECES.map((_, k) => {
    if (k === 0) return ramp(p.flaw, 0.4, 0.5);
    if (k === 1) return ramp(p.flaw, 0.55, 0.8);
    if (k === 2) return ramp(p.finer, 0.1, 0.45);
    if (k === 3) return ramp(p.finer, 0.5, 0.85);
    const i = k - FIRST_CUTS;
    if (i >= press.to) return 0;
    if (p.finer < 1) return ramp(p.finer, 0.85, 1);
    return i < press.from ? 1 : ramp(press.age, 0, PRESS_TIME);
  });
}

/** the average the graph is drawn for: 3, then down to 1 and back to 3 in two steps on the e step, then the reader's */
function storyMean(p: Paced, own: number): number {
  let m = lerp(MEAN, 1, ramp(p.e, 0.05, 0.35));
  m = lerp(m, 2, ramp(p.e, 0.5, 0.65));
  m = lerp(m, MEAN, ramp(p.e, 0.75, 0.9));
  return lerp(m, own, ramp(p.rate, 0, 0.4));
}

const meanText = (m: number) => (Number.isInteger(m) ? String(m) : m.toFixed(1));
const placesOf = (n: number) => (n <= PIECES[1] ? 3 : 4);
const chanceText = (n: number, mean: number) => silence(n, mean).toFixed(placesOf(n));
const outlineOf = (p: Paced, i: number) => ramp(p.piece, 0.45 + 0.07 * i, 0.52 + 0.07 * i);
const fineOf = (p: Paced, j: number) => ramp(p.flaw, 0.2 + (0.3 * j) / PIECES[1], 0.25 + (0.3 * j) / PIECES[1]);
const sixOf = (p: Paced, i: number) => ramp(p.cut, 0.5 + 0.07 * (i - 1), 0.6 + 0.07 * (i - 1));

export function topLine(top: Top, data: Data, set: Set, fade?: Fade, t?: number, playing?: boolean): string {
  const p = pacedOf(fade);
  switch (top) {
    case "tape": {
      const front = sweepOf(t, playing) * MINUTES;
      const calls = data.tape.calls.filter((c) => c < front).length;
      return L("Average: {{m}}. Minutes: {{k}}. Calls: {{c}}", { m: MEAN, k: Math.floor(front + 1e-9), c: calls });
    }
    case "cut": {
      if (ramp(p.cut, 0.85, 1) >= 1) return L("Pieces: {{n}} of {{s}} s", { n: PIECES[0], s: SECONDS / PIECES[0] });
      const made = [1, 2, 3, 4, 5].filter((i) => sixOf(p, i) >= 1).length;
      return L("Pieces: {{n}}", { n: 1 + made });
    }
    case "piece": {
      const k = Array.from({ length: PIECES[0] }, (_, i) => outlineOf(p, i)).filter((o) => o >= 1).length;
      if (k === 0) return L("A call: {{a}} in {{b}}", { a: 1, b: 2 });
      return L("A call: {{a}} in {{b}}. Silence: {{p}}", { a: 1, b: 2, p: (EVEN_CHANCE ** k).toFixed(3) });
    }
    case "flaw": {
      const made = Array.from({ length: PIECES[1] }, (_, j) => j).filter((j) => j > 0 && j % (PIECES[1] / PIECES[0]) !== 0 && fineOf(p, j) >= 1).length;
      const n = PIECES[0] + made;
      if (n < PIECES[1]) return L("Pieces: {{n}}", { n });
      if (pointsOf(p, data.values, t, playing)[1] < 1) return L("Pieces: {{n}} of {{s}} s", { n, s: SECONDS / n });
      return L("Pieces: {{n}} of {{s}} s. Silence: {{p}}", { n, s: SECONDS / n, p: chanceText(n, MEAN) });
    }
    case "finer": {
      const points = pointsOf(p, data.values, t, playing);
      const shown = PIECES.filter((_, k) => points[k] >= 1);
      const [a, b] = shown.length >= 2 ? shown.slice(-2) : PIECES.slice(0, 2);
      return L("Pieces {{a}}: {{p}}. {{b}}: {{q}}", { a: num(a), p: chanceText(a, MEAN), b: num(b), q: chanceText(b, MEAN) });
    }
    case "limit": {
      const limit = Math.exp(-MEAN).toFixed(4);
      if (ramp(p.limit, 0.4, 0.9) < 1) return L("Limit: {{p}}", { p: limit });
      return L("Limit: {{p}}. Silent: {{k}} of {{n}}", { p: limit, k: data.tape.silent.length, n: MINUTES });
    }
    case "e": {
      const there = [ramp(p.e, 0.05, 0.35), ramp(p.e, 0.5, 0.65), ramp(p.e, 0.75, 0.9)].filter((r) => r >= 1).length;
      if (there === 0) return L("Average: {{m}}", { m: meanText(Math.round(storyMean(p, MEAN) * 10) / 10) });
      const powers = ["", "²", "³"];
      const m = there;
      return L("Average: {{m}}. 1/e{{k}} = {{a}}. e = {{e}}", { m, k: powers[m - 1], a: Math.exp(-m).toFixed(m === MEAN ? 4 : 3), e: Math.E.toFixed(3) });
    }
    case "rate":
      return L("Average: {{m}}. Silence: {{p}}", { m: meanText(set.mean), p: Math.exp(-set.mean).toFixed(4) });
  }
}

/** how far left of a point a centred number stands so that it clears the point, in stage units */
function leftOf(st: Stage, text: string): number {
  const font = Math.max(MIN_FONT, Math.round(SIZE * st.unit));
  return (text.length * CHAR_W * font) / 2 / st.unit + LABEL_LEFT;
}

const rowOf = (m: number) => Math.floor(m / PER_ROW);

function cellOf(lay: Lay, m: number): Box {
  const x0 = lay.x0 + (m % PER_ROW) * CELL_W * lay.s;
  const y1 = lay.top - rowOf(m) * ROW_PITCH * lay.s;
  return { x0, y0: y1 - CELL_H * lay.s, x1: x0 + CELL_W * lay.s, y1 };
}

/** a moment of the tape, in minutes, as a stage x on its row */
const timeX = (lay: Lay, time: number, row: number) => lay.x0 + (time - row * PER_ROW) * CELL_W * lay.s;

type Pour = { front: number; drop: number };

/** the tape: its minutes, the silent ones lit, and a stroke for each call up to the front of the pour */
function drawTape(pen: Pen, st: Stage, lay: Lay, tape: Tape, pour: Pour, hide: number, lit: number) {
  const words = ramp(lay.s, LABEL_FROM_S, LABEL_FROM_S + LABEL_SPAN_S);
  for (let m = 0; m < MINUTES; m += 1) {
    const c = cellOf(lay, m);
    const away = m === SILENT ? hide : 0;
    withAlpha(pen, 1 - away, () => {
      const quiet = tape.silent.includes(m) && lit >= m + 1;
      if (quiet) withAlpha(pen, SILENT_ALPHA, () => sBox(pen, st, c.x0, c.y0, c.x1, c.y1, ONE));
      sFrame(pen, st, c.x0, c.y0, c.x1, c.y1, quiet ? ONE : MUTED, THIN);
    });
    if (m % PER_ROW === 0 || m % PER_ROW === PER_ROW - 1) withAlpha(pen, words, () => sText(pen, st, String(m + 1), (c.x0 + c.x1) / 2, c.y0 - UNDER * lay.s, MUTED, "center", SIZE));
  }
  withAlpha(pen, 1 - pour.drop, () => {
    for (const call of tape.calls) {
      if (call >= pour.front) continue;
      const c = cellOf(lay, Math.floor(call));
      const x = timeX(lay, call, rowOf(call));
      const down = pour.drop * SHIFT * lay.s;
      sLine(pen, st, [[x, c.y0 - down], [x, c.y1 - down]], INK, CALL_WEIGHT);
    }
  });
}

/** the lines between neighbouring calls, drawn one after another from the left */
function drawGaps(pen: Pen, st: Stage, lay: Lay, tape: Tape, p: Paced) {
  const calls = tape.calls;
  const total = Math.max(1, calls.length - 1);
  for (let i = 0; i + 1 < calls.length; i += 1) {
    const f = ramp(p.next, 0.35 + (0.55 * i) / total, 0.4 + (0.55 * i) / total);
    if (f <= 0) continue;
    const a = calls[i];
    const b = lerp(a, calls[i + 1], f);
    const level = i % 2 === 0 ? GAP_LOW : GAP_HIGH;
    for (let row = rowOf(a); row <= rowOf(b); row += 1) {
      const from = Math.max(a, row * PER_ROW);
      const to = Math.min(b, (row + 1) * PER_ROW);
      const y = lay.top - row * ROW_PITCH * lay.s - CELL_H * lay.s * (1 - level);
      sLine(pen, st, [[timeX(lay, from, row), y], [timeX(lay, to, row), y]], ONE, GAP_WEIGHT);
    }
  }
}

/** the minute lifted out of the tape: its pieces, the calls flickering in them, the cuts and the products */
function drawStrip(pen: Pen, st: Stage, r: Box, p: Paced, points: number[]) {
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  const at = (sec: number) => r.x0 + (w * sec) / SECONDS;
  withAlpha(pen, STRIP_ALPHA, () => sBox(pen, st, r.x0, r.y0, r.x1, r.y1, ONE));
  const fine = points.slice(2).reduce((s, a, k) => s + a * FINE_ALPHA[k], 0);
  withAlpha(pen, fine, () => sBox(pen, st, r.x0, r.y0, r.x1, r.y1, MUTED));
  for (let j = 1; j < PIECES[1]; j += 1) {
    if (j % (PIECES[1] / PIECES[0]) === 0) continue;
    const g = fineOf(p, j);
    if (g > 0) sLine(pen, st, [[at(j), r.y1], [at(j), r.y1 - g * h]], MUTED, THIN);
  }
  const pw = w / PIECES[0];
  for (let i = 1; i < PIECES[0]; i += 1) {
    const g = sixOf(p, i);
    if (g > 0) sLine(pen, st, [[r.x0 + i * pw, r.y1], [r.x0 + i * pw, r.y1 - g * h]], MUTED, CUT_WEIGHT);
  }
  const flick = ramp(p.piece, 0.12, 0.42);
  if (flick > 0 && flick < 1) {
    const rng = rngFrom(1 + Math.floor(flick * FLICKS));
    for (let i = 0; i < PIECES[0]; i += 1) {
      const hit = rng() < EVEN_CHANCE;
      const x = r.x0 + (i + TICK_FROM + TICK_SPAN * rng()) * pw;
      if (hit) sLine(pen, st, [[x, r.y0], [x, r.y1]], INK, CALL_WEIGHT);
    }
  }
  const two = ramp(p.flaw, 0, 0.15) * (1 - ramp(p.flaw, 0.6, 0.8));
  withAlpha(pen, two, () => TWO_CALLS.forEach((sec) => sLine(pen, st, [[at(sec), r.y0], [at(sec), r.y1]], INK, CALL_WEIGHT)));
  sFrame(pen, st, r.x0, r.y0, r.x1, r.y1, ONE, THIN);
  const gone = 1 - ramp(p.flaw, 0, 0.2);
  for (let i = 0; i < PIECES[0]; i += 1) {
    const o = outlineOf(p, i) * gone;
    const x0 = r.x0 + i * pw;
    withAlpha(pen, o, () => {
      sFrame(pen, st, x0, r.y0, x0 + pw, r.y1, ONE, RING_WEIGHT);
      sText(pen, st, "1/2", x0 + pw / 2, r.y0 - SIGN_DOWN, INK, "center", SIZE);
    });
    withAlpha(pen, ramp(p.cut, 0.85, 1) * (1 - ramp(p.piece, 0, 0.25)), () => sText(pen, st, L("{{n}} s", { n: SECONDS / PIECES[0] }), x0 + pw / 2, r.y0 - SIGN_DOWN, MUTED, "center", SIZE));
  }
  withAlpha(pen, ramp(p.piece, 0, 0.15) * gone, () => sText(pen, st, "3/6 = 1/2", (r.x0 + r.x1) / 2, r.y1 + TOP_UP, INK, "center", SIZE));
}

type Graph = { box: Box; most: number; mean: number };

const logOf = (n: number) => Math.log10(n);
const LOG_LO = logOf(PIECES[0]);
const LOG_HI = logOf(PIECES[PIECES.length - 1]);
const gx = (g: Graph, lg: number) => lerp(g.box.x0, g.box.x1, (lg - LOG_LO) / (LOG_HI - LOG_LO));
const gy = (g: Graph, v: number) => lerp(g.box.y0, g.box.y1, v / g.most);

/** where each point stands: a point coming in slides along the curve from the one before */
function tipsOf(g: Graph, points: number[]): Point[] {
  return PIECES.map((n, k) => {
    const lg = k === 0 ? LOG_LO : lerp(logOf(PIECES[k - 1]), logOf(n), points[k]);
    return [gx(g, lg), gy(g, silence(10 ** lg, g.mean))];
  });
}

/** the graph of the chance of silence against the number of pieces, with its points and their numbers */
function drawGraph(pen: Pen, st: Stage, g: Graph, p: Paced, points: number[], words: number) {
  const axis = ramp(p.flaw, 0.3, 0.5);
  if (axis <= 0) return;
  const { box } = g;
  sLine(pen, st, [[box.x0, box.y0], [lerp(box.x0, box.x1, axis), box.y0]], MUTED, THIN);
  withAlpha(pen, axis * words, () => sText(pen, st, "0", box.x0 - ZERO_LEFT, box.y0, MUTED, "right", SIZE));
  const tips = tipsOf(g, points);
  const last = points.reduce((best, a, k) => (a > 0 ? k : best), -1);
  if (last >= 1) {
    const lgTip = lerp(logOf(PIECES[last - 1]), logOf(PIECES[last]), points[last]);
    const pts: Point[] = [];
    for (let i = 0; i <= CURVE_POINTS; i += 1) {
      const lg = lerp(LOG_LO, lgTip, i / CURVE_POINTS);
      pts.push([gx(g, lg), gy(g, silence(10 ** lg, g.mean))]);
    }
    sLine(pen, st, pts, SKY, CURVE_WEIGHT);
  }
  const named = words * (1 - ramp(p.limit, 0, 0.3));
  const carried = ramp(p.flaw, 0.1, 0.45);
  PIECES.forEach((n, k) => {
    const a = points[k];
    if (a <= 0) return;
    const [x, y] = tips[k];
    withAlpha(pen, k === 0 ? a : 1, () => sDot(pen, st, x, y, MARK_R, ONE));
    const shown = ramp(a, 0.7, 1);
    withAlpha(pen, shown * words, () => sText(pen, st, num(n), gx(g, logOf(n)), box.y0 - TICK_DOWN, MUTED, "center", SIZE));
    // the first point stands at the left end of the curve, so its number stands to its left
    const label: Point = k === 0 ? [x - leftOf(st, chanceText(n, g.mean)), y] : [x, y + LABEL_UP];
    if (k > 0 || carried >= 1) withAlpha(pen, shown * named, () => sText(pen, st, chanceText(n, g.mean), label[0], label[1], INK, "center", SIZE));
  });
}

/** the product of the six halves, carried from under the minute to the first point of the graph */
function drawProduct(pen: Pen, st: Stage, r: Box, g: Graph, p: Paced) {
  const carried = ramp(p.flaw, 0.1, 0.45);
  if (carried >= 1) return;
  const from: Point = [(r.x0 + r.x1) / 2, r.y0 - PRODUCT_DOWN];
  const to: Point = [g.box.x0 - leftOf(st, chanceText(PIECES[0], MEAN)), gy(g, silence(PIECES[0], MEAN))];
  withAlpha(pen, ramp(p.piece, 0.87, 0.97), () => sText(pen, st, chanceText(PIECES[0], MEAN), lerp(from[0], to[0], carried), lerp(from[1], to[1], carried), INK, "center", SIZE));
}

/** the dashed line of the limit, drawn from the left, with its value */
function drawLimit(pen: Pen, st: Stage, g: Graph, p: Paced, words: number) {
  const d = ramp(p.limit, 0, 0.4);
  if (d <= 0) return;
  const v = Math.exp(-g.mean);
  const y = gy(g, v);
  pen.ctx.setLineDash(DASH);
  sLine(pen, st, [[g.box.x0, y], [lerp(g.box.x0, g.box.x1, d), y]], ONE, THIN);
  pen.ctx.setLineDash([]);
  const shown = ramp(p.limit, 0.3, 0.45) * (1 - ramp(p.e, 0, 0.15) * (1 - ramp(p.rate, 0.3, 0.6))) * words;
  const k = Math.exp(g.mean);
  const text = k >= BIG_E ? `${v.toFixed(4)} ≈ 1/${num(k)}` : v.toFixed(4);
  withAlpha(pen, shown, () => sText(pen, st, text, g.box.x1, y + LABEL_UP, INK, "right", SIZE));
}

/** 1 divided by e three times: 1, 0.368, 0.135, 0.0498, each arrow coming as the average grows by one */
function drawChain(pen: Pen, st: Stage, p: Paced) {
  const keep = 1 - ramp(p.rate, 0, 0.3);
  const steps = [ramp(p.e, 0.3, 0.4), ramp(p.e, 0.35, 0.45), ramp(p.e, 0.55, 0.65), ramp(p.e, 0.8, 0.9)];
  const values = ["1", Math.exp(-1).toFixed(3), Math.exp(-2).toFixed(3), Math.exp(-MEAN).toFixed(4)];
  steps.forEach((s, i) => {
    if (s <= 0) return;
    withAlpha(pen, keep, () => {
      if (i > 0) {
        const a = CHAIN_X[i - 1] + CHAIN_GAP;
        const b = lerp(a, CHAIN_X[i] - CHAIN_GAP, s);
        sLine(pen, st, [[a, CHAIN_Y], [b, CHAIN_Y]], MUTED, THIN);
        sLine(pen, st, [[b - 1, CHAIN_Y + 0.8], [b, CHAIN_Y], [b - 1, CHAIN_Y - 0.8]], MUTED, THIN);
        withAlpha(pen, s, () => sText(pen, st, "÷e", (CHAIN_X[i - 1] + CHAIN_X[i]) / 2, CHAIN_Y + SIGN_UP, INK, "center", SIZE));
      }
      withAlpha(pen, s, () => sText(pen, st, values[i], CHAIN_X[i], CHAIN_Y, INK, "center", SIZE));
    });
  });
}

export function draw(pen: Pen, data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const p = pacedOf(fade);
  const time = Math.max(0, t);
  const own = set.mean === data.values.mean;
  const tape = own ? data.free : data.tape;
  const chosen = meanAt(set.mean, time, playing);
  const mean = storyMean(p, chosen.mean);

  let lay = lerpLay(START, BAND, ramp(p.cut, 0, 0.4));
  lay = lerpLay(lay, UPPER, ramp(p.limit, 0.4, 0.9));
  lay = lerpLay(lay, CENTER, ramp(p.next, 0, 0.35));
  const lift = ramp(p.cut, 0.1, 0.5) * (1 - ramp(p.limit, 0.4, 0.9));
  const sweep = sweepOf(time, playing) * MINUTES;
  const drop = p.rate > 0 && p.rate < 1 ? ramp(p.rate, 0, 0.2) : 0;
  const front = Math.min(sweep, (p.rate > 0 && p.rate < 1 ? ramp(p.rate, 0.2, 0.8) : 1) * MINUTES, chosen.pour * MINUTES);
  const pour: Pour = drop > 0 && drop < 1 ? { front: MINUTES, drop } : { front, drop: 0 };
  drawTape(pen, st, lay, tape, pour, lift, sweep);
  if (p.next > 0) drawGaps(pen, st, lay, tape, p);

  const shrink = ramp(p.next, 0, 0.35);
  const graph: Graph = { box: lerpBox(GRAPH, SMALL, shrink), most: HEAD * Math.exp(-mean), mean };
  const words = 1 - shrink;
  const points = pointsOf(p, data.values, time, playing);
  const cell = cellOf(lay, SILENT);
  const strip = lerpBox(cell, STRIP, lift);
  if (lift > 0) drawStrip(pen, st, strip, p, points);
  if (p.piece > 0) drawProduct(pen, st, strip, graph, p);
  drawGraph(pen, st, graph, p, points, words);
  drawLimit(pen, st, graph, p, words);
  if (p.e > 0) drawChain(pen, st, p);
}
