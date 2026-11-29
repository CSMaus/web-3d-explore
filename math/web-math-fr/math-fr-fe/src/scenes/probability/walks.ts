import type { Pen } from "@/components/Plot";
import { GROUND, INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { toned } from "@/lib/panes";
import { num } from "@/lib/storyline";
import { lerp, ramp, sDot, sLine, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Fade, Set, Top } from "@/storylines/probability/walks";
import { arcsineDensity, spread, startWalks, stepWalks } from "@/systems/probability";

type Point = [number, number];
type Paced = Fade;
type View = { span: number; reach: number; wide: number };
type Move = { from: number; to: number; f: number };

export type Values = { runs: number; added: number };
export type Data = { values: Values };

export const LINES = 100;
const TOSSES = 400;
// batch 0 stands from the start, batch 1 comes on entering the more step, the rest come by the button
const BATCHES = 10;
export const MOST_ADDED = BATCHES - 2;
// the seed of batch 0; batch b takes the next seeds
const SEED = 372;
// a line of batch 0 that crosses zero a few times early, then leads above for most of the game
const ONE_LINE = 1;
const FIRST = 40;
// the toss counts the root step names: one on the way, and one beyond the picture
const MARK = 100;
const FAR = 10000;
const BINS = 10;
const WALL = 10;
const BAND = 4;
const MINUS = "−";

export const DEFAULTS: Values = { runs: 0, added: 0 };

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;

const PLOT = { x0: 8, y0: 8, x1: 94, y1: 66 };
const MID = (PLOT.y0 + PLOT.y1) / 2;
const HALF_H = (PLOT.y1 - PLOT.y0) / 2;
const NARROW = 48;
const NEAR = 12;
const REACH = 60;
const CLOSE = 16;
// the tosses the last step shows: past the toss where the one line meets a wall
const GAME = 160;
const HIST = { x0: 64, x1: 94, y0: PLOT.y0, y1: PLOT.y1 };
const BIN_W = (HIST.x1 - HIST.x0) / BINS;
const HEADROOM = 1.2;
const HIST_AWAY = 12;

const TOSS_Y = 4.5;
const LEVEL_X = 6.5;
const SIZE = 2.2;
const THIN = 1;
const BOLD = 2.4;
const FINE = 1.6;
const CURVE_WEIGHT = 1.6;
const WALL_WEIGHT = 2.5;
const CURVE_POINTS = 120;
const DASH = [4, 3];
const FAN_ALPHA = 0.5;
const SHARE_ALPHA = 0.3;
const DIM_ALPHA = 0.1;
const FLASH_ALPHA = 0.8;
const BAND_ALPHA = 0.2;
const SIDE_ALPHA = 0.22;
const BAR_ALPHA = 0.6;
const AFTER_HIT = 0.25;
const TICK = 1;
const LABEL_GAP = 1.2;
const DOT_R = 3;
const HIT_R = 4;

const COIN_Y = 70.5;
const COIN_R = 3.4;
const COIN_SIZE = 2;
const COIN_X = { lo: 12, hi: 90 };

const START = 0.1;
const SLOW = 10;
const SLOW_EACH = 0.1;
const FAST_TIME = 0.3;
const RUN = 1;
const PRESS = 1.1;

/** an eased fade read back as the share of its time passed, so steps inside one entry keep an even pace */
const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));

const FULL_P: Paced = { guess: 1, many: 1, root: 1, lead: 1, shares: 1, more: 1, next: 1 };

function pacedOf(fade?: Fade): Paced {
  if (!fade) return FULL_P;
  return {
    guess: paced(fade.guess),
    many: paced(fade.many),
    root: paced(fade.root),
    lead: paced(fade.lead),
    shares: paced(fade.shares),
    more: paced(fade.more),
    next: paced(fade.next),
  };
}

const STRIDE = TOSSES + 1;

/** every line of every batch, toss by toss, with its tosses above zero; and the spread of batch 0 at each toss */
function walkAll() {
  const paths = new Int16Array(BATCHES * LINES * STRIDE);
  const up = new Int32Array(BATCHES * LINES);
  const rms = new Float64Array(STRIDE);
  for (let b = 0; b < BATCHES; b += 1) {
    const w = startWalks(LINES, SEED + b);
    for (let n = 1; n <= TOSSES; n += 1) {
      stepWalks(w);
      for (let i = 0; i < LINES; i += 1) paths[(b * LINES + i) * STRIDE + n] = w.at[i];
      if (b === 0) rms[n] = spread(w.at);
    }
    for (let i = 0; i < LINES; i += 1) up[b * LINES + i] = w.positive[i];
  }
  return { paths, up, rms };
}

const WALKS = walkAll();
const posAt = (line: number, n: number) => WALKS.paths[line * STRIDE + n];
const binOf = (line: number) => Math.min(BINS - 1, Math.floor((WALKS.up[line] / TOSSES) * BINS));

/** the column counts of the shares of the first nb batches */
const COLUMNS: number[][] = Array.from({ length: BATCHES + 1 }, (_, nb) => {
  const out = new Array(BINS).fill(0);
  for (let line = 0; line < nb * LINES; line += 1) out[binOf(line)] += 1;
  return out;
});

/** the place of each line of batch 0 in the stack of its column */
const RANK: number[] = (() => {
  const seen = new Array(BINS).fill(0);
  return Array.from({ length: LINES }, (_, i) => {
    const b = binOf(i);
    seen[b] += 1;
    return seen[b] - 1;
  });
})();

/** the tosses above zero of the one line, counted up to each toss */
const ONE_UP: Int32Array = (() => {
  const out = new Int32Array(STRIDE);
  for (let n = 1; n <= TOSSES; n += 1) out[n] = out[n - 1] + (posAt(ONE_LINE, n - 1) + posAt(ONE_LINE, n) > 0 ? 1 : 0);
  return out;
})();

/** the first toss at which the one line reaches a wall */
export const HIT = (() => {
  for (let n = 1; n <= TOSSES; n += 1) if (Math.abs(posAt(ONE_LINE, n)) >= WALL) return n;
  return TOSSES;
})();

export function build(values: Values): Data {
  return { values };
}

/** the typical distance from zero of the lines of batch 0 after n tosses: the root of the average square */
export function typical(n: number): number {
  return WALKS.rms[Math.max(0, Math.min(TOSSES, Math.round(n)))];
}

/** the column counts of the shares of time above zero, over the first nb batches of lines */
export function columns(nb: number): number[] {
  return COLUMNS[Math.max(0, Math.min(BATCHES, nb))];
}

/** the tosses above zero of the one line over the whole game */
export const ONE_ABOVE = ONE_UP[TOSSES];

export function canAdd(values: Values): boolean {
  return values.added < MOST_ADDED;
}

export function addMore(values: Values): Values {
  return { ...values, added: Math.min(MOST_ADDED, values.added + 1) };
}

export function restart(values: Values): Values {
  return { ...values, runs: values.runs + 1 };
}

export function applyAct(set: Set): Set {
  return set;
}

/** the lines started and added stay from step to step */
export function onStep(values: Values): Values {
  return values;
}

/** the clock from the start of the story; a stopped clock at zero shows the first step whole */
function clockOf(t?: number, playing?: boolean): number {
  return t === undefined || (playing === false && t === 0) ? Infinity : t;
}

/** the tosses of the first step at this clock time: ten slow ones, then quicker up to forty; the fraction is the coin's turn */
function firstTosses(time: number): number {
  const s = time - START;
  if (s <= 0) return 0;
  if (s < SLOW * SLOW_EACH) return s / SLOW_EACH;
  return Math.min(FIRST, SLOW + ((FIRST - SLOW) * (s - SLOW * SLOW_EACH)) / FAST_TIME);
}

// a press of a button as last seen, and the clock time of its last change
type Track = { count: number; from: number; at: number };
const ran: Track = { count: 0, from: 0, at: -Infinity };
const pressed: Track = { count: 0, from: 0, at: -Infinity };

function trackOf(track: Track, count: number, t?: number, playing?: boolean): { from: number; to: number; age: number } {
  if (t === undefined || playing === false) {
    Object.assign(track, { count, from: count, at: -Infinity });
    return { from: count, to: count, age: Infinity };
  }
  if (count !== track.count || t < track.at) {
    track.from = t < track.at ? count : track.count;
    track.count = count;
    track.at = t;
  }
  return { from: track.from, to: track.count, age: t - track.at };
}

const zoomOf = (p: Paced) => ramp(p.guess, 0.2, 0.6);
const oneFrontOf = (p: Paced, time: number) => (p.guess > 0 ? FIRST + (TOSSES - FIRST) * ramp(p.guess, 0.4, 1) : firstTosses(time));
const fanInOf = (p: Paced) => ramp(p.many, 0, 0.2);
const curveOf = (p: Paced) => ramp(p.root, 0.15, 0.85);
const leadInOf = (p: Paced) => ramp(p.lead, 0, 0.3);
const sweepOf = (p: Paced) => ramp(p.lead, 0.3, 1);
const squeezeOf = (p: Paced) => ramp(p.shares, 0, 0.25);
const flyOf = (p: Paced) => ramp(p.shares, 0.3, 0.8);
const barsOf = (p: Paced) => ramp(p.shares, 0.75, 0.9);
const lawOf = (p: Paced) => ramp(p.shares, 0.85, 1);
const outOf = (p: Paced) => ramp(p.next, 0.1, 0.45);
const wallsOf = (p: Paced) => ramp(p.next, 0.45, 0.85);
const dimOf = (p: Paced) => ramp(p.next, 0.8, 1);

/** how far the fan of lines has run, from the entry of the many step or from the last press of its button */
function fanFrontOf(p: Paced, values: Values, t?: number, playing?: boolean): number {
  const run = trackOf(ran, values.runs, t, playing);
  const entry = ramp(p.many, 0.15, 0.9);
  if (run.from === run.to || p.many < 1) return TOSSES * entry;
  return TOSSES * ramp(run.age, 0, RUN);
}

/** the batches shown on the shares and more steps: one at first, then the entry batch and the reader's batches */
function moveOf(p: Paced, values: Values, t?: number, playing?: boolean): Move {
  const press = trackOf(pressed, values.added, t, playing);
  if (p.more < 1) return { from: 1, to: 2 + values.added, f: p.more };
  return { from: 2 + press.from, to: 2 + press.to, f: ramp(press.age, 0, PRESS) };
}

const grownOf = (m: Move) => ramp(m.f, 0.3, 1);
const countsOf = (m: Move) => {
  const g = grownOf(m);
  const a = columns(m.from);
  const b = columns(m.to);
  return a.map((v, i) => lerp(v, b[i], g));
};
const edgesOf = (c: number[]) => c[0] + c[BINS - 1];
const middleOf = (c: number[]) => c[BINS / 2 - 1] + c[BINS / 2];
const scaleOf = (nb: number) => Math.max(...columns(nb)) * HEADROOM;

/** how far a dot of batch 0 has flown from its line's end to its column, 0 to 1 */
const flightOf = (fly: number, i: number) => ramp(fly, (0.6 * i) / LINES, (0.6 * i) / LINES + 0.4);

const signed = (s: number) => (s < 0 ? `${MINUS}${-s}` : String(s));

export function topLine(top: Top, data: Data, _set: Set, fade?: Fade, t?: number, playing?: boolean): string {
  const p = pacedOf(fade);
  switch (top) {
    case "step":
    case "guess": {
      const k = Math.floor(top === "step" ? firstTosses(clockOf(t, playing)) : FIRST + (TOSSES - FIRST) * ramp(p.guess, 0.4, 1));
      return L("Toss: {{n}}. Score: {{s}}", { n: k, s: signed(posAt(ONE_LINE, k)) });
    }
    case "many": {
      const k = Math.round(fanFrontOf(p, data.values, t, playing));
      return L("Tosses: {{n}}. Typical distance: {{d}}", { n: k, d: Math.round(typical(k)) });
    }
    case "root": {
      const r = curveOf(p) * TOSSES;
      const parts: string[] = [];
      for (const n of [MARK, TOSSES]) if (r >= n) parts.push(L("√{{n}} = {{r}}", { n: num(n), r: Math.sqrt(n) }));
      if (r < TOSSES) parts.push(L("√{{n}} = {{r}}", { n: Math.round(r), r: Math.round(Math.sqrt(r)) }));
      else if (ramp(p.root, 0.85, 0.95) >= 1) parts.push(L("√{{n}} = {{r}}", { n: num(FAR), r: Math.sqrt(FAR) }));
      return parts.join(". ");
    }
    case "lead": {
      const k = Math.round(sweepOf(p) * TOSSES);
      return L("Above zero: {{k}} of {{n}} tosses", { k: ONE_UP[k], n: TOSSES });
    }
    case "shares": {
      const fly = flyOf(p);
      const c = new Array(BINS).fill(0);
      let landed = 0;
      for (let i = 0; i < LINES; i += 1) {
        if (flightOf(fly, i) < 1) continue;
        c[binOf(i)] += 1;
        landed += 1;
      }
      return L("Lines: {{n}}. Edges: {{e}}. Middle: {{m}}", { n: landed, e: edgesOf(c), m: middleOf(c) });
    }
    case "more": {
      const m = moveOf(p, data.values, t, playing);
      const c = countsOf(m);
      const n = lerp(m.from, m.to, grownOf(m)) * LINES;
      return L("Lines: {{n}}. Edges: {{e}}. Middle: {{m}}", { n: Math.round(n), e: Math.round(edgesOf(c)), m: Math.round(middleOf(c)) });
    }
  }
}

function viewOf(p: Paced): View {
  const zoom = zoomOf(p);
  const out = outOf(p);
  return {
    span: lerp(FIRST * (TOSSES / FIRST) ** zoom, GAME, out),
    reach: lerp(lerp(NEAR, REACH, zoom), CLOSE, out),
    wide: lerp(PLOT.x1 - PLOT.x0, NARROW, squeezeOf(p) * (1 - out)),
  };
}

const xOf = (v: View, n: number) => PLOT.x0 + (v.wide * n) / v.span;
const yOf = (v: View, s: number) => MID + (s / v.reach) * HALF_H;

/** a line's score at a toss that may be a fraction: the step to the next toss drawn part of the way */
function scoreAt(line: number, n: number): number {
  const k = Math.floor(n);
  if (k >= TOSSES) return posAt(line, TOSSES);
  return lerp(posAt(line, k), posAt(line, k + 1), n - k);
}

function drawAxis(pen: Pen, st: Stage, v: View, p: Paced) {
  const right = PLOT.x0 + v.wide;
  sLine(pen, st, [[PLOT.x0, MID], [right, MID]], MUTED, THIN);
  sText(pen, st, "0", PLOT.x0, TOSS_Y, MUTED, "center", SIZE);
  sText(pen, st, String(Math.round(v.span)), right, TOSS_Y, MUTED, "center", SIZE);
  const r = Math.round(v.reach);
  sText(pen, st, `${MINUS}${r}`, LEVEL_X, PLOT.y0, MUTED, "right", SIZE);
  sText(pen, st, "0", LEVEL_X, MID, MUTED, "right", SIZE);
  sText(pen, st, String(r), LEVEL_X, PLOT.y1, MUTED, "right", SIZE);
  const hundred = ramp(curveOf(p), 0.25, 0.3) * (1 - leadInOf(p));
  withAlpha(pen, hundred, () => sText(pen, st, String(MARK), xOf(v, MARK), TOSS_Y, MUTED, "center", SIZE));
}

/** the walk area clipped, so a line that runs past the top or the bottom ends at the edge */
function clipped(pen: Pen, st: Stage, v: View, draw: () => void) {
  const ctx = pen.ctx;
  ctx.save();
  ctx.beginPath();
  ctx.rect(st.px(PLOT.x0), st.py(PLOT.y1), st.px(PLOT.x0 + v.wide) - st.px(PLOT.x0), st.py(PLOT.y0) - st.py(PLOT.y1));
  ctx.clip();
  draw();
  ctx.restore();
}

/** many lines as one path, each from the start to the toss `front` */
function strokeLines(pen: Pen, st: Stage, v: View, from: number, to: number, front: number, colour: string) {
  if (front <= 0) return;
  const ctx = pen.ctx;
  const last = Math.floor(front);
  ctx.strokeStyle = toned(colour);
  ctx.lineWidth = THIN;
  ctx.beginPath();
  for (let line = from; line < to; line += 1) {
    ctx.moveTo(st.px(xOf(v, 0)), st.py(yOf(v, 0)));
    for (let n = 1; n <= last; n += 1) ctx.lineTo(st.px(xOf(v, n)), st.py(yOf(v, posAt(line, n))));
    if (front > last) ctx.lineTo(st.px(xOf(v, front)), st.py(yOf(v, scoreAt(line, front))));
  }
  ctx.stroke();
}

/** the one line from toss a to toss b, as stage points */
function wayOf(v: View, a: number, b: number): Point[] {
  const pts: Point[] = [[xOf(v, a), yOf(v, scoreAt(ONE_LINE, a))]];
  for (let n = Math.floor(a) + 1; n < b; n += 1) pts.push([xOf(v, n), yOf(v, posAt(ONE_LINE, n))]);
  pts.push([xOf(v, b), yOf(v, scoreAt(ONE_LINE, b))]);
  return pts;
}

/** stretches of the one line that stay on one side of zero, up to toss b */
function sidesOf(b: number): { a: number; b: number; up: boolean }[] {
  const out: { a: number; b: number; up: boolean }[] = [];
  for (let n = 1; n <= Math.floor(b); n += 1) {
    const up = posAt(ONE_LINE, n - 1) + posAt(ONE_LINE, n) > 0;
    const run = out[out.length - 1];
    if (run && run.up === up && run.b === n - 1) run.b = n;
    else out.push({ a: n - 1, b: n, up });
  }
  return out;
}

/** the area between a stretch of the one line and zero */
function fillSide(pen: Pen, st: Stage, v: View, a: number, b: number, colour: string) {
  const pts = wayOf(v, a, b);
  const ctx = pen.ctx;
  ctx.fillStyle = toned(colour);
  ctx.beginPath();
  ctx.moveTo(st.px(pts[0][0]), st.py(MID));
  for (const [x, y] of pts) ctx.lineTo(st.px(x), st.py(y));
  ctx.lineTo(st.px(pts[pts.length - 1][0]), st.py(MID));
  ctx.closePath();
  ctx.fill();
}

/** the one line from toss a to toss b: bold on its own, thin inside the fan, coloured by side as the sweep passes */
function drawOne(pen: Pen, st: Stage, v: View, p: Paced, a: number, b: number) {
  if (b <= a) return;
  const plain = Math.max(1 - fanInOf(p), leadInOf(p));
  const weight = lerp(BOLD, FINE, ramp(Math.log(v.span / FIRST) / Math.log(TOSSES / FIRST), 0, 1));
  withAlpha(pen, plain, () => sLine(pen, st, wayOf(v, a, b), INK, weight));
  const sweep = sweepOf(p) * TOSSES;
  if (sweep <= 0) return;
  for (const run of sidesOf(Math.min(sweep, b))) {
    const lo = Math.max(run.a, a);
    const hi = Math.min(run.b, b);
    if (hi <= lo) continue;
    const colour = run.up ? ONE : TWO;
    withAlpha(pen, SIDE_ALPHA, () => fillSide(pen, st, v, lo, hi, colour));
    sLine(pen, st, wayOf(v, lo, hi), colour, weight);
  }
}

/** the narrow band where a fair line might be expected to stay */
function drawBand(pen: Pen, st: Stage, v: View, p: Paced) {
  const grow = ramp(p.guess, 0, 0.3);
  const shown = BAND_ALPHA * (1 - fanInOf(p));
  if (grow <= 0 || shown <= 0) return;
  const ctx = pen.ctx;
  const top = yOf(v, BAND * grow);
  const bottom = yOf(v, -BAND * grow);
  withAlpha(pen, shown, () => {
    ctx.fillStyle = toned(MUTED);
    ctx.fillRect(st.px(PLOT.x0), st.py(top), st.px(PLOT.x0 + v.wide) - st.px(PLOT.x0), st.py(bottom) - st.py(top));
  });
}

/** the two root curves, drawn from the left; their points at 100 and 400 tosses */
function drawRoots(pen: Pen, st: Stage, v: View, p: Paced) {
  const reach = curveOf(p) * TOSSES;
  const shown = 1 - leadInOf(p);
  if (reach <= 0 || shown <= 0) return;
  withAlpha(pen, shown, () => {
    pen.ctx.setLineDash(DASH);
    for (const side of [1, -1]) {
      const pts: Point[] = [];
      for (let i = 0; i <= CURVE_POINTS; i += 1) {
        const n = (reach * i) / CURVE_POINTS;
        pts.push([xOf(v, n), yOf(v, side * Math.sqrt(n))]);
      }
      sLine(pen, st, pts, ONE, CURVE_WEIGHT);
    }
    pen.ctx.setLineDash([]);
  });
}

function drawRootDots(pen: Pen, st: Stage, v: View, p: Paced) {
  const shown = 1 - leadInOf(p);
  const reach = curveOf(p);
  const marks: [number, number][] = [[MARK, ramp(reach, 0.25, 0.3)], [TOSSES, ramp(p.root, 0.1, 0.25)]];
  for (const [n, a] of marks) {
    withAlpha(pen, a * shown, () => {
      const r = Math.sqrt(n);
      sDot(pen, st, xOf(v, n), yOf(v, r), DOT_R, ONE);
      sDot(pen, st, xOf(v, n), yOf(v, -r), DOT_R, ONE);
      const right = n === TOSSES;
      sText(pen, st, String(r), xOf(v, n) + (right ? LABEL_GAP : -LABEL_GAP), yOf(v, r) + LABEL_GAP, ONE, right ? "left" : "right", SIZE);
    });
  }
}

/** the spread of the fan at its front: a bar from minus to plus the typical distance, with its number */
function drawSpread(pen: Pen, st: Stage, v: View, p: Paced, front: number) {
  const shown = ramp(p.many, 0.15, 0.3) * (1 - ramp(p.root, 0, 0.25));
  if (shown <= 0 || front <= 0) return;
  const s = typical(front);
  const x = xOf(v, front);
  withAlpha(pen, shown, () => {
    sLine(pen, st, [[x, yOf(v, -s)], [x, yOf(v, s)]], INK, BOLD);
    for (const y of [yOf(v, -s), yOf(v, s)]) sLine(pen, st, [[x - TICK, y], [x + TICK, y]], INK, BOLD);
    sText(pen, st, String(Math.round(s)), x + LABEL_GAP, yOf(v, s) + LABEL_GAP, INK, "left", SIZE);
  });
}

/** the coin over the line's tip: it turns once a toss and shows +1 or −1 */
function drawCoin(pen: Pen, st: Stage, v: View, p: Paced, front: number) {
  const gone = ramp(p.guess, 0, 0.3);
  if (gone >= 1) return;
  const k = Math.floor(front);
  const turn = front - k;
  const next = Math.min(TOSSES, k + 1);
  const face = turn >= 0.5 || k === 0 ? posAt(ONE_LINE, next) - posAt(ONE_LINE, next - 1) : posAt(ONE_LINE, k) - posAt(ONE_LINE, Math.max(0, k - 1));
  const tipX = xOf(v, front);
  const tipY = yOf(v, scoreAt(ONE_LINE, front));
  const cx = lerp(Math.max(COIN_X.lo, Math.min(COIN_X.hi, tipX)), tipX, gone);
  const cy = lerp(COIN_Y, tipY, gone);
  const r = COIN_R * (1 - gone);
  const rx = r * Math.abs(Math.cos(Math.PI * turn));
  const colour = face > 0 ? ONE : TWO;
  const ctx = pen.ctx;
  ctx.beginPath();
  ctx.ellipse(st.px(cx), st.py(cy), Math.max(0.5, rx * st.unit), r * st.unit, 0, 0, Math.PI * 2);
  ctx.fillStyle = toned(GROUND);
  ctx.fill();
  ctx.strokeStyle = toned(colour);
  ctx.lineWidth = BOLD;
  ctx.stroke();
  if (rx > r / 2 && gone < 0.5) sText(pen, st, face > 0 ? "+1" : `${MINUS}1`, cx, cy, colour, "center", COIN_SIZE * (1 - gone));
}

const binX = (b: number, away: number) => HIST.x0 + away + (b + 0.5) * BIN_W;
const levelOf = (count: number, scale: number) => HIST.y0 + ((HIST.y1 - HIST.y0) * Math.min(count, scale)) / scale;

/** the shares of time above zero: dots fly from the ends of the lines to their columns, bars fill, the law is drawn over them */
function drawShares(pen: Pen, st: Stage, v: View, p: Paced, m: Move) {
  const shown = ramp(p.shares, 0.15, 0.35) * (1 - ramp(p.next, 0, 0.3));
  if (shown <= 0) return;
  const away = HIST_AWAY * ramp(p.next, 0, 0.3);
  const g = grownOf(m);
  const scale = p.more > 0 ? lerp(scaleOf(m.from), scaleOf(m.to), g) : scaleOf(1);
  withAlpha(pen, shown, () => {
    sLine(pen, st, [[HIST.x0 + away, HIST.y0], [HIST.x1 + away, HIST.y0]], MUTED, THIN);
    sText(pen, st, "0", HIST.x0 + away, TOSS_Y, MUTED, "center", SIZE);
    sText(pen, st, "0.5", (HIST.x0 + HIST.x1) / 2 + away, TOSS_Y, MUTED, "center", SIZE);
    sText(pen, st, "1", HIST.x1 + away, TOSS_Y, MUTED, "center", SIZE);
    const bars = barsOf(p);
    const counts = p.more > 0 ? countsOf(m) : columns(1);
    withAlpha(pen, BAR_ALPHA * bars, () => {
      counts.forEach((c, b) => {
        const x0 = HIST.x0 + away + b * BIN_W + BIN_W * 0.1;
        const top = levelOf(c, scale);
        pen.ctx.fillStyle = toned(SKY);
        pen.ctx.fillRect(st.px(x0), st.py(top), st.px(x0 + BIN_W * 0.8) - st.px(x0), st.py(HIST.y0) - st.py(top));
      });
    });
    const fly = flyOf(p);
    const each = (HIST.y1 - HIST.y0) / scaleOf(1);
    withAlpha(pen, 1 - bars, () => {
      for (let i = 0; i < LINES; i += 1) {
        const f = flightOf(fly, i);
        if (f <= 0) continue;
        const sx = xOf(v, TOSSES);
        const sy = yOf(v, Math.max(-v.reach, Math.min(v.reach, posAt(i, TOSSES))));
        const tx = binX(binOf(i), away);
        const ty = HIST.y0 + (RANK[i] + 0.5) * each;
        sDot(pen, st, lerp(sx, tx, f), lerp(sy, ty, f) + Math.sin(Math.PI * f) * HALF_H * 0.3, Math.max(1.5, each * st.unit * 0.4), SKY);
      }
    });
    const law = lawOf(p);
    if (law <= 0) return;
    const n = lerp(m.from, m.to, p.more > 0 ? g : 0) * LINES;
    const pts: Point[] = [];
    for (let i = 0; i <= CURVE_POINTS * law; i += 1) {
      const x = lerp(0.01, 0.99, i / CURVE_POINTS);
      pts.push([HIST.x0 + away + x * (HIST.x1 - HIST.x0), levelOf((n * arcsineDensity(x)) / BINS, scale)]);
    }
    sLine(pen, st, pts, INK, CURVE_WEIGHT);
  });
}

/** the newest batch of lines flickers through the walk area while its columns grow */
function drawFlash(pen: Pen, st: Stage, v: View, p: Paced, m: Move) {
  if (m.to <= m.from || p.next >= 1) return;
  const bump = m.f < 0.5 ? ramp(m.f, 0, 0.15) : 1 - ramp(m.f, 0.45, 0.75);
  if (bump <= 0) return;
  const batch = m.to - 1;
  withAlpha(pen, FLASH_ALPHA * bump * (1 - ramp(p.next, 0, 0.3)), () => strokeLines(pen, st, v, batch * LINES, (batch + 1) * LINES, TOSSES * ramp(m.f, 0, 0.35), SKY));
}

/** two walls around the one line: they grow out from the middle, and the line past the first wall it reaches dims */
function drawWalls(pen: Pen, st: Stage, v: View, p: Paced) {
  const grow = wallsOf(p);
  if (grow <= 0) return;
  const half = (v.wide / 2) * grow;
  const cx = PLOT.x0 + v.wide / 2;
  for (const side of [1, -1]) sLine(pen, st, [[cx - half, yOf(v, side * WALL)], [cx + half, yOf(v, side * WALL)]], INK, WALL_WEIGHT);
  withAlpha(pen, dimOf(p), () => sDot(pen, st, xOf(v, HIT), yOf(v, posAt(ONE_LINE, HIT)), HIT_R, INK));
}

export function draw(pen: Pen, data: Data, fade: Fade, _set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const p = pacedOf(fade);
  const time = clockOf(Math.max(0, t), playing);
  const v = viewOf(p);
  const one = oneFrontOf(p, time);
  const fan = fanFrontOf(p, data.values, Math.max(0, t), playing);
  const m = moveOf(p, data.values, Math.max(0, t), playing);
  const others = lerp(lerp(FAN_ALPHA, DIM_ALPHA, leadInOf(p)), SHARE_ALPHA, squeezeOf(p)) * fanInOf(p) * (1 - ramp(p.next, 0, 0.4));

  drawAxis(pen, st, v, p);
  drawBand(pen, st, v, p);
  clipped(pen, st, v, () => {
    withAlpha(pen, others, () => {
      strokeLines(pen, st, v, 0, ONE_LINE, fan, SKY);
      strokeLines(pen, st, v, ONE_LINE + 1, LINES, fan, SKY);
      strokeLines(pen, st, v, ONE_LINE, ONE_LINE + 1, TOSSES, SKY);
    });
    drawFlash(pen, st, v, p, m);
    drawRoots(pen, st, v, p);
    const hit = Math.min(one, HIT);
    drawOne(pen, st, v, p, 0, hit);
    withAlpha(pen, 1 - (1 - AFTER_HIT) * dimOf(p), () => drawOne(pen, st, v, p, hit, one));
  });
  drawRootDots(pen, st, v, p);
  drawSpread(pen, st, v, p, fan);
  drawWalls(pen, st, v, p);
  drawCoin(pen, st, v, p, one);
  drawShares(pen, st, v, p, m);
}
