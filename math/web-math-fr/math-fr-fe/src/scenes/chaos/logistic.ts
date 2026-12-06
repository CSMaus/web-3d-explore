import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { clamp01, lerp, sDot, sLine, withAlpha } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { lerpPoint } from "@/scenes/stage/geometry";
import type { Point } from "@/scenes/stage/geometry";
import { barOf, dotOf, frameOf, labelOf, numberOf, segmentOf } from "@/scenes/stage/items";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { Ctx, Cue, CustomItem } from "@/scenes/stage/types";
import { SEED, cobweb, logistic, orbit, period } from "@/systems/maps";

// the rule of the page: the next share is r times x times 1 - x. the settings the reader can choose, and the page's start
export const RS = [2.8, 3.2, 3.5, 3.7];
const [CALM, TWO_R, FOUR_R, CHAOS_R] = RS;
const START = 0.2;
const TWIN = 1e-6;
const APART = 0.05;
const RABBITS = 1000;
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
const LAST_LEVEL = 3;
const PLACES = 3;
const DIGITS = 6;

// the step of each setting a reader may change, and the act that holds its r
export const R_ACTS: Record<number, string> = { 5: "rTwo", 6: "rFour", 7: "rChaos" };

// the field of places: columns and rows of places, filled from the bottom
const COLS = 10;
const CENTRE = 0.5;
const FX0 = 8;
const FX1 = 40;
const FY0 = 20;
const FY1 = 50;
const FH = FY1 - FY0;
const BAR_X0 = 42;
const BAR_X1 = 45;
const BAR_W = 3;
const LABEL_X = 47;
const PLACE_SIZE = 2.2;
const EMPTY_ALPHA = 0.3;
const PLACES_Y = 12.5;
const CALC_X = 4;
const CALC_Y = 3;

// the rows of the rule step stand above the field: bars as long as the number times ROW_K, each with its number at its end
const ROW_Y = [72, 65.5, 59, 52.5];
const ROW_X0 = 8;
const ROW_K = 5;
const NUMBER_GAP = 2;
const ROW_W = 5;

// the map chart on the left: next year's share against this year's. what stands above it is kept clear for the small charts of the last step
const MX0 = 8;
const MX1 = 42;
const MY0 = 20;
const MY1 = 54;
const TICK_DROP = 4;
const TICK_SIDE = 2;
const THIS_Y = 9.5;
const NEXT_Y = 57;
const CURVE_N = 40;

// the chart of the years on the right, with its two scales of years
const RX0 = 62;
const RX1 = 86;
const RY0 = 20;
const RY1 = 54;
const YEAR_Y = 9.5;
const SHARE_Y = 59;
const CYCLE_Y = 68.5;
const LEVEL_X = RX1 + NUMBER_GAP;

// the twin step keeps its two numbers along the foot of the picture
const TWIN_X = [4, 40, 78];
const TWIN_Y = 3.5;

// the row of small charts of the last step; their names stand in the band above everything else
const MINI_X = [2, 26, 50, 74];
const MINI_W = 22;
const MINI_Y0 = 24;
const MINI_Y1 = 50;
const MINI_YEARS = 16;
const MINI_CENTRE = MINI_W / 2;
const MINI_NAME_Y = 71;
const MINI_KIND_Y = 62;
// the numbers of a cycle of more than two values stand in a list, from the lowest, as the levels stand too close to be written at their heights
const LIST_Y = [38, 46, 54, 30];
const LIST_ORDER = [1, 2, 3, 0];
// the two small-field cases of the hump step
const SMALL_AT = 0.1;
const BIG_AT = 0.95;
const HANDLE = 4.5;
const SMALL_LABEL = [13.5, 24.5];
const BIG_LABEL = [41, 47];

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

const trim = (v: number) => String(Number(v.toFixed(PLACES)));
const fixed = (v: number) => v.toFixed(PLACES);
const long = (v: number) => v.toFixed(DIGITS);
const asR = (v: number) => `r = ${trim(v)}`;
const asX = (v: number) => `x = ${trim(v)}`;
const asFree = (v: number) => `1 − x = ${trim(v)}`;
const asNext = (v: number) => `= ${trim(v)}`;

const mx = (v: number) => lerp(MX0, MX1, v);
const my = (v: number) => lerp(MY0, MY1, v);
const rx = (k: number, years: number) => lerp(RX0, RX1, k / years);
const ry = (v: number) => lerp(RY0, RY1, v);
const fy = (v: number) => lerp(FY0, FY1, v);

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
/** the first year at which the second share stands further than the page's gap from the first */
export function apartAt(): number {
  const a = seriesOf(CHAOS_R, START);
  const b = seriesOf(CHAOS_R, twinStart);
  for (let k = 0; k <= YEARS_B; k += 1) if (Math.abs(a[k] - b[k]) > APART) return k;
  return YEARS_B;
}
const APART_YEAR = apartAt();

/** the first part of a line through points: `n` segments, the last one part way */
function headOf(pts: Point[], n: number): Point[] {
  const whole = Math.min(pts.length - 1, Math.max(0, Math.floor(n)));
  const out = pts.slice(0, whole + 1);
  if (whole < pts.length - 1) out.push(lerpPoint(pts[whole], pts[whole + 1], clamp01(n - whole)));
  return out;
}

const curvePts = (r: number, draw: number): Point[] => {
  const m = logistic(r);
  const n = Math.max(1, Math.round(CURVE_N * clamp01(draw)));
  return Array.from({ length: n + 1 }, (_, i): Point => {
    const x = (i / n) * clamp01(draw);
    return [mx(x), my(m(x))];
  });
};
const stairPts = (r: number): Point[] => {
  const rungs = cobweb(logistic(r), START, YEARS_B);
  return [[mx(rungs[0].x0), my(rungs[0].y0)] as Point, ...rungs.map((g): Point => [mx(g.x1), my(g.y1)])];
};
const runPts = (values: Float64Array, years: number): Point[] => Array.from(values, (v, k): Point => [rx(k, years), ry(v)]);

type Pair = Record<"r" | "count", number>;

const fieldItem: CustomItem<"fill"> = {
  kind: "custom",
  props: ["fill"],
  draw: ({ pen, st }: Ctx, p: Record<"fill", number>) => {
    const cw = (FX1 - FX0) / COLS;
    const ch = (FY1 - FY0) / COLS;
    for (let j = 0; j < COLS * COLS; j += 1) {
      const filled = clamp01(p.fill * COLS * COLS - j);
      const x = FX0 + cw * ((j % COLS) + CENTRE);
      const y = FY0 + ch * (Math.floor(j / COLS) + CENTRE);
      withAlpha(pen, EMPTY_ALPHA + (1 - EMPTY_ALPHA) * filled, () => sDot(pen, st, x, y, PLACE_SIZE, filled > 0 ? SKY : MUTED));
    }
  },
  // no marks: the field is the backdrop of the map's labels as it fades into the map; its own labels stand outside it
  marks: () => [],
};

const curveItem: CustomItem<"r" | "draw"> = {
  kind: "custom",
  props: ["r", "draw"],
  draw: ({ pen, st }: Ctx, p: Record<"r" | "draw", number>) => sLine(pen, st, curvePts(p.r, p.draw), ONE, CURVE_W),
  marks: ({ st }: Ctx, p: Record<"r" | "draw", number>) => [{ pts: curvePts(p.r, p.draw), r: half(st, CURVE_W) }],
};

const stairsItem: CustomItem<"r" | "count"> = {
  kind: "custom",
  props: ["r", "count"],
  draw: ({ pen, st }: Ctx, p: Pair) => sLine(pen, st, headOf(stairPts(p.r), p.count * 2), TWO, RUNG_W),
  marks: ({ st }: Ctx, p: Pair): Mark[] => [{ pts: headOf(stairPts(p.r), p.count * 2), r: half(st, RUNG_W) }],
};

/** a run of years on a chart: the line to the point reached, and a dot at every whole year reached */
const runDraw = (pts: Point[], count: number, colour: string, { pen, st }: Ctx) => {
  sLine(pen, st, headOf(pts, count), colour, LINE_W);
  pts.forEach(([x, y], k) => {
    const shown = clamp01(count - k + 1);
    if (shown > 0) withAlpha(pen, shown, () => sDot(pen, st, x, y, SMALL_DOT, colour));
  });
};

const chainItem: CustomItem<"count"> = {
  kind: "custom",
  props: ["count"],
  draw: (ctx: Ctx, p: Record<"count", number>) => runDraw(runPts(CHAIN, YEARS_A), p.count, SKY, ctx),
  marks: ({ st }: Ctx, p: Record<"count", number>): Mark[] => [{ pts: headOf(runPts(CHAIN, YEARS_A), p.count), r: half(st, LINE_W) }],
};

const runItem = (x0: number, colour: () => string): CustomItem<"r" | "count"> => ({
  kind: "custom",
  props: ["r", "count"],
  draw: (ctx: Ctx, p: Pair) => runDraw(runPts(seriesOf(p.r, x0), YEARS_B), p.count, colour(), ctx),
  marks: ({ st }: Ctx, p: Pair): Mark[] => [{ pts: headOf(runPts(seriesOf(p.r, x0), YEARS_B), p.count), r: half(st, LINE_W) }],
});

const levelsItem: CustomItem<"r"> = {
  kind: "custom",
  props: ["r"],
  draw: ({ pen, st }: Ctx, p: Record<"r", number>) => {
    pen.ctx.setLineDash(DASH);
    for (const v of cycleAt(p.r)) sLine(pen, st, [[RX0, ry(v)], [RX1, ry(v)]], ONE, LEVEL_W);
    pen.ctx.setLineDash([]);
  },
  marks: ({ st }: Ctx, p: Record<"r", number>): Mark[] => cycleAt(p.r).map((v) => ({ pts: [[RX0, ry(v)], [RX1, ry(v)]] as Point[], r: half(st, THIN) })),
};

/** a small chart of the last step: the share over the first years at one setting, in its axes */
const miniItem = (slot: number, r: number): CustomItem<"draw"> => {
  const x0 = MINI_X[slot];
  const pts = Array.from(seriesOf(r, START, MINI_YEARS + 1), (v, k): Point => [lerp(x0, x0 + MINI_W, k / MINI_YEARS), lerp(MINI_Y0, MINI_Y1, v)]);
  return {
    kind: "custom",
    props: ["draw"],
    draw: ({ pen, st }: Ctx, p: Record<"draw", number>) => {
      sLine(pen, st, [[x0, MINI_Y0], [x0 + MINI_W, MINI_Y0]], MUTED, THIN);
      sLine(pen, st, [[x0, MINI_Y0], [x0, MINI_Y1]], MUTED, THIN);
      sLine(pen, st, headOf(pts, p.draw * MINI_YEARS), SKY, LINE_W);
      pts.forEach(([x, y]) => sDot(pen, st, x, y, SMALL_DOT, SKY));
    },
    marks: () => [{ box: { x0, y0: MINI_Y0, x1: x0 + MINI_W, y1: MINI_Y1 } }],
  };
};

const items = {
  field: fieldItem,
  shareFrame: frameOf(() => MUTED, THIN),
  shareBar: barOf(() => SKY),
  lblX: labelOf(() => SKY, "left"),
  lblFree: labelOf(() => MUTED, "left"),
  lblPlaces: labelOf(() => MUTED, "center"),
  calcLine: labelOf(() => INK, "left"),

  rowR: segmentOf(() => ONE, ROW_W),
  rowX: segmentOf(() => SKY, ROW_W),
  rowY: segmentOf(() => MUTED, ROW_W),
  rowP: segmentOf(() => TWO, ROW_W),
  noR: numberOf(() => ONE, "left", asR),
  noX: numberOf(() => SKY, "left", asX),
  noY: numberOf(() => MUTED, "left", asFree),
  noP: numberOf(() => TWO, "left", asNext),

  rxAxis: segmentOf(() => MUTED, THIN),
  ryAxis: segmentOf(() => MUTED, THIN),
  lblYear: labelOf(() => MUTED, "right"),
  lblShare: labelOf(() => MUTED, "left"),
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
  series: runItem(START, () => SKY),
  series2: runItem(twinStart, () => TWO),
  levels: levelsItem,
  lv0: numberOf(() => ONE, "left", fixed),
  lv1: numberOf(() => ONE, "left", fixed),
  lv2: numberOf(() => ONE, "left", fixed),
  lv3: numberOf(() => ONE, "left", fixed),
  lblCycle: labelOf(() => INK, "right"),

  mxAxis: segmentOf(() => MUTED, THIN),
  myAxis: segmentOf(() => MUTED, THIN),
  mx0: numberOf(() => MUTED, "center", trim),
  mx1: numberOf(() => MUTED, "center", trim),
  my1: numberOf(() => MUTED, "right", trim),
  lblThis: labelOf(() => MUTED, "center"),
  lblNext: labelOf(() => MUTED, "left"),
  curve: curveItem,
  diag: segmentOf(() => MUTED, THIN),
  dotSmall: dotOf(() => SKY),
  dotBig: dotOf(() => SKY),
  lblSmall: labelOf(() => SKY, "left"),
  lblBig: labelOf(() => SKY, "right"),
  stairs: stairsItem,
  dropLine: segmentOf(() => MUTED, THIN),
  dropNo: numberOf(() => INK, "center", fixed),

  twinA: numberOf(() => SKY, "left", (v: number) => L("First: {{v}}", { v: long(v) })),
  twinB: numberOf(() => TWO, "left", (v: number) => L("Second: {{v}}", { v: long(v) })),
  sharedNo: numberOf(() => INK, "left", (v: number) => L("Shared: {{n}}", { n: Math.round(v) })),
  apartLine: segmentOf(() => MUTED, THIN),

  mini0: miniItem(0, CALM),
  mini1: miniItem(1, TWO_R),
  mini2: miniItem(2, FOUR_R),
  mini3: miniItem(3, CHAOS_R),
  nameM0: labelOf(() => INK, "center"),
  nameM1: labelOf(() => INK, "center"),
  nameM2: labelOf(() => INK, "center"),
  nameM3: labelOf(() => INK, "center"),
  kindM0: labelOf(() => MUTED, "center"),
  kindM1: labelOf(() => MUTED, "center"),
  kindM2: labelOf(() => MUTED, "center"),
  kindM3: labelOf(() => MUTED, "center"),
};
type Is = typeof items;

const appear = (item: keyof Is & string, at: number, over = POP): Cue<Is> => ({ at, item, prop: "alpha", to: 1, over }) as Cue<Is>;
const grow = (item: keyof Is & string, at: number, over: number, prop = "draw", to = 1): Cue<Is> => ({ at, item, prop, to, over }) as Cue<Is>;

// poses shared by steps
const fieldPose = (fill: number) => ({
  field: { fill },
  shareFrame: { x0: BAR_X0, y0: FY0, x1: BAR_X1, y1: FY1 },
  shareBar: { x: (BAR_X0 + BAR_X1) / 2, base: FY0, width: BAR_W },
  lblX: { x: LABEL_X, text: "x" },
});
const freePose = { lblFree: { x: LABEL_X, text: "1 − x" } };
const calcPose = (text: string) => ({ calcLine: { x: CALC_X, y: CALC_Y, text } });
const ruleText = (x: number) => `${trim(CALM)} × ${trim(x)} × ${trim(1 - x)} = ${trim(logistic(CALM)(x))}`;

const chartPose = {
  rxAxis: { x0: RX0, y0: RY0, x1: RX1, y1: RY0 },
  ryAxis: { x0: RX0, y0: RY0, x1: RX0, y1: RY1 },
  lblYear: { x: RX1, y: YEAR_Y, text: L("Year") },
  ry1: { x: RX0 - TICK_SIDE, y: RY1, value: 1 },
};
// the titles of the two vertical axes stand only where the band above them is free of the small charts' names
const shareTitle = { lblShare: { x: RX0, y: SHARE_Y, text: L("Share") } };
const nextTitle = { lblNext: { x: MX0, y: NEXT_Y, text: L("Next year") } };
const ticksA = {
  ta0: { x: rx(0, YEARS_A), y: RY0 - TICK_DROP, value: 0 },
  ta1: { x: rx(YEARS_A / 2, YEARS_A), y: RY0 - TICK_DROP, value: YEARS_A / 2 },
  ta2: { x: rx(YEARS_A, YEARS_A), y: RY0 - TICK_DROP, value: YEARS_A },
};
const ticksB = {
  tb0: { x: rx(0, YEARS_B), y: RY0 - TICK_DROP, value: 0 },
  tb1: { x: rx(YEARS_B / 2, YEARS_B), y: RY0 - TICK_DROP, value: YEARS_B / 2 },
  tb2: { x: rx(YEARS_B, YEARS_B), y: RY0 - TICK_DROP, value: YEARS_B },
};
const LIMIT = 1 - 1 / CALM;
const limitPose = (alpha: number) => ({
  levelA: { x0: RX0, y0: ry(LIMIT), x1: RX1, y1: ry(LIMIT), alpha },
  noLevelA: { x: LEVEL_X, y: ry(LIMIT), value: LIMIT, alpha },
});
const chainPose = (count: number) => ({ ...chartPose, ...shareTitle, ...ticksA, chain: { count }, ...limitPose(count >= LIMIT_FROM ? 1 : 0) });

const mapPose = {
  mxAxis: { x0: MX0, y0: MY0, x1: MX1, y1: MY0 },
  myAxis: { x0: MX0, y0: MY0, x1: MX0, y1: MY1 },
  mx0: { x: MX0, y: MY0 - TICK_DROP, value: 0 },
  mx1: { x: MX1, y: MY0 - TICK_DROP, value: 1 },
  my1: { x: MX0 - TICK_SIDE, y: MY1, value: 1 },
  lblThis: { x: (MX0 + MX1) / 2, y: THIS_Y, text: L("This year") },
};
const diagPose = { diag: { x0: mx(0), y0: my(0), x1: mx(1), y1: my(1) } };

const cycleLabel = (n: number) => (n === 1 ? L("1 value") : n === 2 ? L("2 values") : n > 2 ? L("4 values") : L("No repeat"));
const levelNo = (r: number, i: number) => {
  const cycle = cycleAt(r);
  // the list keeps the places of the first two numbers when the cycle grows from two values to four
  const v = cycle[cycle.length > 2 ? LIST_ORDER[i] : i] ?? 0;
  return { x: LEVEL_X, y: LIST_Y[i], value: v, alpha: i < cycle.length && cycle.length <= NUMBERED ? 1 : 0 };
};
/** the pose of a step that lets the reader choose r: the curve, the staircase, the run and the levels at that r */
const rPose = (r: number) => ({
  curve: { r },
  stairs: { r },
  series: { r },
  levels: { r },
  lblCycle: { x: RX1, y: CYCLE_Y, text: cycleLabel(cycleAt(r).length) },
  lv0: levelNo(r, 0),
  lv1: levelNo(r, 1),
  lv2: levelNo(r, 2),
  lv3: levelNo(r, LAST_LEVEL),
});

/** the steps that run the rule from the start: the staircase and the run play together over the same seconds */
const runPose = (r: number) => ({
  ...mapPose,
  ...nextTitle,
  ...diagPose,
  curve: { r, draw: 1 },
  stairs: { r, count: 0 },
  ...chartPose,
  ...shareTitle,
  ...ticksB,
  series: { r, count: 0 },
  levels: { r },
});
const runCues: Cue<Is>[] = [grow("stairs", BEGIN, SWEEP_OVER, "count", YEARS_B), grow("series", BEGIN, SWEEP_OVER, "count", YEARS_B)];

const nameOfMini = (slot: number) => ({ x: MINI_X[slot] + MINI_CENTRE, y: MINI_NAME_Y, text: L("r = {{r}}", { r: RS[slot].toFixed(1) }) });
const KINDS = [L("1 value"), L("2 values"), L("4 values"), L("Chaos")];
const kindOfMini = (slot: number) => ({ x: MINI_X[slot] + MINI_CENTRE, y: MINI_KIND_Y, text: KINDS[slot] });
/** the digits after the point that two shares have in common, from the left */
const sharedDigits = (a: number, b: number) => {
  const [p, q] = [long(a), long(b)];
  let n = 2;
  while (n < p.length && p[n] === q[n]) n += 1;
  return n - 2;
};
const chainList = Array.from(CHAIN.subarray(1, LIMIT_FROM + 1), trim).join(" ");
const settledText = `${chainList} → ${fixed(1 - 1 / CALM)}`;

const NEXT_X = logistic(CALM)(START);
const rowOf = (i: number, value: number) => ({ x0: ROW_X0, y0: ROW_Y[i], x1: ROW_X0 + value * ROW_K, y1: ROW_Y[i], draw: 0 });
const noOf = (i: number, value: number) => ({ x: ROW_X0 + value * ROW_K + NUMBER_GAP, y: ROW_Y[i], value, alpha: 0 });
const rowCues: Cue<Is>[] = [
  grow("rowR", BEGIN, ROW_OVER),
  appear("noR", BEGIN),
  grow("rowX", BEGIN + ROW_GAP, ROW_OVER),
  appear("noX", BEGIN + ROW_GAP),
  grow("rowY", BEGIN + 2 * ROW_GAP, ROW_OVER),
  appear("noY", BEGIN + 2 * ROW_GAP),
  grow("rowP", BEGIN + 3 * ROW_GAP, ROW_OVER),
  appear("noP", BEGIN + 3 * ROW_GAP),
];
const FILL_AT = BEGIN + ROW_Y.length * ROW_GAP;
const APART_AT = BEGIN + (SWEEP_OVER * (APART_YEAR + APART_YEAR_GUARD)) / YEARS_B;

export const scene = defineScene({
  items,
  steps: [
    {
      id: "rabbits",
      pose: {
        ...fieldPose(START),
        lblPlaces: { x: (FX0 + FX1) / 2, y: PLACES_Y, text: L("Room for 1000") },
        ...calcPose(`${trim(RABBITS * START)} ÷ ${RABBITS} = ${trim(START)}`),
      },
    },
    {
      id: "rule",
      pose: {
        ...fieldPose(START),
        ...freePose,
        ...calcPose(ruleText(START)),
        rowR: rowOf(0, CALM),
        rowX: rowOf(1, START),
        rowY: rowOf(2, 1 - START),
        rowP: rowOf(3, NEXT_X),
        noR: noOf(0, CALM),
        noX: noOf(1, START),
        noY: noOf(2, 1 - START),
        noP: noOf(3, NEXT_X),
      },
      cues: [...rowCues, grow("field", FILL_AT, FILL_OVER, "fill", NEXT_X)],
    },
    {
      id: "repeat",
      pose: { ...fieldPose(START), ...freePose, ...calcPose(`x = ${trim(START)}`), ...chainPose(0) },
      acts: ["year"],
    },
    {
      id: "hump",
      pose: {
        ...mapPose,
        ...nextTitle,
        ...chainPose(MOST_PRESSES),
        curve: { r: CALM, draw: 0 },
        dotSmall: { x: mx(SMALL_AT), y: my(logistic(CALM)(SMALL_AT)), size: HANDLE, alpha: 0 },
        dotBig: { x: mx(BIG_AT), y: my(logistic(CALM)(BIG_AT)), size: HANDLE, alpha: 0 },
        lblSmall: { x: SMALL_LABEL[0], y: SMALL_LABEL[1], text: L("Grows"), alpha: 0 },
        lblBig: { x: BIG_LABEL[0], y: BIG_LABEL[1], text: L("Falls"), alpha: 0 },
      },
      cues: [grow("curve", BEGIN, DRAW_OVER), appear("dotSmall", CASES_AT), appear("dotBig", CASES_AT), appear("lblSmall", CASES_AT), appear("lblBig", CASES_AT)],
    },
    {
      id: "mirror",
      pose: {
        ...mapPose,
        ...nextTitle,
        ...diagPose,
        ...chainPose(MOST_PRESSES),
        curve: { r: CALM, draw: 1 },
        diag: { ...diagPose.diag, draw: 0 },
        stairs: { r: CALM, count: 0 },
        dropLine: { x0: mx(NEXT_X), y0: my(NEXT_X), x1: mx(NEXT_X), y1: my(0), draw: 0 },
        dropNo: { x: mx(NEXT_X), y: MY0 - TICK_DROP, value: NEXT_X, alpha: 0 },
      },
      cues: [
        grow("diag", BEGIN, DRAW_OVER),
        grow("stairs", BEGIN + DRAW_OVER, ONE_RUNG, "count", 1),
        grow("dropLine", BEGIN + DRAW_OVER + ONE_RUNG, POP),
        appear("dropNo", BEGIN + DRAW_OVER + ONE_RUNG),
        grow("stairs", BEGIN + DRAW_OVER + ONE_RUNG + HOLD, WIND_OVER, "count", WIND_RUNGS),
      ],
    },
    { id: "two", pose: runPose(TWO_R), cues: runCues, acts: ["rTwo"] },
    { id: "four", pose: runPose(FOUR_R), cues: runCues, acts: ["rFour"] },
    { id: "chaos", pose: runPose(CHAOS_R), cues: runCues, acts: ["rChaos"] },
    {
      id: "twin",
      pose: {
        ...mapPose,
        ...diagPose,
        curve: { r: CHAOS_R, draw: 1 },
        stairs: { r: CHAOS_R, count: YEARS_B },
        ...chartPose,
        ...ticksB,
        series: { r: CHAOS_R, count: 0 },
        series2: { r: CHAOS_R, count: 0 },
        twinA: { x: TWIN_X[0], y: TWIN_Y, value: START },
        twinB: { x: TWIN_X[1], y: TWIN_Y, value: twinStart },
        sharedNo: { x: TWIN_X[2], y: TWIN_Y, value: 0 },
        apartLine: { x0: rx(APART_YEAR, YEARS_B), y0: RY0, x1: rx(APART_YEAR, YEARS_B), y1: RY1, alpha: 0 },
      },
      cues: [grow("series", BEGIN, SWEEP_OVER, "count", YEARS_B), appear("apartLine", APART_AT)],
      acts: ["twin"],
    },
    {
      id: "next",
      pose: {
        mini0: { draw: 1 },
        mini1: { draw: 1 },
        mini2: { draw: 1 },
        mini3: { draw: 1 },
        nameM0: nameOfMini(0),
        nameM1: nameOfMini(1),
        nameM2: nameOfMini(2),
        nameM3: nameOfMini(3),
        kindM0: kindOfMini(0),
        kindM1: kindOfMini(1),
        kindM2: kindOfMini(2),
        kindM3: kindOfMini(3),
      },
    },
  ],
  acts: {
    year: {
      start: MOST_PRESSES,
      pose: (n: number) => {
        const x = CHAIN[Math.round(n)];
        const before = CHAIN[Math.max(0, Math.round(n) - 1)];
        return {
          field: { fill: x },
          chain: { count: n },
          calcLine: { text: n >= MOST_PRESSES ? settledText : n > 0 ? ruleText(before) : `x = ${trim(START)}` },
          ...limitPose(n >= LIMIT_FROM ? 1 : 0),
        };
      },
    },
    rTwo: { start: TWO_R, pose: rPose },
    rFour: { start: FOUR_R, pose: rPose },
    rChaos: { start: CHAOS_R, pose: rPose },
    twin: {
      start: 1,
      pose: (v: number) => ({ series2: { alpha: v }, twinB: { alpha: v } }),
    },
  },
  links: [
    { item: "shareBar", prop: "height", of: (read) => read.value("field", "fill") * FH },
    { item: "lblX", prop: "y", of: (read) => fy(read.value("field", "fill") / 2) },
    { item: "lblFree", prop: "y", of: (read) => fy((read.value("field", "fill") + 1) / 2) },
    { item: "series2", prop: "count", of: (read) => read.value("series", "count") },
    { item: "twinA", prop: "value", of: (read) => seriesOf(CHAOS_R, START)[Math.floor(read.value("series", "count"))] },
    { item: "twinB", prop: "value", of: (read) => seriesOf(CHAOS_R, twinStart)[Math.floor(read.value("series", "count"))] },
    {
      item: "sharedNo",
      prop: "value",
      of: (read) => sharedDigits(seriesOf(CHAOS_R, START)[Math.floor(read.value("series", "count"))], seriesOf(CHAOS_R, twinStart)[Math.floor(read.value("series", "count"))]),
    },
  ],
});
