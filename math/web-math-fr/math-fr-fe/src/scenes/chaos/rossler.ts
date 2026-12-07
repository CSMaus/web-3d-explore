import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { axisNames, boxOf, pathPoints, placed, prepareView, rowAt, spotAt } from "@/scenes/chaos/rosslerView";
import type { Box3, Zone } from "@/scenes/chaos/rosslerView";
import { lerp, sDot, sFrame, sLine, sRing, withAlpha } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import type { Point } from "@/scenes/stage/geometry";
import { labelOf, numberOf, segmentOf } from "@/scenes/stage/items";
import { half, segmentBoxes } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { lazyOf } from "@/scenes/stage/prepare";
import type { Ctx, Cue, CustomItem, LayerItem, Pose, Read, Step } from "@/scenes/stage/types";
import {
  CHAOS,
  COORD_X,
  COORD_Z,
  CS,
  DT,
  MOST_PULLS,
  PAIR,
  PAIRS,
  TENT_MID,
  bandAt,
  circuitsDone,
  doughTime,
  foldTime,
  heightsCount,
  heightsOf,
  pairGap,
  pairsOf,
  peaksOf,
  raisinGap,
  rowLength,
  rowSeries,
  seriesOf,
  stateAt,
  threeOf,
  throwSpan,
} from "@/systems/rosslerRun";

// the settings of c the story chooses between, one for each step that chooses
const [ONE_C, TWO_C, FOUR_C, CHAOS_C] = CS;
// the slider of the setting c on the step that turns it: its range and where it starts
export const KNOB = { min: 2, max: 6, step: 0.1, start: 2 };

// the span of the path the first steps follow, and the time the chart of x covers
const SPAN = throwSpan();
const WINDOW = 45;
// how many peak heights are listed, and above this many different heights the path counts as never repeating
const HEIGHT_N = 6;
const MOST_HEIGHTS = 8;
// the chart of one coordinate against time: the range of each coordinate
const LOWS = [-12, 0, 0];
const TOPS = [12, 1, 24];
const SKIP = 4;
const CHART_C_STEP = 10;
const CHART_RUN = 24;
// the plot of each peak against the next: the range of x it covers
const HUMP_FROM = 3;
const HUMP_TO = 12;
const HUMP_PAD = 0.5;
// the count that shows every pair, one past the last so that its aim differs from the end of the step before, whose slower pace the engine would keep
const ALL_PAIRS = PAIRS + 1;
// the year the story names, shown on the machine
const YEAR = 1976;

// weights of lines, radii of dots in pixels, and the dimmed strength of a path kept as context
const THIN_W = 1;
const CURVE_W = 2;
const PEAK_R = 3;
const PAIR_R = 2.5;
const DIM = 0.6;
// the strength of the loop that is not the one chosen, on the step with two loops
const BEHIND = 0.4;
const HUMP_DIM = 0.9;
const BORDER_W = 1;
// the weight of the short line from a name of a part of the path to that part
const LEAD_W = 1.5;

// the machine of the first two steps: the weight of its band, rods and rail, the size of the raisins, and the points of the bend of the band round a rod
const BAND_W = 7;
const ROD_W = 8;
const RAIL_W = 2;
const RAISIN_R = 5;
const BEND_N = 8;
// a raisin is drawn above this opacity, so its marks are declared only then
const SEEN = 0.05;

// the top view of the step that turns c: the half width of the world it shows, its centre, the stretch of path behind the point, and the circle's corners
const TOP_REACH = 11.2;
const TOP_CENTRE: Point = [1.2, -1.5];
const TOP_TAIL = 6;
const TOP_SPAN = 45;
const TOP_SECONDS = 15;
const TOP_RUN = 12;
const CIRCLE_N = 48;
const TURN = 2 * Math.PI;

// the row of neighbours drawn on the path: the weight of its chain, the radius of its dots and of the two that were neighbours, the rings round those two
const CHAIN_W = 1.5;
const ROW_R = 2.5;
const FOCUS_R = 6.5;
const RING_R = 9;
const RING_W = 1.5;
// the places of the row the story keeps as pale copies, in time units after its start, their radius and strength
const GHOST_TIMES = [0, 2.5, 5];
const GHOST_R = 2;
const GHOST_DIM = 0.45;
// the number of the gap of the pair stands clear of the marks of the row by this much, and the marks of the path and axes it keeps clear of are this thick
const NOTE_GAP = 1.2;
const NOTE_R = 0.8;
const NOTE_FOCUS = 3.5;
const NOTE_DOT = 1.2;
const NOTE_EVERY = 0.1;
const NOTE_KEPT = 16;
// a name of an axis, as the box the number keeps clear of: its half width and half height, in stage units
const NAME_W = 3;
const NAME_H = 3.5;

// the clock of each step in seconds from its entry
const BEGIN = 0.5;
const TRAIL_OVER = 5;
const PEAKS_OVER = 6;
const STRETCH_OVER = 4;
const DOUGH_OVER = 6;
const HUMP_OVER = 9;
const MARK_OVER = 1;
const TAFFY_OVER = 8;
// the machine rests after three folds, with the band pulled out again to about three quarters of the casing: the two layers stand apart round the right rod
const TAFFY_END = 3.22;
const PULL_OVER = 1.5;

const fixed = (v: number) => v.toFixed(2);
const one = (v: number) => v.toFixed(1);
const whole = (v: number) => String(Math.round(v));

type ShareProp = "fx0" | "fy0" | "fx1" | "fy1";
const SHARE_PROPS = ["fx0", "fy0", "fx1", "fy1"] as const;
/** the space drawn under the canvas fills a zone, given as shares of the stage; its marks are the border of the zone */
const axesItem: LayerItem<ShareProp> = {
  kind: "layer",
  props: SHARE_PROPS,
  marks: ({ st }: Ctx, p: Record<ShareProp, number>) => {
    const [x0, y0, x1, y1] = [p.fx0 * st.w, p.fy0 * st.h, p.fx1 * st.w, p.fy1 * st.h];
    return [{ pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], r: half(st, BORDER_W) }];
  },
};
const trailItem: LayerItem<"from" | "to" | "head"> = { kind: "layer", props: ["from", "to", "head"] };
// the stretch of path the two neighbours of the pair have gone along, in time units after the row's start
const turnsItem: LayerItem<"from" | "to"> = { kind: "layer", props: ["from", "to"] };
const loopsItem: LayerItem<"c"> = { kind: "layer", props: ["c"] };

type Box = "x0" | "y0" | "x1" | "y1";
const sides = (b: Record<Box, number>): Point[] => [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1], [b.x0, b.y0]];

// `layer` is how far apart the two layers of the band stand when the band is half its length; `lift` is how far above the upper layer the number of the gap stands, and `side` how far its centre keeps from a rod
type MachineProp = Box | "phase" | "raisins" | "level" | "rod" | "inset" | "layer" | "lift" | "side";
const MACHINE_PROPS: MachineProp[] = ["phase", "raisins", "level", "rod", "inset", "layer", "lift", "side", "x0", "y0", "x1", "y1"];
type Stroke = { pts: Point[]; w: number; colour: string };
/** the places the machine draws at: the rail, the band in one or two layers bent round the rod, the two rods and the raisins, in stage units */
function machineParts(p: Record<MachineProp, number>) {
  const band = bandAt(p.phase);
  const folds = Math.floor(p.phase);
  const folding = p.phase - folds >= TENT_MID;
  const left = p.x0 + p.inset;
  const wide = p.x1 - p.inset - left;
  const y = p.y0 + p.level * (p.y1 - p.y0);
  // how far the upper layer stands above the lower one: it rises as the folded half comes over, and closes as the band is pulled
  const apart = folding ? (1 - band.tail) * p.layer : folds > 0 ? (band.thick - 1) * p.layer : 0;
  const along = (s: number, rise = 0): Point => [left + s * wide, y + rise];
  // the band goes up and back round the rod that stands at s, which is the middle of the half circle
  const bend = (s: number): Point[] =>
    Array.from({ length: BEND_N + 1 }, (_, i): Point => {
      const turn = -Math.PI / 2 + (Math.PI * i) / BEND_N;
      return [along(s)[0] + (apart / 2) * Math.cos(turn), y + apart / 2 + (apart / 2) * Math.sin(turn)];
    });
  const strokes: Stroke[] = [
    { pts: [along(0, -p.rod), along(1, -p.rod)], w: RAIL_W, colour: MUTED },
    { pts: [along(0), along(band.main)], w: BAND_W * (folds === 0 && !folding ? band.thick : 1), colour: ONE },
  ];
  if (folding && band.tail >= band.main) strokes.push({ pts: [along(band.main), along(band.main, apart), along(band.tail, apart)], w: BAND_W, colour: ONE });
  else if (folding) strokes.push({ pts: [...bend(band.main), along(band.tail, apart)], w: BAND_W, colour: ONE });
  else if (folds > 0) strokes.push({ pts: [...bend(band.main), along(0, apart)], w: BAND_W, colour: ONE });
  for (const s of [0, Math.max(band.tail, band.main)]) strokes.push({ pts: [along(s, -p.rod), along(s, p.rod)], w: ROD_W, colour: INK });
  const raisin = (k: number): Point => {
    const at = band.at[k];
    if (!folding) return along(at);
    return band.onTail[k] ? along(at, (apart * (at - band.main)) / (band.tail - band.main || 1)) : along(at);
  };
  return { strokes, y, top: y + apart, rod: left + Math.max(band.tail, band.main) * wide, left, raisins: [raisin(0), raisin(1)] as Point[] };
}

/** a band of mass between two rods in a casing: it is pulled to twice its length, then its right half is folded back over its left, in two layers; with raisins in it */
const machineItem: CustomItem<MachineProp> = {
  kind: "custom",
  props: MACHINE_PROPS,
  draw: ({ pen, st }: Ctx, p: Record<MachineProp, number>) => {
    const m = machineParts(p);
    sFrame(pen, st, p.x0, p.y0, p.x1, p.y1, MUTED, THIN_W);
    for (const s of m.strokes) sLine(pen, st, s.pts, s.colour, s.w);
    withAlpha(pen, p.raisins, () => {
      sDot(pen, st, ...m.raisins[0], RAISIN_R, TWO);
      sDot(pen, st, ...m.raisins[1], RAISIN_R, SKY);
    });
  },
  marks: ({ st }: Ctx, p: Record<MachineProp, number>) => {
    const m = machineParts(p);
    return [
      { pts: sides(p), r: half(st, THIN_W) },
      ...m.strokes.map((s) => ({ pts: s.pts, r: half(st, s.w) })),
      ...(p.raisins > SEEN ? m.raisins.map((pt) => ({ pts: [pt], r: half(st, 2 * RAISIN_R) })) : []),
    ];
  },
};

/** what the machine draws, from what the picture holds of it */
const machineOf = (read: Read<Is>) => machineParts(Object.fromEntries(MACHINE_PROPS.map((k) => [k, read.value("machine", k)])) as Record<MachineProp, number>);
/** where the number of the gap of the raisins stands: above the upper layer, over the middle of the two raisins, and clear of both rods */
const gapOfRaisins = (read: Read<Is>): Point => {
  const m = machineOf(read);
  const [lift, side] = [read.value("machine", "lift"), read.value("machine", "side")];
  const middle = (m.raisins[0][0] + m.raisins[1][0]) / 2;
  return [Math.max(m.left + side, Math.min(m.rod - side, middle)), m.top + lift];
};

type TopProp = Box | "c" | "t";
/** the places the top view draws at: the circle of the limit, the stretch of path behind the point, and the point */
function topParts(p: Record<TopProp, number>) {
  const path = seriesOf(Math.round(p.c * CHART_C_STEP) / CHART_C_STEP);
  const [cx, cy] = [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2];
  const s = Math.min(p.x1 - p.x0, p.y1 - p.y0) / (2 * TOP_REACH);
  const at = (x: number, y: number): Point => [cx + (x - TOP_CENTRE[0]) * s, cy + (y - TOP_CENTRE[1]) * s];
  const circle = Array.from({ length: CIRCLE_N + 1 }, (_, i): Point => at(p.c * Math.cos((TURN * i) / CIRCLE_N), p.c * Math.sin((TURN * i) / CIRCLE_N)));
  const tail: Point[] = [];
  for (let i = Math.max(0, Math.ceil((p.t - TOP_TAIL) / DT)); i * DT <= p.t; i += SKIP) tail.push(at(path.xs[i * path.dim], path.xs[i * path.dim + 1]));
  const head = stateAt(path, p.t);
  const [ox, oy] = at(0, 0);
  return { circle, tail, head: at(head[0], head[1]), cross: [[[p.x0, oy], [p.x1, oy]], [[ox, p.y0], [ox, p.y1]]] as Point[][] };
}

/** the path seen from above, in the plane of x and y: a circle of the limit, which grows with c, and a point that goes round and is thrown up when it comes to it */
const topItem: CustomItem<TopProp> = {
  kind: "custom",
  props: ["c", "t", "x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Record<TopProp, number>) => {
    const m = topParts(p);
    for (const line of m.cross) sLine(pen, st, line, MUTED, THIN_W);
    sLine(pen, st, m.circle, TWO, CURVE_W);
    if (m.tail.length > 1) sLine(pen, st, m.tail, ONE, CURVE_W);
    sDot(pen, st, ...m.head, PEAK_R, INK);
  },
  marks: ({ st }: Ctx, p: Record<TopProp, number>) => {
    const m = topParts(p);
    return [
      ...m.cross.map((pts) => ({ pts, r: half(st, THIN_W) })),
      { pts: m.circle, r: half(st, CURVE_W) },
      { pts: [m.head], r: half(st, PEAK_R * 2) },
      ...segmentBoxes(m.tail, half(st, CURVE_W), TOP_RUN),
    ];
  },
};

// `ghost` shows the row at earlier times as pale copies; `pair` marks the two neighbours; `noteW` and `noteH` are the half sizes of the number of their gap
type RowProp = Box | "run" | "pair" | "ghost" | "noteW" | "noteH";
const ROW_PROPS: RowProp[] = ["run", "pair", "ghost", "noteW", "noteH", "x0", "y0", "x1", "y1"];
/** the row of neighbouring starts on the path: a chain through its ten points, its earlier places, and the two that were neighbours */
function rowParts(p: Record<RowProp, number>) {
  const pts = rowAt(p.run, p);
  const ghosts = p.ghost > SEEN ? GHOST_TIMES.filter((t) => t < p.run).map((t) => rowAt(t, p)) : [];
  return { pts, ghosts, focus: PAIR.map((i) => pts[i]) as Point[] };
}
const rowItem: CustomItem<RowProp> = {
  kind: "custom",
  props: ROW_PROPS,
  draw: ({ pen, st }: Ctx, p: Record<RowProp, number>) => {
    const m = rowParts(p);
    withAlpha(pen, p.ghost * GHOST_DIM, () =>
      m.ghosts.forEach((g) => {
        sLine(pen, st, g, TWO, THIN_W);
        for (const pt of g) sDot(pen, st, ...pt, GHOST_R, TWO);
      }),
    );
    sLine(pen, st, m.pts, TWO, CHAIN_W);
    // the first half of the row and its second half in two colours, so that the two layers of a folded row are told apart
    m.pts.forEach((pt, i) => sDot(pen, st, ...pt, ROW_R, i < m.pts.length / 2 ? TWO : INK));
    withAlpha(pen, p.pair, () => {
      for (const pt of m.focus) {
        sDot(pen, st, ...pt, FOCUS_R, SKY);
        sRing(pen, st, pt[0], pt[1], RING_R / st.unit, INK, RING_W);
      }
    });
  },
  marks: ({ st }: Ctx, p: Record<RowProp, number>) => {
    const m = rowParts(p);
    return [
      { pts: m.pts, r: half(st, CHAIN_W) },
      ...m.pts.map((pt) => ({ pts: [pt], r: half(st, 2 * ROW_R) })),
      ...m.ghosts.flatMap((g) => [{ pts: g, r: half(st, THIN_W) }, ...g.map((pt) => ({ pts: [pt], r: half(st, 2 * GHOST_R) }))]),
      ...(p.pair > SEEN ? m.focus.map((pt) => ({ pts: [pt], r: half(st, 2 * RING_R) })) : []),
    ];
  },
};

const noted = new Map<string, Point>();
const pathMarks = new Map<string, Mark[]>();
/** the marks of the path and of the axes in a zone, as points a number keeps clear of */
function pathMarksOf(zone: Zone): Mark[] {
  const key = [zone.x0, zone.y0, zone.x1, zone.y1].join(" ");
  const known = pathMarks.get(key);
  if (known) return known;
  const made = pathPoints(zone, SPAN.from, SPAN.to, NOTE_EVERY).map((pt): Mark => ({ pts: [pt], r: NOTE_R }));
  pathMarks.set(key, made);
  return made;
}
/** where the number of the gap of the pair stands: by the pair, clear of the row, of the path, of the axes and of the names of the axes */
function noteSpot(read: Read<Is>): Point {
  const p = Object.fromEntries(ROW_PROPS.map((k) => [k, read.value("row", k)])) as Record<RowProp, number>;
  const key = [p.run.toFixed(2), p.x0, p.y0, p.x1, p.y1, p.noteW, p.noteH].join(" ");
  const known = noted.get(key);
  if (known) return known;
  if (noted.size > NOTE_KEPT) noted.clear();
  const names = ["lblX", "lblY", "lblZ"] as const;
  const row = rowParts({ ...p, ghost: 0 });
  const marks: Mark[] = [
    ...row.pts.map((pt, i): Mark => ({ pts: [pt], r: PAIR.includes(i) ? NOTE_FOCUS : NOTE_DOT })),
    { pts: row.pts, r: NOTE_R },
    ...names.map((n): Mark => ({ box: { x0: read.value(n, "x") - NAME_W, y0: read.value(n, "y") - NAME_H, x1: read.value(n, "x") + NAME_W, y1: read.value(n, "y") + NAME_H } })),
  ];
  const [a, b] = row.focus;
  const area = { x0: p.x0 + 2 * NOTE_GAP, y0: p.y0 + 2 * NOTE_GAP, x1: p.x1 - 2 * NOTE_GAP, y1: p.y1 - 2 * NOTE_GAP };
  const spot = spotAt([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [p.noteW, p.noteH], marks, pathMarksOf(p), area, NOTE_GAP);
  noted.set(key, spot);
  return spot;
}

type GraphProp = Box | "run" | "kind";
/** the length of the row, or the gap of a pair in it, against the time since its start, up to the time it has run */
function graphParts(p: Record<GraphProp, number>) {
  const s = rowSeries();
  const gap = Math.round(p.kind) > 0;
  const [values, top] = gap ? [s.gap, s.gapTop] : [s.length, s.lengthTop];
  const at = (t: number, v: number): Point => [lerp(p.x0, p.x1, t / s.span), lerp(p.y0, p.y1, Math.min(1, v / top))];
  const curve = values.flatMap((v, k): Point[] => (k * (s.span / (values.length - 1)) < p.run ? [at(k * (s.span / (values.length - 1)), v)] : []));
  const now = at(p.run, gap ? pairGap(p.run) : rowLength(p.run));
  return { curve: [...curve, now], now, axes: [[p.x0, p.y1], [p.x0, p.y0], [p.x1, p.y0]] as Point[] };
}

const graphItem: CustomItem<GraphProp> = {
  kind: "custom",
  props: ["run", "kind", "x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Record<GraphProp, number>) => {
    const m = graphParts(p);
    sLine(pen, st, m.axes, MUTED, THIN_W);
    sLine(pen, st, m.curve, ONE, CURVE_W);
    sDot(pen, st, ...m.now, PEAK_R, TWO);
  },
  marks: ({ st }: Ctx, p: Record<GraphProp, number>) => {
    const m = graphParts(p);
    return [{ pts: m.axes, r: half(st, THIN_W) }, ...segmentBoxes(m.curve, half(st, CURVE_W), CHART_RUN)];
  },
};

type ChartProp = Box | "c" | "coord" | "from" | "to" | "upTo" | "dots";
/** the points of one coordinate of the path at a setting c against time, up to a time */
function chartPts(p: Record<ChartProp, number>): Point[] {
  const path = seriesOf(Math.round(p.c * CHART_C_STEP) / CHART_C_STEP);
  const coord = Math.round(p.coord);
  const reach = Math.min(p.upTo, p.to);
  const out: Point[] = [];
  for (let i = Math.ceil(p.from / DT); i * DT <= reach; i += SKIP) {
    out.push([lerp(p.x0, p.x1, (i * DT - p.from) / (p.to - p.from)), lerp(p.y0, p.y1, (path.xs[i * path.dim + coord] - LOWS[coord]) / (TOPS[coord] - LOWS[coord]))]);
  }
  return out;
}

/** one coordinate of the path at a setting c against time, drawn up to a time, with its peaks marked by a share */
const chartItem: CustomItem<ChartProp> = {
  kind: "custom",
  props: ["c", "coord", "from", "to", "upTo", "dots", "x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Record<ChartProp, number>) => {
    const pts = chartPts(p);
    sLine(pen, st, [[p.x0, p.y1], [p.x0, p.y0], [p.x1, p.y0]], MUTED, THIN_W);
    if (pts.length > 1) sLine(pen, st, pts, ONE, CURVE_W);
    const path = seriesOf(Math.round(p.c * CHART_C_STEP) / CHART_C_STEP);
    const coord = Math.round(p.coord);
    const at = (t: number, v: number): Point => [lerp(p.x0, p.x1, (t - p.from) / (p.to - p.from)), lerp(p.y0, p.y1, (v - LOWS[coord]) / (TOPS[coord] - LOWS[coord]))];
    withAlpha(pen, p.dots, () => peaksOf(path, coord, p.from, Math.min(p.upTo, p.to)).forEach((k) => sDot(pen, st, ...at(k.t, k.v), PEAK_R, TWO)));
  },
  marks: ({ st }: Ctx, p: Record<ChartProp, number>) => [{ pts: [[p.x0, p.y1], [p.x0, p.y0], [p.x1, p.y0]], r: half(st, THIN_W) }, ...segmentBoxes(chartPts(p), half(st, CURVE_W), CHART_RUN)],
};

type HumpProp = Box | "n";
/** each peak of x against the next one, the first `n` pairs of the chaotic path, the one after the whole ones fading in */
const humpItem: CustomItem<HumpProp> = {
  kind: "custom",
  props: ["n", "x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Record<HumpProp, number>) => {
    const at = ([a, b]: [number, number]): Point => [lerp(p.x0, p.x1, (a - HUMP_FROM) / (HUMP_TO - HUMP_FROM)), lerp(p.y0, p.y1, (b - HUMP_FROM) / (HUMP_TO - HUMP_FROM))];
    sLine(pen, st, [[p.x0, p.y1], [p.x0, p.y0], [p.x1, p.y0]], MUTED, THIN_W);
    pairsOf().forEach((pair, k) => withAlpha(pen, p.n - k, () => sDot(pen, st, ...at(pair), PAIR_R, TWO)));
  },
  marks: (_: Ctx, p: Record<HumpProp, number>) => [{ box: { x0: p.x0 - HUMP_PAD, y0: p.y0 - HUMP_PAD, x1: p.x1 + HUMP_PAD, y1: p.y1 + HUMP_PAD } }],
};

/** one entry for every id, made from the number of the id in its list */
const byId = <Id extends string, V>(ids: readonly Id[], make: (i: number) => V) => Object.fromEntries(ids.map((id, i) => [id, make(i)])) as Record<Id, V>;
const HEIGHT_IDS = ["hn1", "hn2", "hn3", "hn4", "hn5", "hn6"] as const;
const SECOND_IDS = ["hm1", "hm2", "hm3", "hm4", "hm5", "hm6"] as const;

const items = {
  axes: axesItem,
  trail: trailItem,
  turns: turnsItem,
  loops: loopsItem,
  loops2: loopsItem,
  machine: machineItem,
  row: rowItem,
  top: topItem,
  graph: graphItem,
  chart: chartItem,
  hump: humpItem,
  lblX: labelOf(() => MUTED, "center"),
  lblY: labelOf(() => MUTED, "center"),
  lblZ: labelOf(() => MUTED, "center"),
  lblStretch: labelOf(() => INK, "center"),
  lblFold: labelOf(() => INK, "center"),
  leadStretch: segmentOf(() => INK, LEAD_W),
  leadFold: segmentOf(() => INK, LEAD_W),
  lblCoord: labelOf(() => MUTED, "left"),
  lblC: labelOf(() => INK, "right"),
  lblTime: labelOf(() => MUTED, "right"),
  lblList: labelOf(() => MUTED, "left"),
  lblSecond: labelOf(() => MUTED, "left"),
  yearNo: numberOf(() => INK, "center", (v: number) => String(Math.round(v))),
  foldNo: numberOf(() => INK, "left", (v: number) => L("Folds: {{n}}", { n: whole(v) })),
  raisinNo: numberOf(() => INK, "center", (v: number) => L("Gap: {{n}}", { n: fixed(v) })),
  lenNo: numberOf(() => INK, "left", (v: number) => L("Row length: {{n}}", { n: one(v) })),
  gapNo: numberOf(() => INK, "center", (v: number) => L("Gap: {{n}}", { n: fixed(v) })),
  loopNo: numberOf(() => INK, "right", (v: number) => L("Circuits: {{n}}", { n: whole(v) })),
  // the heights of the first list stand in the colour of the first path, those of the second in the colour of the second loop
  ...byId(HEIGHT_IDS, () => numberOf(() => ONE, "center", fixed)),
  ...byId(SECOND_IDS, () => numberOf(() => TWO, "center", fixed)),
};
type Is = typeof items;

const appear = (item: keyof Is & string, at: number, over = MARK_OVER): Cue<Is> => ({ at, item, prop: "alpha", to: 1, over }) as Cue<Is>;

// the peaks of x of the chaotic path that the list of heights shows
const PEAKS = peaksOf(seriesOf(CHAOS), COORD_X).slice(0, HEIGHT_N);
const peakValues = PEAKS.map((k) => k.v);

type Layout = {
  stage: { w: number; h: number };
  // the zone of the drawing in space
  zone: Zone;
  machine: Zone;
  // the height of the band in the casing, as a share of it, the half height of the rods, and how far the rods stand in from the casing
  level: number;
  rod: number;
  inset: number;
  foldAt: Point;
  yearAt: Point;
  // how far apart the two layers of the band stand when it is half its length, how far above them the number of the gap of the raisins stands, and how far its centre keeps from a rod
  layer: number;
  lift: number;
  side: number;
  // the half width and half height of the number of the gap of the pair, in stage units
  noteW: number;
  noteH: number;
  // the graph, its two names, the name of c at its end, and the height of the numbers above it
  chart: Zone;
  coord: Point;
  time: Point;
  head: Point;
  // the taller graph of the steps with no list under it, with the name of its time, and the plot of each peak against the next, with the name of its across axis
  roomy: Zone;
  roomyTime: Point;
  hump: Zone;
  humpTime: Point;
  // where the numbers above the graph of the row stand: their left x and their height
  numberX: number;
  header: number;
  // the name of the first list of heights and the height of its numbers, the same for the second, and the x of each number in each list
  list: Point;
  listNo: number;
  second: Point;
  secondNo: number;
  cols: number[];
  secondCols: number[];
  // the name of the axis of the graph of the row, if it has one
  rowName: Point | null;
  top: Zone;
  // about how wide a letter and how tall a line of text are, and the clear space the engine keeps between two names, in stage units
  charW: number;
  lineH: number;
  clear: number;
};

const WIDE: Layout = {
  stage: { w: 130, h: 75 },
  zone: { x0: 61, y0: 1, x1: 129, y1: 74 },
  machine: { x0: 4, y0: 9, x1: 126, y1: 64 },
  level: 0.5,
  rod: 24,
  inset: 5,
  foldAt: [5, 5.5],
  yearAt: [65, 69.5],
  layer: 9,
  lift: 4.5,
  side: 8.5,
  noteW: 6.5,
  noteH: 1.8,
  chart: { x0: 9, y0: 30, x1: 56, y1: 64 },
  coord: [9, 71.8],
  time: [56, 25.5],
  head: [56, 71.8],
  roomy: { x0: 9, y0: 30, x1: 56, y1: 64 },
  roomyTime: [56, 25.5],
  hump: { x0: 9, y0: 30, x1: 56, y1: 64 },
  humpTime: [56, 25.5],
  numberX: 9,
  header: 67.5,
  list: [3, 20],
  listNo: 14.5,
  second: [3, 9],
  secondNo: 3.5,
  cols: [8.5, 17.5, 26.5, 35.5, 44.5, 53.5],
  secondCols: [8.5, 17.5, 26.5, 35.5, 44.5, 53.5],
  rowName: [9, 71.8],
  top: { x0: 5, y0: 6, x1: 56, y1: 64 },
  charW: 1.35,
  lineH: 3.4,
  clear: 2.1,
};

const TALL: Layout = {
  stage: { w: 100, h: 100 },
  zone: { x0: 0, y0: 44, x1: 100, y1: 100 },
  machine: { x0: 3, y0: 8, x1: 97, y1: 87 },
  level: 0.304,
  rod: 22,
  inset: 9,
  foldAt: [4, 92],
  yearAt: [50, 94],
  layer: 12,
  lift: 8,
  side: 15,
  noteW: 11.5,
  noteH: 2.5,
  chart: { x0: 10, y0: 29, x1: 92, y1: 35 },
  coord: [4, 39.5],
  time: [92, 23.5],
  head: [96, 39.5],
  roomy: { x0: 10, y0: 29, x1: 92, y1: 35 },
  roomyTime: [92, 23.5],
  hump: { x0: 12, y0: 27, x1: 76, y1: 35 },
  humpTime: [92, 19.5],
  numberX: 14,
  header: 39.5,
  list: [4, 11.5],
  listNo: 5.5,
  second: [4, 23.5],
  secondNo: 17.5,
  cols: [10, 26, 42, 58, 74, 90],
  secondCols: [10, 26, 42, 58],
  rowName: null,
  top: { x0: 22, y0: 3, x1: 78, y1: 41 },
  charW: 2.43,
  lineH: 5.2,
  clear: 4.5,
};

// how far from the edge of a zone a name of an axis stands, how much room a name keeps from the path, the steps of the search for a clear spot, and the spacing of the points of the path it looks at
const EDGE_GAP = 4;
const FREE_PAD = 1;
const LINE_ROOM = 1.2;
const GRID = 1.5;
const PATH_EVERY = 0.02;
// the line from a name to its part of the path starts this many clear spaces from the name and is at least this many long
const LEAD_GAP = 1.3;
const LEAD_LEN = 1;
// a name of an axis that lands on the machine tries this many rings of spots round its own, in these directions
const DODGE_RINGS = 14;
const DIRECTIONS: Point[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
// the share of the span's length before the throw at which the spiral is named
const SPIRAL_BACK = 5;
const inside = (z: Zone, [x, y]: Point): Point => [Math.max(z.x0 + EDGE_GAP, Math.min(z.x1 - EDGE_GAP, x)), Math.max(z.y0 + EDGE_GAP, Math.min(z.y1 - EDGE_GAP, y))];

/** the zone as shares of its stage */
const sharesOf = (l: Layout, z: Zone) => ({ fx0: z.x0 / l.stage.w, fy0: z.y0 / l.stage.h, fx1: z.x1 / l.stage.w, fy1: z.y1 / l.stage.h });
/** the drawing in three dimensions: its zone and the names of its three axes, as the box round the path at a setting c puts them */
function spacePose(l: Layout, c: number, z: Zone = l.zone) {
  const found = namesOf(l, z, boxOf(c));
  const spot = (name: string) => found.find((n) => n.name === name)?.at ?? [0, 0];
  return {
    axes: sharesOf(l, z),
    lblX: { x: spot("x")[0], y: spot("x")[1], text: "x" },
    lblY: { x: spot("y")[0], y: spot("y")[1], text: "y" },
    lblZ: { x: spot("z")[0], y: spot("z")[1], text: "z" },
  };
}

type Rect = { x0: number; y0: number; x1: number; y1: number };
const rectAt = ([x, y]: Point, w: number, h: number): Rect => ({ x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 });
const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const touches = (r: Rect, pts: Point[]) => pts.some(([x, y]) => x > r.x0 - LINE_ROOM && x < r.x1 + LINE_ROOM && y > r.y0 - LINE_ROOM && y < r.y1 + LINE_ROOM);
const pathCache = new Map<Layout, Point[]>();
/** how far from the centre of a rectangle of this width and height the edge lies, along the direction to a point */
const edgeToward = (w: number, h: number, dx: number, dy: number) => Math.min(Math.abs(dx) > 0 ? w / 2 / (Math.abs(dx) / Math.hypot(dx, dy)) : Infinity, Math.abs(dy) > 0 ? h / 2 / (Math.abs(dy) / Math.hypot(dx, dy)) : Infinity);
/**
 * the spot nearest to a point, in the zone of the drawing, where a name of its length stands clear of the path and the axes and of the rectangles given,
 * far enough from the point for a short line to join them that keeps its own clear space from the name
 */
function freeSpot(l: Layout, text: string, near: Point, avoid: Rect[]): Point {
  const known = pathCache.get(l) ?? pathPoints(l.zone, SPAN.from, SPAN.to, PATH_EVERY);
  pathCache.set(l, known);
  const [w, h] = [text.length * l.charW + 2 * FREE_PAD, l.lineH + 2 * FREE_PAD];
  let best: Point = near;
  let nearest = Infinity;
  for (let x = l.zone.x0 + w / 2 + FREE_PAD; x <= l.zone.x1 - w / 2 - FREE_PAD; x += GRID) {
    for (let y = l.zone.y0 + h / 2 + FREE_PAD; y <= l.zone.y1 - h / 2 - FREE_PAD; y += GRID) {
      const r = rectAt([x, y], w, h);
      const far = Math.hypot(x - near[0], y - near[1]);
      const room = edgeToward(w, h, near[0] - x, near[1] - y) + l.clear * (LEAD_GAP + LEAD_LEN);
      if (far < nearest && far >= room && !touches(r, known) && !avoid.some((a) => overlaps(r, a))) {
        best = [x, y];
        nearest = far;
      }
    }
  }
  return best;
}
/** where the short line from a name to its part of the path starts: a clear space and a little more from the name, on the way to the part */
function leadFrom(l: Layout, text: string, at: Point, to: Point): Point {
  const [w, h] = [text.length * l.charW + 2 * FREE_PAD, l.lineH + 2 * FREE_PAD];
  const [dx, dy] = [to[0] - at[0], to[1] - at[1]];
  const far = (edgeToward(w, h, dx, dy) + l.clear * LEAD_GAP) / (Math.hypot(dx, dy) || 1);
  return [at[0] + dx * far, at[1] + dy * far];
}
/** a rectangle round a name at a spot, grown by the clear space the engine keeps between two names */
const nameRect = (l: Layout, at: Point, length: number, align: "left" | "right" | "center"): Rect => {
  const w = length * l.charW + 2 * FREE_PAD;
  const x = align === "left" ? at[0] + w / 2 : align === "right" ? at[0] - w / 2 : at[0];
  return rectAt([x, at[1]], w + 2 * l.clear, l.lineH + 2 * FREE_PAD + 2 * l.clear);
};
/** the spot nearest to a name's own that keeps its rectangle clear of the rectangles given, inside the zone */
function dodge(l: Layout, at: Point, strips: Rect[]): Point {
  const fits = (p: Point) => !strips.some((s) => overlaps(rectAt(p, l.charW + 2 * l.clear, l.lineH + 2 * l.clear), s));
  for (let k = 0; k <= DODGE_RINGS; k += 1) {
    const found = DIRECTIONS.map(([dx, dy]) => inside(l.zone, [at[0] + dx * k * GRID, at[1] + dy * k * GRID])).find(fits);
    if (found) return found;
  }
  return at;
}
/** the names of the three axes and where they stand in a zone: at the far end of each axis, kept clear of the lines of the machine that the story passes through */
function namesOf(l: Layout, z: Zone, box: Box3): { name: string; at: Point }[] {
  const strips = machineRects(l);
  return axisNames(z, box).map((n) => ({ name: n.name, at: dodge(l, inside(z, n.at), strips) }));
}
/** the thin rectangles round the lines of the machine, which the story passes through on either side of the step of the raisins */
function machineRects(l: Layout): Rect[] {
  const m = l.machine;
  const y = m.y0 + l.level * (m.y1 - m.y0);
  const left = m.x0 + l.inset;
  const wide = m.x1 - l.inset - left;
  const strip = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0: x0 - l.clear, y0: y0 - l.clear, x1: x1 + l.clear, y1: y1 + l.clear });
  return [
    strip(m.x0, m.y0, m.x1, m.y0),
    strip(m.x0, m.y1, m.x1, m.y1),
    strip(m.x0, m.y0, m.x0, m.y1),
    strip(m.x1, m.y0, m.x1, m.y1),
    strip(left, y - l.rod, left + wide, y - l.rod),
    strip(left, y, left + TENT_MID * wide, y),
    strip(left, y - l.rod, left, y + l.rod),
    strip(left + TENT_MID * wide, y - l.rod, left + TENT_MID * wide, y + l.rod),
    // the number of the gap of the raisins, where it stands at the start
    rectAt([Math.max(left + l.side, left + ((bandAt(0).at[0] + bandAt(0).at[1]) / 2) * wide), y + l.lift], 2 * l.noteW + 2 * l.clear, 2 * l.noteH + 2 * l.clear),
  ];
}
/** the places of the names of the stretching and of the folding: each clear of the path, beside its own part of it, of the names of the axes and of the graph, and of the machine */
function stretchNames(l: Layout) {
  const box = boxOf(CHAOS);
  const axes = namesOf(l, l.zone, box).map((n) => rectAt(n.at, l.charW + 2 * l.clear, l.lineH + 2 * l.clear));
  const others = [nameRect(l, l.coord, 1, "left"), nameRect(l, l.roomyTime, L("Time").length, "right"), ...machineRects(l)];
  const spotOf = (t: number): Point => placed(threeOf(stateAt(seriesOf(CHAOS), t)), l.zone, box);
  const [spiralAt, foldAt] = [spotOf(SPAN.peak - SPIRAL_BACK), spotOf(SPAN.peak)];
  const spiral = freeSpot(l, L("Stretching"), spiralAt, [...axes, ...others]);
  const fold = freeSpot(l, L("Folding"), foldAt, [...axes, ...others, nameRect(l, spiral, L("Stretching").length, "center")]);
  return { spiral, fold, spiralLine: leadFrom(l, L("Stretching"), spiral, spiralAt), spiralAt, foldLine: leadFrom(l, L("Folding"), fold, foldAt), foldAt };
}

const coordPose = (l: Layout, name: string, time: Point = l.time) => ({ lblCoord: { x: l.coord[0], y: l.coord[1], text: name }, lblTime: { x: time[0], y: time[1], text: L("Time") } });
/** the names of the two axes of the plot of each peak against the next, on the labels the chart of x uses */
const humpNames = (l: Layout) => ({ lblCoord: { x: l.coord[0], y: l.coord[1], text: L("Next") }, lblTime: { x: l.humpTime[0], y: l.humpTime[1], text: L("This peak") } });
const listPose = (l: Layout, text = L("Peak heights")) => ({ lblList: { x: l.list[0], y: l.list[1], text } });
const heightsLabel = (c: number) => (heightsCount(c) > MOST_HEIGHTS ? L("Heights: no repeat") : L("Heights: {{n}}", { n: heightsCount(c) }));

/** the numbers of one list of heights: the first of the given values, each at its place in a row, shown at an opacity; those with no place are hidden */
const heightsOn = <Id extends string>(ids: readonly Id[], xs: number[], y: number, values: number[], alpha: number) =>
  byId(ids, (i) => ({ x: xs[Math.min(i, xs.length - 1)], y, value: values[i] ?? 0, alpha: i < xs.length ? alpha : 0 }));
const heightsPose = (l: Layout, values: number[], alpha: number) => heightsOn(HEIGHT_IDS, l.cols, l.listNo, values, alpha);
const countLabel = (c: number) => L("c = {{c}}: {{n}} heights", { c: one(c), n: heightsCount(c) });

const chartPose = (zone: Zone, own: Record<string, number>) => ({ chart: { ...zone, ...own } });
/** a name left out of a layout stays at its own place on that layout, hidden, so it never crosses the picture on its way out */
const gone = (at: Point) => ({ x: at[0], y: at[1], text: "", alpha: 0 });
/** the chart of x at a setting c, with its names */
const settingChart = (c: number, l: Layout): Pose<Is> => ({
  ...chartPose(l.chart, { c, coord: COORD_X, from: 0, to: WINDOW, dots: 1 }),
  ...coordPose(l, "x"),
  lblC: { x: l.head[0], y: l.head[1], text: L("c = {{c}}", { c: one(c) }) },
});
/** the picture of a step that chooses c: the settled path, the chart of x and the list of its first heights */
const settingPose = (c: number, l: Layout): Pose<Is> => ({
  ...spacePose(l, c),
  loops: { c },
  ...settingChart(c, l),
  ...listPose(l, heightsLabel(c)),
  ...heightsPose(l, heightsOf(c, HEIGHT_N), 1),
});
/** the picture of the step that shows two settings at once: both loops stand in the space, the lists stand, and the choice of c brings one loop forward and gives the chart its c */
const doublePose = (c: number, l: Layout): Pose<Is> => ({
  ...spacePose(l, FOUR_C),
  loops: { c: TWO_C, alpha: c === TWO_C ? 1 : BEHIND },
  loops2: { c: FOUR_C, alpha: c === FOUR_C ? 1 : BEHIND },
  ...settingChart(c, l),
  ...listPose(l, countLabel(TWO_C)),
  lblSecond: { x: l.second[0], y: l.second[1], text: countLabel(FOUR_C) },
  ...heightsPose(l, heightsOf(TWO_C, HEIGHT_N), 1),
  ...heightsOn(SECOND_IDS, l.secondCols, l.secondNo, heightsOf(FOUR_C, HEIGHT_N), 1),
});
/** the picture of the step that turns c: the path seen from above with the circle of the limit, and the settled path in space */
const knobPose = (c: number, l: Layout): Pose<Is> => ({
  ...spacePose(l, c),
  loops: { c },
  top: { ...l.top, c },
  lblCoord: { x: l.coord[0], y: l.coord[1], text: L("Top view") },
  lblC: { x: l.head[0], y: l.head[1], text: L("c = {{c}}", { c: one(c) }) },
});

const contextTrail = { from: 0, to: WINDOW, head: 0, alpha: HUMP_DIM };
/** the data a step needs, worked out ahead of the reader: the drawing of the chaotic path and its row, and the series of the row */
const space = lazyOf(prepareView);
const rows = lazyOf(rowSeries);
/** a step made from one pose built on each layout, the narrow one laid over the wide one on a phone */
const stepOf = (id: string, make: (l: Layout) => Pose<Is>, more: { cues?: Cue<Is>[]; acts?: string[]; needs?: Step<Is>["needs"] } = {}): Step<Is> => ({ id, pose: make(WIDE), narrow: make(TALL), ...more });

// the share of the path's span at which the spiral and the throw are passed, and so when their names appear
const shareOfSpan = (t: number) => (t - SPAN.from) / (SPAN.to - SPAN.from);
/** the graph of the row, of its length (kind 0) or of the gap of a pair (kind 1), with its name of time */
const rowGraph = (l: Layout, kind: number) => ({ graph: { ...l.roomy, kind }, lblTime: { x: l.roomyTime[0], y: l.roomyTime[1], text: L("Time") } });
/** the machine as one layout holds it: its casing, the height of its band, its rods, and the sizes of the two layers and of the number of the gap */
const machineOn = (l: Layout) => ({ ...l.machine, level: l.level, rod: l.rod, inset: l.inset, layer: l.layer, lift: l.lift, side: l.side });
/** the drawing in space with the row on it: the path dimmed, the row at a time, the zone of the drawing given to the row, the pale copies of the row at the times it passed and the pair if asked */
const rowPose = (l: Layout, run: number, pair: number, ghost: number): Pose<Is> => ({
  ...spacePose(l, CHAOS),
  trail: { from: SPAN.from, to: SPAN.to, head: 0, alpha: DIM },
  row: { ...l.zone, run, pair, ghost, noteW: l.noteW, noteH: l.noteH },
});

export const scene = defineScene({
  items,
  narrow: TALL.stage,
  wide: WIDE.stage,
  steps: [
    stepOf(
      "taffy",
      (l) => ({
        machine: { ...machineOn(l), phase: 0, raisins: 0 },
        foldNo: { x: l.foldAt[0], y: l.foldAt[1] },
        yearNo: { x: l.yearAt[0], y: l.yearAt[1], value: YEAR },
      }),
      { cues: [{ at: BEGIN, item: "machine", prop: "phase", to: TAFFY_END, over: TAFFY_OVER }] },
    ),
    stepOf(
      "raisins",
      (l) => ({
        machine: { ...machineOn(l), phase: 0, raisins: 1 },
        foldNo: { x: l.foldAt[0], y: l.foldAt[1] },
        raisinNo: { x: l.yearAt[0], y: l.yearAt[1] },
      }),
      {
        cues: [{ at: 0, item: "machine", prop: "phase", to: (values) => Math.min(values.pull, MOST_PULLS), over: PULL_OVER }],
        acts: ["pull"],
      },
    ),
    stepOf(
      "path",
      (l) => {
        const names = stretchNames(l);
        return {
          ...spacePose(l, CHAOS),
          trail: { from: SPAN.from, to: SPAN.from, head: 1 },
          ...chartPose(l.roomy, { c: CHAOS, coord: COORD_Z, from: SPAN.from, to: SPAN.to, dots: 0 }),
          ...coordPose(l, "z", l.roomyTime),
          lblStretch: { x: names.spiral[0], y: names.spiral[1], text: L("Stretching"), alpha: 0 },
          lblFold: { x: names.fold[0], y: names.fold[1], text: L("Folding"), alpha: 0 },
          leadStretch: { x0: names.spiralLine[0], y0: names.spiralLine[1], x1: names.spiralAt[0], y1: names.spiralAt[1], draw: 0 },
          leadFold: { x0: names.foldLine[0], y0: names.foldLine[1], x1: names.foldAt[0], y1: names.foldAt[1], draw: 0 },
        };
      },
      {
        cues: [
          { at: BEGIN, item: "trail", prop: "to", to: SPAN.to, over: TRAIL_OVER },
          appear("lblStretch", BEGIN + shareOfSpan(SPAN.peak - SPIRAL_BACK) * TRAIL_OVER),
          appear("lblFold", BEGIN + shareOfSpan(SPAN.peak) * TRAIL_OVER),
          { at: BEGIN + shareOfSpan(SPAN.peak - SPIRAL_BACK) * TRAIL_OVER, item: "leadStretch", prop: "draw", to: 1, over: MARK_OVER },
          { at: BEGIN + shareOfSpan(SPAN.peak) * TRAIL_OVER, item: "leadFold", prop: "draw", to: 1, over: MARK_OVER },
        ],
        needs: [space],
      },
    ),
    stepOf(
      "stretch",
      (l) => ({ ...rowPose(l, 0, 0, 1), ...rowGraph(l, 0), lenNo: { x: l.numberX, y: l.header } }),
      { cues: [{ at: BEGIN, item: "row", prop: "run", to: foldTime(), over: STRETCH_OVER }], needs: [rows] },
    ),
    stepOf(
      "dough",
      (l) => ({
        ...rowPose(l, foldTime(), 0, 0),
        ...rowGraph(l, 1),
        turns: { from: foldTime(), to: foldTime() },
        lblCoord: l.rowName ? { x: l.rowName[0], y: l.rowName[1], text: L("Gap between neighbours") } : gone(l.coord),
        gapNo: { x: l.zone.x0, y: l.zone.y1 },
        loopNo: { x: l.head[0], y: l.header },
      }),
      {
        cues: [
          { at: BEGIN, item: "row", prop: "run", to: doughTime(), over: DOUGH_OVER },
          { at: BEGIN, item: "row", prop: "pair", to: 1, over: MARK_OVER },
        ],
      },
    ),
    stepOf(
      "peaks",
      (l) => ({
        ...spacePose(l, CHAOS),
        trail: { from: 0, to: 0, head: 1 },
        ...chartPose(l.chart, { c: CHAOS, coord: COORD_X, from: 0, to: WINDOW, dots: 1 }),
        ...coordPose(l, "x"),
        ...listPose(l),
        ...heightsPose(l, peakValues, 0),
      }),
      {
        cues: [{ at: BEGIN, item: "trail", prop: "to", to: WINDOW, over: PEAKS_OVER }, ...HEIGHT_IDS.map((id, i) => appear(id, BEGIN + (PEAKS[i].t / WINDOW) * PEAKS_OVER))],
      },
    ),
    stepOf("knob", (l) => knobPose(KNOB.start, l), { acts: ["knob"], needs: [lazyOf(() => seriesOf(KNOB.start))] }),
    stepOf("one", (l) => settingPose(ONE_C, l), { acts: ["cOne"], needs: [lazyOf(() => seriesOf(ONE_C))] }),
    stepOf("double", (l) => doublePose(TWO_C, l), { acts: ["cTwo"], needs: [lazyOf(() => seriesOf(TWO_C)), lazyOf(() => seriesOf(FOUR_C))] }),
    stepOf("chaos", (l) => settingPose(CHAOS_C, l), { acts: ["cChaos"], needs: [lazyOf(() => seriesOf(CHAOS_C))] }),
    stepOf(
      "hump",
      (l) => ({
        ...spacePose(l, CHAOS),
        trail: contextTrail,
        hump: { ...l.hump, n: 0 },
        ...humpNames(l),
        ...listPose(l, L("Peak to peak")),
        ...heightsPose(l, peakValues, 1),
      }),
      { cues: [{ at: BEGIN, item: "hump", prop: "n", to: PAIRS, over: HUMP_OVER }] },
    ),
    stepOf("next", (l) => ({
      ...spacePose(l, CHAOS),
      trail: contextTrail,
      hump: { ...l.hump, n: ALL_PAIRS },
      ...humpNames(l),
      ...listPose(l, L("Stretch and fold")),
      ...heightsPose(l, peakValues, 1),
    })),
  ],
  acts: {
    pull: { start: 0, pose: (v: number) => ({ machine: { phase: Math.min(v, MOST_PULLS) } }) },
    knob: { start: KNOB.start, pose: (c: number) => knobPose(c, WIDE), narrow: (c: number) => knobPose(c, TALL) },
    cOne: { start: ONE_C, pose: (c: number) => settingPose(c, WIDE), narrow: (c: number) => settingPose(c, TALL) },
    cTwo: { start: TWO_C, pose: (c: number) => doublePose(c, WIDE), narrow: (c: number) => doublePose(c, TALL) },
    cChaos: { start: CHAOS_C, pose: (c: number) => settingPose(c, WIDE), narrow: (c: number) => settingPose(c, TALL) },
  },
  links: [
    { item: "chart", prop: "upTo", of: (read) => read.value("trail", "to") },
    { item: "lenNo", prop: "value", of: (read) => rowLength(read.value("row", "run")) },
    { item: "gapNo", prop: "value", of: (read) => pairGap(read.value("row", "run")) },
    { item: "loopNo", prop: "value", of: (read) => circuitsDone(read.value("row", "run")) },
    { item: "graph", prop: "run", of: (read) => read.value("row", "run") },
    { item: "foldNo", prop: "value", of: (read) => Math.floor(read.value("machine", "phase")) },
    { item: "raisinNo", prop: "value", of: (read) => raisinGap(read.value("machine", "phase")) },
    { item: "raisinNo", prop: "x", of: (read) => gapOfRaisins(read)[0] },
    { item: "raisinNo", prop: "y", of: (read) => gapOfRaisins(read)[1] },
    { item: "gapNo", prop: "x", of: (read) => noteSpot(read)[0] },
    { item: "gapNo", prop: "y", of: (read) => noteSpot(read)[1] },
    { item: "turns", prop: "to", of: (read) => read.value("row", "run") },
    { item: "top", prop: "t", of: (read) => read.loop(TOP_SECONDS) * TOP_SPAN },
  ],
});
