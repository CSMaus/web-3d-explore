import type { Pen } from "@/components/Plot";
import { FAINT, GROUND, INK, MUTED, ONE, SKY, TWO, blend } from "@/lib/draw";
import { L } from "@/lib/lang";
import { toned } from "@/lib/panes";
import { num } from "@/lib/storyline";
import { lerp, ramp, sBox, sDot, sLine, sRing, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Act, Fade, Set, Top } from "@/storylines/probability/hats";
import { matchChance, matches, rngFrom, shuffleHats } from "@/systems/probability";

type Point = [number, number];
type Rect = { x0: number; y0: number; x1: number; y1: number };
type Paced = Fade;
type Spot = { x: number; y: number; r: number; alpha: number };
type Intro = { rise: number[]; fly: number };
type Hand = { from: number; to: number; fly: number; tally: number; land: number; ring: number };
type Run = { perms: number[][]; avg: Float64Array };

export type Values = { shuffles: number; guests: number };
export type Data = { values: Values; perms: number[][]; counts: number[]; ten: Float64Array; few: Float64Array; many: Float64Array };

const GUESTS = 10;
const FEW = 3;
const MANY = 1000;
const LEAST = 2;
const SHUFFLES = 2000;
const ENTRY = 2;
export const MOST = 30;
const POOL = ENTRY + 1 + MOST;
const TEN_SEED = 4;
const FEW_SEED = 11;
const MANY_SEED = 1;
const HOST = 3;
const POINTS = 12;
const BINS = 4;
const AVG_TOP = 3;
const NONE_TOP = 0.6;
const PER = 100;
const AVG_PLACES = 2;
const E_PLACES = 3;
const NOBODY = Math.exp(-1);
const LINE_STEP = 10;
const SHARES = ["0", "1/2", "1/3", "3/8"];

export const DEFAULTS: Values = { shuffles: 0, guests: MANY };
export const RANGE = { min: LEAST, max: MANY };

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;

const THIN = 1;
const RING_WEIGHT = 1.6;
const LINE_WEIGHT = 1.6;
const LEAST_DOT = 1;
const DIM = 0.3;
const DASH = [4, 4];

const ROW_X0 = 10;
const ROW_X1 = 90;
const MID_X = 50;
const HEAD_Y = 36;
const HEAD_R = 1.8;
const ROW_MOST = 50;
const GRID_TOP = 44;
const GRID_LOW = 30;
const GRID_DOT = 0.6;
const ROW_DOT = 0.6;
const DOT_LEAST = 0.3;
const BAND_Y = 63;
const BAND_SCALE = 0.6;
const BODY_W = 0.9;
const BODY_LOW = 3.2;
const BODY_GAP = 0.3;
const BODY_ALPHA = 0.5;
const LABEL_DOWN = 4.1;
const NAME_SIZE = 2.2;
const RING_R = 3.8;
const RING_UP = 1.6;

const HAT_W = 6;
const HAT_H = 3.2;
const HAT_GAP = 0.2;
const HAT_SIZE = 2.2;
const LIFT = 9;
const LIFT_STEP = 2;
const TRY_Y = 46.5;
const KEEP_Y = 53;
const FLASH_R = 3.6;

const BIN_X = [29, 43, 57, 71];
const BIN_NAMES = ["0", "1", "2", "3+"];
const BIN_LABEL_Y = 4.5;
const BIN_Y0 = 7;
const BIN_ROOM = 17;
const BIN_W = 8;
const BLOCK_H = 2.6;
const BLOCK_FILL = 0.85;
const BLOCK_SHRINK = 0.3;
const DROP_Y = 27;
const BIN_SIZE = 2.4;

const FULL_F: Rect = { x0: 14, y0: 8, x1: 92, y1: 50 };
const CORNER_F: Rect = { x0: 80, y0: 62, x1: 97, y1: 71 };
const NONE_F: Rect = { x0: 18, y0: 12, x1: 92, y1: 50 };
const NEXT_F: Rect = { x0: 54, y0: 22, x1: 94, y1: 42.5 };
const AXIS_LABEL = 2.5;
const TICK_DOWN = 3;
const SHARE_GAP = 3.2;
const START_R = 1.2;
const POINT_R = 0.9;
const CHART_SIZE = 2.2;
// pixels a number under the axis needs
const LABEL_ROOM = 16;

const CIRCLE: Point = [50, 14];
const CIRCLE_R = 9;
const CORNER_C: Point = [9, 64];
const CORNER_SCALE = 0.5;
const NEXT_C: Point = [28, 32];
const NEXT_SCALE = 1.25;
const SLICE_Y = 24;
const SLICE_R = 2.6;
const EDGE_MOST = 100;

const RISE_DROP = 3.6;
const RISE_EACH = 0.06;
const RISE_LEN = 0.3;
const INTRO_FLY = [0.6, 1.4];
const UP_END = 0.3;
const ACROSS_END = 0.7;
const RING0_END = 0.08;
const LAND0 = [0.05, 0.15];
const FLY1 = [0.15, 0.43];
const RING1 = [0.43, 0.5];
const LAND1 = [0.46, 0.57];
const FLY2 = [0.58, 0.86];
const RING2 = [0.86, 0.92];
const LAND2 = [0.9, 1];
const PRESS_FLY = 0.45;
const PRESS_RING = [0.45, 0.55];
const PRESS_LAND = [0.5, 0.7];
const LABELS_END = 0.1;

const GATHER_END = 0.2;
const START_FROM = 0.14;
const BAND_END = 0.2;
const DRESS_END = 0.15;
const AXES_FROM = 0.1;
const AXES_END = 0.25;
const LINE_FROM = 0.25;
const LINE_END = 0.5;
const FEW_FROM = 0.55;
const FEW_END = 0.72;
const MANY_FROM = 0.78;
const MANY_END = 0.95;

const BACK_END = 0.3;
const DRESS_FROM = 0.15;
const DIM_FROM = 0.3;
const DIM_END = 0.4;
const HOP_FROM = 0.4;
const HOP_EACH = 0.045;
const HOP_LEN = 0.15;

const UNDIM_END = 0.15;
const KEEP_BACK = 0.2;
const EMERGE_FROM = 0.15;
const EMERGE_EACH = 0.03;
const EMERGE_LEN = 0.15;
const SLICE_FROM = 0.48;
const SLICE_EACH = 0.04;
const SLICE_LEN = 0.14;

const GROW_FROM = 0.15;
const GROW_END = 0.85;

const CORNER_END = 0.3;
const FLAT_FROM = 0.1;
const FLAT_END = 0.35;
const TICKS_FROM = 0.25;
const TICKS_END = 0.35;
const POINT_FROM = 0.35;
const POINT_EACH = 0.045;
const POINT_LEN = 0.12;
const E_FROM = 0.3;
const E_END = 0.4;
const NEXT_END = 0.6;

const lerpP = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const lerpR = (a: Rect, b: Rect, t: number): Rect => ({ x0: lerp(a.x0, b.x0, t), y0: lerp(a.y0, b.y0, t), x1: lerp(a.x1, b.x1, t), y1: lerp(a.y1, b.y1, t) });
const lerpS = (a: Spot, b: Spot, t: number): Spot => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), r: lerp(a.r, b.r, t), alpha: lerp(a.alpha, b.alpha, t) });
const inFrame = (f: Rect, u: number, v: number): Point => [lerp(f.x0, f.x1, u), lerp(f.y0, f.y1, v)];
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const tri = (u: number) => (u < 0.5 ? u * 2 : (1 - u) * 2);
const IDENTITY = Array.from({ length: GUESTS }, (_, i) => i);
const nobodyOf = (n: number) => matchChance(n, 0);

/** an eased fade read back as the share of its time passed, so steps inside one entry keep an even pace */
const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));

const FULL: Paced = { shuffle: 1, average: 1, guest: 1, sum: 1, any: 1, none: 1, end: 1 };

function pacedOf(fade?: Fade): Paced {
  if (!fade) return FULL;
  return {
    shuffle: paced(fade.shuffle),
    average: paced(fade.average),
    guest: paced(fade.guest),
    sum: paced(fade.sum),
    any: paced(fade.any),
    none: paced(fade.none),
    end: paced(fade.end),
  };
}

/** shuffle after shuffle of n hats from one seed, with the running average of the matches */
function run(n: number, seed: number): Run {
  const rng = rngFrom(seed);
  const perms: number[][] = [];
  const avg = new Float64Array(SHUFFLES + 1);
  let total = 0;
  for (let k = 1; k <= SHUFFLES; k += 1) {
    const perm = shuffleHats(n, rng);
    if (perms.length < POOL) perms.push(perm);
    total += matches(perm);
    avg[k] = total / k;
  }
  return { perms, avg };
}

const TEN_RUN = run(GUESTS, TEN_SEED);
const FEW_RUN = run(FEW, FEW_SEED);
const MANY_RUN = run(MANY, MANY_SEED);

export function build(values: Values): Data {
  return { values, perms: TEN_RUN.perms, counts: TEN_RUN.perms.map(matches), ten: TEN_RUN.avg, few: FEW_RUN.avg, many: MANY_RUN.avg };
}

/** one press of the button: one more shuffle */
export function shuffleMore(values: Values): Values {
  return { ...values, shuffles: Math.min(MOST, values.shuffles + 1) };
}

export function canShuffle(values: Values): boolean {
  return values.shuffles < MOST;
}

/** the slider sets the number of guests on its own step */
export function applyAct(set: Set, values: Values, act: Act | null): Set {
  return act === "guests" ? { ...set, guests: values.guests } : set;
}

/** the shuffles already made stay from step to step; the number of guests starts again from 1000 */
export function onStep(values: Values): Values {
  return { ...values, guests: DEFAULTS.guests };
}

/** the hat colours: ten tints along the page's own colours */
function tonesOf(): string[] {
  const chain = [TWO, SKY, ONE, INK];
  return IDENTITY.map((i) => {
    const t = (i / (GUESTS - 1)) * (chain.length - 1);
    const k = Math.min(chain.length - 2, Math.floor(t));
    return blend(chain[k], chain[k + 1], t - k);
  });
}

/** the opening, timed by the clock from the start of the story: the guests come in, then the hats fly */
function introAt(t?: number, playing?: boolean): Intro {
  if (t === undefined || (playing === false && t === 0)) return { rise: IDENTITY.map(() => 1), fly: 1 };
  return { rise: IDENTITY.map((i) => ramp(t, RISE_EACH * i, RISE_EACH * i + RISE_LEN)), fly: ramp(t, INTRO_FLY[0], INTRO_FLY[1]) };
}

// the presses of the button as last seen, and the clock time of the last press
const flown = { count: 0, from: 0, at: 0 };

function pressOf(values: Values, t?: number, playing?: boolean) {
  if (t === undefined || playing === false) {
    Object.assign(flown, { count: values.shuffles, from: values.shuffles });
    return { from: values.shuffles, to: values.shuffles, age: Infinity };
  }
  if (values.shuffles !== flown.count || t < flown.at) {
    flown.from = t < flown.at ? values.shuffles : flown.count;
    flown.count = values.shuffles;
    flown.at = t;
  }
  return { from: flown.from, to: flown.count, age: t - flown.at };
}

/** where the hats are in the shuffling: the shuffle they fly from and to, how far, and the blocks of the tally */
function handOf(data: Data, p: Paced, intro: Intro, t?: number, playing?: boolean): Hand {
  const q = p.shuffle;
  if (q <= 0) return { from: -1, to: 0, fly: intro.fly, tally: 0, land: 0, ring: 0 };
  if (q < 1) {
    const last = ENTRY + data.values.shuffles;
    if (q < FLY1[0]) return { from: 0, to: 0, fly: 1, tally: 0, land: ramp(q, LAND0[0], LAND0[1]), ring: ramp(q, 0, RING0_END) };
    if (q < FLY1[1]) return { from: 0, to: 1, fly: ramp(q, FLY1[0], FLY1[1]), tally: 1, land: 0, ring: 0 };
    if (q < FLY2[0]) return { from: 1, to: 1, fly: 1, tally: 1, land: ramp(q, LAND1[0], LAND1[1]), ring: ramp(q, RING1[0], RING1[1]) };
    if (q < FLY2[1]) return { from: 1, to: last, fly: ramp(q, FLY2[0], FLY2[1]), tally: 2, land: 0, ring: 0 };
    return { from: last, to: last, fly: 1, tally: last, land: ramp(q, LAND2[0], LAND2[1]), ring: ramp(q, RING2[0], RING2[1]) };
  }
  const press = pressOf(data.values, t, playing);
  const cur = ENTRY + press.to;
  if (press.from === press.to || press.age >= PRESS_LAND[1]) return { from: cur, to: cur, fly: 1, tally: cur + 1, land: 0, ring: 1 };
  const prev = ENTRY + press.from;
  const fly = ramp(press.age, 0, PRESS_FLY);
  if (fly < 1) return { from: prev, to: cur, fly, tally: prev + 1, land: 0, ring: 0 };
  return { from: cur, to: cur, fly: 1, tally: cur, land: ramp(press.age, PRESS_LAND[0], PRESS_LAND[1]), ring: ramp(press.age, PRESS_RING[0], PRESS_RING[1]) };
}

/** the number of shuffles counted in the tally, the block on its way counted once it lands */
const countedOf = (h: Hand) => h.tally + (h.land >= 1 ? 1 : 0);

/** a guest's place when n guests stand: one row up to fifty, rows of fifty beyond; a guest past n stands on the one it gathers into */
function placeOf(i: number, n: number, band: number): Spot {
  const own = i < n;
  const j = own ? i : i % n;
  let x: number;
  let y: number;
  let r: number;
  if (n <= ROW_MOST) {
    x = n === 1 ? MID_X : lerp(ROW_X0, ROW_X1, j / (n - 1));
    y = HEAD_Y;
    r = n <= GUESTS ? HEAD_R : Math.max(ROW_DOT, (HEAD_R * GUESTS) / n);
  } else {
    const rows = Math.ceil(n / ROW_MOST);
    x = lerp(ROW_X0, ROW_X1, (j % ROW_MOST) / (ROW_MOST - 1));
    y = lerp(GRID_TOP, GRID_LOW, Math.floor(j / ROW_MOST) / (rows - 1));
    r = Math.max(DOT_LEAST, GRID_DOT * Math.sqrt(ROW_MOST / n));
  }
  const f = lerp(1, BAND_SCALE, band);
  return { x: MID_X + (x - MID_X) * f, y: lerp(y, BAND_Y + (y - HEAD_Y) * BAND_SCALE, band), r: r * f, alpha: own ? 1 : 0 };
}

/** the frame the chart stands in: full for the average, in the corner, grown into the chart of nobody, then moved right */
function frameOf(p: Paced): Rect {
  let f = lerpR(FULL_F, CORNER_F, ramp(p.guest, 0, BACK_END));
  f = lerpR(f, NONE_F, ramp(p.none, 0, CORNER_END));
  return lerpR(f, NEXT_F, ramp(p.end, 0, NEXT_END));
}

/** how many guests the slider step shows: counted up from 10 to the slider's number as the step opens */
function shownAny(set: Set, p: Paced): number {
  const k = ramp(p.any, GROW_FROM, GROW_END);
  if (k >= 1) return set.guests;
  return Math.round(Math.exp(lerp(Math.log(GUESTS), Math.log(set.guests), k)));
}

const riseOf = (i: number, p: Paced) => ramp(p.none, POINT_FROM + POINT_EACH * i, POINT_FROM + POINT_EACH * i + POINT_LEN);

/** where a guest stands at this moment, through every step */
function crowdAt(i: number, p: Paced, set: Set, frame: Rect): Spot {
  const band = ramp(p.average, 0, BAND_END) * (1 - ramp(p.guest, 0, BACK_END));
  let s = placeOf(i, GUESTS, band);
  s = lerpS(s, placeOf(i, FEW, band), ramp(p.average, FEW_FROM, FEW_END));
  s = lerpS(s, placeOf(i, MANY, band), ramp(p.average, MANY_FROM, MANY_END));
  s = lerpS(s, placeOf(i, GUESTS, band), ramp(p.guest, 0, BACK_END));
  s = lerpS(s, placeOf(i, set.guests, 0), ramp(p.any, GROW_FROM, GROW_END));
  const gather = ramp(p.none, 0, CORNER_END);
  if (gather <= 0) return s;
  const k = i % POINTS;
  const v = i < POINTS ? (nobodyOf(k + 1) / NONE_TOP) * riseOf(k, p) : 0;
  const [x, y] = inFrame(frame, (k + 0.5) / POINTS, v);
  return lerpS(s, { x, y, r: POINT_R, alpha: i < POINTS ? 1 : 0 }, gather);
}

/** how much of a guest is drawn besides the head: body, number and hat */
function dressOf(p: Paced): number {
  let d = 1 - ramp(p.average, 0, DRESS_END);
  d = lerp(d, 1, ramp(p.guest, DRESS_FROM, BACK_END));
  return d * (1 - ramp(p.any, 0, DRESS_END));
}

const hopOf = (g: number, p: Paced) => ramp(p.guest, HOP_FROM + HOP_EACH * g, HOP_FROM + HOP_EACH * g + HOP_LEN);
const sliceOf = (j: number, p: Paced) => ramp(p.sum, SLICE_FROM + SLICE_EACH * j, SLICE_FROM + SLICE_EACH * j + SLICE_LEN);
const emergeOf = (j: number, p: Paced) => ramp(p.sum, EMERGE_FROM + EMERGE_EACH * j, EMERGE_FROM + EMERGE_EACH * j + EMERGE_LEN);

/** the value of the average line after k shuffles: the run of 10 guests, turned into the run of 3, then of 1000 */
function lineAt(data: Data, p: Paced, k: number): number {
  const v = lerp(data.ten[k], data.few[k], ramp(p.average, FEW_FROM, FEW_END));
  return lerp(v, data.many[k], ramp(p.average, MANY_FROM, MANY_END));
}

const tipOf = (n: number, p: Paced) => Math.floor(lerp(n, SHUFFLES, ramp(p.average, LINE_FROM, LINE_END)));

export function topLine(top: Top, data: Data, set: Set, fade?: Fade, t?: number, playing?: boolean): string {
  const p = pacedOf(fade);
  const intro = introAt(t, playing);
  switch (top) {
    case "setup":
      return L("Guests: {{n}}", { n: intro.rise.filter((r) => r >= 1).length });
    case "shuffle": {
      const hand = handOf(data, p, intro, t, playing);
      const n = countedOf(hand);
      return L("Shuffles: {{n}}. Matches: {{k}}", { n, k: n > 0 ? data.counts[n - 1] : 0 });
    }
    case "average": {
      const hand = handOf(data, p, intro, t, playing);
      const n = ramp(p.average, MANY_FROM, MANY_END) >= 1 ? MANY : ramp(p.average, FEW_FROM, FEW_END) >= 1 ? FEW : GUESTS;
      return L("Guests: {{n}}. Average: {{m}}", { n: num(n), m: lineAt(data, p, tipOf(countedOf(hand), p)).toFixed(AVG_PLACES) });
    }
    case "guest": {
      const perm = data.perms[handOf(data, p, intro, t, playing).to];
      const tried = perm.filter((_, g) => hopOf(g, p) >= 0.5).length;
      if (tried < GUESTS) return L("Hats: {{k}} of {{n}}", { k: tried, n: GUESTS });
      return L("Hats: {{n}}. Own: 1 in {{n}}", { n: GUESTS });
    }
    case "sum": {
      const k = IDENTITY.filter((j) => sliceOf(j, p) >= 1).length;
      return `${k} × 1/${GUESTS} = ${k === GUESTS ? 1 : k === 0 ? 0 : `${k}/${GUESTS}`}`;
    }
    case "any": {
      const n = num(shownAny(set, p));
      return `${n} × 1/${n} = 1`;
    }
    case "none": {
      const risen = Array.from({ length: POINTS }, (_, i) => i).filter((i) => riseOf(i, p) >= 1).length;
      if (risen === 0) return L("Guests: {{n}}", { n: 1 });
      if (risen < POINTS) return L("Guests: {{n}}. Nobody: {{p}}", { n: risen, p: nobodyOf(risen).toFixed(E_PLACES) });
      return L("Nobody: {{a}} in {{b}}. 1/e = {{e}}", { a: Math.round(PER * NOBODY), b: PER, e: NOBODY.toFixed(E_PLACES) });
    }
  }
}

function drawDot(pen: Pen, st: Stage, x: number, y: number, r: number, colour: string) {
  sDot(pen, st, x, y, Math.max(LEAST_DOT, r * st.unit), colour);
}

/** one slice of a circle cut into `of` equal slices, the first at the top, clockwise */
function drawSlice(pen: Pen, st: Stage, c: Point, r: number, slot: number, of: number, colour: string, edge: boolean) {
  if (r <= 0) return;
  const ctx = pen.ctx;
  const a0 = -Math.PI / 2 + (2 * Math.PI * slot) / of;
  const x = st.px(c[0]);
  const y = st.py(c[1]);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, r * st.unit, a0, a0 + (2 * Math.PI) / of);
  ctx.closePath();
  ctx.fillStyle = toned(colour);
  ctx.fill();
  if (!edge) return;
  ctx.strokeStyle = toned(GROUND);
  ctx.lineWidth = THIN;
  ctx.stroke();
}

/** a hat: a filled band in its owner's colour with the owner's number on it */
function drawHat(pen: Pen, st: Stage, at: Point, h: number, scale: number, tones: string[]) {
  if (scale <= 0.01) return;
  const w = (HAT_W * scale) / 2;
  const t = (HAT_H * scale) / 2;
  sBox(pen, st, at[0] - w, at[1] - t, at[0] + w, at[1] + t, tones[h]);
  withAlpha(pen, ramp(scale, 0.6, 1), () => sText(pen, st, String(h + 1), at[0], at[1], GROUND, "center", HAT_SIZE));
}

const hatHome = (s: Spot, d: number): Point => [s.x, s.y + s.r + HAT_GAP + (HAT_H / 2) * d];

/** a hat's way from one head to another: up, across at its own height, and down */
function flight(a: Point, b: Point, f: number, h: number): Point {
  const top = Math.max(a[1], b[1]) + LIFT + (h % 3) * LIFT_STEP;
  if (f < UP_END) return [a[0], lerp(a[1], top, f / UP_END)];
  if (f < ACROSS_END) return [lerp(a[0], b[0], (f - UP_END) / (ACROSS_END - UP_END)), top];
  return [b[0], lerp(top, b[1], (f - ACROSS_END) / (1 - ACROSS_END))];
}

/** the tally under the row: a block for each shuffle in the column of its matches; the blocks gather into the start of the average line */
function drawTally(pen: Pen, st: Stage, data: Data, hand: Hand, p: Paced, start: Point, frame: Rect) {
  const show = ramp(p.shuffle, 0, LABELS_END);
  const gather = ramp(p.average, 0, GATHER_END);
  const corner = ramp(p.guest, 0, BACK_END);
  const n = hand.tally + (hand.land > 0 ? 1 : 0);
  const bins = new Array(BINS).fill(0);
  for (let s = 0; s < n; s += 1) bins[Math.min(BINS - 1, data.counts[s])] += 1;
  const h = Math.min(BLOCK_H, BIN_ROOM / Math.max(1, ...bins));
  const seen = new Array(BINS).fill(0);
  if (gather < 1) {
    for (let s = 0; s < n; s += 1) {
      const b = Math.min(BINS - 1, data.counts[s]);
      const y = BIN_Y0 + h * seen[b] + (h * BLOCK_FILL) / 2;
      seen[b] += 1;
      let at: Point = [BIN_X[b], y];
      if (s === hand.tally) at = lerpP([BIN_X[b], DROP_Y], at, hand.land);
      at = lerpP(at, start, gather);
      const k = lerp(1, BLOCK_SHRINK, gather);
      withAlpha(pen, 1 - ramp(gather, 0.85, 1), () => sBox(pen, st, at[0] - (BIN_W / 2) * k, at[1] - (h * BLOCK_FILL * k) / 2, at[0] + (BIN_W / 2) * k, at[1] + (h * BLOCK_FILL * k) / 2, SKY));
    }
  }
  // the names of the columns travel to the side of the chart and become its marks 0, 1, 2 and 3
  BIN_NAMES.forEach((name, b) => {
    const [x, y] = lerpP([BIN_X[b], BIN_LABEL_Y], [frame.x0 - AXIS_LABEL, inFrame(frame, 0, b / AVG_TOP)[1]], gather);
    const text = gather > 0.5 ? String(b) : name;
    withAlpha(pen, show * (1 - corner), () => sText(pen, st, text, x, y, b === 1 && gather > 0.5 ? INK : MUTED, "center", BIN_SIZE));
  });
}

/** the chart of the average: axes, the level of 1, the running average; it later turns into the chart of nobody */
function drawChart(pen: Pen, st: Stage, data: Data, p: Paced, frame: Rect, n: number) {
  const axes = ramp(p.average, AXES_FROM, AXES_END);
  if (axes <= 0) return;
  const flat = ramp(p.none, FLAT_FROM, FLAT_END);
  const target = NOBODY / NONE_TOP;
  withAlpha(pen, axes, () => {
    sLine(pen, st, [inFrame(frame, 0, 0), inFrame(frame, 1, 0)], FAINT, THIN);
    sLine(pen, st, [inFrame(frame, 0, 0), inFrame(frame, 0, 1)], FAINT, THIN);
    const level = lerp(1 / AVG_TOP, target, flat);
    pen.ctx.setLineDash(DASH);
    sLine(pen, st, [inFrame(frame, 0, level), inFrame(frame, 1, level)], MUTED, THIN);
    pen.ctx.setLineDash([]);
  });
  const tip = tipOf(n, p);
  const v = (k: number) => lerp(clamp(lineAt(data, p, k) / AVG_TOP, 0, 1), target, flat);
  const pts: Point[] = [inFrame(frame, n / SHUFFLES, v(n))];
  for (let k = Math.ceil((n + 1) / LINE_STEP) * LINE_STEP; k < tip; k += LINE_STEP) pts.push(inFrame(frame, k / SHUFFLES, v(k)));
  if (tip > n) pts.push(inFrame(frame, tip / SHUFFLES, v(tip)));
  const keep = 1 - ramp(flat, 0.8, 1);
  withAlpha(pen, keep, () => {
    if (pts.length > 1) sLine(pen, st, pts, SKY, LINE_WEIGHT);
    const r = (START_R * (frame.x1 - frame.x0)) / (FULL_F.x1 - FULL_F.x0);
    withAlpha(pen, ramp(p.average, START_FROM, GATHER_END), () => drawDot(pen, st, pts[0][0], pts[0][1], r, ONE));
  });
}

/** the chart of nobody: the numbers of guests under the axis, the shares at the first points, and the mark of 1/e */
function drawNobody(pen: Pen, st: Stage, p: Paced, frame: Rect) {
  const ticks = ramp(p.none, TICKS_FROM, TICKS_END);
  if (ticks <= 0) return;
  // on a narrow chart only every second or third number fits under the axis
  const spacing = ((frame.x1 - frame.x0) / POINTS) * st.unit;
  const every = spacing > 0 ? Math.max(1, Math.ceil(LABEL_ROOM / spacing)) : POINTS;
  withAlpha(pen, ticks, () => {
    for (let k = 0; k < POINTS; k += every) {
      const [x, y] = inFrame(frame, (k + 0.5) / POINTS, 0);
      sText(pen, st, String(k + 1), x, y - TICK_DOWN, MUTED, "center", CHART_SIZE);
    }
  });
  SHARES.forEach((text, k) => {
    const [x, y] = inFrame(frame, (k + 0.5) / POINTS, nobodyOf(k + 1) / NONE_TOP);
    const below = k === 2;
    withAlpha(pen, ramp(riseOf(k, p), 0.8, 1), () => sText(pen, st, text, x, below ? y - SHARE_GAP : y + SHARE_GAP, INK, "center", CHART_SIZE));
  });
  const [ex, ey] = inFrame(frame, 1, NOBODY / NONE_TOP);
  withAlpha(pen, ramp(p.none, E_FROM, E_END), () => sText(pen, st, "1/e", ex, ey + SHARE_GAP, MUTED, "right", CHART_SIZE));
}

/** the circle of slices: one slice from each guest gathered into a whole, then cut finer for more guests */
function drawCircle(pen: Pen, st: Stage, p: Paced, set: Set, spots: Spot[], tones: string[]) {
  if (p.sum <= 0) return;
  const corner = ramp(p.none, 0, CORNER_END);
  const back = ramp(p.end, 0, NEXT_END);
  const c = lerpP(lerpP(CIRCLE, CORNER_C, corner), NEXT_C, back);
  const r = CIRCLE_R * lerp(lerp(1, CORNER_SCALE, corner), NEXT_SCALE, back);
  if (p.any > 0) {
    const n = shownAny(set, p);
    // the slices of each tenth share a colour, so the circle reads as tenths cut finer; the first guest's slice is outlined as it narrows
    const parts = Math.min(n, GUESTS);
    for (let j = 0; j < parts; j += 1) drawSlice(pen, st, c, r, j, parts, tones[j], false);
    const ctx = pen.ctx;
    const x = st.px(c[0]);
    const y = st.py(c[1]);
    const R = r * st.unit;
    if (n <= EDGE_MOST) {
      ctx.strokeStyle = toned(GROUND);
      ctx.lineWidth = THIN;
      ctx.beginPath();
      for (let j = 0; j < n; j += 1) {
        const a = -Math.PI / 2 + (2 * Math.PI * j) / n;
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
      }
      ctx.stroke();
    }
    const a0 = -Math.PI / 2;
    const a1 = a0 + (2 * Math.PI) / n;
    ctx.strokeStyle = toned(INK);
    ctx.lineWidth = RING_WEIGHT;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, R, a0, a1);
    ctx.closePath();
    ctx.stroke();
    return;
  }
  for (let j = 0; j < GUESTS; j += 1) {
    const e = emergeOf(j, p);
    if (e <= 0) continue;
    const f = sliceOf(j, p);
    const at = lerpP([spots[j].x, SLICE_Y], c, f);
    drawSlice(pen, st, at, lerp(SLICE_R * e, r, f), j, GUESTS, tones[j], true);
  }
}

/** the guests: a head in the guest's colour, a body and a number while the row is small enough to dress */
function drawGuests(pen: Pen, st: Stage, spots: Spot[], p: Paced, d: number, tones: string[]) {
  const dim = ramp(p.guest, DIM_FROM, DIM_END) * (1 - ramp(p.sum, 0, UNDIM_END));
  const gather = ramp(p.none, 0, CORNER_END);
  spots.forEach((s, i) => {
    if (s.alpha <= 0.01) return;
    const tone = gather > 0 ? blend(tones[i % GUESTS], INK, gather) : tones[i % GUESTS];
    withAlpha(pen, s.alpha * (i === HOST ? 1 : lerp(1, DIM, dim)), () => {
      if (i < GUESTS && d > 0) {
        const k = s.r / HEAD_R;
        withAlpha(pen, d * BODY_ALPHA, () => sBox(pen, st, s.x - HEAD_R * BODY_W * k, s.y - s.r - BODY_LOW * k, s.x + HEAD_R * BODY_W * k, s.y - s.r - BODY_GAP * k, tone));
        withAlpha(pen, d, () => sText(pen, st, String(i + 1), s.x, s.y - HEAD_R * LABEL_DOWN * k, MUTED, "center", NAME_SIZE));
      }
      drawDot(pen, st, s.x, s.y, s.r, tone);
    });
  });
  if (dim > 0) withAlpha(pen, dim, () => sRing(pen, st, spots[HOST].x, spots[HOST].y + RING_UP, RING_R, TWO, RING_WEIGHT));
}

/** the hats: flown from head to head in the shuffles, passed over one guest in turn, shrunk into the heads when the crowd grows */
function drawHats(pen: Pen, st: Stage, data: Data, hand: Hand, p: Paced, spots: Spot[], d: number, tones: string[]) {
  const before = hand.from < 0 ? IDENTITY : data.perms[hand.from];
  const after = data.perms[hand.to];
  const fade = 1 - ramp(p.average, 0, DRESS_END);
  // the guests who hold their own hat once the hats have landed
  if (hand.fly >= 1 && hand.ring > 0) {
    after.forEach((h, g) => {
      if (h === g) withAlpha(pen, hand.ring * fade, () => sRing(pen, st, spots[g].x, spots[g].y + RING_UP, RING_R, ONE, RING_WEIGHT));
    });
  }
  if (d <= 0.01) return;
  const host = spots[HOST];
  const back = ramp(p.sum, 0, KEEP_BACK);
  for (let h = 0; h < GUESTS; h += 1) {
    const g = after.indexOf(h);
    const home = hatHome(spots[g], d);
    let at = hand.fly >= 1 ? home : flight(hatHome(spots[before.indexOf(h)], d), home, hand.fly, h);
    const u = hopOf(g, p);
    if (h === HOST) at = lerpP(at, [host.x, KEEP_Y], ramp(u, 0, 0.5) * (1 - back));
    else at = lerpP(at, [host.x, TRY_Y], tri(u));
    // before the first flight a hat comes in with its guest
    const seen = hand.from < 0 && hand.fly <= 0 ? spots[h].alpha : 1;
    withAlpha(pen, seen, () => drawHat(pen, st, at, h, d, tones));
  }
  const own = hopOf(after.indexOf(HOST), p);
  const flash = ramp(own, 0.5, 0.65) * (1 - back);
  if (flash > 0) withAlpha(pen, flash, () => sRing(pen, st, host.x, KEEP_Y, FLASH_R, ONE, RING_WEIGHT));
}

export function draw(pen: Pen, data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const p = pacedOf(fade);
  const intro = introAt(Math.max(0, t), playing);
  const hand = handOf(data, p, intro, Math.max(0, t), playing);
  const frame = frameOf(p);
  const tones = tonesOf();
  const d = dressOf(p);
  const count = Math.max(GUESTS, p.average > 0 ? MANY : 0, p.any > 0 ? set.guests : 0);
  const spots = Array.from({ length: count }, (_, i) => {
    const s = crowdAt(i, p, set, frame);
    if (p.shuffle > 0 || i >= GUESTS) return s;
    return { ...s, y: s.y - RISE_DROP * (1 - intro.rise[i]), alpha: s.alpha * intro.rise[i] };
  });
  const n = countedOf(hand);
  const start = inFrame(frame, n / SHUFFLES, clamp(lineAt(data, p, n) / AVG_TOP, 0, 1));

  if (p.average > 0) drawChart(pen, st, data, p, frame, n);
  if (p.none > 0) drawNobody(pen, st, p, frame);
  drawCircle(pen, st, p, set, spots, tones);
  if (p.shuffle > 0 && p.guest < 1) drawTally(pen, st, data, hand, p, start, frame);
  drawGuests(pen, st, spots, p, d, tones);
  drawHats(pen, st, data, hand, p, spots, d, tones);
}
