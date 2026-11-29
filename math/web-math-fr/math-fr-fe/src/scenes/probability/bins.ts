import type { Pen } from "@/components/Plot";
import { INK, MUTED, ONE, SKY } from "@/lib/draw";
import { L } from "@/lib/lang";
import { toned } from "@/lib/panes";
import { num } from "@/lib/storyline";
import { lerp, ramp, sDot, sLine, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Act, Fade, Set, Top } from "@/storylines/probability/bins";
import { beyond, density, histogram, rngFrom, samples, shareAbove } from "@/systems/probability";

type Point = [number, number];
type Paced = Fade;
type Shift = { from: number; to: number; s: number };

export type Values = { width: number; cut: number };
export type Data = { values: Values; waits: Float64Array };

const SHAPE = "exponential";
const COUNT = 10000;
const SEED = 4;
const SPAN = 50;
/** the bin widths in minutes, from wide to narrow; each divides 5, so 5 and 10 are always bin edges */
export const WIDTHS = [5, 2.5, 1, 0.5, 0.25];
const WIDE = WIDTHS[0];
const EXACT = 7;
const FROM = 5;
const TO = 10;
const PER = 100;

export const DEFAULTS: Values = { width: 1, cut: 20 };

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;

const PLOT = { x0: 8, y0: 16, x1: 94, y1: 60 };
const UPM = (PLOT.x1 - PLOT.x0) / SPAN;
const MID = (PLOT.x0 + PLOT.x1) / 2;
const HIGH = PLOT.y1 - PLOT.y0;
// waits a minute at the top of the plot
const RATE_TOP = 1100;

const TICK_STEP = 10;
const TICK_DOWN = 3.5;
const SIZE = 2.2;
const THIN = 1;
const MARK_ALPHA = 0.55;
const BAND_LO = 1;
const BAND_H = 9;
const LEN = 1.4;
const LEN_ZOOM = 5;
const DROP = 14;
const ZOOM = 20;
const BAR_GAP = 0.04;
const DIM = 0.75;
const CURVE_POINTS = 240;
const CURVE_WEIGHT = 2.5;
const AREA_ALPHA = 0.4;
const BORDER_WEIGHT = 1.5;
const HANDLE_R = 5;
const PERSON_R = 4;
const SHARE_UP = 3;
// the narrow bars stand up to this much above the curve, so the share clears them
const NOISE = 1.12;
const AREA_IN = 6;
const LANDED_UP = 4;
const LABEL_UP = 2.5;
const LABEL_RIGHT = 1.2;
const LABEL_IN = 0.4;
const PERSON_UP = 1.5;
const BORDER_UP = 4;
const PLACES = 3;

const SWEEP_FROM = 0.1;
const SWEEP_TIME = 1.1;
const FALL = 0.25;
const SPLIT_TIME = 0.9;

/** an eased fade read back as the share of its time passed, so steps inside one entry keep an even pace */
const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));

const FULL_P: Paced = { exact: 1, stretch: 1, narrow: 1, density: 1, curve: 1, area: 1, border: 1, next: 1 };

function pacedOf(fade?: Fade): Paced {
  if (!fade) return FULL_P;
  return {
    exact: paced(fade.exact),
    stretch: paced(fade.stretch),
    narrow: paced(fade.narrow),
    density: paced(fade.density),
    curve: paced(fade.curve),
    area: paced(fade.area),
    border: paced(fade.border),
    next: paced(fade.next),
  };
}

const WAITS = samples(SHAPE, COUNT, SEED);
const BAND = Float64Array.from({ length: COUNT }, rngFrom(SEED + 1));
const LIFT = Float64Array.from({ length: COUNT }, rngFrom(SEED + 2));
const COUNTS = new Map(WIDTHS.map((w) => [w, histogram(WAITS, 0, SPAN, Math.round(SPAN / w))]));
const SHARES = Array.from({ length: SPAN + 1 }, (_, m) => shareAbove(WAITS, m));
const ON_EXACT = WAITS.filter((w) => w === EXACT).length;
const STRETCH = (COUNTS.get(WIDE)?.[FROM / WIDE] ?? 0) / COUNT;

const countsOf = (w: number) => COUNTS.get(w) ?? COUNTS.get(WIDE) ?? [];

export function build(values: Values): Data {
  return { values, waits: WAITS };
}

/** the share of the waits longer than a whole number of minutes */
export function shareOver(m: number): number {
  return SHARES[Math.max(0, Math.min(SPAN, Math.round(m)))];
}

/** the area under the density curve between two moments, in minutes */
export function areaOf(a: number, b: number): number {
  return beyond(SHAPE, a) - beyond(SHAPE, b);
}

/** a pointer on the stage, as a border in whole minutes on the time axis */
export function cutAt(sx: number): number {
  return Math.max(0, Math.min(SPAN, Math.round((sx - PLOT.x0) / UPM)));
}

/** the reader's width stands on the slider's step and on the density step, the border on its own step and the last */
export function applyAct(set: Set, values: Values, act: Act | null): Set {
  const width = act === "narrow" || set.own === 1 ? values.width : set.width;
  const cut = act === "border" || set.own === 2 ? values.cut : set.cut;
  return { ...set, width, cut };
}

/** the width and the border chosen stay from step to step */
export function onStep(values: Values): Values {
  return values;
}

// the width of the bins as last seen, and the clock time of its last change
const moved = { width: WIDE, from: WIDE, at: -Infinity };

/** the width the bars are drawn at, the width they come from, and how far the change has gone */
function shiftOf(width: number, t?: number, playing?: boolean): Shift {
  if (t === undefined || playing === false) {
    Object.assign(moved, { width, from: width, at: -Infinity });
    return { from: width, to: width, s: 1 };
  }
  if (width !== moved.width || t < moved.at) {
    moved.from = t < moved.at ? width : moved.width;
    moved.width = width;
    moved.at = t;
  }
  return { from: moved.from, to: width, s: ramp(t - moved.at, 0, SPLIT_TIME) };
}

/** on the density step the width runs away from the reader's and back while the shape stays */
function sweepOf(p: Paced, width: number): number | null {
  const there = ramp(p.density, 0.45, 0.72) - ramp(p.density, 0.73, 1);
  if (there <= 0) return null;
  const own = Math.max(0, WIDTHS.indexOf(width));
  const far = own <= 2 ? WIDTHS.length - 1 : 0;
  return WIDTHS[Math.round(lerp(own, far, there))];
}

/** the width the picture shows, for the line above it */
function shownWidth(p: Paced, set: Set, t?: number, playing?: boolean): number {
  const sweep = sweepOf(p, set.width);
  if (sweep !== null) return sweep;
  const shift = shiftOf(set.width, t, playing);
  return shift.s < 0.5 ? shift.from : shift.to;
}

/** how many waits have landed on the axis, timed by the clock from the start of the story */
function clockOf(t?: number, playing?: boolean): number {
  return t === undefined || (playing === false && t === 0) ? Infinity : t;
}

const landedOf = (t?: number, playing?: boolean) => Math.round(COUNT * ramp(clockOf(t, playing), SWEEP_FROM + FALL, SWEEP_FROM + FALL + SWEEP_TIME));

const fillOf = (p: Paced) => ramp(p.area, 0, 0.5);
const flownOf = (p: Paced) => ramp(p.area, 0.55, 0.9);
const tilt = (p: Paced) => ramp(p.border, 0, 0.5);

export function topLine(top: Top, data: Data, set: Set, fade?: Fade, t?: number, playing?: boolean): string {
  const p = pacedOf(fade);
  switch (top) {
    case "marks":
      return L("Waits: {{n}}", { n: num(Math.min(data.waits.length, landedOf(t, playing))) });
    case "exact":
      return L("Exactly {{t}} minutes: {{k}} marks", { t: EXACT, k: ON_EXACT });
    case "stretch": {
      if (ramp(p.stretch, 0.85, 1) < 1) return L("Bin width: {{w}} min", { w: WIDE });
      return L("Bins: {{n}} of {{w}} min. {{a}} to {{b}}: {{p}}", { w: WIDE, n: SPAN / WIDE, a: FROM, b: TO, p: STRETCH.toFixed(PLACES) });
    }
    case "narrow":
    case "curve":
      return L("Bin width: {{w}} min", { w: shownWidth(p, set, t, playing) });
    case "density": {
      const w = shownWidth(p, set, t, playing);
      if (ramp(p.density, 0, 0.4) < 1) return L("Bin width: {{w}} min", { w });
      return L("Width: {{w}} min. Height: count ÷ width", { w });
    }
    case "area": {
      const b = Math.round(lerp(FROM, TO, fillOf(p)));
      const a = areaOf(FROM, b).toFixed(PLACES);
      if (flownOf(p) < 1) return L("Area {{a}} to {{b}}: {{p}}", { a: FROM, b, p: a });
      return L("Area {{a}} to {{b}}: {{p}}. Share: {{s}}", { a: FROM, b, p: a, s: STRETCH.toFixed(PLACES) });
    }
    case "border": {
      const m = Math.round(lerp(FROM, set.cut, tilt(p)));
      return L("Longer than {{t}} min: {{k}} waits in {{n}}", { t: m, k: Math.round(shareOver(m) * PER), n: PER });
    }
  }
}

const timeX = (m: number) => PLOT.x0 + m * UPM;
const levelY = (level: number) => PLOT.y0 + HIGH * Math.min(1, Math.max(0, level) / RATE_TOP);
const curveLevel = (m: number) => COUNT * density(SHAPE, m);

type Zoom = { z: number; centre: number; stage: number };

/** the axis around 7: three steps of twenty times closer, and back on the stretch step */
function zoomOf(p: Paced): Zoom {
  const stage = (ramp(p.exact, 0, 0.3) + ramp(p.exact, 0.35, 0.65) + ramp(p.exact, 0.7, 1)) * (1 - ramp(p.stretch, 0, 0.3));
  return { z: ZOOM ** stage, centre: Math.min(1, stage), stage };
}

const zoomX = (zm: Zoom, m: number) => lerp(timeX(EXACT), MID, zm.centre) + (m - EXACT) * UPM * zm.z;

function drawAxis(pen: Pen, st: Stage, p: Paced, zm: Zoom) {
  sLine(pen, st, [[PLOT.x0, PLOT.y0], [PLOT.x1, PLOT.y0]], MUTED, THIN);
  const y = PLOT.y0 - TICK_DOWN;
  withAlpha(pen, 1 - ramp(zm.stage, 0, 0.5), () => {
    for (let m = 0; m <= SPAN; m += TICK_STEP) {
      const x = zoomX(zm, m);
      if (x >= PLOT.x0 - 1 && x <= PLOT.x1 + 1) sText(pen, st, String(m), x, y, MUTED, "center", SIZE);
    }
    withAlpha(pen, ramp(p.stretch, 0.85, 1), () => sText(pen, st, String(FROM), timeX(FROM), y, MUTED, "center", SIZE));
  });
  const close = ramp(zm.stage, 0.3, 0.8);
  if (close <= 0) return;
  const half = (MID - PLOT.x0) / (UPM * zm.z);
  const places = Math.max(1, Math.ceil(Math.log10(zm.z)));
  withAlpha(pen, close, () => {
    sText(pen, st, (EXACT - half).toFixed(places), PLOT.x0, y, MUTED, "left", SIZE);
    sText(pen, st, (EXACT + half).toFixed(places), PLOT.x1, y, MUTED, "right", SIZE);
  });
}

/** the line on exactly 7 and its number, while the axis is close */
function drawSeven(pen: Pen, st: Stage, p: Paced, zm: Zoom) {
  const shown = ramp(p.exact, 0, 0.2) * (1 - ramp(p.stretch, 0, 0.3));
  if (shown <= 0) return;
  const x = zoomX(zm, EXACT);
  withAlpha(pen, shown, () => {
    sLine(pen, st, [[x, PLOT.y0], [x, PLOT.y0 + BAND_LO + BAND_H + LEN_ZOOM]], ONE, THIN);
    sText(pen, st, String(EXACT), x, PLOT.y0 - TICK_DOWN, ONE, "center", SIZE);
  });
}

/** the height of the 5 minute bar a wait belongs to, as its count was first stacked */
function wideTop(m: number): number {
  const c = countsOf(WIDE)[Math.min(SPAN / WIDE - 1, Math.floor(m / WIDE))] ?? 0;
  return levelY(c / WIDE) - PLOT.y0;
}

/** every wait as one short mark: falling onto the axis, spread apart near 7, rising into the bars */
function drawMarks(pen: Pen, st: Stage, waits: Float64Array, p: Paced, zm: Zoom, clock: number) {
  const fade = 1 - ramp(p.stretch, 0.6, 0.85);
  if (fade <= 0) return;
  const rise = ramp(p.stretch, 0.3, 0.65);
  const len = lerp(LEN, LEN_ZOOM, Math.min(1, zm.stage));
  const ctx = pen.ctx;
  withAlpha(pen, MARK_ALPHA * fade, () => {
    ctx.strokeStyle = toned(INK);
    ctx.lineWidth = THIN;
    ctx.beginPath();
    for (let i = 0; i < waits.length; i += 1) {
      const m = waits[i];
      if (m >= SPAN) continue;
      const x = zoomX(zm, m);
      if (x < PLOT.x0 || x > PLOT.x1) continue;
      const arrive = SWEEP_FROM + (SWEEP_TIME * i) / COUNT;
      const f = ramp(clock, arrive, arrive + FALL);
      if (f <= 0) continue;
      const rug = PLOT.y0 + BAND_LO + BAND[i] * BAND_H + (1 - f) * DROP;
      const y = lerp(rug, PLOT.y0 + LIFT[i] * Math.max(0, wideTop(m) - len), rise);
      ctx.moveTo(st.px(x), st.py(y));
      ctx.lineTo(st.px(x), st.py(y + len));
    }
    ctx.stroke();
  });
}

/** the bars at a width: their count divided by 5 before the density step, by the width after it */
function drawBars(pen: Pen, st: Stage, p: Paced, set: Set, t: number, playing?: boolean) {
  const shown = ramp(p.stretch, 0.55, 0.85) * (1 - DIM * ramp(p.curve, 0.5, 1)) * (1 - ramp(p.next, 0, 0.4));
  if (shown <= 0) return;
  const d = ramp(p.density, 0, 0.4);
  const sweep = sweepOf(p, set.width);
  const shift = sweep === null ? shiftOf(set.width, t, playing) : { from: sweep, to: sweep, s: 1 };
  const w = shift.to;
  const counts = countsOf(w);
  const before = countsOf(shift.from);
  const per = (width: number) => lerp(WIDE, width, d);
  const lit = ramp(p.stretch, 0.85, 1) * (1 - ramp(p.border, 0, 0.5));
  withAlpha(pen, shown, () => {
    counts.forEach((c, i) => {
      const lo = i * w;
      const centre = lo + w / 2;
      const old = before[Math.min(before.length - 1, Math.floor(centre / shift.from))] ?? 0;
      const level = lerp(old / per(shift.from), c / per(w), shift.s);
      const inside = lo >= FROM - 1e-9 && lo + w <= TO + 1e-9;
      const gap = w * UPM * BAR_GAP;
      withAlpha(pen, inside ? 1 - lit : 1, () => sBoxAt(pen, st, timeX(lo) + gap, timeX(lo + w) - gap, levelY(level), SKY));
      if (inside) withAlpha(pen, lit, () => sBoxAt(pen, st, timeX(lo) + gap, timeX(lo + w) - gap, levelY(level), ONE));
    });
  });
}

function sBoxAt(pen: Pen, st: Stage, x0: number, x1: number, top: number, colour: string) {
  const ctx = pen.ctx;
  ctx.fillStyle = toned(colour);
  ctx.fillRect(st.px(x0), st.py(top), st.px(x1) - st.px(x0), st.py(PLOT.y0) - st.py(top));
}

function curvePoints(from: number, to: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= CURVE_POINTS; i += 1) {
    const m = lerp(from, to, i / CURVE_POINTS);
    pts.push([timeX(m), levelY(curveLevel(m))]);
  }
  return pts;
}

/** the density curve, drawn from the left along the tops of the bars */
function drawCurve(pen: Pen, st: Stage, p: Paced) {
  const reach = ramp(p.curve, 0.2, 0.85);
  if (reach <= 0) return;
  sLine(pen, st, curvePoints(0, SPAN * reach), INK, CURVE_WEIGHT);
}

type Region = { lo: number; hi: number };

/** the shaded stretch: filled from 5 to 10, then its edges slide to the border and the end of the axis, then it closes */
function regionOf(p: Paced, cut: number): Region {
  const b = tilt(p);
  const lo = lerp(lerp(FROM, cut, b), SPAN, ramp(p.next, 0, 0.5));
  const hi = lerp(lerp(FROM, TO, fillOf(p)), SPAN, b);
  return { lo, hi: Math.max(lo, hi) };
}

function drawRegion(pen: Pen, st: Stage, r: Region) {
  if (r.hi - r.lo <= 0) return;
  const ctx = pen.ctx;
  withAlpha(pen, AREA_ALPHA, () => {
    ctx.fillStyle = toned(ONE);
    ctx.beginPath();
    ctx.moveTo(st.px(timeX(r.lo)), st.py(PLOT.y0));
    for (const [x, y] of curvePoints(r.lo, r.hi)) ctx.lineTo(st.px(x), st.py(y));
    ctx.lineTo(st.px(timeX(r.hi)), st.py(PLOT.y0));
    ctx.closePath();
    ctx.fill();
  });
}

/** the area's number: inside the stretch from 5 to 10, then just right of the border above the curve */
function drawAreaText(pen: Pen, st: Stage, p: Paced, r: Region, cut: number) {
  const shown = ramp(p.area, 0.1, 0.3) * (1 - ramp(p.next, 0, 0.3));
  if (shown <= 0) return;
  const b = tilt(p);
  const value = beyond(SHAPE, r.lo) - lerp(beyond(SHAPE, r.hi), 0, b);
  const inside: Point = [timeX(FROM) + LABEL_IN, PLOT.y0 + AREA_IN];
  const lo = lerp(FROM, cut, b);
  const right: Point = [timeX(lo) + LABEL_RIGHT, levelY(curveLevel(lo)) + LABEL_UP];
  withAlpha(pen, shown, () => sText(pen, st, value.toFixed(PLACES), lerp(inside[0], right[0], b), lerp(inside[1], right[1], b), INK, "left", SIZE));
}

/** the share of the waits from 5 to 10, over its bar, then flown down onto the area's number */
function drawShare(pen: Pen, st: Stage, p: Paced) {
  const shown = ramp(p.stretch, 0.85, 1) * (1 - ramp(p.border, 0, 0.3));
  if (shown <= 0) return;
  const x = timeX(FROM) + LABEL_IN;
  const tall = levelY(curveLevel(FROM) * NOISE) + SHARE_UP;
  const over = lerp(PLOT.y0 + wideTop(FROM) + SHARE_UP, tall, ramp(p.density, 0, 0.4));
  const y = lerp(over, PLOT.y0 + AREA_IN + LANDED_UP, flownOf(p));
  withAlpha(pen, shown, () => sText(pen, st, STRETCH.toFixed(PLACES), x, y, INK, "left", SIZE));
}

/** the border: it grows up from the left edge of the shaded area, then shrinks into the waiting person */
function drawBorder(pen: Pen, st: Stage, p: Paced, cut: number) {
  const grow = ramp(p.border, 0.4, 0.8);
  if (grow <= 0) return;
  const shrink = ramp(p.next, 0, 0.4);
  const x = timeX(cut);
  const top = lerp(PLOT.y0, lerp(PLOT.y1, PLOT.y0, shrink), grow);
  if (shrink < 1) {
    sLine(pen, st, [[x, PLOT.y0], [x, top]], INK, BORDER_WEIGHT);
    withAlpha(pen, ramp(grow, 0.6, 1) * (1 - shrink), () => {
      sDot(pen, st, x, top, HANDLE_R, ONE);
      sText(pen, st, String(cut), x, top + BORDER_UP, INK, "center", SIZE);
    });
  }
  const person = ramp(p.next, 0.3, 0.45);
  if (person <= 0) return;
  const walk = ramp(p.next, 0.5, 0.9);
  sDot(pen, st, lerp(x, timeX(0), walk), PLOT.y0 + PERSON_UP * walk, PERSON_R * person, ONE);
}

export function draw(pen: Pen, data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const p = pacedOf(fade);
  const time = Math.max(0, t);
  const zm = zoomOf(p);

  drawAxis(pen, st, p, zm);
  drawBars(pen, st, p, set, time, playing);
  drawMarks(pen, st, data.waits, p, zm, clockOf(time, playing));
  drawSeven(pen, st, p, zm);
  if (p.area > 0) drawRegion(pen, st, regionOf(p, set.cut));
  drawCurve(pen, st, p);
  if (p.area > 0) drawAreaText(pen, st, p, regionOf(p, set.cut), set.cut);
  drawShare(pen, st, p);
  drawBorder(pen, st, p, set.cut);
}
