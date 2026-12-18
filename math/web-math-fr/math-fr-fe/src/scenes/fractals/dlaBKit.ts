import { ZOOM_FRAMES, RADIUS_TO } from "@/scenes/fractals/dlaBActs";
import { HEAD, MAIN, OTHER, STRAIGHT, clusterLayerOf } from "@/scenes/fractals/dlaKit";
import type { ClusterLayer } from "@/scenes/fractals/dlaKit";
import { sFrame, sLine, sRing, withAlpha, sDot } from "@/scenes/kit";
import { frameBox } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { beamOf, lensBox } from "@/scenes/stage/lens";
import { fitFigure } from "@/scenes/stage/measure";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { lazyOf } from "@/scenes/stage/prepare";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { COUNTS, GRID, PROBES, PROBE_SEED, RADIUS_FROM, cellsWithin, dimensionOf, doubling, fixedOffsets, massWithin, offsetOf, probeSites, tipsOf } from "@/systems/aggregate";
import type { Cluster } from "@/systems/aggregate";

/**
 * the parts of the second half of the page on diffusion-limited aggregation (steps 11 to 20): the layers of the clusters of 2000 particles, the numbers that the pictures state, the
 * frame of magnification with the branches it stands on, the figures for the comparison with a line and a solid circle, the arcs round a needle, and the tip of a branch seen in a
 * window of its own. the clusters are those of `dlaKit.ts`; every number is worked out from them, and each is worked out the first time it is asked for
 */

// --- the layers of the clusters of 2000 particles ---

/** the cells across the window of a cluster of 2000 particles: the same window the chapter on rewriting draws its last picture in, so the two drawings of the cluster agree */
export const THOUSAND_COLS = 167;
/** the units of the count of a layer for one particle: the engine moves a count at 60 units a second, so a tenth of a unit per particle makes 600 particles a second, and 2000 take about three seconds */
export const PER = 0.1;

/** the layer of the cluster of 2000 particles of the story, the new one of step 16 and the one of particles that fly straight: the same window and the same speed of growth */
export const BIG: ClusterLayer = clusterLayerOf({ cols: THOUSAND_COLS, data: MAIN, per: PER });
export const OTHER_BIG: ClusterLayer = clusterLayerOf({ cols: THOUSAND_COLS, data: OTHER, per: PER });
export const STRAIGHT_BIG: ClusterLayer = clusterLayerOf({ cols: THOUSAND_COLS, data: STRAIGHT, per: PER });
/** the cluster of the story again, for step 19, which starts it from 100 particles beside the one of particles that fly straight: a layer of its own, so the cluster of 2000 of the steps before does not shrink to 100 on the screen */
export const WALK_BIG: ClusterLayer = clusterLayerOf({ cols: THOUSAND_COLS, data: MAIN, per: PER });

/** the dimension a cluster has when it holds this many particles, as the experiment finds it; none (0) while there are too few to tell */
export const dimensionAt = (data: () => Cluster, particles: number): number => dimensionOf(data(), Math.max(0, Math.min(COUNTS.thousand, Math.round(particles)))) ?? 0;

// --- the numbers of the steps empty, mass and dim ---

/** the radius of the circle of step 13, in cells */
export const EMPTY_RADIUS = 60;
/** the particles and the cells in that circle */
export const EMPTY = lazyOf(() => ({ particles: massWithin(MAIN(), COUNTS.thousand, EMPTY_RADIUS), cells: cellsWithin(EMPTY_RADIUS) }));

/** the radii of the slider of step 14 */
export const RADII: number[] = Array.from({ length: RADIUS_TO - RADIUS_FROM + 1 }, (_, k) => RADIUS_FROM + k);
/** the dimension of the cluster as the doublings of the slider give it, their mean as a power of 2, and the factor that power is: the numbers of step 15 */
export const GROWTH = lazyOf(() => {
  const power = RADII.reduce((sum, r) => sum + Math.log2(doubling(MAIN(), COUNTS.thousand, r)), 0) / RADII.length;
  return { power, factor: 2 ** power };
});

// --- the frame of magnification of step 17 ---

/** the cells across the window of an enlargement, which is also the cells the frame holds across */
export const ZOOM_COLS = 61;
/** how far a frame stands in from the end of its branch, in cells: the end of the branch is inside it */
const ZOOM_IN = 18;
/** the units of the value `at` of the frame for one branch: the engine moves a value at a bounded rate, so the frame takes a moment to go from one branch to the next */
const ZOOM_UNITS = 12;

/** the middles of the frames: for each fifth of the turn round the cluster, clockwise from the top, the end of the branch that reaches farthest, moved in toward the middle */
export const ZOOM_AT = lazyOf((): Point[] => {
  const cells = fixedOffsets(MAIN(), COUNTS.thousand);
  const turn = 2 * Math.PI;
  // the number of the fifth of the turn a cell lies in, counted clockwise from the top
  const sector = ([x, y]: Point): number => Math.floor(((((Math.PI / 2 - Math.atan2(y, x)) % turn) + turn) % turn) / (turn / ZOOM_FRAMES));
  const ends: Point[] = Array.from({ length: ZOOM_FRAMES }, () => [0, 0]);
  for (const cell of cells) if (Math.hypot(...cell) > Math.hypot(...ends[sector(cell)])) ends[sector(cell)] = cell;
  return ends.map(([x, y]): Point => {
    const far = Math.hypot(x, y) || 1;
    return [(x * (far - ZOOM_IN)) / far, (y * (far - ZOOM_IN)) / far];
  });
});

/** the layer of each enlargement: the window of the frame, drawn from the same cluster with no lines of the grid, so it is the same kind of picture as the whole */
export const ZOOM_LAYERS: ClusterLayer[] = Array.from({ length: ZOOM_FRAMES }, (_, k) => clusterLayerOf({ cols: ZOOM_COLS, data: MAIN, centre: () => ZOOM_AT()[k], grid: false }));

type Where = { wide: Frame; narrow: Frame };
// the room of the cluster and of the enlargement: side by side on both stages, so the two are the same size
const ZOOM_AREAS: { cluster: Where; big: Where } = {
  cluster: { wide: [3, 48, 6, 94], narrow: [2, 49, 22, 72] },
  big: { wide: [52, 97, 6, 94], narrow: [51, 98, 22, 72] },
};

/** the box of the cluster and of the enlargement on a stage */
export function zoomPlan(narrow: boolean): { cluster: Box; big: Box } {
  const box = (where: Where): Box => fitFigure(frameBox(narrow, narrow ? where.narrow : where.wide), 1);
  return { cluster: box(ZOOM_AREAS.cluster), big: box(ZOOM_AREAS.big) };
}

/** the stage point of the middle of the frame of a branch */
export function zoomPoint(k: number, narrow: boolean): Point {
  const { cluster } = zoomPlan(narrow);
  const [cell, at] = [(cluster.x1 - cluster.x0) / THOUSAND_COLS, ZOOM_AT()[k]];
  return [(cluster.x0 + cluster.x1) / 2 + at[0] * cell, (cluster.y0 + cluster.y1) / 2 + at[1] * cell];
}

/** the branch whose frame stands nearest to a stage point: a press or a drag on the picture puts the frame there */
export function zoomAt(x: number, y: number, narrow: boolean): number {
  const near = (k: number): number => Math.hypot(zoomPoint(k, narrow)[0] - x, zoomPoint(k, narrow)[1] - y);
  return Array.from({ length: ZOOM_FRAMES }, (_, k) => k).reduce((best, k) => (near(k) < near(best) ? k : best), 0);
}

export type FrameProps = "x0" | "y0" | "x1" | "y1" | "at" | "tx0" | "ty0" | "tx1" | "ty1";

/** the frame on the cluster and the two lines to its enlargement: the value `at` is the branch in units, a value between two branches is the frame on its way */
export const zoomFrameOf = (): CustomItem<FrameProps> => {
  const parts = (p: Record<FrameProps, number>): { own: Box; target: Box; beams: [Point, Point][] } => {
    const [cell, cx, cy] = [(p.x1 - p.x0) / THOUSAND_COLS, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2];
    const [k, last] = [Math.max(0, Math.min(ZOOM_FRAMES - 1, p.at / ZOOM_UNITS)), ZOOM_FRAMES - 1];
    const [a, b, t] = [Math.floor(k), Math.min(last, Math.floor(k) + 1), k - Math.floor(k)];
    const at = ZOOM_AT();
    const [mx, my] = [at[a][0] + (at[b][0] - at[a][0]) * t, at[a][1] + (at[b][1] - at[a][1]) * t];
    const own = lensBox(cx + mx * cell, cy + my * cell, (ZOOM_COLS / 2) * cell, 1);
    const target: Box = { x0: p.tx0, y0: p.ty0, x1: p.tx1, y1: p.ty1 };
    return { own, target, beams: beamOf(own, target) };
  };
  const corners = (b: Box): Point[] => [[b.x0, b.y1], [b.x1, b.y1], [b.x1, b.y0], [b.x0, b.y0], [b.x0, b.y1]];
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "at", "tx0", "ty0", "tx1", "ty1"],
    draw: ({ pen, st }: Ctx, p: Record<FrameProps, number>) => {
      const { own, target, beams } = parts(p);
      for (const f of [own, target]) sFrame(pen, st, f.x0, f.y0, f.x1, f.y1, ROLE_TONES.two(), 1.5);
      for (const line of beams) sLine(pen, st, line, ROLE_TONES.two(), 1);
    },
    marks: ({ st }: Ctx, p: Record<FrameProps, number>): Mark[] => {
      const { own, target, beams } = parts(p);
      return [...[own, target].map((f): Mark => ({ pts: corners(f), r: half(st, 1.5) })), ...beams.map((line): Mark => ({ pts: line, r: half(st, 1), through: true }))];
    },
  };
};

/** the units of the value `at` of the frame for the branch `k` */
export const zoomUnits = (k: number): number => k * ZOOM_UNITS;

// --- the line and the solid circle of the comparison, each as it is and with its size doubled ---

export type BoxProps = "x0" | "y0" | "x1" | "y1";
/** a segment, or a solid circle, drawn in the box at its size and at twice it: the small one in the role of the first start, the doubled one in the role of the comparison */
export const doubledOf = (kind: "line" | "disc"): CustomItem<BoxProps> => {
  const parts = (p: Record<BoxProps, number>): { x: number; y: number; r: number; w: number } => ({ x: (p.x0 + p.x1) / 2, y: (p.y0 + p.y1) / 2, r: Math.min(p.x1 - p.x0, p.y1 - p.y0) / 2, w: p.x1 - p.x0 });
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    draw: ({ pen, st }: Ctx, p: Record<BoxProps, number>) => {
      const { x, y, r, w } = parts(p);
      if (kind === "line") {
        // two segments one over the other: the doubled one is twice as long and thicker
        sLine(pen, st, [[x - w / 2, y - r * 0.18], [x + w / 2, y - r * 0.18]], ROLE_TONES.sky(), 3);
        sLine(pen, st, [[x - w / 4, y + r * 0.18], [x + w / 4, y + r * 0.18]], ROLE_TONES.ink(), 2);
        return;
      }
      withAlpha(pen, 0.18, () => sDot(pen, st, x, y, r * st.unit, ROLE_TONES.sky()));
      sRing(pen, st, x, y, r, ROLE_TONES.sky(), 3);
      withAlpha(pen, 0.45, () => sDot(pen, st, x, y, (r / 2) * st.unit, ROLE_TONES.ink()));
      sRing(pen, st, x, y, r / 2, ROLE_TONES.ink(), 2);
    },
    marks: ({ st }: Ctx, p: Record<BoxProps, number>): Mark[] => {
      const { x, y, r, w } = parts(p);
      return kind === "line" ? [{ pts: [[x - w / 2, y], [x + w / 2, y]], r: 0.18 * r + half(st, 3) }] : [{ box: { x0: x - r, y0: y - r, x1: x + r, y1: y + r } }];
    },
  };
};

// --- the tip of a branch, seen in a window of its own (step 20) ---

/** the cells across the two windows of the last step */
export const TIP_COLS = 15;
const TIP_REACH = 7;
const NEEDLE_LENGTH = 9;
// the cells within this many cells of the tip of the needle carry a mark of the field, which falls off as the square of the distance over this many
const FIELD_REACH = 6.5;
const FIELD_SCALE = 2.2;
export const FIELD_MOST = 20;

/** the tip of the cluster of 100 particles that reaches farthest, as an offset from the first particle */
export const TIP = lazyOf((): Point => tipsOf(HEAD(), COUNTS.hundred)[0]);
/** the direction from the middle of the cluster to that tip, a unit vector */
export const AIM = lazyOf((): Point => {
  const [x, y] = TIP();
  const far = Math.hypot(x, y) || 1;
  return [x / far, y / far];
});

/** the window of the cluster round its tip */
export const TIP_LAYER: ClusterLayer = clusterLayerOf({ cols: TIP_COLS, data: HEAD, centre: () => TIP() });

/** the trial particles of step 9 that stopped within the window round the tip, as offsets from the tip */
export const TIP_HITS = lazyOf((): Point[] => {
  const [tx, ty] = TIP();
  return probeSites(HEAD(), COUNTS.hundred, PROBES, PROBE_SEED)
    .map((cell): Point => [offsetOf(GRID, cell)[0] - tx, offsetOf(GRID, cell)[1] - ty])
    .filter(([x, y]) => Math.abs(x) <= TIP_REACH && Math.abs(y) <= TIP_REACH);
});
/** the most trial particles that stopped in one cell of that window */
export const TIP_MOST = lazyOf((): number => {
  const hits = new Map<string, number>();
  for (const [x, y] of TIP_HITS()) hits.set(`${x},${y}`, (hits.get(`${x},${y}`) ?? 0) + 1);
  return Math.max(1, ...hits.values());
});

/** the cells of a needle with its point at the middle of the window, pointing out along the direction the branch points: a line of cells and, from the fourth cell, a cell at each side of it */
export const NEEDLE = lazyOf((): Point[] => {
  const [ux, uy] = AIM();
  const cells = new Map<string, Point>();
  for (let t = 0; t < NEEDLE_LENGTH; t += 1) {
    const [bx, by] = [-ux * t, -uy * t];
    const spread = t >= 4 ? [0, 1, -1] : [0];
    for (const s of spread) {
      const c: Point = [Math.round(bx - uy * s), Math.round(by + ux * s)];
      cells.set(`${c[0]},${c[1]}`, c);
    }
  }
  return [...cells.values()];
});
/** the needle as a cluster, so it is drawn by a layer of the same kind as the cluster is: the same cells and the same lines of the grid */
const NEEDLE_CLUSTER = lazyOf((): Cluster => ({ size: GRID, half: GRID >> 1, order: NEEDLE().map(([x, y]) => (GRID >> 1) * GRID - y * GRID + (GRID >> 1) + x), paths: [[]] }));
export const NEEDLE_LAYER: ClusterLayer = clusterLayerOf({ cols: TIP_COLS, data: NEEDLE_CLUSTER });
export const needleCount = (): number => NEEDLE().length;

/** the cells round the needle that carry a mark of the strength of the field, each repeated as often as its strength says, so they are drawn as the marks of trial particles are */
export const FIELD = lazyOf((): Point[] => {
  const held = new Set(NEEDLE().map(([x, y]) => `${x},${y}`));
  const out: Point[] = [];
  for (let x = -TIP_REACH; x <= TIP_REACH; x += 1) {
    for (let y = -TIP_REACH; y <= TIP_REACH; y += 1) {
      const d = Math.hypot(x, y);
      if (held.has(`${x},${y}`) || d > FIELD_REACH) continue;
      const strength = 1 / (1 + (d / FIELD_SCALE) ** 2);
      for (let k = 0; k < Math.max(1, Math.round(FIELD_MOST * strength)); k += 1) out.push([x, y]);
    }
  }
  return out;
});

export type ArcProps = BoxProps;
const ARC_RADII = [1.6, 2.5, 3.8, 5.6];
const ARC_SPAN = (100 * Math.PI) / 180;
const ARC_PIECES = 24;

/** lines round the point of the needle, each a part of a circle on the side the needle points to, the lines closer together near the point */
export const arcsOf = (cols: number): CustomItem<ArcProps> => {
  const lines = (p: Record<ArcProps, number>): Point[][] => {
    const [cell, cx, cy] = [(p.x1 - p.x0) / cols, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2];
    const [ux, uy] = AIM();
    const aim = Math.atan2(uy, ux);
    return ARC_RADII.map((r) => Array.from({ length: ARC_PIECES + 1 }, (_, k): Point => {
      const a = aim - ARC_SPAN + (2 * ARC_SPAN * k) / ARC_PIECES;
      return [cx + r * cell * Math.cos(a), cy + r * cell * Math.sin(a)];
    }));
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    draw: ({ pen, st }: Ctx, p: Record<ArcProps, number>) => {
      for (const line of lines(p)) sLine(pen, st, line, ROLE_TONES.muted(), 1.5);
    },
    marks: ({ st }: Ctx, p: Record<ArcProps, number>): Mark[] => lines(p).map((pts): Mark => ({ pts, r: half(st, 1.5) })),
  };
};
