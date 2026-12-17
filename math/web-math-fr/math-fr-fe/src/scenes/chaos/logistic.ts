import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { clamp01, lerp, sBox, sDot, sFrame, sLine, withAlpha } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { lerpPoint } from "@/scenes/stage/geometry";
import type { Point } from "@/scenes/stage/geometry";
import { barOf, dotOf, numberOf, segmentOf } from "@/scenes/stage/items";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { Ctx, Cue, CustomItem, Pose } from "@/scenes/stage/types";
import { SEED, cobweb, logistic, orbit, period } from "@/systems/maps";

// the rule of the page: the next share is r times x times 1 - x. the settings the reader can choose, and the page's start
export const RS = [2.8, 3.2, 3.5, 3.7];
const [CALM, TWO_R, FOUR_R, CHAOS_R] = RS;
const START = 0.2;
const TWIN = 1e-6;
const APART = 0.05;
const FISH = 1000;
// the pond of the first step runs the rule at the chaotic setting from this start
const MAY_START = 0.3;
const MAY_YEARS = 6;
// the presses of the button of the repeat step, and the press from which the limit is marked
export const MOST_PRESSES = 8;
const LIMIT_FROM = 4;
const YEARS_A = 8;
const YEARS_B = 40;
// a cycle is found as the page finds it: after this many years of settling, over this many years
const SETTLE_YEARS = 6000;
const SAMPLE_YEARS = 400;
// a setting counts as one of the chosen ones when it is this near
const R_NEAR = 0.01;
// numbers are written beside the levels of a cycle up to this many values
const NUMBERED = 4;
const PLACES = 3;
const DIGITS = 6;

// the step of each setting a reader may change, and the act that holds its r
export const R_ACTS: Record<number, string> = { 6: "rTwo", 7: "rFour", 8: "rChaos" };

// the pond: columns and rows of places, filled from the bottom
const COLS = 10;
const CENTRE = 0.5;
const PLACE_SIZE = 3.2;
const EMPTY_ALPHA = 0.3;

// distances from a chart's frame to its ticks and titles
const TICK_DROP = 4;
const TICK_SIDE = 2;
const TITLE_RISE = 5;
const NUMBER_GAP = 2;
const DIAG_GAP = 1.5;
const CURVE_N = 40;
// the share of the strip's width the number above the fill keeps from each end, in stage units
const NUM_HALF = 9.5;

// the columns of the rule step: width of a column, rise of its number above it, rise of the signs between them
const COL_W = 7;
const NUMBER_RISE = 3.5;
const SIGN_RISE = 4;
const MID = 0.5;

// the tapes of years: the number of a year stands this far above its bar
const COUNT_RISE = 3.5;
const SLOTS = [0, 1, 2, 3, 4, 5] as const;
type Slot = (typeof SLOTS)[number];

// the two small-field cases of the hump step, as shares of the map's width and height
const SMALL_AT = 0.1;
const BIG_AT = 0.95;
const HANDLE = 4.5;
const SMALL_LABEL = [0.16, 0.13];
const BIG_LABEL = [0.97, 0.79];
const MINI_YEARS = 16;

// weights of lines in pixels, radii of dots in pixels
const THIN = 1;
const CURVE_W = 2.5;
const RUNG_W = 1.5;
const LINE_W = 1.5;
const SMALL_DOT = 1.8;
const LEVEL_W = 1.5;
const DASH = [5, 4];

// the timing of the steps in seconds from their entry
const BEGIN = 0.5;
const ROW_GAP = 0.9;
const ROW_OVER = 0.6;
const FILL_OVER = 1.2;
const POP = 0.3;
const DRAW_OVER = 1.2;
const ONE_RUNG = 3;
const HOLD = 1;
const WIND_OVER = 6;
const SWEEP_OVER = 5;
const CASES_AT = 1.8;
const WIND_RUNGS = 20;
const APART_YEAR_GUARD = 1;
const YEAR_GAP = 1.1;
// a step whose items are all new brings them in after the items of the step before have faded (they fade in a third of a second)
const LATE = 0.45;

type Fr = "x0" | "y0" | "x1" | "y1";
type Frame = Record<Fr, number>;
type Spot = { x: number; y: number };
const FR: Fr[] = ["x0", "y0", "x1", "y1"];
const frame = (x0: number, y0: number, x1: number, y1: number): Frame => ({ x0, y0, x1, y1 });
const spot = (x: number, y: number): Spot => ({ x, y });

/** a tape of years: a bar, the count above it and the year under it, for each of six years */
type Tape = { x0: number; step: number; base: number; rise: number; width: number; yearY: number; labelX: number; titleY: number };

/** where everything stands on one stage: the wide one, 130 by 75, or the narrow one, 100 by 100 */
type Geo = {
  pond: Frame;
  pondName: Spot;
  emptyName: Spot;
  share: Frame;
  shareNoY: number;
  calcFish: Spot;
  calcRule: Spot;
  calcRepeat: Spot;
  colX: number[];
  colBase: number;
  colRise: number;
  capY: number;
  map: Frame;
  chart: Frame;
  repeatChart: Frame;
  titleRise: number;
  nameDrop: number;
  yearGap: number;
  cycle: Spot;
  listAt: number[];
  twinA: Frame;
  twinB: Frame;
  twinChart: Frame;
  twinNo: Spot;
  twinNoStep: number;
  tapeA: Tape;
  tapeB: Tape;
  minis: Frame[];
  miniKind: number[];
  miniName: number[];
  answer: Spot;
};

const WIDE: Geo = {
  pond: frame(6, 20, 48, 66),
  pondName: spot(27, 12),
  emptyName: spot(50, 53),
  share: frame(62, 40, 124, 47),
  shareNoY: 33,
  calcFish: spot(62, 22),
  calcRule: spot(62, 10),
  calcRepeat: spot(62, 7),
  colX: [62, 81, 100, 119],
  colBase: 24,
  colRise: 12.5,
  capY: 17,
  map: frame(10, 18, 52, 58),
  chart: frame(74, 18, 114, 58),
  repeatChart: frame(74, 18, 114, 58),
  titleRise: 5,
  nameDrop: 12,
  yearGap: 4,
  cycle: spot(114, 63),
  listAt: [0.53, 0.76, 1, 0.29],
  twinA: frame(6, 34, 36, 64),
  twinB: frame(42, 34, 72, 64),
  twinChart: frame(86, 28, 114, 64),
  twinNo: spot(6, 28),
  twinNoStep: 6.75,
  tapeA: { x0: 80, step: 8, base: 20, rise: 34, width: 5, yearY: 7.5, labelX: 66, titleY: 66 },
  tapeB: { x0: 18, step: 8, base: 20, rise: 34, width: 5, yearY: 7.5, labelX: 6, titleY: 66 },
  minis: [frame(6, 20, 30, 52), frame(38, 20, 62, 52), frame(70, 20, 94, 52), frame(102, 20, 126, 52)],
  miniKind: [58, 58, 58, 58],
  miniName: [13, 13, 13, 13],
  answer: spot(65, 69),
};

const NARROW: Geo = {
  pond: frame(31, 63, 69, 97),
  pondName: spot(50, 57),
  emptyName: spot(71, 88),
  share: frame(6, 36, 94, 43),
  shareNoY: 30,
  calcFish: spot(6, 15),
  calcRule: spot(8, 8),
  calcRepeat: spot(6, 3),
  colX: [14, 38, 62, 86],
  colBase: 27,
  colRise: 6.5,
  capY: 19,
  map: frame(14, 61, 66, 89),
  chart: frame(14, 8, 72, 34),
  repeatChart: frame(14, 18, 72, 40),
  titleRise: 7,
  nameDrop: 12,
  yearGap: 8,
  cycle: spot(72, 42),
  listAt: [0.48, 0.74, 1, 0.18],
  twinA: frame(8, 30, 46, 58),
  twinB: frame(54, 30, 92, 58),
  twinChart: frame(14, 68, 74, 90),
  twinNo: spot(8, 21),
  twinNoStep: 7,
  tapeA: { x0: 24, step: 13.6, base: 14, rise: 16, width: 7, yearY: 7, labelX: 3, titleY: 46 },
  tapeB: { x0: 24, step: 13.6, base: 65, rise: 16, width: 7, yearY: 58, labelX: 3, titleY: 93 },
  minis: [frame(8, 66, 46, 80), frame(54, 66, 92, 80), frame(8, 26, 46, 40), frame(54, 26, 92, 40)],
  miniKind: [47.5, 47.5, 7.5, 7.5],
  miniName: [58, 58, 18, 18],
  answer: spot(50, 95),
};

const trim = (v: number) => String(Number(v.toFixed(PLACES)));
const fixed = (v: number) => v.toFixed(PLACES);
const long = (v: number) => v.toFixed(DIGITS);
const fish = (v: number) => String(Math.round(v * FISH));
const asX = (v: number) => `x = ${trim(v)}`;

const bx = (p: Frame, v: number) => lerp(p.x0, p.x1, v);
const by = (p: Frame, v: number) => lerp(p.y0, p.y1, v);
const onBox = (p: Frame, pts: Point[]): Point[] => pts.map(([x, y]): Point => [bx(p, x), by(p, y)]);
const boxMark = (p: Frame): Mark => ({ box: { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 } });

/** the chain of the repeat step from the page's start, by the rule */
export const chainOf = (count = MOST_PRESSES + 1): Float64Array => orbit(logistic(CALM), START, count);
const CHAIN = chainOf();

const cycles = new Map<number, number[]>();
/** the values the share settles on at a setting, sorted, found as the page finds them; none when it never repeats */
export function cycleOf(r: number): number[] {
  const known = cycles.get(r);
  if (known) return known;
  const settled = orbit(logistic(r), SEED, SAMPLE_YEARS, SETTLE_YEARS);
  const p = period(settled);
  const values = p ? Array.from(settled.subarray(0, p)).sort((a, b) => a - b) : [];
  cycles.set(r, values);
  return values;
}
const cycleAt = (r: number): number[] => {
  const own = RS.find((v) => Math.abs(v - r) < R_NEAR);
  return own === undefined ? [] : cycleOf(own);
};

const twinStart = START + TWIN;
const seriesOf = (r: number, x0: number, count = YEARS_B + 1): Float64Array => orbit(logistic(r), x0, count);
const TWIN_A = seriesOf(CHAOS_R, START);
const TWIN_B = seriesOf(CHAOS_R, twinStart);
/** the first year at which the second share stands further than the page's gap from the first */
export function apartAt(): number {
  for (let k = 0; k <= YEARS_B; k += 1) if (Math.abs(TWIN_A[k] - TWIN_B[k]) > APART) return k;
  return YEARS_B;
}
const APART_YEAR = apartAt();

// the counts of the first step's pond, year by year, and the numbers the rule gives on the nature step
const MAY_RUN = seriesOf(CHAOS_R, MAY_START, MAY_YEARS);
const RULE_RUN = seriesOf(CHAOS_R, START, MAY_YEARS);

/** the first part of a line through points: `n` segments, the last one part way */
function headOf(pts: Point[], n: number): Point[] {
  const whole = Math.min(pts.length - 1, Math.max(0, Math.floor(n)));
  const out = pts.slice(0, whole + 1);
  if (whole < pts.length - 1) out.push(lerpPoint(pts[whole], pts[whole + 1], clamp01(n - whole)));
  return out;
}

const curvePts = (r: number, draw: number, p: Frame): Point[] => {
  const m = logistic(r);
  const n = Math.max(1, Math.round(CURVE_N * clamp01(draw)));
  return Array.from({ length: n + 1 }, (_, i): Point => {
    const x = (i / n) * clamp01(draw);
    return [bx(p, x), by(p, m(x))];
  });
};
const stairPts = (r: number, p: Frame): Point[] => {
  const rungs = cobweb(logistic(r), START, YEARS_B);
  return onBox(p, [[rungs[0].x0, rungs[0].y0] as Point, ...rungs.map((g): Point => [g.x1, g.y1])]);
};
const runPts = (values: Float64Array, years: number, p: Frame): Point[] => Array.from(values, (v, k): Point => [bx(p, k / years), by(p, v)]);

type Pair = Record<"r" | "count" | Fr, number>;

const pondItem: CustomItem<"fill" | Fr> = {
  kind: "custom",
  props: ["fill", ...FR],
  draw: ({ pen, st }: Ctx, p: Record<"fill" | Fr, number>) => {
    const cw = (p.x1 - p.x0) / COLS;
    const ch = (p.y1 - p.y0) / COLS;
    for (let j = 0; j < COLS * COLS; j += 1) {
      const filled = clamp01(p.fill * COLS * COLS - j);
      const x = p.x0 + cw * ((j % COLS) + CENTRE);
      const y = p.y0 + ch * (Math.floor(j / COLS) + CENTRE);
      withAlpha(pen, EMPTY_ALPHA + (1 - EMPTY_ALPHA) * filled, () => sDot(pen, st, x, y, PLACE_SIZE, filled > 0 ? SKY : MUTED));
    }
  },
  marks: (_: Ctx, p: Record<"fill" | Fr, number>): Mark[] => [boxMark(p)],
};

/** the share as a strip: its frame, and the part of its length that the share fills */
const shareItem: CustomItem<"fill" | Fr> = {
  kind: "custom",
  props: ["fill", ...FR],
  draw: ({ pen, st }: Ctx, p: Record<"fill" | Fr, number>) => {
    sBox(pen, st, p.x0, p.y0, bx(p, clamp01(p.fill)), p.y1, SKY);
    sFrame(pen, st, p.x0, p.y0, p.x1, p.y1, MUTED, THIN);
  },
  marks: (_: Ctx, p: Record<"fill" | Fr, number>): Mark[] => [boxMark(p)],
};

const curveItem: CustomItem<"r" | "draw" | Fr> = {
  kind: "custom",
  props: ["r", "draw", ...FR],
  draw: ({ pen, st }: Ctx, p: Record<"r" | "draw" | Fr, number>) => sLine(pen, st, curvePts(p.r, p.draw, p), ONE, CURVE_W),
  marks: ({ st }: Ctx, p: Record<"r" | "draw" | Fr, number>) => [{ pts: curvePts(p.r, p.draw, p), r: half(st, CURVE_W) }],
};

const stairsItem: CustomItem<"r" | "count" | Fr> = {
  kind: "custom",
  props: ["r", "count", ...FR],
  draw: ({ pen, st }: Ctx, p: Pair) => sLine(pen, st, headOf(stairPts(p.r, p), p.count * 2), TWO, RUNG_W),
  marks: ({ st }: Ctx, p: Pair): Mark[] => [{ pts: headOf(stairPts(p.r, p), p.count * 2), r: half(st, RUNG_W) }],
};

/** a run of years on a chart: the line to the point reached, and a dot at every whole year reached */
const runDraw = (pts: Point[], count: number, colour: string, dashed: boolean, { pen, st }: Ctx) => {
  if (dashed) pen.ctx.setLineDash(DASH);
  sLine(pen, st, headOf(pts, count), colour, LINE_W);
  pen.ctx.setLineDash([]);
  pts.forEach(([x, y], k) => {
    const shown = clamp01(count - k + 1);
    if (shown > 0) withAlpha(pen, shown, () => sDot(pen, st, x, y, SMALL_DOT, colour));
  });
};

const chainItem: CustomItem<"count" | Fr> = {
  kind: "custom",
  props: ["count", ...FR],
  draw: (ctx: Ctx, p: Record<"count" | Fr, number>) => runDraw(runPts(CHAIN, YEARS_A, p), p.count, SKY, false, ctx),
  marks: ({ st }: Ctx, p: Record<"count" | Fr, number>): Mark[] => [{ pts: headOf(runPts(CHAIN, YEARS_A, p), p.count), r: half(st, LINE_W) }],
};

const runItem = (x0: number, colour: () => string, dashed: boolean): CustomItem<"r" | "count" | Fr> => ({
  kind: "custom",
  props: ["r", "count", ...FR],
  draw: (ctx: Ctx, p: Pair) => runDraw(runPts(seriesOf(p.r, x0), YEARS_B, p), p.count, colour(), dashed, ctx),
  marks: ({ st }: Ctx, p: Pair): Mark[] => [{ pts: headOf(runPts(seriesOf(p.r, x0), YEARS_B, p), p.count), r: half(st, LINE_W) }],
});

const levelsItem: CustomItem<"r" | Fr> = {
  kind: "custom",
  props: ["r", ...FR],
  draw: ({ pen, st }: Ctx, p: Record<"r" | Fr, number>) => {
    pen.ctx.setLineDash(DASH);
    for (const v of cycleAt(p.r)) sLine(pen, st, [[p.x0, by(p, v)], [p.x1, by(p, v)]], ONE, LEVEL_W);
    pen.ctx.setLineDash([]);
  },
  marks: ({ st }: Ctx, p: Record<"r" | Fr, number>): Mark[] => cycleAt(p.r).map((v) => ({ pts: [[p.x0, by(p, v)], [p.x1, by(p, v)]] as Point[], r: half(st, THIN) })),
};

/** a small chart of the last step: the share over the first years at one setting, in its axes */
const miniItem = (r: number): CustomItem<"draw" | Fr> => {
  const unit = Array.from(seriesOf(r, START, MINI_YEARS + 1), (v, k): Point => [k / MINI_YEARS, v]);
  return {
    kind: "custom",
    props: ["draw", ...FR],
    draw: ({ pen, st }: Ctx, p: Record<"draw" | Fr, number>) => {
      const pts = onBox(p, unit);
      sLine(pen, st, [[p.x0, p.y0], [p.x1, p.y0]], MUTED, THIN);
      sLine(pen, st, [[p.x0, p.y0], [p.x0, p.y1]], MUTED, THIN);
      sLine(pen, st, headOf(pts, p.draw * MINI_YEARS), SKY, LINE_W);
      pts.forEach(([x, y]) => sDot(pen, st, x, y, SMALL_DOT, SKY));
    },
    marks: (_: Ctx, p: Record<"draw" | Fr, number>): Mark[] => [boxMark(p)],
  };
};

/** six items of one kind, named by a prefix and the year slot */
const family = <P extends string, T>(prefix: P, make: () => T) => Object.fromEntries(SLOTS.map((k) => [`${prefix}${k}`, make()])) as Record<`${P}${Slot}`, T>;

const KINDS = [L("1 value"), L("2 values"), L("4 values"), L("Chaos")];
const LAST_KIND = KINDS.length - 1;
const asSetting = (v: number) => L("r = {{r}}", { r: v.toFixed(1) });
const cycleLabel = (n: number) => (n === 1 ? L("1 value") : n === 2 ? L("2 values") : n > 2 ? L("4 values") : L("No repeat"));
// the names of the columns of the rule step and the signs between them
const CAPS = ["r", "x", "1 − x"];
const SIGNS = ["×", "×", "="];
const ruleText = (x: number) => `${trim(CALM)} × ${trim(x)} × ${trim(1 - x)} = ${trim(logistic(CALM)(x))}`;
const settledText = `${Array.from(CHAIN.subarray(1, LIMIT_FROM + 1), trim).join(" ")} → ${fixed(1 - 1 / CALM)}`;
/** the line under the pond of the repeat step: the rule applied to the year before, and the settled chain at the end */
const calcOf = (n: number) => (n >= MOST_PRESSES ? settledText : n > 0 ? ruleText(CHAIN[Math.max(0, Math.round(n) - 1)]) : `x = ${trim(START)}`);

const items = {
  field: pondItem,
  lblPond: numberOf(() => MUTED, "center", () => L("Pond: {{n}} fish", { n: FISH })),
  share: shareItem,
  numX: numberOf(() => SKY, "center", asX),
  calcFish: numberOf(() => INK, "left", () => `${trim(FISH * START)} ÷ ${FISH} = ${trim(START)}`),
  calcRule: numberOf(() => INK, "left", () => ruleText(START)),
  calcLine: numberOf(() => INK, "left", calcOf),

  // the tapes of years: a bar, its count and its year for each of six years, and their titles
  titleA: numberOf(() => MUTED, "left", () => L("Fish in each year")),
  yearLblA: numberOf(() => MUTED, "left", () => L("Year")),
  ...family("barA", () => barOf(() => SKY)),
  ...family("tapeA", () => numberOf(() => SKY, "center", fish)),
  ...family("yrA", () => numberOf(() => MUTED, "center", trim)),
  titleB: numberOf(() => MUTED, "left", () => L("Numbers from the rule")),
  yearLblB: numberOf(() => MUTED, "left", () => L("Year")),
  ...family("barB", () => barOf(() => TWO)),
  ...family("tapeB", () => numberOf(() => TWO, "center", fish)),
  ...family("yrB", () => numberOf(() => MUTED, "center", trim)),

  // the columns of the rule step: r, x, 1 - x and the next share, with their numbers, names and the signs between them
  colR: barOf(() => ONE),
  colX: barOf(() => SKY),
  colY: barOf(() => MUTED),
  colP: barOf(() => TWO),
  noR: numberOf(() => ONE, "center", trim),
  noX: numberOf(() => SKY, "center", trim),
  noY: numberOf(() => MUTED, "center", trim),
  noP: numberOf(() => TWO, "center", trim),
  capR: numberOf(() => INK, "center", () => CAPS[0]),
  capX: numberOf(() => INK, "center", () => CAPS[1]),
  capY: numberOf(() => INK, "center", () => CAPS[2]),
  capP: numberOf(() => INK, "center", () => L("Next year")),
  lblEmpty: numberOf(() => MUTED, "left", () => CAPS[2]),
  signA: numberOf(() => INK, "center", () => SIGNS[0]),
  signB: numberOf(() => INK, "center", () => SIGNS[1]),
  signC: numberOf(() => INK, "center", () => SIGNS[2]),

  rxAxis: segmentOf(() => MUTED, THIN),
  ryAxis: segmentOf(() => MUTED, THIN),
  lblYear: numberOf(() => MUTED, "left", () => L("Year")),
  lblShare: numberOf(() => MUTED, "left", () => L("Share")),
  ry1: numberOf(() => MUTED, "right", trim),
  ta0: numberOf(() => MUTED, "center", trim),
  ta1: numberOf(() => MUTED, "center", trim),
  ta2: numberOf(() => MUTED, "center", trim),
  tb0: numberOf(() => MUTED, "center", trim),
  tb1: numberOf(() => MUTED, "center", trim),
  tb2: numberOf(() => MUTED, "center", trim),
  chain: chainItem,
  levelA: segmentOf(() => MUTED, THIN),
  noLevelA: numberOf(() => MUTED, "left", fixed),
  series: runItem(START, () => SKY, false),
  series2: runItem(twinStart, () => TWO, true),
  levels: levelsItem,
  lv0: numberOf(() => ONE, "left", fixed),
  lv1: numberOf(() => ONE, "left", fixed),
  lv2: numberOf(() => ONE, "left", fixed),
  lv3: numberOf(() => ONE, "left", fixed),
  lblCycle: numberOf(() => INK, "right", cycleLabel),

  mxAxis: segmentOf(() => MUTED, THIN),
  myAxis: segmentOf(() => MUTED, THIN),
  mx0: numberOf(() => MUTED, "center", trim),
  mx1: numberOf(() => MUTED, "center", trim),
  my1: numberOf(() => MUTED, "right", trim),
  lblThis: numberOf(() => MUTED, "center", () => L("This year")),
  lblNext: numberOf(() => MUTED, "left", () => L("Next year")),
  curve: curveItem,
  diag: segmentOf(() => MUTED, THIN),
  lblDiag: numberOf(() => MUTED, "left", () => L("Diagonal")),
  dotSmall: dotOf(() => SKY),
  dotBig: dotOf(() => SKY),
  lblSmall: numberOf(() => SKY, "left", () => L("Grows")),
  lblBig: numberOf(() => SKY, "right", () => L("Falls")),
  stairs: stairsItem,
  dropLine: segmentOf(() => MUTED, THIN),
  dropNo: numberOf(() => INK, "center", fixed),

  pondA: pondItem,
  pondB: pondItem,
  twinA: numberOf(() => SKY, "left", (v: number) => L("First pond, solid: {{v}}", { v: long(v) })),
  twinB: numberOf(() => TWO, "left", (v: number) => L("Second pond, dashed: {{v}}", { v: long(v) })),
  gapNo: numberOf(() => INK, "left", (v: number) => L("Difference: {{v}}", { v: long(v) })),
  apartLine: segmentOf(() => MUTED, THIN),
  lblApart: numberOf(() => MUTED, "center", () => L("Year {{n}}: far apart", { n: APART_YEAR })),

  mini0: miniItem(CALM),
  mini1: miniItem(TWO_R),
  mini2: miniItem(FOUR_R),
  mini3: miniItem(CHAOS_R),
  nameM0: numberOf(() => INK, "center", asSetting),
  nameM1: numberOf(() => INK, "center", asSetting),
  nameM2: numberOf(() => INK, "center", asSetting),
  nameM3: numberOf(() => INK, "center", asSetting),
  kindM0: numberOf(() => MUTED, "center", () => KINDS[0]),
  kindM1: numberOf(() => MUTED, "center", () => KINDS[1]),
  kindM2: numberOf(() => MUTED, "center", () => KINDS[2]),
  kindM3: numberOf(() => MUTED, "center", () => KINDS[LAST_KIND]),
  answer: numberOf(() => INK, "center", () => L("Settles, cycles or never repeats")),
};
type Is = typeof items;
type Names = keyof Is & string;

const appear = (item: Names, at: number, over = POP): Cue<Is> => ({ at, item, prop: "alpha", to: 1, over }) as Cue<Is>;
const grow = (item: Names, at: number, over: number, prop = "draw", to = 1): Cue<Is> => ({ at, item, prop, to, over }) as Cue<Is>;

// the items that the button of the twin step shows and hides: they come in with the step, their alpha is the button's
const TWIN_ACT_KEYS = ["series2", "twinB", "gapNo"];

type Entry = Record<string, number | string>;
type Loose = Record<string, Entry>;

/** a step whose items are all new: they start hidden and come in after the items of the step before have faded; `own` names the items whose coming in the step times itself */
function later(pose: Loose, own: Cue<Is>[] = [], skip: string[] = []): { pose: Pose<Is>; cues: Cue<Is>[] } {
  const timed = new Set([...skip, ...own.filter((c) => c.prop === "alpha").map((c) => c.item as string)]);
  const out: Loose = {};
  for (const [name, entry] of Object.entries(pose)) out[name] = timed.has(name) ? entry : { ...entry, alpha: 0 };
  const cues = Object.keys(pose).filter((name) => !timed.has(name)).map((name) => appear(name as Names, LATE));
  return { pose: out as Pose<Is>, cues: [...cues, ...own] };
}
const island = (make: (g: Geo) => Loose, own: (g: Geo) => Cue<Is>[] = () => [], skip: string[] = []) => {
  const wide = later(make(WIDE), own(WIDE), skip);
  const narrow = later(make(NARROW), own(NARROW), skip);
  return { pose: wide.pose, narrow: narrow.pose, cues: wide.cues, narrowCues: narrow.cues };
};
// the pond stays on show from one step to the next
const POND_KEYS = ["field", "lblPond"];
const both = (make: (g: Geo) => Loose) => ({ pose: make(WIDE) as Pose<Is>, narrow: make(NARROW) as Pose<Is> });

const pondPose = (g: Geo, fill: number): Loose => ({
  field: { fill, ...g.pond },
  lblPond: { x: g.pondName.x, y: g.pondName.y, value: 0 },
});
// the x and the value of the strip's number follow the strip's fill (see the links); its y is set here
const sharePose = (g: Geo): Loose => ({ share: { ...g.share }, numX: { y: g.shareNoY } });
const calcPose = (item: string, at: Spot, value = 0): Loose => ({ [item]: { x: at.x, y: at.y, value } });

const chartPose = (g: Geo, c: Frame): Loose => ({
  rxAxis: { x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y0 },
  ryAxis: { x0: c.x0, y0: c.y0, x1: c.x0, y1: c.y1 },
  lblYear: { x: c.x1 + g.yearGap, y: c.y0 - TICK_DROP, value: 0 },
  ry1: { x: c.x0 - TICK_SIDE, y: c.y1, value: 1 },
});
// the titles of the two vertical axes
const shareTitle = (g: Geo, c: Frame): Loose => ({ lblShare: { x: c.x0, y: c.y1 + g.titleRise, value: 0 } });
const nextTitle = (g: Geo, m: Frame): Loose => ({ lblNext: { x: m.x0, y: m.y1 + g.titleRise, value: 0 } });
const ticksOf = (c: Frame, years: number) => [0, years / 2, years].map((v) => ({ x: lerp(c.x0, c.x1, v / years), y: c.y0 - TICK_DROP, value: v }));
const ticksA = (c: Frame): Loose => {
  const [t0, t1, t2] = ticksOf(c, YEARS_A);
  return { ta0: t0, ta1: t1, ta2: t2 };
};
const ticksB = (c: Frame): Loose => {
  const [t0, t1, t2] = ticksOf(c, YEARS_B);
  return { tb0: t0, tb1: t1, tb2: t2 };
};
const LIMIT = 1 - 1 / CALM;
const limitPose = (c: Frame, alpha: number): Loose => {
  const y = by(c, LIMIT);
  return {
    levelA: { x0: c.x0, y0: y, x1: c.x1, y1: y, alpha },
    noLevelA: { x: c.x1 + NUMBER_GAP, y, value: LIMIT, alpha },
  };
};
const chainPose = (g: Geo, count: number, c: Frame = g.chart): Loose => ({
  ...chartPose(g, c),
  ...shareTitle(g, c),
  ...ticksA(c),
  chain: { count, ...c },
  ...limitPose(c, count >= LIMIT_FROM ? 1 : 0),
});

const mapPose = (g: Geo): Loose => {
  const m = g.map;
  return {
    mxAxis: { x0: m.x0, y0: m.y0, x1: m.x1, y1: m.y0 },
    myAxis: { x0: m.x0, y0: m.y0, x1: m.x0, y1: m.y1 },
    mx0: { x: m.x0, y: m.y0 - TICK_DROP, value: 0 },
    mx1: { x: m.x1, y: m.y0 - TICK_DROP, value: 1 },
    my1: { x: m.x0 - TICK_SIDE, y: m.y1, value: 1 },
    lblThis: { x: bx(m, CENTRE), y: m.y0 - g.nameDrop, value: 0 },
  };
};
const diagLine = (g: Geo) => ({ x0: g.map.x0, y0: g.map.y0, x1: g.map.x1, y1: g.map.y1 });
const diagPose = (g: Geo): Loose => ({
  diag: diagLine(g),
  lblDiag: { x: g.map.x1 + DIAG_GAP, y: g.map.y1, value: 0 },
});

const levelNo = (g: Geo, r: number, slot: number): Entry => {
  const cycle = cycleAt(r);
  // the list keeps the places of the first two numbers when the cycle grows from two values to four
  const v = cycle[cycle.length > 2 ? LIST_ORDER[slot] : slot] ?? 0;
  return { x: g.chart.x1 + NUMBER_GAP, y: by(g.chart, g.listAt[slot]), value: v, alpha: slot < cycle.length && cycle.length <= NUMBERED ? 1 : 0 };
};
// the numbers of a cycle of more than two values stand in a list, from the lowest, as the levels stand too close to be written at their heights
const LIST_ORDER = [1, 2, 3, 0];
const LEVEL_SLOTS = [0, 1, 2, 3] as const;
const [LV0, LV1, LV2, LV3] = LEVEL_SLOTS;
/** the pose of a step that lets the reader choose r: the curve, the staircase, the run and the levels at that r */
const rPose = (g: Geo) => (r: number): Pose<Is> =>
  ({
    curve: { r },
    stairs: { r },
    series: { r },
    levels: { r },
    lblCycle: { x: g.cycle.x, y: g.cycle.y, value: cycleAt(r).length },
    lv0: levelNo(g, r, LV0),
    lv1: levelNo(g, r, LV1),
    lv2: levelNo(g, r, LV2),
    lv3: levelNo(g, r, LV3),
  }) as Pose<Is>;

/** the steps that run the rule from the start: the staircase and the run play together over the same seconds */
const runPose = (g: Geo, r: number): Loose => ({
  ...mapPose(g),
  ...nextTitle(g, g.map),
  ...diagPose(g),
  curve: { r, draw: 1, ...g.map },
  stairs: { r, count: 0, ...g.map },
  ...chartPose(g, g.chart),
  ...shareTitle(g, g.chart),
  ...ticksB(g.chart),
  series: { r, count: 0, ...g.chart },
  levels: { r, ...g.chart },
});
const runCues: Cue<Is>[] = [grow("stairs", BEGIN, SWEEP_OVER, "count", YEARS_B), grow("series", BEGIN, SWEEP_OVER, "count", YEARS_B)];

// the rule step: r, x, 1 - x as columns that multiply into a fourth column, the next share
const NEXT_X = logistic(CALM)(START);
const COL_KEYS = ["colR", "colX", "colY", "colP"];
const NO_KEYS = ["noR", "noX", "noY", "noP"];
const CAP_KEYS = ["capR", "capX", "capY", "capP"];
const SIGN_KEYS = ["signA", "signB", "signC"];
const COL_VALUES = [CALM, START, 1 - START, NEXT_X];
const colsPose = (g: Geo): Loose => {
  const out: Loose = {};
  COL_VALUES.forEach((value, i) => {
    out[COL_KEYS[i]] = { x: g.colX[i], base: g.colBase, height: 0, width: COL_W };
    out[NO_KEYS[i]] = { x: g.colX[i], y: g.colBase + value * g.colRise + NUMBER_RISE, value, alpha: 0 };
    out[CAP_KEYS[i]] = { x: g.colX[i], y: g.capY, value: 0, alpha: 0 };
  });
  out.lblEmpty = { x: g.emptyName.x, y: g.emptyName.y, value: 0 };
  SIGNS.forEach((text, i) => {
    out[SIGN_KEYS[i]] = { x: lerp(g.colX[i], g.colX[i + 1], MID), y: g.colBase + SIGN_RISE, text, alpha: 0 };
  });
  return out;
};
const colCues = (g: Geo): Cue<Is>[] => COL_KEYS.flatMap((key, i): Cue<Is>[] => [
  grow(key as Names, BEGIN + i * ROW_GAP, ROW_OVER, "height", COL_VALUES[i] * g.colRise),
  appear(NO_KEYS[i] as Names, BEGIN + i * ROW_GAP + ROW_OVER),
  appear(CAP_KEYS[i] as Names, BEGIN + i * ROW_GAP + ROW_OVER),
  ...(i > 0 ? [appear(SIGN_KEYS[i - 1] as Names, BEGIN + i * ROW_GAP)] : []),
]);
const FILL_AT = BEGIN + COL_KEYS.length * ROW_GAP;
const APART_AT = BEGIN + (SWEEP_OVER * (APART_YEAR + APART_YEAR_GUARD)) / YEARS_B;

// the tapes of years: the counts of the pond (A), and the numbers the rule gives (B), each year with its bar, its count and its year
const keysOf = (side: "A" | "B") => ({
  bars: SLOTS.map((k) => `bar${side}${k}`),
  counts: SLOTS.map((k) => `tape${side}${k}`),
  years: SLOTS.map((k) => `yr${side}${k}`),
  title: `title${side}`,
  yearLbl: `yearLbl${side}`,
});
const TAPE_KEYS = { A: keysOf("A"), B: keysOf("B") };
const tapePose = (t: Tape, side: "A" | "B", run: Float64Array, fixedAlpha: number, yearAlpha: number): Loose => {
  const keys = TAPE_KEYS[side];
  const out: Loose = {
    [keys.title]: { x: t.labelX, y: t.titleY, value: 0, alpha: fixedAlpha },
    [keys.yearLbl]: { x: t.labelX, y: t.yearY, value: 0, alpha: fixedAlpha },
  };
  SLOTS.forEach((k) => {
    const x = t.x0 + t.step * k;
    out[keys.bars[k]] = { x, base: t.base, height: run[k] * t.rise, width: t.width, alpha: yearAlpha };
    out[keys.counts[k]] = { x, y: t.base + run[k] * t.rise + COUNT_RISE, value: run[k], alpha: yearAlpha };
    out[keys.years[k]] = { x, y: t.yearY, value: k + 1, alpha: yearAlpha };
  });
  return out;
};
const tapeAPose = (g: Geo, fixedAlpha: number, yearAlpha: number): Loose => tapePose(g.tapeA, "A", MAY_RUN, fixedAlpha, yearAlpha);
const tapeBPose = (g: Geo): Loose => tapePose(g.tapeB, "B", RULE_RUN, 0, 0);
const yearCues = (side: "A" | "B", k: number, at: number): Cue<Is>[] => [
  appear(TAPE_KEYS[side].bars[k] as Names, at),
  appear(TAPE_KEYS[side].counts[k] as Names, at),
  appear(TAPE_KEYS[side].years[k] as Names, at),
];
const mayCues: Cue<Is>[] = SLOTS.flatMap((k): Cue<Is>[] => [...yearCues("A", k, BEGIN + k * YEAR_GAP), grow("field", BEGIN + k * YEAR_GAP, FILL_OVER, "fill", MAY_RUN[k])]);
const natureCues: Cue<Is>[] = [appear("titleB", BEGIN), appear("yearLblB", BEGIN), ...SLOTS.flatMap((k) => yearCues("B", k, BEGIN + k * ROW_GAP))];

const twinPose = (g: Geo): Loose => {
  const apartX = lerp(g.twinChart.x0, g.twinChart.x1, APART_YEAR / YEARS_B);
  return {
    pondA: { fill: START, ...g.twinA },
    pondB: { fill: twinStart, ...g.twinB },
    ...chartPose(g, g.twinChart),
    ...ticksB(g.twinChart),
    series: { r: CHAOS_R, count: 0, ...g.twinChart },
    series2: { r: CHAOS_R, count: 0, ...g.twinChart },
    twinA: { x: g.twinNo.x, y: g.twinNo.y, value: START },
    twinB: { x: g.twinNo.x, y: g.twinNo.y - g.twinNoStep, value: twinStart },
    gapNo: { x: g.twinNo.x, y: g.twinNo.y - 2 * g.twinNoStep, value: TWIN },
    apartLine: { x0: apartX, y0: g.twinChart.y0, x1: apartX, y1: g.twinChart.y1, alpha: 0 },
    lblApart: { x: apartX, y: g.twinChart.y1 + TITLE_RISE, value: 0, alpha: 0 },
  };
};

const MINI_KEYS = ["mini0", "mini1", "mini2", "mini3"];
const NAME_KEYS = ["nameM0", "nameM1", "nameM2", "nameM3"];
const KIND_KEYS = ["kindM0", "kindM1", "kindM2", "kindM3"];
const nextPose = (g: Geo): Loose => {
  const out: Loose = { answer: { x: g.answer.x, y: g.answer.y, value: 0 } };
  RS.forEach((r, slot) => {
    const m = g.minis[slot];
    out[MINI_KEYS[slot]] = { draw: 1, ...m };
    out[NAME_KEYS[slot]] = { x: bx(m, CENTRE), y: g.miniName[slot], value: r };
    out[KIND_KEYS[slot]] = { x: bx(m, CENTRE), y: g.miniKind[slot], value: 0 };
  });
  return out;
};

const yearPose = (g: Geo) => (n: number): Pose<Is> => {
  const x = CHAIN[Math.round(n)];
  return {
    field: { fill: x },
    chain: { count: n },
    calcLine: { value: n },
    ...limitPose(g.repeatChart, n >= LIMIT_FROM ? 1 : 0),
  } as Pose<Is>;
};

const humpPose = (g: Geo): Loose => ({
  ...mapPose(g),
  ...nextTitle(g, g.map),
  ...chainPose(g, MOST_PRESSES),
  curve: { r: CALM, draw: 0, ...g.map },
  dotSmall: { x: bx(g.map, SMALL_AT), y: by(g.map, logistic(CALM)(SMALL_AT)), size: HANDLE, alpha: 0 },
  dotBig: { x: bx(g.map, BIG_AT), y: by(g.map, logistic(CALM)(BIG_AT)), size: HANDLE, alpha: 0 },
  lblSmall: { x: bx(g.map, SMALL_LABEL[0]), y: by(g.map, SMALL_LABEL[1]), value: 0, alpha: 0 },
  lblBig: { x: bx(g.map, BIG_LABEL[0]), y: by(g.map, BIG_LABEL[1]), value: 0, alpha: 0 },
});

const mirrorPose = (g: Geo): Loose => {
  const nextX = bx(g.map, NEXT_X);
  return {
    ...mapPose(g),
    ...nextTitle(g, g.map),
    ...diagPose(g),
    ...chainPose(g, MOST_PRESSES),
    curve: { r: CALM, draw: 1, ...g.map },
    diag: { ...diagLine(g), draw: 0 },
    stairs: { r: CALM, count: 0, ...g.map },
    dropLine: { x0: nextX, y0: by(g.map, NEXT_X), x1: nextX, y1: g.map.y0, draw: 0 },
    dropNo: { x: nextX, y: g.map.y0 - TICK_DROP, value: NEXT_X, alpha: 0 },
  };
};

export const scene = defineScene({
  items,
  narrow: { w: 100, h: 100 },
  wide: { w: 130, h: 75 },
  steps: [
    {
      id: "may",
      ...both((g) => ({ ...pondPose(g, 0), ...tapeAPose(g, 1, 0) })),
      cues: mayCues,
    },
    {
      id: "fish",
      ...island((g) => ({ ...pondPose(g, START), ...sharePose(g), ...calcPose("calcFish", g.calcFish) }), undefined, POND_KEYS),
    },
    {
      id: "rule",
      ...island(
        (g) => ({ ...pondPose(g, START), ...calcPose("calcRule", g.calcRule), ...colsPose(g) }),
        (g) => [...colCues(g), grow("field", FILL_AT, FILL_OVER, "fill", NEXT_X)],
        POND_KEYS,
      ),
    },
    {
      id: "repeat",
      ...island((g) => ({ ...pondPose(g, START), ...calcPose("calcLine", g.calcRepeat), ...chainPose(g, 0, g.repeatChart) }), undefined, [...POND_KEYS, "levelA", "noLevelA"]),
      acts: ["year"],
    },
    {
      id: "hump",
      ...island(humpPose, () => [grow("curve", BEGIN, DRAW_OVER), appear("dotSmall", CASES_AT), appear("dotBig", CASES_AT), appear("lblSmall", CASES_AT), appear("lblBig", CASES_AT)]),
    },
    {
      id: "mirror",
      ...both(mirrorPose),
      cues: [
        grow("diag", BEGIN, DRAW_OVER),
        grow("stairs", BEGIN + DRAW_OVER, ONE_RUNG, "count", 1),
        grow("dropLine", BEGIN + DRAW_OVER + ONE_RUNG, POP),
        appear("dropNo", BEGIN + DRAW_OVER + ONE_RUNG),
        grow("stairs", BEGIN + DRAW_OVER + ONE_RUNG + HOLD, WIND_OVER, "count", WIND_RUNGS),
      ],
    },
    { id: "two", ...both((g) => runPose(g, TWO_R)), cues: runCues, acts: ["rTwo"] },
    { id: "four", ...both((g) => runPose(g, FOUR_R)), cues: runCues, acts: ["rFour"] },
    { id: "chaos", ...both((g) => runPose(g, CHAOS_R)), cues: runCues, acts: ["rChaos"] },
    {
      id: "nature",
      ...island((g) => ({ ...tapeAPose(g, 1, 1), ...tapeBPose(g) }), () => natureCues),
    },
    {
      id: "twin",
      ...island(twinPose, () => [grow("series", BEGIN, SWEEP_OVER, "count", YEARS_B), appear("apartLine", APART_AT), appear("lblApart", APART_AT)], TWIN_ACT_KEYS),
      acts: ["twin"],
    },
    { id: "next", ...island(nextPose) },
  ],
  acts: {
    year: { start: MOST_PRESSES, pose: yearPose(WIDE), narrow: yearPose(NARROW) },
    rTwo: { start: TWO_R, pose: rPose(WIDE), narrow: rPose(NARROW) },
    rFour: { start: FOUR_R, pose: rPose(WIDE), narrow: rPose(NARROW) },
    rChaos: { start: CHAOS_R, pose: rPose(WIDE), narrow: rPose(NARROW) },
    twin: {
      start: 1,
      pose: (v: number) => ({ series2: { alpha: v }, twinB: { alpha: v }, gapNo: { alpha: v } }),
    },
  },
  links: [
    { item: "share", prop: "fill", of: (read) => read.value("field", "fill") },
    {
      item: "numX",
      prop: "x",
      of: (read) => Math.max(read.value("share", "x0") + NUM_HALF, Math.min(read.value("share", "x1") - NUM_HALF, lerp(read.value("share", "x0"), read.value("share", "x1"), read.value("field", "fill") / 2))),
    },
    { item: "numX", prop: "value", of: (read) => read.value("field", "fill") },
    { item: "series2", prop: "count", of: (read) => read.value("series", "count") },
    { item: "pondA", prop: "fill", of: (read) => TWIN_A[Math.floor(read.value("series", "count"))] },
    { item: "pondB", prop: "fill", of: (read) => TWIN_B[Math.floor(read.value("series", "count"))] },
    { item: "twinA", prop: "value", of: (read) => TWIN_A[Math.floor(read.value("series", "count"))] },
    { item: "twinB", prop: "value", of: (read) => TWIN_B[Math.floor(read.value("series", "count"))] },
    { item: "gapNo", prop: "value", of: (read) => Math.abs(TWIN_A[Math.floor(read.value("series", "count"))] - TWIN_B[Math.floor(read.value("series", "count"))]) },
  ],
});
