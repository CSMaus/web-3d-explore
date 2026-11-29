import type { Pen } from "@/components/Plot";
import { GROUND, INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { toned } from "@/lib/panes";
import { num } from "@/lib/storyline";
import { clamp01, lerp, ramp, sBox, sDot, sFrame, sLine, sRing, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Fade, Set, Top } from "@/storylines/probability/test";
import { counted, pick, population, rngFrom } from "@/systems/probability";
import type { Screen } from "@/systems/probability";

type Rgba = [number, number, number, number];
type Point = [number, number];
type Rect = { x0: number; y0: number; x1: number; y1: number };
type Key = keyof Fade;
type Paced = Fade;
type Count = ReturnType<typeof counted>;
type Town = { per: number; c: Count; kinds: Uint8Array; ill: number[]; wrongBefore: Int32Array };
type Block = { cols: number; rows: number; box: Rect };
type Run = { s: number; pressed: boolean };

export type Values = { per: number; again: number };
export type Data = { values: Values; own: Town };

const PEOPLE = 100000;
const SENSITIVITY = 0.99;
const FALSE_RATE = 0.05;
const FIXED_PER = 1000;
const SEED = 3;
const OF = 100;
const PLACES = 3;
const NEAR = 0.025;
const NEAR_OF = [2, 3];

/** the reader's illness rates, written "1 in N", from rare to common */
export const RATES = [1000, 500, 200, 100, 50, 20, 10, 5, 2];
export const DEFAULTS: Values = { per: 10, again: 0 };

// the kinds of person written by population: 0 healthy and negative, then these
const WRONG = 1;
const MISSED = 2;
const FOUND = 3;

// the field: one pixel of a raster for each person
const COLS = 400;
const ROWS = 250;
const FIELD: Rect = { x0: 10, y0: 6, x1: 90, y1: 56 };
const HEALTHY_ALPHA = 0.35;
const CHANNELS = 4;
const FULL = 255;
const TENTHS = 10;
const HEX = /^#([0-9a-f]{6})$/i;
const HEX_BASE = 16;
const HEX_PAIR = 2;
const RGB = /^rgba?\(([^)]+)\)$/i;
const RGB_GAP = /[ ,/]+/;
const HALO_MOST = 400;
const HALO_R = 2.5;
const RING_R = 1.2;
const DIM_GROUP = 0.2;
const DIM_COMMON = 0.3;

// the test strip and its two numbers
const STRIP = { w: 24, h: 14, weight: 2, plus: 7, plusWeight: 3 };
const BIG: Point = [40, 40];
const CORNER: Point = [6.5, 66];
const SMALL = 0.35;
const NUM_X = 58;
const NUM_Y = [43, 36];
const NUM_SIZE = 3.2;
const SIZE = 2.4;
const LABEL_UP = 2.6;

// the piles, the bar and the fraction
const PILE_CELL = 0.45;
const ILL_PILE = { x0: 14, y0: 12, cols: 10 };
const HEALTHY_PILE = { x0: 28, y0: 12, cols: 111 };
const BAR_MID: Rect = { x0: 10, y0: 28, x1: 90, y1: 34 };
const BAR_TOP: Rect = { x0: 16, y0: 63, x1: 90, y1: 68 };
const BAR_ROWS = 6;
const ILL_LABEL_IN = 3;
const HEALTHY_LABEL_IN = 5;
const FRACTION = { x: 49, num: 53, line: 49.5, den: 46, left: 41, right: 57.5, half: 14, eq: 65 };
const FRACTION_WEIGHT = 1.6;
const WANDER = 0.9;
const WANDER_SPAN = 0.42;
const WANDER_R = 1.8;
const DOT_FILL = 0.85;

// the group tested again, and the chain of chances on the last step
const CELL = 0.9;
const CENTRE: Point = [50, 31];
const GROUP_COLS = [89, 23, 13];
const RETEST_DIM = 0.2;
const COLUMN_X = [20, 40, 60, 80];
const COLUMN = { half: 5, y0: 13, y1: 53, label: 8.5 };
const TENS = 10;
const SWEEP_WEIGHT = 2;
const SWEEP_OVER = 1;
const ARROW = " → ";

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;
const KEYS: Key[] = ["town", "ill", "found", "wrong", "group", "share", "rule", "common", "again", "end"];
const LAST: Record<Top, number> = { hook: -1, town: 0, ill: 1, found: 2, false: 3, group: 4, share: 5, rule: 6, common: 7, again: 8 };

// the clock of the first step, in seconds: the strip grows, then the two numbers come in turn
const GROW = { from: 0.1, to: 0.4 };
const FIRST_NUM = { from: 0.45, to: 0.75 };
const SECOND_NUM = { from: 0.85, to: 1.15 };
// a move of the slider and a run of the two tests again, in seconds
const MOVE = 0.8;
const SEQ = 1.5;
// the parts of a run of the two tests again, as shares of SEQ
const SPREAD = { from: 0, to: 0.18 };
const PASS = [{ from: 0.2, to: 0.45 }, { from: 0.62, to: 0.82 }];
const GATHER = [{ from: 0.45, to: 0.6 }, { from: 0.82, to: 0.97 }];

const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));
const FULL_P: Paced = { town: 1, ill: 1, found: 1, wrong: 1, group: 1, share: 1, rule: 1, common: 1, again: 1, end: 1 };

function pacedOf(fade?: Fade): Paced {
  if (!fade) return FULL_P;
  return Object.fromEntries(KEYS.map((k) => [k, paced(fade[k])])) as Paced;
}

/** the parts as they stand on the step named by a top line: the parts of later steps are not counted */
function upTo(p: Paced, top: Top): Paced {
  return Object.fromEntries(KEYS.map((k, i) => [k, i <= LAST[top] ? p[k] : 0])) as Paced;
}

const screenOf = (people: number, ill: number): Screen => ({ people, prevalence: ill / people, sensitivity: SENSITIVITY, falsePositive: FALSE_RATE });

function makeTown(per: number): Town {
  const screen = screenOf(PEOPLE, PEOPLE / per);
  const kinds = population(screen, SEED);
  const ill: number[] = [];
  const wrongBefore = new Int32Array(COLS + 1);
  kinds.forEach((kind, k) => {
    if (kind === MISSED || kind === FOUND) ill.push(k);
    if (kind === WRONG) wrongBefore[(k % COLS) + 1] += 1;
  });
  for (let c = 1; c <= COLS; c += 1) wrongBefore[c] += wrongBefore[c - 1];
  return { per, c: counted(screen), kinds, ill, wrongBefore };
}

const TOWNS = new Map<number, Town>();
function townOf(per: number): Town {
  const known = TOWNS.get(per);
  if (known) return known;
  const made = makeTown(per);
  TOWNS.set(per, made);
  return made;
}

const TOWN = townOf(FIXED_PER);
const indexOf = (kind: number) => Array.from(TOWN.kinds.keys()).filter((k) => TOWN.kinds[k] === kind);
const POS_ILL = indexOf(FOUND);
const POS_HEALTHY = indexOf(WRONG);

// the chain of tests: the group of positives is tested again, and its positives once more
const FIRST: Count = TOWN.c;
const SECOND: Count = counted(screenOf(FIRST.positive, FIRST.illPositive));
const THIRD: Count = counted(screenOf(SECOND.positive, SECOND.illPositive));
const GROUP = FIRST.positive;
export const CHAIN = [FIRST.ill / PEOPLE, FIRST.share, SECOND.share, THIRD.share];

/** k of n chosen at random, as a list of flags */
function chosen(n: number, k: number, seed: number): boolean[] {
  const flags = Array.from({ length: n }, (_, i) => i < k);
  const rng = rngFrom(seed);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = pick(rng, i + 1);
    [flags[i], flags[j]] = [flags[j], flags[i]];
  }
  return flags;
}

/** the numbers 0 to n - 1 in a random order */
function shuffled(n: number, seed: number): number[] {
  const out = Array.from({ length: n }, (_, i) => i);
  const rng = rngFrom(seed);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = pick(rng, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// member j of the group: the ill come first, as on the bar
const isIll = (j: number) => j < FIRST.illPositive;
const SECOND_ILL = chosen(FIRST.illPositive, SECOND.illPositive, SEED + 1);
const SECOND_HEALTHY = chosen(FIRST.healthyPositive, SECOND.healthyPositive, SEED + 2);
const POS2 = Array.from({ length: GROUP }, (_, j) => (isIll(j) ? SECOND_ILL[j] : SECOND_HEALTHY[j - FIRST.illPositive]));
const P2 = POS2.flatMap((pos, j) => (pos ? [j] : []));
const P2_ILL = P2.filter(isIll).length;
const THIRD_ILL = chosen(P2_ILL, THIRD.illPositive, SEED + 3);
const THIRD_HEALTHY = chosen(P2.length - P2_ILL, THIRD.healthyPositive, SEED + 4);
const POS3 = P2.map((j, i) => (isIll(j) ? THIRD_ILL[i] : THIRD_HEALTHY[i - P2_ILL]));
const P3 = P2.flatMap((j, i) => (POS3[i] ? [j] : []));
const SLOTS = [shuffled(GROUP, SEED + 5), shuffled(P2.length, SEED + 6), shuffled(P3.length, SEED + 7)];

/** the place of each member among the positives of a test, or -1 */
function ranksOf(list: number[]): Int32Array {
  const out = new Int32Array(GROUP).fill(-1);
  list.forEach((j, i) => {
    out[j] = i;
  });
  return out;
}
const RANK2 = ranksOf(P2);
const RANK3 = ranksOf(P3);

export function build(values: Values): Data {
  return { values, own: townOf(values.per) };
}

export function setRate(values: Values, index: number): Values {
  return { ...values, per: RATES[Math.max(0, Math.min(RATES.length - 1, Math.round(index)))] };
}

export function rateIndex(values: Values): number {
  const at = RATES.indexOf(values.per);
  return at < 0 ? RATES.indexOf(DEFAULTS.per) : at;
}

export function testAgain(values: Values): Values {
  return { ...values, again: values.again + 1 };
}

export function applyAct(set: Set): Set {
  return set;
}

/** the reader's rate and the runs of the tests stay from step to step */
export function onStep(values: Values): Values {
  return values;
}

/** the clock from the start of the story; a stopped clock at zero shows the first step whole */
function clockOf(t?: number, playing?: boolean): number {
  return t === undefined || (playing === false && t === 0) ? Infinity : t;
}

// a move of the slider or a press of the button as last seen, and the clock time of its last change
type Track = { count: number; from: number; at: number };
const moved: Track = { count: FIRST.share, from: FIRST.share, at: -Infinity };
const ran: Track = { count: 0, from: 0, at: -Infinity };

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

const townShown = (data: Data, set: Set) => (set.own ? data.own : TOWN);

/** the run of the two tests again: started on entering the step and by every press */
function runOf(p: Paced, values: Values, t?: number, playing?: boolean): Run {
  const r = trackOf(ran, p.again > 0 ? 1 + values.again : 0, t, playing);
  return { s: clamp01(r.age / SEQ), pressed: r.from > 0 && r.to > r.from };
}

/** the share of the ill on the bar: the town's, the reader's on its step, then the chain of tests */
function shareOf(p: Paced, data: Data, set: Set, run: Run, t?: number, playing?: boolean): number {
  const m = trackOf(moved, townShown(data, set).c.share, t, playing);
  const base = lerp(m.from, m.to, ramp(m.age, 0, MOVE));
  if (p.again <= 0) return base;
  let s = lerp(run.pressed ? THIRD.share : base, FIRST.share, ramp(run.s, SPREAD.from, SPREAD.to));
  s = lerp(s, SECOND.share, ramp(run.s, GATHER[0].from, GATHER[0].to));
  return lerp(s, THIRD.share, ramp(run.s, GATHER[1].from, GATHER[1].to));
}

const fillOf = (p: Paced) => ramp(p.town, 0.25, 1);
const litOf = (p: Paced) => ramp(p.ill, 0.1, 0.9);
const foundOf = (p: Paced) => COLS * ramp(p.found, 0.1, 0.9);
const wrongOf = (p: Paced) => COLS * ramp(p.wrong, 0.1, 0.9);
const fieldAlphaOf = (p: Paced) => lerp(lerp(1, DIM_GROUP, ramp(p.group, 0, 0.3)), DIM_COMMON, ramp(p.common, 0, 0.3)) * (1 - ramp(p.again, 0, 0.2));
const flyDelay = (i: number, n: number) => 0.1 + (0.4 * i) / Math.max(1, n);
const barMoveOf = (p: Paced) => ramp(p.again, 0, 0.25);
const solidOf = (p: Paced) => ramp(p.share, 0.85, 1);
const labelsOf = (p: Paced) => ramp(p.group, 0.75, 1) * (1 - ramp(p.end, 0, 0.2));

function landed(g: number, n: number): number {
  if (g >= 1) return n;
  return Math.max(0, Math.min(n, Math.floor((n * (g - 0.6)) / 0.4) + 1));
}

const per100 = (share: number) => {
  const v = share * OF;
  return v < TENS ? v.toFixed(1) : String(Math.round(v));
};

/** the counts on the bar: the town's or the reader's, then the counts of each test again */
function barCounts(p: Paced, town: Town, run: Run): [number, number] {
  if (p.again > 0 && run.s >= GATHER[1].to) return [THIRD.illPositive, THIRD.healthyPositive];
  if (p.again > 0 && run.s >= GATHER[0].to) return [SECOND.illPositive, SECOND.healthyPositive];
  return [town.c.illPositive, town.c.healthyPositive];
}

export function topLine(top: Top, data: Data, set: Set, fade?: Fade, t?: number, playing?: boolean): string {
  const p = upTo(pacedOf(fade), top);
  const town = townShown(data, set);
  const c = town.c;
  switch (top) {
    case "hook": {
      const a = Math.round(SENSITIVITY * OF);
      const b = Math.round(FALSE_RATE * OF);
      const clock = clockOf(t, playing);
      if (clock < (FIRST_NUM.from + FIRST_NUM.to) / 2) return L("A positive test");
      if (clock < (SECOND_NUM.from + SECOND_NUM.to) / 2) return L("Finds: {{a}} of {{n}}", { a, n: OF });
      return L("Finds: {{a}} of {{n}}. Wrong: {{b}} of {{n}}", { a, b, n: OF });
    }
    case "town":
      return L("People: {{n}}", { n: num(Math.round(ROWS * fillOf(p)) * COLS) });
    case "ill": {
      const k = Math.round(litOf(p) * c.ill);
      if (k < c.ill) return L("Ill 1 in {{d}}: {{k}}", { d: num(town.per), k: num(k) });
      return L("Ill 1 in {{d}}: {{k}}. Healthy: {{h}}", { d: num(town.per), k: num(k), h: num(c.healthy) });
    }
    case "found": {
      const fc = foundOf(p);
      let found = 0;
      let missed = 0;
      for (const k of town.ill) {
        if (k % COLS >= fc) continue;
        if (town.kinds[k] === FOUND) found += 1;
        else missed += 1;
      }
      return L("Ill: {{n}}. Found: {{k}}. Missed: {{m}}", { n: num(c.ill), k: num(found), m: num(missed) });
    }
    case "false":
      return L("Healthy {{h}} × {{a}}/{{n}}: {{k}}", { h: num(c.healthy), a: Math.round(FALSE_RATE * OF), n: OF, k: num(town.wrongBefore[Math.ceil(wrongOf(p))]) });
    case "group":
      return L("Positive: ill {{a}}, healthy {{b}}", { a: num(landed(p.group, c.illPositive)), b: num(landed(p.group, c.healthyPositive)) });
    case "share":
      if (solidOf(p) < 1) return L("Ill: {{a}} of {{n}}", { a: num(c.illPositive), n: num(c.positive) });
      return L("Ill: {{a}} of {{n}}, under {{k}} in 100", { a: num(c.illPositive), n: num(c.positive), k: Math.ceil(c.share * OF) });
    case "rule":
      if (ramp(p.rule, 0.55, 0.8) < 1) return L("Ill and positive: {{a}}", { a: num(c.illPositive) });
      return L("{{a}} ÷ {{n}} = {{p}}", { a: num(c.illPositive), n: num(c.positive), p: c.share.toFixed(PLACES) });
    case "common": {
      const share = shareOf(p, data, set, runOf(p, data.values, t, playing), t, playing);
      const k = Math.round(share * OF);
      for (const b of NEAR_OF) {
        const a = Math.round(share * b);
        if (a > 0 && a < b && Math.abs(share - a / b) < NEAR) return L("Ill 1 in {{d}}. Right: {{k}} in 100 ≈ {{a}}/{{b}}", { d: num(town.per), k, a, b });
      }
      return L("Ill 1 in {{d}}. Right: {{k}} in 100", { d: num(town.per), k });
    }
    case "again": {
      const run = runOf(p, data.values, t, playing);
      const shown = 2 + (run.s >= GATHER[0].to ? 1 : 0) + (run.s >= GATHER[1].to ? 1 : 0);
      return L("Chance in 100: {{list}}", { list: CHAIN.slice(0, shown).map(per100).join(ARROW) });
    }
  }
}

function rgbaOf(colour: string): Rgba {
  const text = colour.trim();
  const hex = text.match(HEX);
  if (hex) {
    const part = (i: number) => parseInt(hex[1].slice(i * HEX_PAIR, (i + 1) * HEX_PAIR), HEX_BASE);
    return [part(0), part(1), part(2), 1];
  }
  const parts = (text.match(RGB)?.[1] ?? "").split(RGB_GAP).filter(Boolean).map(Number);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
}

const mixed = (a: Rgba, b: Rgba, t: number): Rgba => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];
const tenth = (v: number) => Math.round(clamp01(v) * TENTHS) / TENTHS;

type Look = { ill: number; found: number; wrong: number; lifted: boolean };
type Cache = { canvas: HTMLCanvasElement; town: Town; key: string };
let cache: Cache | null = null;

/** the town as a raster: the healthy grey, the ill once lit, the positives once the test line has passed them */
function raster(town: Town, look: Look): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const tones = [MUTED, TWO, ONE, SKY].map(toned);
  const key = [...tones, look.ill, Math.ceil(look.found), Math.ceil(look.wrong), look.lifted].join(" ");
  if (cache && cache.town === town && cache.key === key) return cache.canvas;
  const canvas = cache?.canvas ?? document.createElement("canvas");
  canvas.width = COLS;
  canvas.height = ROWS;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const [muted, two, one, sky] = tones.map(rgbaOf);
  const healthy: Rgba = [muted[0], muted[1], muted[2], HEALTHY_ALPHA];
  const ill = mixed(healthy, two, look.ill);
  const image = ctx.createImageData(COLS, ROWS);
  for (let k = 0; k < town.kinds.length; k += 1) {
    const kind = town.kinds[k];
    const col = k % COLS;
    let colour = healthy;
    if (kind === WRONG && col < look.wrong && !look.lifted) colour = sky;
    if (kind === MISSED) colour = ill;
    if (kind === FOUND) colour = look.lifted ? healthy : col < look.found ? mixed(ill, one, look.ill) : ill;
    const at = k * CHANNELS;
    image.data[at] = colour[0];
    image.data[at + 1] = colour[1];
    image.data[at + 2] = colour[2];
    image.data[at + 3] = colour[3] * FULL;
  }
  ctx.putImageData(image, 0, 0);
  cache = { canvas, town, key };
  return canvas;
}

const WIDE = (FIELD.x1 - FIELD.x0) / COLS;
const TALL = (FIELD.y1 - FIELD.y0) / ROWS;
const fieldPos = (k: number): Point => [FIELD.x0 + WIDE * ((k % COLS) + 0.5), FIELD.y1 - TALL * (Math.floor(k / COLS) + 0.5)];

function drawField(pen: Pen, st: Stage, town: Town, look: Look, fill: number) {
  const image = raster(town, look);
  const rows = Math.round(ROWS * fill);
  if (!image || rows <= 0) return;
  const ctx = pen.ctx;
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  const top = st.py(FIELD.y1);
  const height = (st.py(FIELD.y0) - top) * (rows / ROWS);
  ctx.drawImage(image, 0, 0, COLS, rows, st.px(FIELD.x0), top, st.px(FIELD.x1) - st.px(FIELD.x0), height);
  ctx.imageSmoothingEnabled = smooth;
}

/** the ill as larger dots, lit one by one; a ring around each one the test line has found */
function drawHalos(pen: Pen, st: Stage, town: Town, p: Paced, lifted: boolean) {
  const lit = Math.round(litOf(p) * town.ill.length);
  const fc = foundOf(p);
  town.ill.slice(0, lit).forEach((k) => {
    const found = town.kinds[k] === FOUND;
    if (found && lifted) return;
    const [x, y] = fieldPos(k);
    sDot(pen, st, x, y, HALO_R, TWO);
    if (found && k % COLS < fc) sRing(pen, st, x, y, RING_R, ONE, 1);
  });
}

/** the test line crossing a box from left to right */
function drawSweep(pen: Pen, st: Stage, box: Rect, r: number) {
  if (r <= 0 || r >= 1) return;
  const x = lerp(box.x0, box.x1, r);
  sLine(pen, st, [[x, box.y0 - SWEEP_OVER], [x, box.y1 + SWEEP_OVER]], INK, SWEEP_WEIGHT);
}

/** small squares of one colour at stage points, all filled with one style */
function fillDots(pen: Pen, st: Stage, pts: Point[], size: number, colour: string) {
  if (pts.length === 0) return;
  const ctx = pen.ctx;
  ctx.fillStyle = toned(colour);
  const w = Math.max(1, size * st.unit);
  for (const [x, y] of pts) ctx.fillRect(st.px(x) - w / 2, st.py(y) - w / 2, w, w);
}

const pileSlot = (ill: boolean, r: number): Point => {
  const pile = ill ? ILL_PILE : HEALTHY_PILE;
  return [pile.x0 + PILE_CELL * ((r % pile.cols) + 0.5), pile.y0 + PILE_CELL * (Math.floor(r / pile.cols) + 0.5)];
};

const pileTop = (ill: boolean, n: number) => (ill ? ILL_PILE : HEALTHY_PILE).y0 + PILE_CELL * Math.ceil(n / (ill ? ILL_PILE : HEALTHY_PILE).cols);
const pileMid = (ill: boolean) => {
  const pile = ill ? ILL_PILE : HEALTHY_PILE;
  return pile.x0 + (PILE_CELL * pile.cols) / 2;
};

function barSlot(j: number, bar: Rect): Point {
  const cols = Math.ceil(GROUP / BAR_ROWS);
  return [bar.x0 + ((bar.x1 - bar.x0) * (Math.floor(j / BAR_ROWS) + 0.5)) / cols, bar.y0 + ((bar.y1 - bar.y0) * ((j % BAR_ROWS) + 0.5)) / BAR_ROWS];
}

const rectLerp = (a: Rect, b: Rect, t: number): Rect => ({ x0: lerp(a.x0, b.x0, t), y0: lerp(a.y0, b.y0, t), x1: lerp(a.x1, b.x1, t), y1: lerp(a.y1, b.y1, t) });
const barOf = (p: Paced) => rectLerp(BAR_MID, BAR_TOP, barMoveOf(p));
const at = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** the positives fly from the field into two piles, and from the piles into one bar */
function drawFlight(pen: Pen, st: Stage, p: Paced) {
  const g = p.group;
  const shown = 1 - solidOf(p);
  if (g <= 0 || shown <= 0 || p.again > 0) return;
  const size = lerp(WIDE, PILE_CELL * DOT_FILL, ramp(g, 0.1, 0.6));
  const groups: [number[], boolean, string][] = [[POS_HEALTHY, false, SKY], [POS_ILL, true, ONE]];
  withAlpha(pen, shown, () => {
    for (const [list, ill, colour] of groups) {
      const pts = list.map((k, r): Point => {
        const flown = ramp(g, flyDelay(r, list.length), flyDelay(r, list.length) + 0.5);
        const j = ill ? r : FIRST.illPositive + r;
        const toBar = ramp(p.share, (0.4 * j) / GROUP, (0.4 * j) / GROUP + 0.5);
        return at(at(fieldPos(k), pileSlot(ill, r), flown), barSlot(j, BAR_MID), toBar);
      });
      fillDots(pen, st, pts, size, colour);
    }
  });
}

function drawBarAt(pen: Pen, st: Stage, bar: Rect, share: number) {
  sBox(pen, st, bar.x0, bar.y0, bar.x1, bar.y1, SKY);
  sBox(pen, st, bar.x0, bar.y0, lerp(bar.x0, bar.x1, share), bar.y1, ONE);
}

const illLabelAt = (bar: Rect): Point => [bar.x0 + ILL_LABEL_IN, bar.y1 + LABEL_UP];
const healthyLabelAt = (bar: Rect): Point => [bar.x1 - HEALTHY_LABEL_IN, bar.y1 + LABEL_UP];

/** the two counts, above the piles first and above the bar once the piles have merged */
function drawLabels(pen: Pen, st: Stage, p: Paced, counts: [number, number]) {
  const a = labelsOf(p);
  if (a <= 0) return;
  const bar = barOf(p);
  const m = ramp(p.share, 0.2, 0.8);
  const ill = at([pileMid(true), pileTop(true, FIRST.illPositive) + LABEL_UP], illLabelAt(bar), m);
  const healthy = at([pileMid(false), pileTop(false, FIRST.healthyPositive) + LABEL_UP], healthyLabelAt(bar), m);
  withAlpha(pen, a, () => {
    sText(pen, st, num(counts[0]), ill[0], ill[1], ONE, "center", SIZE);
    sText(pen, st, num(counts[1]), healthy[0], healthy[1], SKY, "center", SIZE);
  });
}

/** one dot of the group wanders along the bar: the person from the first step */
function drawWanderer(pen: Pen, st: Stage, p: Paced, time: number) {
  const a = ramp(p.share, 0.85, 1) * (1 - ramp(p.rule, 0, 0.3));
  if (a <= 0) return;
  const clock = Number.isFinite(time) ? time : 0;
  const x = lerp(BAR_MID.x0, BAR_MID.x1, 0.5 + WANDER_SPAN * Math.sin(clock * WANDER));
  withAlpha(pen, a, () => sRing(pen, st, x, (BAR_MID.y0 + BAR_MID.y1) / 2, WANDER_R, INK, SWEEP_WEIGHT));
}

/** the fraction of Bayes' rule: the numerator from the left part of the bar, the denominator from both */
function drawFraction(pen: Pen, st: Stage, p: Paced, town: Town, share: number) {
  const r = p.rule;
  if (r <= 0) return;
  const into = ramp(p.again, 0, 0.25);
  const bar = barOf(p);
  const from = illLabelAt(BAR_MID);
  const fromRight = healthyLabelAt(BAR_MID);
  const sink = (pt: Point): Point => at(pt, illLabelAt(bar), into);
  const n = ramp(r, 0.05, 0.4);
  const d = ramp(r, 0.3, 0.65);
  const line = ramp(r, 0.55, 0.8);
  const eq = ramp(r, 0.8, 1);
  const { illPositive, healthyPositive } = town.c;
  withAlpha(pen, 1 - into, () => {
    const top = sink(at(from, [FRACTION.x, FRACTION.num], n));
    sText(pen, st, num(illPositive), top[0], top[1], ONE, "center", SIZE);
    if (d > 0) {
      const left = sink(at(from, [FRACTION.left, FRACTION.den], d));
      const right = sink(at(fromRight, [FRACTION.right, FRACTION.den], d));
      sText(pen, st, num(illPositive), left[0], left[1], ONE, "center", SIZE);
      sText(pen, st, num(healthyPositive), right[0], right[1], SKY, "center", SIZE);
      withAlpha(pen, ramp(d, 0.7, 1), () => {
        const plus = sink([FRACTION.x, FRACTION.den]);
        sText(pen, st, "+", plus[0], plus[1], INK, "center", SIZE);
      });
    }
    if (line > 0) {
      const mid = sink([FRACTION.x, FRACTION.line]);
      const half = FRACTION.half * line;
      sLine(pen, st, [[mid[0] - half, mid[1]], [mid[0] + half, mid[1]]], INK, FRACTION_WEIGHT);
    }
    withAlpha(pen, eq, () => {
      const right = sink([FRACTION.eq, FRACTION.line]);
      sText(pen, st, `= ${share.toFixed(PLACES)}`, right[0], right[1], INK, "left", SIZE);
    });
  });
}

function blockOf(n: number, cols: number): Block {
  const rows = Math.ceil(n / cols);
  const w = cols * CELL;
  const h = rows * CELL;
  return { cols, rows, box: { x0: CENTRE[0] - w / 2, y0: CENTRE[1] - h / 2, x1: CENTRE[0] + w / 2, y1: CENTRE[1] + h / 2 } };
}

const BLOCKS = [blockOf(GROUP, GROUP_COLS[0]), blockOf(P2.length, GROUP_COLS[1]), blockOf(P3.length, GROUP_COLS[2])];
const blockSlot = (b: Block, slot: number): Point => [b.box.x0 + CELL * ((slot % b.cols) + 0.5), b.box.y1 - CELL * (Math.floor(slot / b.cols) + 0.5)];

/** where a member of the group stands in the run: spread from the bar, then gathered with the positives of each test */
function memberAt(j: number, s: number, bar: Rect): Point {
  let pt = at(barSlot(j, bar), blockSlot(BLOCKS[0], SLOTS[0][j]), ramp(s, SPREAD.from, SPREAD.to));
  const i2 = RANK2[j];
  if (i2 < 0) return pt;
  pt = at(pt, blockSlot(BLOCKS[1], SLOTS[1][i2]), ramp(s, GATHER[0].from, GATHER[0].to));
  const i3 = RANK3[j];
  if (i3 < 0) return pt;
  return at(pt, blockSlot(BLOCKS[2], SLOTS[2][i3]), ramp(s, GATHER[1].from, GATHER[1].to));
}

/** how strongly a member shows: a negative result dims it once the line has passed, and it fades when the positives gather */
function memberAlpha(j: number, s: number, pt: Point): number {
  const tests: [boolean, number][] = [[POS2[j], 0]];
  const i2 = RANK2[j];
  if (i2 >= 0) tests.push([POS3[i2], 1]);
  let a = 1;
  for (const [pos, n] of tests) {
    if (pos) continue;
    const box = BLOCKS[n].box;
    const passed = lerp(box.x0, box.x1, ramp(s, PASS[n].from, PASS[n].to)) > pt[0];
    a = passed ? RETEST_DIM * (1 - ramp(s, GATHER[n].from, GATHER[n].to)) : 1;
  }
  return a;
}

const MEMBERS = Array.from({ length: GROUP }, (_, j) => j);

/** the group with a positive result becomes a new field and is tested twice more */
function drawRuns(pen: Pen, st: Stage, p: Paced, run: Run) {
  const a = ramp(p.again, 0, 0.1) * (1 - ramp(p.end, 0.3, 0.55));
  if (a <= 0) return;
  const bar = barOf(p);
  const into = ramp(p.end, 0, 0.5);
  const last: Point = [COLUMN_X[COLUMN_X.length - 1], (COLUMN.y0 + COLUMN.y1) / 2];
  const size = CELL * DOT_FILL * (1 - into * (1 - DOT_FILL));
  withAlpha(pen, a, () => {
    if (run.pressed) {
      withAlpha(pen, 1 - ramp(run.s, 0, SPREAD.to), () => {
        fillDots(pen, st, P3.filter((j) => !isIll(j)).map((j) => blockSlot(BLOCKS[2], SLOTS[2][RANK3[j]])), size, SKY);
        fillDots(pen, st, P3.filter(isIll).map((j) => blockSlot(BLOCKS[2], SLOTS[2][RANK3[j]])), size, ONE);
      });
    }
    const bright: Point[][] = [[], []];
    const faint: Point[][] = [[], []];
    let dim = 1;
    for (const j of MEMBERS) {
      const pt = at(memberAt(j, run.s, bar), last, into);
      const alpha = memberAlpha(j, run.s, pt);
      if (alpha <= 0) continue;
      const side = isIll(j) ? 1 : 0;
      if (alpha >= 1) bright[side].push(pt);
      else {
        faint[side].push(pt);
        dim = alpha;
      }
    }
    withAlpha(pen, dim, () => {
      fillDots(pen, st, faint[0], size, SKY);
      fillDots(pen, st, faint[1], size, ONE);
    });
    fillDots(pen, st, bright[0], size, SKY);
    fillDots(pen, st, bright[1], size, ONE);
  });
  PASS.forEach((pass, n) => drawSweep(pen, st, BLOCKS[n].box, ramp(run.s, pass.from, pass.to)));
}

/** the bar copied into four columns in a row: the chance before any test and after each of three */
function drawChain(pen: Pen, st: Stage, p: Paced, share: number) {
  const bar = barOf(p);
  COLUMN_X.forEach((cx, i) => {
    const m = ramp(p.end, 0.1 + 0.15 * i, 0.45 + 0.15 * i);
    if (m <= 0) return;
    const col: Rect = { x0: cx - COLUMN.half, y0: COLUMN.y0, x1: cx + COLUMN.half, y1: COLUMN.y1 };
    const box = rectLerp(bar, col, m);
    const s = lerp(share, CHAIN[i], m);
    const flat: Rect = { x0: box.x0, y0: box.y0, x1: lerp(box.x0, box.x1, s), y1: box.y1 };
    const tall: Rect = { x0: box.x0, y0: box.y0, x1: box.x1, y1: lerp(box.y0, box.y1, s) };
    const ill = rectLerp(flat, tall, m);
    sBox(pen, st, box.x0, box.y0, box.x1, box.y1, SKY);
    sBox(pen, st, ill.x0, ill.y0, ill.x1, ill.y1, ONE);
    const label = i === 0 ? `1/${FIXED_PER}` : `${per100(CHAIN[i])}/${OF}`;
    withAlpha(pen, ramp(p.end, 0.35 + 0.15 * i, 0.55 + 0.15 * i), () => sText(pen, st, label, cx, COLUMN.label, INK, "center", SIZE));
  });
}

/** the test strip with its plus */
function drawStrip(pen: Pen, st: Stage, c: Point, scale: number) {
  if (scale <= 0) return;
  const w = (STRIP.w * scale) / 2;
  const h = (STRIP.h * scale) / 2;
  const arm = (STRIP.plus * scale) / 2;
  const weight = Math.max(1, STRIP.plusWeight * scale);
  sBox(pen, st, c[0] - w, c[1] - h, c[0] + w, c[1] + h, GROUND);
  sFrame(pen, st, c[0] - w, c[1] - h, c[0] + w, c[1] + h, INK, Math.max(1, STRIP.weight * scale));
  sLine(pen, st, [[c[0] - arm, c[1]], [c[0] + arm, c[1]]], ONE, weight);
  sLine(pen, st, [[c[0], c[1] - arm], [c[0], c[1] + arm]], ONE, weight);
}

/** the strip grows on the first step and its two numbers come in turn; on the next step all of it goes to the corner */
function drawHook(pen: Pen, st: Stage, p: Paced, time: number) {
  const first = p.town <= 0;
  const away = ramp(p.town, 0, 0.3);
  const centre = at(BIG, CORNER, away);
  const scale = lerp(first ? ramp(time, GROW.from, GROW.to) : 1, SMALL, away);
  const nums: [string, string, { from: number; to: number }][] = [
    [`${Math.round(SENSITIVITY * OF)}/${OF}`, ONE, FIRST_NUM],
    [`${Math.round(FALSE_RATE * OF)}/${OF}`, SKY, SECOND_NUM],
  ];
  nums.forEach(([text, colour, when], i) => {
    const come = first ? ramp(time, when.from, when.to) : 1;
    const spot: Point = [lerp(BIG[0], NUM_X, come), NUM_Y[i]];
    const pt = at(spot, centre, away);
    withAlpha(pen, come * (1 - ramp(p.town, 0.1, 0.3)), () => sText(pen, st, text, pt[0], pt[1], colour, "left", NUM_SIZE));
  });
  drawStrip(pen, st, centre, scale);
}

export function draw(pen: Pen, data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const p = pacedOf(fade);
  const time = clockOf(Math.max(0, t), playing);
  const town = townShown(data, set);
  const run = runOf(p, data.values, Math.max(0, t), playing);
  const share = shareOf(p, data, set, run, Math.max(0, t), playing);
  const lifted = p.group > 0.05 && !set.own;
  const look: Look = { ill: tenth(litOf(p)), found: foundOf(p), wrong: wrongOf(p), lifted };
  const fa = fieldAlphaOf(p);

  withAlpha(pen, fa, () => {
    drawField(pen, st, town, look, fillOf(p));
    if (town.ill.length <= HALO_MOST) drawHalos(pen, st, town, p, lifted);
  });
  drawSweep(pen, st, FIELD, ramp(p.found, 0.1, 0.9));
  drawSweep(pen, st, FIELD, ramp(p.wrong, 0.1, 0.9));
  drawFlight(pen, st, p);
  const solid = solidOf(p) * (1 - ramp(p.end, 0.1, 0.45));
  withAlpha(pen, solid, () => drawBarAt(pen, st, barOf(p), share));
  drawChain(pen, st, p, share);
  drawLabels(pen, st, p, barCounts(p, town, run));
  drawWanderer(pen, st, p, time);
  drawFraction(pen, st, p, town, share);
  drawRuns(pen, st, p, run);
  drawHook(pen, st, p, time);
}
