import { INK, MUTED, ONE, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { axisNames } from "@/scenes/chaos/rosslerView";
import { lerp, sDot, sLine, sText, withAlpha } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import type { Point } from "@/scenes/stage/geometry";
import { labelOf, numberOf } from "@/scenes/stage/items";
import { TEXT_SIZE, half } from "@/scenes/stage/place";
import type { Ctx, Cue, CustomItem, LayerItem } from "@/scenes/stage/types";
import { CHAOS, COORD_X, COORD_Z, CS, DT, PAIRS, doughTime, foldTime, heightsCount, heightsOf, pairGap, pairsOf, peaksOf, rowLength, rowPaths, seriesOf, throwSpan } from "@/systems/rosslerRun";

// the settings of c the story chooses between, one for each step that chooses
const [ONE_C, TWO_C, , CHAOS_C] = CS;

// the span of the path the first steps follow, and the time the chart of x covers
const SPAN = throwSpan();
const WINDOW = 45;
// how many peak heights are listed, and above this many different heights the path counts as never repeating
const HEIGHT_N = 6;
const MOST_HEIGHTS = 8;
// the chart of one coordinate against time: its box, and the height of the box in the units of each coordinate
const CH = { x0: 8, y0: 42, x1: 37, y1: 65 };
const LOWS = [-12, 0, 0];
const TOPS = [12, 1, 24];
const SKIP = 4;
const CHART_C_STEP = 10;
// the plot of each peak against the next: its box and the range of x it covers
const HB = CH;
// the count that shows every pair, one past the last so that its aim differs from the end of the step before, whose slower pace the engine would keep
const ALL_PAIRS = PAIRS + 1;
const HUMP_FROM = 3;
const HUMP_TO = 12;

// weights of lines, radii of dots, and the dimmed strength of a path kept as context
const THIN_W = 1;
const CURVE_W = 2;
const PEAK_R = 3;
const PAIR_R = 2.5;
const DIM = 0.35;
const HUMP_DIM = 0.6;

// where the texts stand on the stage, in stage units: the name of the coordinate, the c, the time axis, the list of heights
const LEFT = 3;
const RIGHT = 37;
const TOP_Y = 71;
const TIME_Y = 37.5;
const LIST_Y = 28;
const HEIGHT_X = [6.5, 20, 33.5];
const HEIGHT_Y = [22, 15.5];
const DIFF_Y = 9;
const ROW_Y = 60;
const DIGITS = 2;
const ONE_DIGIT = 1;

// the clock of each step in seconds from its entry
const BEGIN = 0.5;
const TRAIL_OVER = 5;
const PEAKS_OVER = 6;
const STRETCH_OVER = 4;
const DOUGH_OVER = 6;
const HUMP_OVER = 9;
const MARK_OVER = 1;

const fixed = (v: number) => v.toFixed(DIGITS);
const one = (v: number) => v.toFixed(ONE_DIGIT);

const axesItem: LayerItem<never> = { kind: "layer", props: [] };
const trailItem: LayerItem<"from" | "to" | "head"> = { kind: "layer", props: ["from", "to", "head"] };
const rowItem: LayerItem<"run" | "pair"> = { kind: "layer", props: ["run", "pair"] };
const loopsItem: LayerItem<"c"> = { kind: "layer", props: ["c"] };

/** the names of the three axes of the space, at the ends of the axes the drawing underneath shows */
const namesItem: CustomItem<never> = {
  kind: "custom",
  props: [],
  draw: ({ pen, st }: Ctx) => {
    for (const { name, at } of axisNames(pen.width, pen.height)) sText(pen, st, name, (at[0] - st.px(0)) / st.unit, (st.py(0) - at[1]) / st.unit, MUTED, "center", TEXT_SIZE);
  },
};

type ChartProp = "c" | "coord" | "from" | "to" | "upTo" | "dots";
/** one coordinate of the path at a setting c against time, drawn up to a time, with its peaks marked by a share */
const chartItem: CustomItem<ChartProp> = {
  kind: "custom",
  props: ["c", "coord", "from", "to", "upTo", "dots"],
  draw: ({ pen, st }: Ctx, p: Record<ChartProp, number>) => {
    const path = seriesOf(Math.round(p.c * CHART_C_STEP) / CHART_C_STEP);
    const coord = Math.round(p.coord);
    const at = (t: number, v: number): Point => [lerp(CH.x0, CH.x1, (t - p.from) / (p.to - p.from)), lerp(CH.y0, CH.y1, (v - LOWS[coord]) / (TOPS[coord] - LOWS[coord]))];
    sLine(pen, st, [[CH.x0, CH.y1], [CH.x0, CH.y0], [CH.x1, CH.y0]], MUTED, THIN_W);
    const reach = Math.min(p.upTo, p.to);
    const pts: Point[] = [];
    for (let i = Math.ceil(p.from / DT); i * DT <= reach; i += SKIP) pts.push(at(i * DT, path.xs[i * path.dim + coord]));
    if (pts.length > 1) sLine(pen, st, pts, ONE, CURVE_W);
    withAlpha(pen, p.dots, () => peaksOf(path, coord, p.from, reach).forEach((k) => sDot(pen, st, ...at(k.t, k.v), PEAK_R, TWO)));
  },
  marks: ({ st }: Ctx) => [{ pts: [[CH.x0, CH.y1], [CH.x0, CH.y0], [CH.x1, CH.y0]], r: half(st, THIN_W) }],
};

/** each peak of x against the next one, the first `n` pairs of the chaotic path, the one after the whole ones fading in */
const humpItem: CustomItem<"n"> = {
  kind: "custom",
  props: ["n"],
  draw: ({ pen, st }: Ctx, p: Record<"n", number>) => {
    const at = ([a, b]: [number, number]): Point => [lerp(HB.x0, HB.x1, (a - HUMP_FROM) / (HUMP_TO - HUMP_FROM)), lerp(HB.y0, HB.y1, (b - HUMP_FROM) / (HUMP_TO - HUMP_FROM))];
    sLine(pen, st, [[HB.x0, HB.y1], [HB.x0, HB.y0], [HB.x1, HB.y0]], MUTED, THIN_W);
    pairsOf().forEach((pair, k) => withAlpha(pen, p.n - k, () => sDot(pen, st, ...at(pair), PAIR_R, TWO)));
  },
  marks: ({ st }: Ctx) => [{ pts: [[HB.x0, HB.y1], [HB.x0, HB.y0], [HB.x1, HB.y0]], r: half(st, THIN_W) }],
};

/** one entry for every id, made from the number of the id in its list */
const byId = <Id extends string, V>(ids: readonly Id[], make: (i: number) => V) => Object.fromEntries(ids.map((id, i) => [id, make(i)])) as Record<Id, V>;
const HEIGHT_IDS = ["hn1", "hn2", "hn3", "hn4", "hn5", "hn6"] as const;

const items = {
  axes: axesItem,
  trail: trailItem,
  loops: loopsItem,
  row: rowItem,
  names: namesItem,
  chart: chartItem,
  hump: humpItem,
  lblCoord: labelOf(() => MUTED, "left"),
  lblC: labelOf(() => INK, "right"),
  lblTime: labelOf(() => MUTED, "right"),
  lblList: labelOf(() => MUTED, "left"),
  lblDiff: labelOf(() => INK, "left"),
  lenNo: numberOf(() => INK, "left", (v: number) => L("Row length: {{n}}", { n: one(v) })),
  gapNo: numberOf(() => INK, "left", (v: number) => L("Gap: {{n}}", { n: fixed(v) })),
  ...byId(HEIGHT_IDS, () => numberOf(() => INK, "center", fixed)),
};
type Is = typeof items;

const appear = (item: keyof Is & string, at: number, over = MARK_OVER): Cue<Is> => ({ at, item, prop: "alpha", to: 1, over }) as Cue<Is>;

// the peaks of x of the chaotic path that the list of heights shows
const PEAKS = peaksOf(seriesOf(CHAOS), COORD_X).slice(0, HEIGHT_N);
// the row of neighbours is made before the first frame, so no frame waits for it
rowPaths();

/** the heights of the list: the first of the given values, each at its place, shown at an opacity */
const heightsPose = (values: number[], alpha: number) =>
  byId(HEIGHT_IDS, (i) => ({ x: HEIGHT_X[i % HEIGHT_X.length], y: HEIGHT_Y[Math.floor(i / HEIGHT_X.length)], value: values[i] ?? 0, alpha }));
const coordPose = (name: string) => ({ lblCoord: { x: LEFT, y: TOP_Y, text: name }, lblTime: { x: RIGHT, y: TIME_Y, text: L("Time") } });
/** the names of the two axes of the plot of each peak against the next, on the labels the chart of x uses */
const humpNames = { lblCoord: { x: LEFT, y: TOP_Y, text: L("Next") }, lblTime: { x: RIGHT, y: TIME_Y, text: L("This peak") } };
const listPose = { lblList: { x: LEFT, y: LIST_Y, text: L("Peak heights") } };
const spacePose = { axes: {}, names: {} };
const heightsLabel = (c: number) => (heightsCount(c) > MOST_HEIGHTS ? L("Heights: no repeat") : L("Heights: {{n}}", { n: heightsCount(c) }));
/** the picture of a step that chooses c: the settled path, the chart of x and the list of its first heights */
const settingPose = (c: number) => ({
  ...spacePose,
  loops: { c },
  chart: { c, coord: COORD_X, from: 0, to: WINDOW, dots: 1 },
  ...coordPose("x"),
  ...listPose,
  lblC: { x: RIGHT, y: TOP_Y, text: L("c = {{c}}", { c: one(c) }) },
  lblDiff: { x: LEFT, y: DIFF_Y, text: heightsLabel(c) },
  ...heightsPose(heightsOf(c, HEIGHT_N), 1),
  trail: { from: 0, to: WINDOW, head: 0, alpha: 0 },
});
const contextTrail = { from: 0, to: WINDOW, head: 0, alpha: HUMP_DIM };
const peakValues = PEAKS.map((k) => k.v);

export const scene = defineScene({
  items,
  steps: [
    {
      id: "path",
      pose: {
        ...spacePose,
        trail: { from: SPAN.from, to: SPAN.from, head: 1 },
        chart: { c: CHAOS, coord: COORD_Z, from: SPAN.from, to: SPAN.to, dots: 0 },
        ...coordPose("z"),
      },
      cues: [{ at: BEGIN, item: "trail", prop: "to", to: SPAN.to, over: TRAIL_OVER }],
    },
    {
      id: "stretch",
      pose: {
        ...spacePose,
        trail: { from: SPAN.from, to: SPAN.to, head: 0, alpha: DIM },
        row: { run: 0, pair: 0 },
        lenNo: { x: LEFT, y: ROW_Y },
      },
      cues: [{ at: BEGIN, item: "row", prop: "run", to: foldTime(), over: STRETCH_OVER }],
    },
    {
      id: "dough",
      pose: {
        ...spacePose,
        trail: { from: SPAN.from, to: SPAN.to, head: 0, alpha: DIM },
        row: { run: foldTime(), pair: 0 },
        gapNo: { x: LEFT, y: ROW_Y },
      },
      cues: [
        { at: BEGIN, item: "row", prop: "run", to: doughTime(), over: DOUGH_OVER },
        { at: BEGIN, item: "row", prop: "pair", to: 1, over: MARK_OVER },
      ],
    },
    {
      id: "peaks",
      pose: {
        ...spacePose,
        trail: { from: 0, to: 0, head: 1 },
        chart: { c: CHAOS, coord: COORD_X, from: 0, to: WINDOW, dots: 1 },
        ...coordPose("x"),
        ...listPose,
        ...heightsPose(
          PEAKS.map((k) => k.v),
          0,
        ),
      },
      cues: [
        { at: BEGIN, item: "trail", prop: "to", to: WINDOW, over: PEAKS_OVER },
        ...HEIGHT_IDS.map((id, i) => appear(id, BEGIN + (PEAKS[i].t / WINDOW) * PEAKS_OVER)),
      ],
    },
    { id: "one", pose: {}, acts: ["cOne"] },
    { id: "double", pose: {}, acts: ["cTwo"] },
    { id: "chaos", pose: {}, acts: ["cChaos"] },
    {
      id: "hump",
      pose: {
        ...spacePose,
        trail: contextTrail,
        hump: { n: 0 },
        ...humpNames,
        lblList: { x: LEFT, y: LIST_Y, text: L("Peak to peak") },
        ...heightsPose(peakValues, 1),
      },
      cues: [{ at: BEGIN, item: "hump", prop: "n", to: PAIRS, over: HUMP_OVER }],
    },
    {
      id: "next",
      pose: {
        ...spacePose,
        trail: contextTrail,
        hump: { n: ALL_PAIRS },
        ...humpNames,
        lblList: { x: LEFT, y: LIST_Y, text: L("Stretch and fold") },
        ...heightsPose(peakValues, 1),
      },
    },
  ],
  acts: {
    cOne: { start: ONE_C, pose: settingPose },
    cTwo: { start: TWO_C, pose: settingPose },
    cChaos: { start: CHAOS_C, pose: settingPose },
  },
  links: [
    { item: "chart", prop: "upTo", of: (read) => read.value("trail", "to") },
    { item: "lenNo", prop: "value", of: (read) => rowLength(read.value("row", "run")) },
    { item: "gapNo", prop: "value", of: (read) => pairGap(read.value("row", "run")) },
  ],
});
