import { sDot, sLine, sRing, withAlpha } from "@/scenes/kit";
import { WINDOW } from "@/scenes/chaos/rosslerKit";
import { axisPoints, boxOf, rowAt, spaceAt } from "@/scenes/chaos/rosslerView";
import type { Zone } from "@/scenes/chaos/rosslerView";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { COORD_X, DT, PAIR, TENT_MID, bandAt, heightsOf, pairsOf, peaksOf, rowPaths, seriesOf, stateAt } from "@/systems/rosslerRun";

/**
 * the drawn parts of the page on stretching and folding that no other chapter needs: the machine with its band and raisins, the path of the point
 * in space (the page draws it itself, from a fixed camera, in the colours of the roles), the row of neighbouring starts on it, the chart of x against
 * time with its peaks, the heights of the peaks as marks on a line, the path seen from above, and the plot of each peak against the next
 */

// the weights of lines and the radii of dots in pixels
const THIN_W = 1;
const CURVE_W = 2;
const PEAK_R = 3;
const HEAD_R = 4;
const MARK_R = 3;
const PAIR_R = 2.5;

type Box4 = "x0" | "y0" | "x1" | "y1";
const frameOf = (p: Record<Box4, number>): Zone => ({ x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 });

// --- the machine ---

const BAND_W = 7;
const ROD_W = 8;
const RAIL_W = 2;
const RAISIN_R = 5;
const BEND_N = 8;
// the machine's measures as shares of its casing: the half height of the rods, how far the rods stand in from the sides, how far apart the two layers
// of the band stand when it is half its length, how far from a rod the middle of the number of the gap keeps, and how far over the upper layer it stands
const ROD = 0.3;
const INSET = 0.06;
const LAYER = 0.18;
const SIDE = 0.12;
const LIFT = 0.17;
// a raisin is drawn above this opacity, so its marks are declared only then
const SEEN = 0.05;

type MachineProp = Box4 | "phase" | "raisins";
export const MACHINE_PROPS: readonly MachineProp[] = ["phase", "raisins", "x0", "y0", "x1", "y1"];
type Stroke = { pts: Point[]; w: number; tone: "one" | "ink" | "muted" };

/** the places the machine draws at: the rail, the band in one or two layers bent round the rod, the two rods and the raisins, in stage units */
function machineParts(p: Record<MachineProp, number>) {
  const [w, h] = [p.x1 - p.x0, p.y1 - p.y0];
  const band = bandAt(p.phase);
  const folds = Math.floor(p.phase);
  const folding = p.phase - folds >= TENT_MID;
  const left = p.x0 + INSET * w;
  const wide = p.x1 - INSET * w - left;
  const y = p.y0 + h / 2;
  const rod = ROD * h;
  // how far the upper layer stands above the lower one: it rises as the folded half comes over, and closes as the band is pulled
  const layer = LAYER * h;
  const apart = folding ? (1 - band.tail) * layer : folds > 0 ? (band.thick - 1) * layer : 0;
  const along = (s: number, rise = 0): Point => [left + s * wide, y + rise];
  // the band goes up and back round the rod that stands at s, which is the middle of the half circle
  const bend = (s: number): Point[] =>
    Array.from({ length: BEND_N + 1 }, (_, i): Point => {
      const turn = -Math.PI / 2 + (Math.PI * i) / BEND_N;
      return [along(s)[0] + (apart / 2) * Math.cos(turn), y + apart / 2 + (apart / 2) * Math.sin(turn)];
    });
  const strokes: Stroke[] = [
    { pts: [along(0, -rod), along(1, -rod)], w: RAIL_W, tone: "muted" },
    { pts: [along(0), along(band.main)], w: BAND_W * (folds === 0 && !folding ? band.thick : 1), tone: "one" },
  ];
  if (folding && band.tail >= band.main) strokes.push({ pts: [along(band.main), along(band.main, apart), along(band.tail, apart)], w: BAND_W, tone: "one" });
  else if (folding) strokes.push({ pts: [...bend(band.main), along(band.tail, apart)], w: BAND_W, tone: "one" });
  else if (folds > 0) strokes.push({ pts: [...bend(band.main), along(0, apart)], w: BAND_W, tone: "one" });
  for (const s of [0, Math.max(band.tail, band.main)]) strokes.push({ pts: [along(s, -rod), along(s, rod)], w: ROD_W, tone: "ink" });
  const raisin = (k: number): Point => {
    const at = band.at[k];
    if (!folding) return along(at);
    return band.onTail[k] ? along(at, (apart * (at - band.main)) / (band.tail - band.main || 1)) : along(at);
  };
  return { strokes, top: y + apart, rod: left + Math.max(band.tail, band.main) * wide, left, raisins: [raisin(0), raisin(1)] as Point[] };
}

const sides = (b: Zone): Point[] => [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1], [b.x0, b.y0]];

/** a band of mass between two rods in a casing: it is pulled to twice its length, then its right half is folded back over its left, in two layers; with raisins in it */
export const machineItem: CustomItem<MachineProp> = {
  kind: "custom",
  props: MACHINE_PROPS,
  draw: ({ pen, st }: Ctx, p: Record<MachineProp, number>) => {
    const m = machineParts(p);
    sLine(pen, st, sides(frameOf(p)), ROLE_TONES.muted(), THIN_W);
    for (const s of m.strokes) sLine(pen, st, s.pts, ROLE_TONES[s.tone](), s.w);
    withAlpha(pen, p.raisins, () => {
      sDot(pen, st, ...m.raisins[0], RAISIN_R, ROLE_TONES.ink());
      sDot(pen, st, ...m.raisins[1], RAISIN_R, ROLE_TONES.sky());
    });
  },
  marks: ({ st }: Ctx, p: Record<MachineProp, number>): Mark[] => {
    const m = machineParts(p);
    return [
      { pts: sides(frameOf(p)), r: half(st, THIN_W) },
      ...m.strokes.map((s): Mark => ({ pts: s.pts, r: half(st, s.w) })),
      ...(p.raisins > SEEN ? m.raisins.map((pt): Mark => ({ pts: [pt], r: half(st, 2 * RAISIN_R) })) : []),
    ];
  },
};

/** the values of a machine, as the picture holds them, by the name of its item */
export type Held = (prop: MachineProp) => number;

/** where the number of the gap of the raisins stands: over the upper layer, over the middle of the two raisins, and clear of both rods */
export function gapSpot(held: Held): Point {
  const p = Object.fromEntries(MACHINE_PROPS.map((k) => [k, held(k)])) as Record<MachineProp, number>;
  const m = machineParts(p);
  const middle = (m.raisins[0][0] + m.raisins[1][0]) / 2;
  const side = SIDE * (p.x1 - p.x0);
  return [Math.max(m.left + side, Math.min(m.rod - side, middle)), m.top + LIFT * (p.y1 - p.y0)];
}

// --- the path in space ---

// the most points a stretch of path is drawn through
const MOST_POINTS = 400;
// the points an axis is read at when a name looks for room clear of it
const AXIS_SAMPLES = 60;
// the loops are drawn over the time the chart of x covers, so a picture of the path and its chart stand for the same stretch
export const LOOP_TIME = WINDOW;

type SpaceProp = Box4 | "c" | "from" | "to" | "head" | "c2" | "second";
export const SPACE_PROPS: readonly SpaceProp[] = ["c", "from", "to", "head", "c2", "second", "x0", "y0", "x1", "y1"];

/** the points of a stretch of the path at a setting c, between two times, on the stage when the drawing fills a zone */
function pathPts(c: number, from: number, to: number, zone: Zone): Point[] {
  const path = seriesOf(Math.round(c * 10) / 10);
  const [i0, i1] = [Math.max(0, Math.round(from / DT)), Math.min(path.count - 1, Math.round(to / DT))];
  const step = Math.max(1, Math.ceil((i1 - i0) / MOST_POINTS));
  const out: Point[] = [];
  for (let i = i0; i <= i1; i += step) out.push(spaceAt([path.xs[i * 3], path.xs[i * 3 + 1], path.xs[i * 3 + 2]], zone, c));
  return out;
}

/** the three axes of the box round the path at a setting c, on the stage */
const axesPts = (c: number, zone: Zone): Point[][] => axisPoints(boxOf(c), zone);

/**
 * the path of the point in space, seen from a fixed camera that is fitted to a box round the path: the three axes of the box, the path at a setting
 * `c` from the time `from` to the time `to`, the point at its end when `head` is 1, and a second path at the setting `c2` as strong as `second`
 */
export const spaceItem: CustomItem<SpaceProp> = {
  kind: "custom",
  props: SPACE_PROPS,
  defaults: { c2: 0, second: 0, head: 0 },
  draw: ({ pen, st }: Ctx, p: Record<SpaceProp, number>) => {
    const zone = frameOf(p);
    for (const a of axesPts(p.c, zone)) sLine(pen, st, a, ROLE_TONES.muted(), THIN_W);
    const pts = pathPts(p.c, p.from, p.to, zone);
    if (pts.length > 1) sLine(pen, st, pts, ROLE_TONES.one(), CURVE_W);
    withAlpha(pen, p.second, () => sLine(pen, st, pathPts(p.c2, 0, LOOP_TIME, zone), ROLE_TONES.two(), CURVE_W));
    if (p.head >= 1 && pts.length) sDot(pen, st, ...pts[pts.length - 1], HEAD_R, ROLE_TONES.ink());
  },
  marks: ({ st }: Ctx, p: Record<SpaceProp, number>): Mark[] => {
    const zone = frameOf(p);
    const pts = pathPts(p.c, p.from, p.to, zone);
    return [
      ...axesPts(p.c, zone).map((a): Mark => ({ pts: a, r: half(st, THIN_W) })),
      ...(pts.length > 1 ? [{ pts, r: half(st, CURVE_W) } as Mark] : []),
      ...(p.second > SEEN ? [{ pts: pathPts(p.c2, 0, LOOP_TIME, zone), r: half(st, CURVE_W) } as Mark] : []),
      ...(p.head >= 1 && pts.length ? [{ pts: [pts[pts.length - 1]], r: half(st, 2 * HEAD_R) } as Mark] : []),
    ];
  },
};

/** the points of a stretch of the path at a setting c and of the axes round it, when the drawing fills a zone: what a name of a part of the path keeps clear of */
export const obstaclesOf = (c: number, from: number, to: number, zone: Zone): Point[] => [
  ...pathPts(c, from, to, zone),
  ...axesPts(c, zone).flatMap(([a, b]) => Array.from({ length: AXIS_SAMPLES + 1 }, (_, i): Point => [a[0] + ((b[0] - a[0]) * i) / AXIS_SAMPLES, a[1] + ((b[1] - a[1]) * i) / AXIS_SAMPLES])),
];

/** the stage place of the path at a setting c at a time, when the drawing fills a zone: where a name or a mark of a part of the path stands */
export const placeOnPath = (c: number, t: number, zone: Zone): Point => {
  const path = seriesOf(Math.round(c * 10) / 10);
  return spaceAt(stateAt(path, t), zone, c);
};

// --- the row of neighbouring starts ---

// the weight of the chain of the row, the radius of its dots and of the two that were neighbours, the ring round those two, in pixels
const CHAIN_W = 1.5;
const ROW_R = 2.5;
const FOCUS_R = 6.5;
const RING_R = 9;
const RING_W = 1.5;
// the places of the row the page keeps as pale copies, in time units after its start, their radius, and the strength of their lines
const GHOSTS = [0, 2.5, 5];
const GHOST_R = 2;
const GHOST_ALPHA = 0.45;

type RowProp = Box4 | "run" | "pair" | "ghost";
export const ROW_PROPS: readonly RowProp[] = ["run", "pair", "ghost", "x0", "y0", "x1", "y1"];

/** the row of neighbouring starts on the path: a chain through its ten points, its earlier places, and the two that were neighbours */
function rowParts(p: Record<RowProp, number>) {
  const zone = frameOf(p);
  const pts = rowAt(p.run, zone);
  const ghosts = p.ghost > SEEN ? GHOSTS.filter((t) => t < p.run).map((t) => rowAt(t, zone)) : [];
  return { pts, ghosts, focus: PAIR.map((i) => pts[i]) as Point[] };
}

export const rowItem: CustomItem<RowProp> = {
  kind: "custom",
  props: ROW_PROPS,
  draw: ({ pen, st }: Ctx, p: Record<RowProp, number>) => {
    const m = rowParts(p);
    withAlpha(pen, p.ghost * GHOST_ALPHA, () =>
      m.ghosts.forEach((g) => {
        sLine(pen, st, g, ROLE_TONES.two(), THIN_W);
        for (const pt of g) sDot(pen, st, ...pt, GHOST_R, ROLE_TONES.two());
      }),
    );
    sLine(pen, st, m.pts, ROLE_TONES.two(), CHAIN_W);
    // the first half of the row and its second half in two colours, so that the two layers of a folded row are told apart
    m.pts.forEach((pt, i) => sDot(pen, st, ...pt, ROW_R, i < m.pts.length / 2 ? ROLE_TONES.two() : ROLE_TONES.ink()));
    withAlpha(pen, p.pair, () => {
      for (const pt of m.focus) {
        sDot(pen, st, ...pt, FOCUS_R, ROLE_TONES.sky());
        sRing(pen, st, pt[0], pt[1], RING_R / st.unit, ROLE_TONES.ink(), RING_W);
      }
    });
  },
  marks: ({ st }: Ctx, p: Record<RowProp, number>): Mark[] => {
    const m = rowParts(p);
    return [
      { pts: m.pts, r: half(st, CHAIN_W) },
      ...m.pts.map((pt): Mark => ({ pts: [pt], r: half(st, 2 * ROW_R) })),
      ...m.ghosts.flatMap((g): Mark[] => [{ pts: g, r: half(st, THIN_W) }, ...g.map((pt): Mark => ({ pts: [pt], r: half(st, 2 * GHOST_R) }))]),
      ...(p.pair > SEEN ? m.focus.map((pt): Mark => ({ pts: [pt], r: half(st, 2 * RING_R) })) : []),
    ];
  },
};

/** the length of the row along its chain, from its first member to its last through every member, at a time after its start, in the units of the rule */
export function chainLength(run: number): number {
  const at = rowPaths().map((p) => stateAt(p, run));
  return at.reduce((sum, s, i) => (i === 0 ? 0 : sum + Math.hypot(s[0] - at[i - 1][0], s[1] - at[i - 1][1], s[2] - at[i - 1][2])), 0);
}

// --- the chart of x against time ---

// the chart is drawn through every this-many-th sample of the path, and a run of segments is declared by one box
const SKIP = 8;

type ChartProp = Box4 | "c" | "upTo" | "dots";
const CHART_PROPS: readonly ChartProp[] = ["c", "upTo", "dots", "x0", "y0", "x1", "y1"];

/** the chart of x against time at a setting c, with the range of its graph, as an item: the line up to a time and the dots at its peaks */
export const chartOf = (spec: AxesSpec): CustomItem<ChartProp> => {
  const seriesPts = (p: Record<ChartProp, number>): Point[] => {
    const path = seriesOf(Math.round(p.c * 10) / 10);
    const out: Point[] = [];
    for (let i = 0; i * DT <= Math.min(p.upTo, spec.xMax); i += SKIP) out.push(mapIn(frameOf(p), spec, i * DT, path.xs[i * 3 + COORD_X]));
    return out;
  };
  const peakPts = (p: Record<ChartProp, number>): Point[] =>
    peaksOf(seriesOf(Math.round(p.c * 10) / 10), COORD_X, 0, Math.min(p.upTo, spec.xMax)).map((k) => mapIn(frameOf(p), spec, k.t, k.v));
  return {
    kind: "custom",
    props: CHART_PROPS,
    draw: ({ pen, st }: Ctx, p: Record<ChartProp, number>) => {
      const pts = seriesPts(p);
      if (pts.length > 1) sLine(pen, st, pts, ROLE_TONES.one(), CURVE_W);
      withAlpha(pen, p.dots, () => peakPts(p).forEach((pt) => sDot(pen, st, ...pt, PEAK_R, ROLE_TONES.two())));
    },
    marks: ({ st }: Ctx, p: Record<ChartProp, number>): Mark[] => [
      ...(seriesPts(p).length > 1 ? [{ pts: seriesPts(p), r: half(st, CURVE_W) } as Mark] : []),
      ...(p.dots > SEEN ? peakPts(p).map((pt): Mark => ({ pts: [pt], r: half(st, 2 * PEAK_R) })) : []),
    ],
  };
};

/** where the peak number `k` of x at a setting c stands in the chart of a box with a graph's range: its dot */
export function peakSpot(spec: AxesSpec, box: Zone, c: number, k: number): Point {
  const peak = peaksOf(seriesOf(c), COORD_X)[k];
  return mapIn(box, spec, peak.t, peak.v);
}

// --- the heights of the peaks as marks on a line ---

type StripProp = Box4 | "c" | "n";

/** the first `n` heights of the peaks of x at a setting c as marks on a vertical line, at the heights the chart of the same range stands them at */
export const stripOf = (spec: AxesSpec): CustomItem<StripProp> => {
  const marks = (p: Record<StripProp, number>): Point[] => heightsOf(Math.round(p.c * 10) / 10, Math.round(p.n)).map((v) => mapIn(frameOf(p), spec, 0, v)).map(([, y]): Point => [(p.x0 + p.x1) / 2, y]);
  return {
    kind: "custom",
    props: ["c", "n", "x0", "y0", "x1", "y1"],
    draw: ({ pen, st }: Ctx, p: Record<StripProp, number>) => {
      sLine(pen, st, [[(p.x0 + p.x1) / 2, p.y0], [(p.x0 + p.x1) / 2, p.y1]], ROLE_TONES.muted(), THIN_W);
      for (const pt of marks(p)) sDot(pen, st, ...pt, MARK_R, ROLE_TONES.two());
    },
    marks: ({ st }: Ctx, p: Record<StripProp, number>): Mark[] => [
      { pts: [[(p.x0 + p.x1) / 2, p.y0], [(p.x0 + p.x1) / 2, p.y1]], r: half(st, THIN_W) },
      ...marks(p).map((pt): Mark => ({ pts: [pt], r: half(st, 2 * MARK_R) })),
    ],
  };
};

/** the heights of the first peaks of x at a setting c, counted as the picture shows them: marks that stand apart by more than a mark is wide */
export function distinctHeights(c: number, n: number, spec: AxesSpec, box: Zone, apart: number): number {
  const ys = heightsOf(c, n).map((v) => mapIn(box, spec, 0, v)[1]);
  return ys.reduce<number[]>((seen, y) => (seen.some((s) => Math.abs(s - y) < apart) ? seen : [...seen, y]), []).length;
}

// --- the path seen from above ---

// the half width of the world the top view shows, its centre, the stretch of path behind the point, and the corners of the circle
const TOP_REACH = 11.2;
const TOP_CENTRE: Point = [1.2, -1.5];
const TOP_TAIL = 6;
const CIRCLE_N = 48;
const TURN = 2 * Math.PI;

type TopProp = Box4 | "c" | "t";

/** the places the top view draws at: the circle of the limit, the stretch of path behind the point, and the point */
function topParts(p: Record<TopProp, number>) {
  const path = seriesOf(Math.round(p.c * 10) / 10);
  const [cx, cy] = [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2];
  const s = Math.min(p.x1 - p.x0, p.y1 - p.y0) / (2 * TOP_REACH);
  const at = (x: number, y: number): Point => [cx + (x - TOP_CENTRE[0]) * s, cy + (y - TOP_CENTRE[1]) * s];
  const circle = Array.from({ length: CIRCLE_N + 1 }, (_, i): Point => at(p.c * Math.cos((TURN * i) / CIRCLE_N), p.c * Math.sin((TURN * i) / CIRCLE_N)));
  const tail: Point[] = [];
  for (let i = Math.max(0, Math.ceil((p.t - TOP_TAIL) / DT)); i * DT <= p.t; i += SKIP) tail.push(at(path.xs[i * 3], path.xs[i * 3 + 1]));
  const head = stateAt(path, p.t);
  const [ox, oy] = at(0, 0);
  return { circle, tail, head: at(head[0], head[1]), cross: [[[p.x0, oy], [p.x1, oy]], [[ox, p.y0], [ox, p.y1]]] as Point[][] };
}

/** the path seen from above, in the plane of x and y: a circle of the limit, which grows with c, and a point that goes round and is thrown up when it comes to it */
export const topItem: CustomItem<TopProp> = {
  kind: "custom",
  props: ["c", "t", "x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Record<TopProp, number>) => {
    const m = topParts(p);
    for (const line of m.cross) sLine(pen, st, line, ROLE_TONES.muted(), THIN_W);
    sLine(pen, st, m.circle, ROLE_TONES.two(), CURVE_W);
    if (m.tail.length > 1) sLine(pen, st, m.tail, ROLE_TONES.one(), CURVE_W);
    sDot(pen, st, ...m.head, PEAK_R, ROLE_TONES.ink());
  },
  marks: ({ st }: Ctx, p: Record<TopProp, number>): Mark[] => {
    const m = topParts(p);
    return [
      ...m.cross.map((pts): Mark => ({ pts, r: half(st, THIN_W) })),
      { pts: m.circle, r: half(st, CURVE_W) },
      { pts: [m.head], r: half(st, 2 * PEAK_R) },
      ...(m.tail.length > 1 ? [{ pts: m.tail, r: half(st, CURVE_W) } as Mark] : []),
    ];
  },
};

// --- the plot of each peak against the next ---

type HumpProp = Box4 | "n";

/** each peak of x of the chaotic path against the next one, the first `n` pairs, the one after the whole ones fading in */
export const humpOf = (spec: AxesSpec): CustomItem<HumpProp> => ({
  kind: "custom",
  props: ["n", "x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Record<HumpProp, number>) => {
    pairsOf().forEach((pair, k) => withAlpha(pen, p.n - k, () => sDot(pen, st, ...mapIn(frameOf(p), spec, pair[0], pair[1]), PAIR_R, ROLE_TONES.two())));
  },
  marks: ({ st }: Ctx, p: Record<HumpProp, number>): Mark[] =>
    pairsOf().flatMap((pair, k): Mark[] => (p.n - k > SEEN ? [{ pts: [mapIn(frameOf(p), spec, pair[0], pair[1])], r: half(st, 2 * PAIR_R) }] : [])),
});
