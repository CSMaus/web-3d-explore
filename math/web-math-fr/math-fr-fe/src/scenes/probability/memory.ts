import type { Pen } from "@/components/Plot";
import { INK, MUTED, ONE, SKY } from "@/lib/draw";
import { L } from "@/lib/lang";
import { toned } from "@/lib/panes";
import { num } from "@/lib/storyline";
import { lerp, ramp, sDot, sFrame, sLine, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Act, Fade, Set, Top } from "@/storylines/probability/memory";
import { beyond, density, mean, remaining, rngFrom, samples } from "@/systems/probability";

type Point = [number, number];
type Paced = Fade;
type Track = { b: number; s: number };

export type Values = { waited: number };
export type Data = { values: Values; waits: Float64Array };

// the waits and the curve of the bins page, so the two pages agree
const SHAPE = "exponential";
const COUNT = 10000;
const SEED = 4;
const SPAN = 50;
const EVERY = 10;
const WAITED = 10;
const BUS_EVERY = 20;
const BUS_SPAN = 25;
export const MOST_WAITED = 30;

export const DEFAULTS: Values = { waited: 5 };

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;

const PLOT = { x0: 8, y0: 16, x1: 94, y1: 60 };
const UPM = (PLOT.x1 - PLOT.x0) / SPAN;
const HIGH = PLOT.y1 - PLOT.y0;
// waits a minute at the top of the plot
const RATE_TOP = 1100;
const SQUEEZE = 0.44;
const BUS = { x0: 56, x1: 94 };
const BUS_UPM = (BUS.x1 - BUS.x0) / BUS_SPAN;

const TICK_STEP = 10;
const TICK_DOWN = 3.5;
const SIZE = 2.2;
const THIN = 1;
const SEG_WEIGHT = 3;
const CURVE_WEIGHT = 2.5;
const BORDER_WEIGHT = 1.5;
const CURVE_POINTS = 160;
const DASH = [4, 3];
const FILL_ALPHA = 0.45;
const DIM_ALPHA = 0.12;
const MARK_ALPHA = 0.55;
const PERSON_R = 4;
const FOOT_R = 2.5;

const WAIT_Y = 19;
const PERSON_Y = 22.5;
const CLAIM_Y = 27;
const SEG_LABEL_UP = 3;
const NOW_Y = 35;
const START_Y = 8;
const AHEAD_Y = 2;
const LABEL_RIGHT = 1;
const BORDER_UP = 3.5;
// the count of those still waiting rides on the kept part this many minutes past its left edge
const COUNT_AT = 15;
const COUNT_UP = 3;
const NAME_Y = 70;

const BAND_LO = 1;
const BAND_H = 9;
const LEN = 1.4;
const DROP = 14;
// the share of the fall over which the marks set off, one after another, and the share each takes to land
const ARRIVE = 0.85;
const LANDING = 0.15;

const HOOK_FROM = 0.1;
const HOOK_TIME = 1.3;
const BACK = 0.3;
const SLIDE = 0.35;
const REDO = 0.6;

/** an eased fade read back as the share of its time passed, so steps inside one entry keep an even pace */
const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));

const FULL_P: Paced = { claim: 1, all: 1, take: 1, shift: 1, same: 1, bus: 1, next: 1 };

function pacedOf(fade?: Fade): Paced {
  if (!fade) return FULL_P;
  return {
    claim: paced(fade.claim),
    all: paced(fade.all),
    take: paced(fade.take),
    shift: paced(fade.shift),
    same: paced(fade.same),
    bus: paced(fade.bus),
    next: paced(fade.next),
  };
}

const WAITS = samples(SHAPE, COUNT, SEED);
const SORTED = Float64Array.from(WAITS).sort();
const BAND = Float64Array.from({ length: COUNT }, rngFrom(SEED + 1));
const LIFT = Float64Array.from({ length: COUNT }, rngFrom(SEED + 2));
const MEAN_ALL = mean(WAITS);
const AHEAD = Array.from({ length: MOST_WAITED + 1 }, (_, m) => mean(remaining(WAITS, m)));

export function build(values: Values): Data {
  return { values, waits: WAITS };
}

/** how many of the waits are longer than t minutes */
export function stillAfter(t: number): number {
  let lo = 0;
  let hi = SORTED.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (SORTED[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return SORTED.length - lo;
}

/** the average wait still ahead of those who have waited a whole number of minutes */
export function aheadAfter(t: number): number {
  return AHEAD[Math.max(0, Math.min(MOST_WAITED, Math.round(t)))];
}

/** the reader's time stands only on the slider's step; every other step names 10 minutes */
export function applyAct(set: Set, values: Values, act: Act | null): Set {
  return act === "waited" ? { ...set, waited: values.waited } : set;
}

/** the time chosen stays from step to step */
export function onStep(values: Values): Values {
  return values;
}

// the time waited as last seen, and the clock time of its last change
const moved = { waited: WAITED, from: WAITED, at: -Infinity };

/** the border the picture shows, and how far the remaining part has slid and stretched (1 is all the way) */
function trackOf(waited: number, t?: number, playing?: boolean): Track {
  if (t === undefined || playing === false) {
    Object.assign(moved, { waited, from: waited, at: -Infinity });
    return { b: waited, s: 1 };
  }
  if (waited !== moved.waited || t < moved.at) {
    moved.from = t < moved.at ? waited : moved.waited;
    moved.waited = waited;
    moved.at = t;
  }
  if (moved.from === waited) return { b: waited, s: 1 };
  const dt = t - moved.at;
  const s = dt < BACK ? 1 - dt / BACK : ramp(dt, BACK + SLIDE, BACK + SLIDE + REDO);
  return { b: lerp(moved.from, waited, ramp(dt, BACK, BACK + SLIDE)), s };
}

/** the clock from the start of the story; a stopped clock at zero shows the first step whole */
function clockOf(t?: number, playing?: boolean): number {
  return t === undefined || (playing === false && t === 0) ? Infinity : t;
}

const hookOf = (t?: number, playing?: boolean) => ramp(clockOf(t, playing), HOOK_FROM, HOOK_FROM + HOOK_TIME);
const solidOf = (p: Paced) => ramp(p.claim, 0.1, 0.45);
const dashOf = (p: Paced) => ramp(p.claim, 0.5, 0.85);
const awayOf = (p: Paced) => ramp(p.all, 0, 0.25);
const fallOf = (p: Paced) => ramp(p.all, 0.15, 0.55);
const riseOf = (p: Paced) => ramp(p.all, 0.55, 0.75);
const fillOf = (p: Paced) => ramp(p.all, 0.7, 0.95);
const borderOf = (p: Paced) => ramp(p.take, 0, 0.35);
const sweepOf = (p: Paced) => ramp(p.take, 0.3, 0.9);
const stretchOf = (p: Paced) => ramp(p.same, 0.05, 0.55);
const segsOf = (p: Paced) => ramp(p.same, 0.55, 0.95);
const squeezeOf = (p: Paced) => ramp(p.bus, 0, 0.3);
const busOf = (p: Paced) => ramp(p.bus, 0.3, 0.5);
const busCutOf = (p: Paced) => ramp(p.bus, 0.5, 0.65);
const busSlideOf = (p: Paced) => ramp(p.bus, 0.65, 0.95);
const endOf = (p: Paced) => ramp(p.next, 0, 0.6);

export function topLine(top: Top, _data: Data, set: Set, fade?: Fade, t?: number, playing?: boolean): string {
  const p = pacedOf(fade);
  switch (top) {
    case "hook":
      return L("1 taxi in {{n}} min. Waited: {{k}} min", { n: EVERY, k: Math.round(WAITED * hookOf(t, playing)) });
    case "claim": {
      const ahead = Math.round(EVERY * solidOf(p));
      if (dashOf(p) <= 0) return L("Ahead: {{a}} min", { a: ahead });
      return L("Ahead: {{a}} min. At the start: {{s}} min", { a: ahead, s: Math.round(EVERY * dashOf(p)) });
    }
    case "all":
      return L("Waits: {{n}}", { n: num(Math.round(COUNT * Math.min(1, fallOf(p) / ARRIVE))) });
    case "take": {
      const tr = trackOf(set.waited, t, playing);
      return L("Still waiting after {{t}} min: {{k}}", { t: Math.round(tr.b), k: num(stillAfter(tr.b * sweepOf(p))) });
    }
    case "shift": {
      const tr = trackOf(set.waited, t, playing);
      return L("Their clock: {{k}} min", { k: Math.round(tr.b * (1 - p.shift * tr.s)) });
    }
    case "same": {
      const tr = trackOf(set.waited, t, playing);
      if (segsOf(p) < 1) return L("Height: ×{{f}}", { f: lerp(1, 1 / beyond(SHAPE, tr.b), stretchOf(p)).toFixed(2) });
      return L("Ahead: {{a}} min. At the start: {{s}} min", { a: Math.round(aheadAfter(tr.b)), s: Math.round(MEAN_ALL) });
    }
    case "change": {
      const tr = trackOf(set.waited, t, playing);
      return L("Waited: {{t}} min. Still waiting: {{k}}", { t: Math.round(tr.b), k: num(stillAfter(tr.b)) });
    }
    case "bus":
      if (busSlideOf(p) < 1) return L("Bus every {{n}} min", { n: BUS_EVERY });
      return L("Bus every {{n}} min. Left: at most {{k}}", { n: BUS_EVERY, k: BUS_EVERY - WAITED });
  }
}

const levelY = (level: number) => PLOT.y0 + HIGH * Math.min(1, Math.max(0, level) / RATE_TOP);
const curveLevel = (m: number) => COUNT * density(SHAPE, m);
const busLevel = (m: number) => COUNT * density("uniform", m);

/** the taxi time axis: the whole width, then squeezed into the left half on the bus step */
const axisOf = (p: Paced) => (m: number) => PLOT.x0 + m * UPM * lerp(1, SQUEEZE, squeezeOf(p));
const busX = (m: number) => BUS.x0 + m * BUS_UPM;

function drawAxis(pen: Pen, st: Stage, x: (m: number) => number) {
  sLine(pen, st, [[x(0), PLOT.y0], [x(SPAN), PLOT.y0]], MUTED, THIN);
  for (let m = 0; m <= SPAN; m += TICK_STEP) sText(pen, st, String(m), x(m), PLOT.y0 - TICK_DOWN, MUTED, "center", SIZE);
}

/** a dashed or solid line through stage points */
function stroke(pen: Pen, st: Stage, pts: Point[], colour: string, weight: number, dashed: boolean) {
  if (dashed) pen.ctx.setLineDash(DASH);
  sLine(pen, st, pts, colour, weight);
  if (dashed) pen.ctx.setLineDash([]);
}

/** the area under a curve, between two times, filled down to the axis */
function fillUnder(pen: Pen, st: Stage, pts: Point[], colour: string) {
  if (pts.length < 2) return;
  const ctx = pen.ctx;
  ctx.fillStyle = toned(colour);
  ctx.beginPath();
  ctx.moveTo(st.px(pts[0][0]), st.py(PLOT.y0));
  for (const [x, y] of pts) ctx.lineTo(st.px(x), st.py(y));
  ctx.lineTo(st.px(pts[pts.length - 1][0]), st.py(PLOT.y0));
  ctx.closePath();
  ctx.fill();
}

/** the taxi curve between two times, moved back by `back` minutes and raised `f` times */
function taxiPoints(x: (m: number) => number, from: number, to: number, back: number, f: number): Point[] {
  const pts: Point[] = [];
  if (to <= from) return pts;
  for (let i = 0; i <= CURVE_POINTS; i += 1) {
    const m = lerp(from, to, i / CURVE_POINTS);
    pts.push([x(m - back), levelY(curveLevel(m) * f)]);
  }
  return pts;
}

/** the grey wait so far with the person at its end, then the claimed waits ahead and at the start; all of it sinks away on the all step */
function drawHook(pen: Pen, st: Stage, p: Paced, x: (m: number) => number, hook: number) {
  const away = awayOf(p);
  const sink = (y: number, to: number) => lerp(y, to, away);
  const now = WAITED * hook;
  withAlpha(pen, 1 - away, () => {
    if (now > 0) sLine(pen, st, [[x(0), sink(WAIT_Y, START_Y)], [x(now), sink(WAIT_Y, START_Y)]], MUTED, SEG_WEIGHT);
    const solid = solidOf(p);
    const dash = dashOf(p);
    withAlpha(pen, ramp(p.claim, 0, 0.15), () => {
      sLine(pen, st, [[x(WAITED), sink(WAIT_Y, START_Y)], [x(WAITED), sink(NOW_Y - SEG_LABEL_UP, AHEAD_Y)]], MUTED, THIN);
      sText(pen, st, L("Now"), x(WAITED), sink(NOW_Y, AHEAD_Y), MUTED, "center", SIZE);
    });
    const y = sink(CLAIM_Y, AHEAD_Y);
    if (solid > 0) {
      stroke(pen, st, [[x(WAITED), y], [x(WAITED + EVERY * solid), y]], ONE, SEG_WEIGHT, false);
      withAlpha(pen, ramp(solid, 0.8, 1), () => sText(pen, st, String(EVERY), x(WAITED + EVERY / 2), y + SEG_LABEL_UP, ONE, "center", SIZE));
    }
    if (dash > 0) {
      stroke(pen, st, [[x(0), y], [x(EVERY * dash), y]], ONE, SEG_WEIGHT, true);
      withAlpha(pen, ramp(dash, 0.8, 1), () => sText(pen, st, String(EVERY), x(EVERY / 2), y + SEG_LABEL_UP, ONE, "center", SIZE));
    }
  });
  if (hook <= 0) return;
  const r = lerp(PERSON_R, FOOT_R, away);
  const end = ramp(p.take, 0.3, 0.45);
  withAlpha(pen, 1 - end, () => sDot(pen, st, x(now), lerp(PERSON_Y, PLOT.y0, away), r, INK));
}

/** every wait as one short mark: falling onto the axis, then rising into the space under the curve */
function drawMarks(pen: Pen, st: Stage, waits: Float64Array, p: Paced, x: (m: number) => number) {
  const fall = fallOf(p);
  const fade = 1 - ramp(p.all, 0.8, 0.98);
  if (fall <= 0 || fade <= 0) return;
  const rise = riseOf(p);
  const ctx = pen.ctx;
  withAlpha(pen, MARK_ALPHA * fade, () => {
    ctx.strokeStyle = toned(INK);
    ctx.lineWidth = THIN;
    ctx.beginPath();
    for (let i = 0; i < waits.length; i += 1) {
      const m = waits[i];
      if (m >= SPAN) continue;
      const f = ramp(fall, (ARRIVE * i) / COUNT, (ARRIVE * i) / COUNT + LANDING);
      if (f <= 0) continue;
      const rug = PLOT.y0 + BAND_LO + BAND[i] * BAND_H + (1 - f) * DROP;
      const under = PLOT.y0 + LIFT[i] * Math.max(0, levelY(curveLevel(m)) - PLOT.y0 - LEN);
      const y = lerp(rug, under, rise);
      ctx.moveTo(st.px(x(m)), st.py(y));
      ctx.lineTo(st.px(x(m)), st.py(y + LEN));
    }
    ctx.stroke();
  });
}

type Copy = { from: number; back: number; f: number };

/** the part of the curve kept: from the border on, slid back by the border and stretched by one over its share */
function copyOf(p: Paced, tr: Track): Copy {
  const sweep = sweepOf(p);
  const from = tr.b * sweep;
  const back = tr.b * p.shift * tr.s;
  const f = lerp(1, 1 / beyond(SHAPE, tr.b), stretchOf(p) * tr.s);
  return { from, back, f };
}

/** the curve's area: whole after the all step, then dimmed left of the border and kept right of it */
function drawArea(pen: Pen, st: Stage, p: Paced, x: (m: number) => number, cp: Copy) {
  const shown = fillOf(p);
  if (shown <= 0) return;
  const kept = sweepOf(p);
  const end = endOf(p);
  withAlpha(pen, FILL_ALPHA * shown * lerp(1, DIM_ALPHA / FILL_ALPHA, kept) * (1 - p.shift) * (1 - end), () => fillUnder(pen, st, taxiPoints(x, 0, cp.from, 0, 1), SKY));
  const right = taxiPoints(x, cp.from, SPAN, cp.back, cp.f);
  withAlpha(pen, FILL_ALPHA * shown * (1 - kept), () => fillUnder(pen, st, right, SKY));
  withAlpha(pen, FILL_ALPHA * kept, () => fillUnder(pen, st, right, ONE));
}

function drawCurve(pen: Pen, st: Stage, p: Paced, x: (m: number) => number) {
  const reach = fillOf(p);
  if (reach <= 0) return;
  sLine(pen, st, taxiPoints(x, 0, SPAN * reach, 0, 1), INK, CURVE_WEIGHT);
}

/** the border at the time waited: it grows up from the person's foot, then shrinks back on the last step */
function drawBorder(pen: Pen, st: Stage, p: Paced, x: (m: number) => number, b: number) {
  const grow = borderOf(p) * (1 - endOf(p));
  if (grow <= 0) return;
  const bx = x(b);
  const top = lerp(PLOT.y0, PLOT.y1, grow);
  sLine(pen, st, [[bx, PLOT.y0], [bx, top]], INK, BORDER_WEIGHT);
  withAlpha(pen, ramp(grow, 0.7, 1), () => sText(pen, st, String(Math.round(b)), bx, top + BORDER_UP, INK, "center", SIZE));
}

/** the number still waiting, riding on the left top of the kept part */
function drawCount(pen: Pen, st: Stage, p: Paced, x: (m: number) => number, cp: Copy) {
  const shown = ramp(p.take, 0.3, 0.45) * (1 - squeezeOf(p));
  if (shown <= 0) return;
  const at = cp.from + COUNT_AT;
  const y = levelY(Math.max(curveLevel(at) * cp.f, curveLevel(at - cp.back))) + COUNT_UP;
  withAlpha(pen, shown, () => sText(pen, st, num(stillAfter(cp.from)), x(at - cp.back), y, ONE, "left", SIZE));
}

/** two waits from zero under the curves: the average of all waits, dashed, and the average still ahead */
function drawAverages(pen: Pen, st: Stage, p: Paced, x: (m: number) => number, b: number) {
  const grow = segsOf(p) * (1 - endOf(p));
  if (grow <= 0) return;
  const rows: [number, number, boolean][] = [[START_Y, MEAN_ALL, true], [AHEAD_Y, aheadAfter(b), false]];
  for (const [y, m, dashed] of rows) {
    const end = m * grow;
    stroke(pen, st, [[x(0), y], [x(end), y]], ONE, SEG_WEIGHT, dashed);
    withAlpha(pen, ramp(grow, 0.8, 1), () => sText(pen, st, String(Math.round(m)), x(end) + LABEL_RIGHT, y, ONE, "left", SIZE));
  }
}

/** the bus: a flat block from 0 to 20 minutes; after 10 minutes its rest slides back to zero and doubles in height */
function drawBus(pen: Pen, st: Stage, p: Paced) {
  const up = busOf(p);
  if (up <= 0) return;
  const end = endOf(p);
  sLine(pen, st, [[busX(0), PLOT.y0], [busX(BUS_SPAN), PLOT.y0]], MUTED, THIN);
  for (let m = 0; m <= BUS_SPAN; m += TICK_STEP) sText(pen, st, String(m), busX(m), PLOT.y0 - TICK_DOWN, MUTED, "center", SIZE);
  const top = levelY(busLevel(0) * up);
  const cut = busCutOf(p);
  const slide = busSlideOf(p);
  withAlpha(pen, 1 - end, () => sFrame(pen, st, busX(0), PLOT.y0, busX(BUS_EVERY), top, MUTED, THIN));
  withAlpha(pen, FILL_ALPHA * lerp(1, DIM_ALPHA / FILL_ALPHA, cut) * (1 - end), () => box(pen, st, busX(0), busX(WAITED), top, SKY));
  const back = WAITED * slide;
  const high = levelY(busLevel(0) * up * lerp(1, BUS_EVERY / (BUS_EVERY - WAITED), slide));
  withAlpha(pen, FILL_ALPHA * (1 - cut), () => box(pen, st, busX(WAITED - back), busX(BUS_EVERY - back), high, SKY));
  withAlpha(pen, FILL_ALPHA * cut, () => box(pen, st, busX(WAITED - back), busX(BUS_EVERY - back), high, ONE));
  const grow = cut * (1 - end);
  if (grow <= 0) return;
  const bx = busX(WAITED);
  const line = lerp(PLOT.y0, PLOT.y1, grow);
  sLine(pen, st, [[bx, PLOT.y0], [bx, line]], INK, BORDER_WEIGHT);
  withAlpha(pen, ramp(grow, 0.7, 1), () => sText(pen, st, String(WAITED), bx, line + BORDER_UP, INK, "center", SIZE));
}

function box(pen: Pen, st: Stage, x0: number, x1: number, top: number, colour: string) {
  if (x1 <= x0) return;
  const ctx = pen.ctx;
  ctx.fillStyle = toned(colour);
  ctx.fillRect(st.px(x0), st.py(top), st.px(x1) - st.px(x0), st.py(PLOT.y0) - st.py(top));
}

/** the names over the two halves on the bus step */
function drawNames(pen: Pen, st: Stage, p: Paced, x: (m: number) => number) {
  withAlpha(pen, ramp(p.bus, 0.2, 0.4), () => {
    sText(pen, st, L("Taxi"), x(SPAN / 2), NAME_Y, INK, "center", SIZE);
    sText(pen, st, L("Bus"), busX(BUS_SPAN / 2), NAME_Y, INK, "center", SIZE);
  });
}

export function draw(pen: Pen, data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const p = pacedOf(fade);
  const time = Math.max(0, t);
  const x = axisOf(p);
  const tr = trackOf(set.waited, time, playing);
  const cp = copyOf(p, tr);

  drawAxis(pen, st, x);
  drawArea(pen, st, p, x, cp);
  drawMarks(pen, st, data.waits, p, x);
  drawCurve(pen, st, p, x);
  drawBorder(pen, st, p, x, tr.b);
  drawHook(pen, st, p, x, hookOf(time, playing));
  drawCount(pen, st, p, x, cp);
  drawAverages(pen, st, p, x, tr.b);
  drawBus(pen, st, p);
  drawNames(pen, st, p, x);
}
