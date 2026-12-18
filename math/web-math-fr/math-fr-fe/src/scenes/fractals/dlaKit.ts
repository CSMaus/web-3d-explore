import { sBox, sDot, sLine, withAlpha } from "@/scenes/kit";
import { unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { heightOf, lineMark, nameGap, widthOf } from "@/scenes/stage/measure";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { lazyOf } from "@/scenes/stage/prepare";
import type { Lazy } from "@/scenes/stage/prepare";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem, Items, Read } from "@/scenes/stage/types";
import { CLUSTER_SEED, COUNTS, KEPT_PATHS, OTHER_SEED, STRAIGHT_SEED, growCluster, growStraight, offsetOf } from "@/systems/aggregate";
import type { Cluster } from "@/systems/aggregate";
import { rngFrom } from "@/systems/growth";

/**
 * the parts of the page on diffusion-limited aggregation that the shared builder does not know, and the ones the second half of the chapter and chapters 4 and 6 take from
 * here: the cluster as a layer under the picture (a grid and the fixed cells, drawn from a bitmap that grows by the cells added and is made again only when the colours
 * change), a path walked by a particle drawn up to a share, filled cells, a dashed circle, the cells that trial particles stopped in, three small drawings of branching things,
 * and the panel of counters. every text on these pictures is made by the sheet, not by an item, and each item declares the line or the box it draws
 */

// --- the clusters of the chapter, grown once and shared ---

/** the first particles of the cluster of the story, enough for the first ten steps; the first of the cluster of 2000 are the same cells */
export const HEAD: Lazy<Cluster> = lazyOf(() => growCluster(KEPT_PATHS, CLUSTER_SEED));
/** the cluster of 2000 particles, the second cluster of step 16 and the cluster of particles that fly straight: each is worked out the first time it is asked for */
export const MAIN: Lazy<Cluster> = lazyOf(() => growCluster(COUNTS.thousand, CLUSTER_SEED));
export const OTHER: Lazy<Cluster> = lazyOf(() => growCluster(COUNTS.thousand, OTHER_SEED));
export const STRAIGHT: Lazy<Cluster> = lazyOf(() => growStraight(COUNTS.thousand, STRAIGHT_SEED));

// --- the window of a picture: cells across a box ---

/** a square box showing `cols` cells across (an odd number, so one cell stands in the middle); `at` is the stage point of the middle of a cell, given as its offset from the middle one */
export type View = { box: Box; cols: number; cell: number; at: (x: number, y: number) => Point };

export function viewOf(box: Box, cols: number): View {
  const cell = (box.x1 - box.x0) / cols;
  const [cx, cy] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
  return { box, cols, cell, at: (x, y) => [cx + x * cell, cy + y * cell] };
}

/** the middle and the cell of the window an item is drawn in, from its box */
const frameOf = (p: Record<BoxProps, number>, cols: number): { cell: number; cx: number; cy: number } => ({ cell: (p.x1 - p.x0) / cols, cx: (p.x0 + p.x1) / 2, cy: (p.y0 + p.y1) / 2 });

/** the line round the window, for the marks that keep a label clear of it: a label stands wholly inside the window or wholly outside */
export const borderMark = (view: View): Mark => ({ pts: [[view.box.x0, view.box.y0], [view.box.x1, view.box.y0], [view.box.x1, view.box.y1], [view.box.x0, view.box.y1], [view.box.x0, view.box.y0]], r: 0 });

/** the box a cell takes, for the marks that keep a label off it */
export function cellBox(view: View, at: Point): Box {
  const [x, y] = view.at(at[0], at[1]);
  return { x0: x - view.cell / 2, y0: y - view.cell / 2, x1: x + view.cell / 2, y1: y + view.cell / 2 };
}

type BoxProps = "x0" | "y0" | "x1" | "y1";

/** the middle cell of the window of an item: what an item that draws on a bitmap, or whose marks may be none, declares of itself, so a label stands anywhere over the cells but on the first particle */
const middleOf = (p: Record<BoxProps, number>, cols: number): Mark => {
  const { cell, cx, cy } = frameOf(p, cols);
  return { box: { x0: cx - cell / 2, y0: cy - cell / 2, x1: cx + cell / 2, y1: cy + cell / 2 } };
};

// --- the cluster as a layer under the picture ---

/** a bitmap the layer draws on: it fills a rectangle of its pixels, and its image is laid over the canvas */
export type Painter = { clear: () => void; fill: (x: number, y: number, w: number, h: number, colour: string, alpha?: number) => void; image: CanvasImageSource };
export type PainterMaker = (pixels: number) => Painter | null;

/** a painter on a canvas of the page; none where the page has no canvas to make one on */
export const canvasPainter: PainterMaker = (pixels) => {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = pixels;
  canvas.height = pixels;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  return {
    clear: () => ctx.clearRect(0, 0, pixels, pixels),
    fill: (x, y, w, h, colour, alpha = 1) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
    },
    image: canvas,
  };
};

// the bitmap is about this many pixels across, and a cell of it is at least this many pixels and at most this many
const BITMAP_PX = 480;
const CELL_LEAST_PX = 3;
const CELL_MOST_PX = 24;
// a cell leaves a line of the grid on its left and top when it is at least this many pixels
const GRID_FROM_PX = 6;
const GRID_ALPHA = 0.35;
// a count a little short of a whole particle still counts it
const WHOLE = 0.001;

export type LayerProps = BoxProps | "count";

export type ClusterLayer = {
  item: CustomItem<LayerProps>;
  /** the cluster the layer shows the first particles of, worked out a step ahead of the reader (`sheet.need`) */
  data: Lazy<Cluster>;
  /** the units of the value `count` for one particle: a slower layer takes more units for each, so a path can be drawn between two particles */
  per: number;
  /** how many cells the window is across, and the offset of its middle cell from the seed */
  cols: number;
  centre: () => Point;
  /** the cells added to the bitmap, the times it was made again, and the frames drawn: a frame that changes nothing adds to the first two by none */
  stats: () => { added: number; rebuilt: number; drawn: number };
  /** the particles the bitmap holds now */
  held: () => number;
};

/**
 * a layer for a cluster: the grid of its window and the first `count / per` fixed cells of `data`, the cells of the cluster in the colour of the figure and the grid in the
 * colour of what helps. the bitmap grows by the cells that were added since the last frame, and is made again only when the number falls or the colours change (the theme),
 * so a frame that changes nothing only lays it over the canvas. the box of the window is the item's own, set by the pose; `cols` cells stand across it
 */
export function clusterLayerOf(spec: { cols: number; data: Lazy<Cluster>; centre?: Point | (() => Point); per?: number; make?: PainterMaker; grid?: boolean }): ClusterLayer {
  const { cols, data, per = 1 } = spec;
  // the middle of the window is given as a point, or by a function that is asked when the first cell is painted, so it may depend on the cluster
  const centreOf = (): Point => (typeof spec.centre === "function" ? spec.centre() : (spec.centre ?? [0, 0]));
  const side = Math.max(CELL_LEAST_PX, Math.min(CELL_MOST_PX, Math.ceil(BITMAP_PX / cols)));
  const pixels = cols * side;
  // the lines of the grid are drawn when a cell is wide enough, unless the layer is asked to have none (an enlargement that must look like the whole it comes from)
  const gridded = spec.grid !== false && side >= GRID_FROM_PX;
  const middle = (cols - 1) / 2;
  const counts = { added: 0, rebuilt: 0, drawn: 0 };
  let painter: Painter | null = null;
  let tried = false;
  let painted = 0;
  let stamp = "";
  /** the pixel cell of a fixed particle in the window, or null where it lies outside it */
  const cellOf = (cluster: Cluster, i: number): Point | null => {
    const [x, y] = offsetOf(cluster.size, cluster.order[i]);
    const centre = centreOf();
    const [col, row] = [x - centre[0] + middle, middle - (y - centre[1])];
    return col >= 0 && col < cols && row >= 0 && row < cols ? [col, row] : null;
  };
  const paint = (cluster: Cluster, i: number): void => {
    const at = cellOf(cluster, i);
    // a cell is drawn inside the lines of the grid when the grid is drawn
    const inset = gridded ? 1 : 0;
    if (at && painter) painter.fill(at[0] * side + inset, at[1] * side + inset, side - inset, side - inset, ROLE_TONES.one());
    counts.added += 1;
    painted = i + 1;
  };
  const rebuild = (): void => {
    painter?.clear();
    if (painter && gridded) {
      for (let k = 0; k <= cols; k += 1) {
        const at = Math.min(k * side, pixels - 1);
        painter.fill(at, 0, 1, pixels, ROLE_TONES.muted(), GRID_ALPHA);
        painter.fill(0, at, pixels, 1, ROLE_TONES.muted(), GRID_ALPHA);
      }
    }
    painted = 0;
    counts.rebuilt += 1;
  };
  const sync = (n: number): Painter | null => {
    if (!tried) {
      painter = (spec.make ?? canvasPainter)(pixels);
      tried = true;
    }
    const colours = `${ROLE_TONES.one()}|${ROLE_TONES.muted()}`;
    if (colours !== stamp || n < painted) {
      stamp = colours;
      rebuild();
    }
    const cluster = data();
    while (painted < Math.min(n, cluster.order.length)) paint(cluster, painted);
    return painter;
  };
  const item: CustomItem<LayerProps> = {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "count"],
    under: true,
    draw: ({ pen, st }: Ctx, p: Record<LayerProps, number>) => {
      const made = sync(Math.max(0, Math.floor(p.count / per + WHOLE)));
      if (!made) return;
      const [left, right] = [Math.min(st.px(p.x0), st.px(p.x1)), Math.max(st.px(p.x0), st.px(p.x1))];
      const [top, bottom] = [Math.min(st.py(p.y0), st.py(p.y1)), Math.max(st.py(p.y0), st.py(p.y1))];
      pen.ctx.imageSmoothingEnabled = false;
      pen.ctx.drawImage(made.image, left, top, right - left, bottom - top);
      counts.drawn += 1;
    },
    // a layer is the ground the picture stands on, so it declares the line round its window and nothing inside it: a label may stand over the cells
    marks: (_: Ctx, p: Record<LayerProps, number>) => [middleOf(p, cols)],
  };
  return { item, data, per, cols, centre: centreOf, stats: () => ({ ...counts }), held: () => painted };
}

// every layer gets a name once, so the steps that name it share one item
const LAYER_NAMES = new WeakMap<ClusterLayer, number>();
let layered = 0;
const layerKey = (layer: ClusterLayer): number => {
  const known = LAYER_NAMES.get(layer);
  if (known !== undefined) return known;
  layered += 1;
  LAYER_NAMES.set(layer, layered);
  return layered;
};

/** the layer over a box with this many particles in it: the item is the same on every step that names the layer, so it stays where it stands; its data is prepared a step ahead */
export function layerAt(s: Sheet, layer: ClusterLayer, box: Box, particles: number, o: Base = {}): string {
  s.need(layer.data);
  return s.use(`dla_layer_${layerKey(layer)}`, layer.item, { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, count: particles * layer.per }, o);
}

/** the number of particles a layer item holds, read from the drawn picture: the whole particles of its value `count` */
export const particlesOf = (read: Read<Items>, item: string, per: number): number => Math.floor(read.value(item, "count") / per + WHOLE);

// --- filled cells ---

/** filled square cells at offsets from the middle cell of the window; each is the mark of a box */
export const squaresOf = (cols: number, colour: () => string, cells: readonly Point[], centre: Point = [0, 0]): CustomItem<BoxProps> => {
  const boxes = (p: Record<BoxProps, number>): Box[] => {
    const { cell, cx, cy } = frameOf(p, cols);
    return cells.map(([x, y]): Box => ({ x0: cx + (x - centre[0]) * cell - cell / 2, y0: cy + (y - centre[1]) * cell - cell / 2, x1: cx + (x - centre[0]) * cell + cell / 2, y1: cy + (y - centre[1]) * cell + cell / 2 }));
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    draw: ({ pen, st }: Ctx, p: Record<BoxProps, number>) => boxes(p).forEach((b) => sBox(pen, st, b.x0, b.y0, b.x1, b.y1, colour())),
    marks: (_: Ctx, p: Record<BoxProps, number>): Mark[] => boxes(p).map((box): Mark => ({ box })),
  };
};

// --- a path walked by a particle ---

export type WalkProps = BoxProps | "which" | "shown";
const HEAD_PX = 4;

/** the stage points of a path up to a number of steps, in runs that lie inside the window: a run is cut where the path leaves it */
function runsOf(path: readonly Point[], steps: number, p: Record<BoxProps, number>, cols: number, centre: Point): { runs: Point[][]; head: Point | null } {
  const { cell, cx, cy } = frameOf(p, cols);
  const [whole, part] = [Math.min(path.length - 1, Math.max(0, Math.floor(steps))), Math.max(0, Math.min(1, steps - Math.floor(steps)))];
  const cells: Point[] = path.slice(0, whole + 1).map((q): Point => [q[0], q[1]]);
  if (part > 0 && whole + 1 < path.length) cells.push([path[whole][0] + part * (path[whole + 1][0] - path[whole][0]), path[whole][1] + part * (path[whole + 1][1] - path[whole][1])]);
  const reach = cols / 2;
  const inside = (q: Point): boolean => Math.abs(q[0] - centre[0]) <= reach && Math.abs(q[1] - centre[1]) <= reach;
  const runs: Point[][] = [];
  let run: Point[] = [];
  for (const q of cells) {
    if (!inside(q)) {
      if (run.length) runs.push(run);
      run = [];
      continue;
    }
    run.push([cx + (q[0] - centre[0]) * cell, cy + (q[1] - centre[1]) * cell]);
  }
  if (run.length) runs.push(run);
  const last = cells[cells.length - 1];
  return { runs, head: last && inside(last) ? [cx + (last[0] - centre[0]) * cell, cy + (last[1] - centre[1]) * cell] : null };
}

/**
 * paths walked by particles, as offsets of the cells they went through from the middle cell, the one named by `which` drawn up to `shown / scale` steps, the part of a step
 * as the part of the line, and a dot at its head. `scale` is the units of `shown` for one step: the engine moves a value at a bounded rate, so it sets how long a path takes to draw.
 * the paths are given by a function, so they are worked out when first drawn
 */
export const walkOf = (cols: number, paths: () => readonly (readonly Point[])[], colour: () => string, o: { weight: number; scale: number; centre?: Point }): CustomItem<WalkProps> => {
  const centre = o.centre ?? [0, 0];
  const laid = (p: Record<WalkProps, number>) => runsOf(paths()[Math.round(p.which)] ?? [], p.shown / o.scale, p, cols, centre);
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "which", "shown"],
    draw: ({ pen, st }: Ctx, p: Record<WalkProps, number>) => {
      const { runs, head } = laid(p);
      for (const run of runs) if (run.length > 1) sLine(pen, st, run, colour(), o.weight);
      if (head) sDot(pen, st, head[0], head[1], HEAD_PX, colour());
    },
    marks: ({ st }: Ctx, p: Record<WalkProps, number>): Mark[] => {
      const { runs, head } = laid(p);
      const lines = runs.filter((run) => run.length > 1).map((run) => lineMark(run, st, o.weight));
      return [...lines, ...(head ? [{ pts: [head], r: HEAD_PX / st.unit } satisfies Mark] : [])];
    },
  };
};

/** the marks of a path, strided, for a label that is set at build time and keeps off the line of the path */
export function pathMarks(view: View, path: readonly Point[], every: number): Mark[] {
  return path.filter((_, i) => i % every === 0).map((q): Mark => ({ pts: [view.at(q[0], q[1])], r: view.cell / 2 }));
}

// --- a circle of dashes ---

export type CircleProps = BoxProps | "r";
const DASHES = 36;
const DASH_PIECES = 3;

/** a dashed circle round the middle cell of the window, its radius `r` in cells set by the pose */
export const circleOf = (cols: number, colour: () => string, weight: number): CustomItem<CircleProps> => {
  const dashes = (p: Record<CircleProps, number>): Point[][] => {
    const { cell, cx, cy } = frameOf(p, cols);
    const r = Math.max(0, p.r) * cell;
    return Array.from({ length: DASHES / 2 }, (_, k): Point[] =>
      Array.from({ length: DASH_PIECES + 1 }, (__, j): Point => {
        const a = ((2 * k + j / DASH_PIECES) / DASHES) * 2 * Math.PI;
        return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      }),
    );
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "r"],
    draw: ({ pen, st }: Ctx, p: Record<CircleProps, number>) => {
      if (p.r > 0) for (const dash of dashes(p)) sLine(pen, st, dash, colour(), weight);
    },
    marks: ({ st }: Ctx, p: Record<CircleProps, number>): Mark[] => (p.r > 0 ? dashes(p).map((pts): Mark => ({ pts, r: half(st, weight) })) : []),
  };
};

// --- the cells that trial particles stopped in ---

export type HitsProps = BoxProps | "probes";
/** the dot of a cell hit once, and the most a dot grows to, as shares of a cell's width */
const DOT_LEAST = 0.12;
const DOT_MOST = 0.42;
const TINT_LEAST = 0.2;
const TINT_MOST = 0.75;

/** how many trial particles stopped in each cell among the first `n` released, and the most in one cell among all of them */
export function hitsAmong(sites: readonly Point[], n: number): { cells: { at: Point; hits: number }[] } {
  const found = new Map<string, { at: Point; hits: number }>();
  for (const at of sites.slice(0, Math.max(0, n))) {
    const key = `${at[0]},${at[1]}`;
    const known = found.get(key);
    if (known) known.hits += 1;
    else found.set(key, { at, hits: 1 });
  }
  return { cells: [...found.values()] };
}

/**
 * the cells where trial particles stopped, among the first `probes * unit` of them released: each cell is tinted by its share of the most visited one and carries a dot that grows
 * with the same share, so the tips and the bays differ by the size of the mark and not by colour alone. `most` is the hits of the most visited cell of all the trial particles
 */
export const hitsOf = (cols: number, sites: () => readonly Point[], most: () => number, tint: () => string, ink: () => string, unit: number): CustomItem<HitsProps> => {
  const drawn = (p: Record<HitsProps, number>) => {
    const { cell, cx, cy } = frameOf(p, cols);
    const top = most();
    return hitsAmong(sites(), Math.round(p.probes * unit)).cells.map(({ at, hits }) => ({ x: cx + at[0] * cell, y: cy + at[1] * cell, cell, share: Math.min(1, hits / top) }));
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "probes"],
    draw: ({ pen, st }: Ctx, p: Record<HitsProps, number>) => {
      for (const c of drawn(p)) {
        withAlpha(pen, TINT_LEAST + (TINT_MOST - TINT_LEAST) * c.share, () => sBox(pen, st, c.x - c.cell / 2, c.y - c.cell / 2, c.x + c.cell / 2, c.y + c.cell / 2, tint()));
        sDot(pen, st, c.x, c.y, (DOT_LEAST + (DOT_MOST - DOT_LEAST) * Math.sqrt(c.share)) * c.cell * st.unit, ink());
      }
    },
    marks: (_: Ctx, p: Record<HitsProps, number>): Mark[] => [middleOf(p, cols), ...drawn(p).map((c): Mark => ({ box: { x0: c.x - c.cell / 2, y0: c.y - c.cell / 2, x1: c.x + c.cell / 2, y1: c.y + c.cell / 2 } }))],
  };
};

/** the scale of the tints and the dots: five cells from none to the most, drawn in a row in the box; the numbers under its ends are the sheet's */
export const rampOf = (tint: () => string, ink: () => string): CustomItem<BoxProps> => {
  const STEPS = 5;
  const cells = (p: Record<BoxProps, number>): { box: Box; share: number }[] => {
    const w = (p.x1 - p.x0) / STEPS;
    return Array.from({ length: STEPS }, (_, k) => ({ box: { x0: p.x0 + k * w, y0: p.y0, x1: p.x0 + (k + 1) * w, y1: p.y1 }, share: k / (STEPS - 1) }));
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    draw: ({ pen, st }: Ctx, p: Record<BoxProps, number>) => {
      for (const { box, share } of cells(p)) {
        withAlpha(pen, TINT_LEAST + (TINT_MOST - TINT_LEAST) * share, () => sBox(pen, st, box.x0, box.y0, box.x1, box.y1, tint()));
        sDot(pen, st, (box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, (DOT_LEAST + (DOT_MOST - DOT_LEAST) * Math.sqrt(share)) * (box.x1 - box.x0) * st.unit, ink());
      }
    },
    marks: (_: Ctx, p: Record<BoxProps, number>): Mark[] => cells(p).map(({ box }): Mark => ({ box })),
  };
};

// --- three drawings of branching things ---

export type Thing = "frost" | "wire" | "stone";
type Line = { pts: Point[]; weight: number; outline: boolean };

// the seed of each drawing, the pieces of a stem and the share of the places along it that a side branch grows from
const THING_SEED: Record<Thing, number> = { frost: 7, wire: 3, stone: 5 };
const STEM_PIECES = 5;
const BRANCH_CHANCE = 0.85;
const BEND = 0.35;
const OUTLINE_POINTS = 14;

/**
 * a branching drawing in the unit square: a thing that is drawn by growing stems with side branches that grow side branches, as frost on a pane (stems from a corner), a metal
 * deposit on a wire (branches on both sides of a straight line) and a dark pattern on a stone (stems from the bottom of an uneven outline). the same maker draws all three, so
 * they are alike in the way they branch; each is made from its own seed, so the same at every opening
 */
export function thingOf(kind: Thing): Line[] {
  const rand = rngFrom(THING_SEED[kind]);
  const lines: Line[] = [];
  const stem = (x: number, y: number, angle: number, length: number, depth: number, spread: number): void => {
    const pts: Point[] = [[x, y]];
    const angles: number[] = [angle];
    let [px, py, a] = [x, y, angle];
    for (let k = 0; k < STEM_PIECES; k += 1) {
      a += (rand() - 0.5) * BEND;
      px += (Math.cos(a) * length) / STEM_PIECES;
      py += (Math.sin(a) * length) / STEM_PIECES;
      pts.push([px, py]);
      angles.push(a);
    }
    lines.push({ pts, weight: 1.5, outline: false });
    if (depth === 0) return;
    for (let k = 1; k < STEM_PIECES; k += 1) {
      if (rand() > BRANCH_CHANCE) continue;
      const side = k % 2 === 0 ? 1 : -1;
      stem(pts[k][0], pts[k][1], angles[k] + side * (spread + rand() * 0.4), length * (0.62 - 0.07 * k), depth - 1, spread);
    }
  };
  if (kind === "frost") {
    for (const a of [0.45, 0.8, 1.15]) stem(0, 0, a, 1.1, 3, 0.7);
    lines.push({ pts: [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]], weight: 1, outline: true });
  } else if (kind === "wire") {
    for (let k = 0; k < 8; k += 1) {
      stem(0.5, 0.06 + k * 0.12, k % 2 === 0 ? 0 : Math.PI, 0.45, 2, 0.8);
      stem(0.5, 0.12 + k * 0.12, k % 2 === 0 ? Math.PI : 0, 0.4, 2, 0.8);
    }
    lines.push({ pts: [[0.5, 0], [0.5, 1]], weight: 3, outline: true });
  } else {
    for (const a of [1.35, 1.8]) stem(0.5, 0.05, a, 0.95, 3, 0.55);
    const blob = Array.from({ length: OUTLINE_POINTS + 1 }, (_, k): Point => {
      const a = (2 * Math.PI * (k % OUTLINE_POINTS)) / OUTLINE_POINTS;
      const r = 0.46 * (0.88 + 0.12 * rand());
      return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)];
    });
    lines.push({ pts: blob, weight: 1, outline: true });
  }
  // the drawing fits the unit square whatever the stems did
  const all = lines.flatMap((l) => l.pts);
  const [x0, x1] = [Math.min(...all.map((q) => q[0])), Math.max(...all.map((q) => q[0]))];
  const [y0, y1] = [Math.min(...all.map((q) => q[1])), Math.max(...all.map((q) => q[1]))];
  const scale = 1 / Math.max(x1 - x0, y1 - y0);
  const [ox, oy] = [(1 - (x1 - x0) * scale) / 2, (1 - (y1 - y0) * scale) / 2];
  return lines.map((l) => ({ ...l, pts: l.pts.map((q): Point => [ox + (q[0] - x0) * scale, oy + (q[1] - y0) * scale]) }));
}

/** a drawing of one of the things, in the colour of the figure with its outline in the colour of what helps, fitted to its box */
export const thingItem = (kind: Thing): CustomItem<BoxProps> => {
  const lines = thingOf(kind);
  const placed = (p: Record<BoxProps, number>): { pts: Point[]; weight: number; outline: boolean }[] =>
    lines.map((l) => ({ ...l, pts: l.pts.map(([u, v]): Point => [p.x0 + u * (p.x1 - p.x0), p.y0 + v * (p.y1 - p.y0)]) }));
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    draw: ({ pen, st }: Ctx, p: Record<BoxProps, number>) => {
      for (const l of placed(p)) sLine(pen, st, l.pts, l.outline ? ROLE_TONES.muted() : ROLE_TONES.one(), l.weight);
    },
    marks: ({ st }: Ctx, p: Record<BoxProps, number>): Mark[] => placed(p).map((l): Mark => ({ pts: l.pts, r: half(st, l.weight) })),
  };
};

// --- the panel of counters ---

type Follow = (read: Read<Items>) => number;
export type Row = { head: string; start: number; follow: Follow; whole?: boolean; unit?: string; digits?: number; fixed?: number; tone?: Tone };

// the room above the first row and between two rows in heights of a number, and the gap between a head and the value under it in pixels
const TOP_GAP = 0.6;
const ROW_GAP = 0.9;
const LINE_GAP_PX = 14;
// the gap between a head and its value on a phone, in name gaps
const HEAD_GAPS = 2;

/**
 * the counters of a step, one under another: a head (a label of the page) and its value, which follows the drawn picture through a link. on a wide stage a head stands over its
 * value; on a phone the value stands on the line of its head, in a column of its own. gives the names of the values and the height the counters end at, for what stands under them
 */
export function rowsOf(s: Sheet, box: Box, rows: Row[]): { values: string[]; bottom: number } {
  const [lab, num] = [heightOf(s, "label"), heightOf(s, "number")];
  const column = box.x0 + Math.max(...rows.map((row) => widthOf(s, s.book.word(row.head), "label"))) + HEAD_GAPS * nameGap(s);
  const lineGap = unitsOf(s.narrow, LINE_GAP_PX);
  const values: string[] = [];
  let y = box.y1 - TOP_GAP * num;
  for (const row of rows) {
    const under = !s.narrow;
    s.label(row.head, box.x0, y - lab / 2, { align: "left" });
    const name = s.num(under ? box.x0 : column, under ? y - lab - lineGap - num / 2 : y - lab / 2, row.start, { align: "left", whole: row.whole, unit: row.unit, digits: row.digits, fixed: row.fixed, tone: row.tone, solo: true });
    s.link(name, "value", row.follow);
    values.push(name);
    y -= (under ? lab + lineGap + num : Math.max(lab, num)) + ROW_GAP * num;
  }
  return { values, bottom: y };
}
