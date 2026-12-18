import { fgn, walk } from "@/systems/scaling";

/**
 * the figures and the numbers of the chapter on self-similarity (chapter 1 of the fractals topic): the model coast and the ruler that walks along it, the
 * measures of Richardson, a circle with its inscribed polygons, the Koch curve and the snowflake, the Sierpinski triangle and the Cantor dust, and the maps
 * that put a figure on each of its copies. every number a picture shows is worked out here, and `src/story.fractals.similar.numbers.test.ts` holds
 * them to the table of the chapter. a point is `[x, y]` in the unit of its figure
 */
export type Point = [number, number];
export type Triangle = [Point, Point, Point];

// --- the model coast ---

/** the dimension the model coast is built with: the graph of a fractional Brownian motion of exponent H has dimension 2 - H */
export const COAST_DIMENSION = 1.25;
/** the points of the coast, the seed of its walk, and the width of the coast in kilometres, which is one unit of its figure */
export const COAST_POINTS = 4096;
export const COAST_SEED = 9;
export const COAST_KM = 1500;
/** the rulers of the chapter, in kilometres, the longest first */
export const RULERS_KM = [200, 100, 50] as const;

export type Coast = { pts: Point[]; aspect: number };

/** the height of a model coast over its width: low for a smooth coast, higher with the dimension, so coasts of different roughness differ at a glance */
const coastAspect = (dimension: number): number => 0.15 + 0.5 * Math.sqrt(Math.max(0, dimension - 1.02) / 0.23);

const made = new Map<string, Coast>();

/**
 * the model coast of a dimension: a line without crossings, the height at each distance along the coast. the height is a fractional Brownian walk of exponent
 * 2 - dimension (the graph of such a walk has the dimension), held level at both ends and scaled to a width of 1 and the height `coastAspect`; `aspect` is its height. made
 * once for a dimension and a seed, the same at every opening of the page
 */
export function modelCoastLine(dimension: number, seed: number = COAST_SEED): Coast {
  const key = `${dimension}/${seed}`;
  const known = made.get(key);
  if (known) return known;
  const ys = walk(fgn(2 - dimension, COAST_POINTS, seed));
  const last = ys.length - 1;
  const level = Array.from(ys, (y, i) => y - ys[0] - ((ys[last] - ys[0]) * i) / last);
  const low = Math.min(...level);
  const scale = coastAspect(dimension) / (Math.max(...level) - low);
  const pts = level.map((y, i): Point => [i / last, (y - low) * scale]);
  const coast = { pts, aspect: Math.max(...pts.map((p) => p[1])) };
  made.set(key, coast);
  return coast;
}

/** the model coast of the chapter, of dimension `COAST_DIMENSION` */
export const coastOf = (seed: number = COAST_SEED): Coast => modelCoastLine(COAST_DIMENSION, seed);

const gap = (a: Point, b: Point): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

// the widths of the frame of magnification, in the width of the coast: it starts at 0.3 and each enlargement halves it, four times
const LENS_WIDTHS = [0, 1, 2, 3, 4].map((k) => 0.3 / 2 ** k);

/** how bent the coast is inside a window of this width around a point of it: the length of the line over the distance between its ends, which is 1 for a straight line */
function bendAt(pts: readonly Point[], at: number, width: number): number {
  const reach = Math.round((width / 2) * (pts.length - 1));
  const run = pts.slice(Math.max(0, at - reach), at + reach + 1);
  const length = run.slice(1).reduce((sum, p, i) => sum + gap(run[i], p), 0);
  return length / gap(run[0], run[run.length - 1]);
}

/**
 * the point of the coast where the frame of magnification stands: near the middle of the coast, near the height of its middle, so the frame holds only coast, and where
 * the coast stays bent in every width of the frame (a headland or a bay, not a slope that a small window shows as a straight line)
 */
export function coastLens(): Point {
  const { pts, aspect } = coastOf();
  const [from, to] = [Math.floor(pts.length * 0.3), Math.floor(pts.length * 0.7)];
  let best = from;
  let bestBend = 0;
  for (let i = from; i <= to; i += 1) {
    if (Math.abs(pts[i][1] - aspect / 2) > 0.2 * aspect) continue;
    const bend = Math.min(...LENS_WIDTHS.map((w) => bendAt(pts, i, w)));
    if (bend > bestBend) [best, bestBend] = [i, bend];
  }
  return pts[best];
}

/**
 * the walk of a ruler of a given reach along a line: from its first point, each step puts the ruler's far end on the line, at the first place beyond the last
 * mark that is a reach away from it. `marks` are the places the ruler stands on; the steps are the whole rulers, so the length is the steps times the reach
 */
export function rulerWalk(pts: readonly Point[], reach: number): { marks: Point[]; steps: number } {
  const marks: Point[] = [pts[0]];
  let from: Point = pts[0];
  let k = 0;
  let start: Point = pts[0];
  while (k < pts.length - 1) {
    const end = pts[k + 1];
    if (gap(end, from) < reach) {
      k += 1;
      start = pts[k];
      continue;
    }
    // the point start + t (end - start) that stands a reach from the last mark: the larger root of a quadratic in t
    const [dx, dy] = [end[0] - start[0], end[1] - start[1]];
    const [ex, ey] = [start[0] - from[0], start[1] - from[1]];
    const a = dx * dx + dy * dy;
    const b = 2 * (ex * dx + ey * dy);
    const c = ex * ex + ey * ey - reach * reach;
    const t = Math.max(0, Math.min(1, (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a)));
    from = [start[0] + t * dx, start[1] + t * dy];
    marks.push(from);
    start = from;
  }
  return { marks, steps: marks.length - 1 };
}

/** the walk of a ruler of this many kilometres along the model coast */
export function coastRuler(km: number): { marks: Point[]; steps: number; length: number } {
  const walked = rulerWalk(coastOf().pts, km / COAST_KM);
  return { ...walked, length: walked.steps * km };
}

/** the box-counting dimension of a trace of points in a unit square: the slope of the log of the cells it touches against the log of the cells across, over `scales` */
export function traceDimension(pts: readonly Point[], scales: readonly number[]): number {
  const counts = scales.map((k) => new Set(pts.map(([x, y]) => `${Math.floor(x * k)},${Math.floor(y * k)}`)).size);
  const [xs, ys] = [scales.map(Math.log), counts.map(Math.log)];
  const [mx, my] = [xs.reduce((a, b) => a + b, 0) / xs.length, ys.reduce((a, b) => a + b, 0) / ys.length];
  return xs.reduce((sum, x, i) => sum + (x - mx) * (ys[i] - my), 0) / xs.reduce((sum, x) => sum + (x - mx) ** 2, 0);
}

// --- the measures of Richardson ---

/** the measures of the coast of Britain by Lewis Richardson: the ruler and the length it gave, in kilometres; the source is the label `richardson.note` */
export const RICHARDSON = [
  { ruler: 200, length: 2400 },
  { ruler: 100, length: 2800 },
  { ruler: 50, length: 3400 },
] as const;

/** the power law through the measures, length = scale * ruler^(-power), by a line through the logs; it carries the dashed line of the picture toward the short rulers */
export function richardsonTrend(): { scale: number; power: number; at: (ruler: number) => number } {
  const [xs, ys] = [RICHARDSON.map((m) => Math.log(m.ruler)), RICHARDSON.map((m) => Math.log(m.length))];
  const [mx, my] = [xs.reduce((a, b) => a + b, 0) / xs.length, ys.reduce((a, b) => a + b, 0) / ys.length];
  const slope = xs.reduce((sum, x, i) => sum + (x - mx) * (ys[i] - my), 0) / xs.reduce((sum, x) => sum + (x - mx) ** 2, 0);
  const scale = Math.exp(my - slope * mx);
  return { scale, power: -slope, at: (ruler) => scale * Math.pow(ruler, slope) };
}

// --- the circle and its polygons ---

/** the numbers of sides of the inscribed polygons, each twice the one before, and the length of the circle of radius 1 */
export const SIDES = [6, 12, 24, 48] as const;
export const CIRCLE_LENGTH = 2 * Math.PI;

/** the perimeter of a polygon of n sides inscribed in the circle of radius 1 */
export const polygonPerimeter = (n: number): number => 2 * n * Math.sin(Math.PI / n);

/** the points of a circle of radius 1 with its centre at (0.5, 0.5) of a unit square scaled by 1/2, so the figure fills the square */
export function circlePoints(count = 720): Point[] {
  return Array.from({ length: count + 1 }, (_, i): Point => [0.5 + 0.5 * Math.cos((2 * Math.PI * i) / count), 0.5 + 0.5 * Math.sin((2 * Math.PI * i) / count)]);
}

/** the corners of the polygon of `SIDES[0] * 2^level` sides when the doubling is `level` (whole or in between: the new corners rise from the middles of the sides to the circle), in the square of `circlePoints` */
export function polygonAt(level: number): Point[] {
  const base = Math.floor(level);
  const share = level - base;
  const n = SIDES[0] * 2 ** base;
  const on = (i: number): Point => [0.5 + 0.5 * Math.cos((2 * Math.PI * i) / n), 0.5 + 0.5 * Math.sin((2 * Math.PI * i) / n)];
  const out: Point[] = [];
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [on(i), on(i + 1)];
    out.push(a);
    if (share > 0) {
      const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const angle = (2 * Math.PI * (i + 0.5)) / n;
      const rim: Point = [0.5 + 0.5 * Math.cos(angle), 0.5 + 0.5 * Math.sin(angle)];
      out.push([mid[0] + share * (rim[0] - mid[0]), mid[1] + share * (rim[1] - mid[1])]);
    }
  }
  out.push(out[0]);
  return out;
}

/** the perimeter of the polygon of the doubling `level` in a circle of radius 1: the figure of `polygonAt` has a circle of radius 1/2, so its length is doubled */
export function perimeterAt(level: number): number {
  const pts = polygonAt(level);
  return 2 * pts.slice(1).reduce((sum, p, i) => sum + gap(pts[i], p), 0);
}

// --- the Koch curve and the snowflake ---

/** the factor each step multiplies the length of the curve by, and the number of pieces each segment is replaced by */
export const KOCH_FACTOR = 4 / 3;
export const KOCH_PIECES = 4;
/** the most steps of the Koch curve any picture of the chapter draws */
export const KOCH_MOST = 6;

/** the length of the Koch curve after n steps, the starting segment being 1 */
export const kochLength = (n: number): number => KOCH_FACTOR ** n;
/** the number of segments of the Koch curve after n steps */
export const kochSegments = (n: number): number => KOCH_PIECES ** n;

const SIXTY = Math.PI / 3;

/** the corners of the Koch curve of `level` steps from a to b; `side` is 1 when the new tooth rises to the left of the way from a to b and -1 when it rises to the right */
export function kochPath(a: Point, b: Point, level: number, side: 1 | -1 = 1): Point[] {
  let pts: Point[] = [a, b];
  for (let n = 0; n < level; n += 1) pts = kochNext(pts, side);
  return pts;
}

const kochCache = new Map<number, Point[]>();

/** the corners of the Koch curve of a whole number of steps on the segment from (0, 0) to (1, 0), its teeth up */
export function kochPoints(level: number): Point[] {
  const known = kochCache.get(level);
  if (known) return known;
  const made = kochPath([0, 0], [1, 0], level);
  kochCache.set(level, made);
  return made;
}

/** the corners of the curve after one more step: each segment keeps its ends, its first and second third marks and the tooth between them */
function kochNext(pts: Point[], side: 1 | -1, rise = 1): Point[] {
  const out: Point[] = [];
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const [a, b] = [pts[i], pts[i + 1]];
    const [dx, dy] = [(b[0] - a[0]) / 3, (b[1] - a[1]) / 3];
    const [p1, p3]: [Point, Point] = [[a[0] + dx, a[1] + dy], [a[0] + 2 * dx, a[1] + 2 * dy]];
    const angle = side * SIXTY;
    const tooth: Point = [p1[0] + dx * Math.cos(angle) - dy * Math.sin(angle), p1[1] + dx * Math.sin(angle) + dy * Math.cos(angle)];
    const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    out.push(a, p1, [mid[0] + rise * (tooth[0] - mid[0]), mid[1] + rise * (tooth[1] - mid[1])], p3);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** the corners of the Koch curve while a step is being made: `level` is the steps done, and its fraction is how far the new teeth have risen from the middles of the segments */
export function kochAt(level: number): Point[] {
  const base = Math.floor(level);
  const share = level - base;
  return share > 0 ? kochNext(kochPoints(base), 1, share) : kochPoints(base);
}

/** the height of the Koch curve over its base segment of length 1: the top of its highest tooth, a sixth of the root of three */
export const KOCH_HEIGHT = Math.sqrt(3) / 6;

/** the corners of the Koch curve from a to b at `level` steps, whole or in between (the new teeth part way up): the same as `kochPath` for a whole level */
export function kochPathAt(a: Point, b: Point, level: number, side: 1 | -1 = 1): Point[] {
  const base = Math.floor(level);
  const share = level - base;
  const whole = kochPath(a, b, base, side);
  return share > 0 ? kochNext(whole, side, share) : whole;
}

/** the corners of the snowflake while a step is made: `level` steps done, and its fraction is how far the new teeth have risen; for a whole level it is `snowflakePoints` */
export function snowflakeAt(level: number): Point[] {
  const corners: Point[] = [[0, 0], [1, 0], [0.5, Math.sqrt(3) / 2]];
  const out: Point[] = [];
  corners.forEach((a, i) => out.push(...kochPathAt(a, corners[(i + 1) % 3], level, -1).slice(0, -1)));
  out.push(out[0]);
  return out;
}

/** the area of the Koch snowflake after n steps, in the areas of the starting triangle: it is 1 plus a third of the sum of the teeth, and tends to 8/5 */
export function snowflakeArea(n: number): number {
  let sum = 0;
  for (let k = 0; k < n; k += 1) sum += (4 / 9) ** k;
  return 1 + sum / 3;
}
export const SNOWFLAKE_LIMIT = 8 / 5;
/** the perimeter of the snowflake after n steps, the side of the starting triangle being 1 */
export const snowflakePerimeter = (n: number): number => 3 * kochLength(n);

/** the corners of the snowflake of n steps: a triangle of side 1 with its base along y = 0 and a Koch curve of n steps on each side, its teeth out, counter-clockwise */
export function snowflakePoints(n: number): Point[] {
  const corners: Point[] = [[0, 0], [1, 0], [0.5, Math.sqrt(3) / 2]];
  const out: Point[] = [];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 3];
    out.push(...kochPath(a, b, n, -1).slice(0, -1));
  });
  out.push(out[0]);
  return out;
}

/** the radius of the circle round the snowflake, from the middle of the starting triangle: the farthest corner of the snowflake of `KOCH_MOST` steps, and a little over */
export function snowflakeRadius(): number {
  const centre: Point = [0.5, Math.sqrt(3) / 6];
  return 1.01 * Math.max(...snowflakePoints(KOCH_MOST).map((p) => gap(p, centre)));
}

// --- the Sierpinski triangle and the Cantor dust ---

/** the factor each step multiplies the area of the Sierpinski triangle by */
export const SIEVE_FACTOR = 3 / 4;
/** the factor each step multiplies the length of the Cantor dust by */
export const DUST_FACTOR = 2 / 3;

/** the area left of the Sierpinski triangle after n steps, the starting triangle being 1 */
export const sieveArea = (n: number): number => SIEVE_FACTOR ** n;
/** the length left of the Cantor dust after n steps, the starting segment being 1 */
export const dustLength = (n: number): number => DUST_FACTOR ** n;
/** the number of pieces of the Cantor dust after n steps */
export const dustPieces = (n: number): number => 2 ** n;

/** the triangles that stay after n steps of cutting out the middle of each: 3^n triangles inside the starting one of side 1 with its base along y = 0 */
export function sieveTriangles(n: number): Triangle[] {
  let all: Triangle[] = [[[0, 0], [1, 0], [0.5, Math.sqrt(3) / 2]]];
  for (let k = 0; k < n; k += 1) {
    all = all.flatMap(([a, b, c]): Triangle[] => {
      const [ab, bc, ca]: Point[] = [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2]];
      return [[a, ab, ca], [ab, b, bc], [ca, bc, c]];
    });
  }
  return all;
}

/** the area of a triangle */
export const triangleArea = ([a, b, c]: Triangle): number => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;

/** the pieces of the Cantor dust after n steps, each as its two ends in a segment from 0 to 1: the middle third of each piece is thrown out */
export function dustIntervals(n: number): [number, number][] {
  let all: [number, number][] = [[0, 1]];
  for (let k = 0; k < n; k += 1) all = all.flatMap(([a, b]): [number, number][] => [[a, a + (b - a) / 3], [b - (b - a) / 3, b]]);
  return all;
}

// --- the fern, which is similar to itself for a few scales only ---

/**
 * the rule of a frond of each depth: how many pairs of side branches it has, how long they are against the frond, the angle they leave at (from the way
 * the frond points) and how far the frond leans to the side. the rules differ a little from depth to depth, so the frond, a branch of it and a branch of
 * that branch are alike and are not the same
 */
const FERN = [
  { pairs: 0, ratio: 0, angle: 0, lean: 0 },
  { pairs: 3, ratio: 0.4, angle: 1.0, lean: 0.03 },
  { pairs: 4, ratio: 0.32, angle: 0.95, lean: 0.06 },
  { pairs: 6, ratio: 0.3, angle: 0.9, lean: 0.09 },
] as const;
/** the most depth of a frond: a leaf, its branch, and the branch of that branch, and the leaflets at their ends */
export const FERN_DEPTH = FERN.length - 1;
// a branch near the tip of its frond is shorter by this share of its length
const FERN_TAPER = 0.65;
// the right branch of a pair leaves a little wider than the left
const FERN_SKEW = 0.06;

/** a frond of this depth as one line that runs up its stem and out and back along each branch, from (0, 0) to its tip, in the unit of its own length */
function frond(depth: number): Point[] {
  if (depth === 0) return [[0, 0], [0, 1]];
  const rule = FERN[depth];
  const stem = (t: number): Point => [rule.lean * Math.sin(Math.PI * t), t];
  const out: Point[] = [[0, 0]];
  for (let i = 1; i <= rule.pairs; i += 1) {
    const t = i / (rule.pairs + 1);
    const base = stem(t);
    out.push(base);
    for (const side of [1, -1]) {
      const angle = side * (rule.angle + (side > 0 ? FERN_SKEW : 0));
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const scale = rule.ratio * (1 - FERN_TAPER * t);
      const branch = frond(depth - 1).map(([x, y]): Point => [base[0] + scale * (x * cos + y * sin), base[1] + scale * (-x * sin + y * cos)]);
      out.push(...branch.slice(1), ...branch.slice(0, -1).reverse());
    }
  }
  out.push(stem(1));
  return out;
}

const fernCache = new Map<number, { pts: Point[]; aspect: number }>();

/** the frond of this depth in a unit square: one line, its width 1 and its height `aspect` over its width */
export function fernOf(depth: number): { pts: Point[]; aspect: number } {
  const known = fernCache.get(depth);
  if (known) return known;
  const raw = frond(depth);
  const [x0, x1] = [Math.min(...raw.map((p) => p[0])), Math.max(...raw.map((p) => p[0]))];
  const [y0, y1] = [Math.min(...raw.map((p) => p[1])), Math.max(...raw.map((p) => p[1]))];
  const made = { pts: raw.map(([x, y]): Point => [(x - x0) / (x1 - x0), (y - y0) / (x1 - x0)]), aspect: (y1 - y0) / (x1 - x0) };
  fernCache.set(depth, made);
  return made;
}

// --- the copies, which chapter 2 counts ---

/** how many copies of itself a figure is made of, and how many times each copy is smaller */
export const COPIES = {
  koch: { copies: 4, ratio: 3 },
  sieve: { copies: 3, ratio: 2 },
  dust: { copies: 2, ratio: 3 },
} as const;

/** a map of the plane that makes a similar figure: a turn by `angle`, a scale and a move, applied to the points of a figure */
export type Similarity = { scale: number; angle: number; move: Point };

/** the point a similarity takes a point to */
export function applySimilarity(map: Similarity, [x, y]: Point): Point {
  const [cos, sin] = [Math.cos(map.angle), Math.sin(map.angle)];
  return [map.move[0] + map.scale * (x * cos - y * sin), map.move[1] + map.scale * (x * sin + y * cos)];
}

/** the four maps that put the Koch curve of the segment from (0, 0) to (1, 0) on each of its four copies, in order from the left end */
export const KOCH_MAPS: Similarity[] = [
  { scale: 1 / 3, angle: 0, move: [0, 0] },
  { scale: 1 / 3, angle: SIXTY, move: [1 / 3, 0] },
  { scale: 1 / 3, angle: -SIXTY, move: [1 / 2, Math.sqrt(3) / 6] },
  { scale: 1 / 3, angle: 0, move: [2 / 3, 0] },
];

// --- the experiment under the story: one of four figures, built to a step, seen through a frame ---

export const EXPERIMENT_FIGURES = ["koch", "snow", "sieve", "dust"] as const;
export type ExperimentFigure = (typeof EXPERIMENT_FIGURES)[number];
/** the most steps of the construction the experiment has */
export const EXPERIMENT_MOST = 6;
/** the gap between the rows of the Cantor dust, in the width of the figure */
export const DUST_GAP = 0.1;

export type Bounds = { x0: number; y0: number; x1: number; y1: number };
export type FigureShape = { lines: Point[][]; fills: Triangle[]; bounds: Bounds; frame: Point };
export type FigureRow = { head: string; value: number; digits: number };

const boundsOf = (pts: readonly Point[], margin: number): Bounds => ({
  x0: Math.min(...pts.map((p) => p[0])) - margin,
  y0: Math.min(...pts.map((p) => p[1])) - margin,
  x1: Math.max(...pts.map((p) => p[0])) + margin,
  y1: Math.max(...pts.map((p) => p[1])) + margin,
});

// the room round a figure that its box keeps, in the width of the figure
const SHAPE_MARGIN = 0.04;

/**
 * a figure of the experiment at a step of its construction: its lines, its filled triangles, the box it stands in and the place its frame of magnification starts at. the
 * Koch curve and the snowflake are lines, the Sierpinski triangle is filled, the Cantor dust is a segment and the rows under it
 */
export function figureAt(figure: ExperimentFigure, n: number): FigureShape {
  switch (figure) {
    case "koch": {
      const line = kochPoints(n);
      return { lines: [line], fills: [], bounds: boundsOf([...line, [0.5, KOCH_HEIGHT]], SHAPE_MARGIN), frame: [1 / 6, 0.05] };
    }
    case "snow": {
      const line = snowflakePoints(n);
      return { lines: [line], fills: [], bounds: boundsOf(snowflakePoints(EXPERIMENT_MOST), SHAPE_MARGIN), frame: [0.5, -0.1] };
    }
    case "sieve": {
      const root = Math.sqrt(3) / 2;
      return { lines: [], fills: sieveTriangles(n), bounds: boundsOf([[0, 0], [1, 0], [0.5, root]], SHAPE_MARGIN), frame: [0.25, root / 6] };
    }
    case "dust": {
      const lines = Array.from({ length: n + 1 }, (_, k) => dustIntervals(k).map(([a, b]): [Point, Point] => [[a, -k * DUST_GAP], [b, -k * DUST_GAP]])).flat();
      return { lines, fills: [], bounds: boundsOf([[0, 0], [1, -EXPERIMENT_MOST * DUST_GAP]], SHAPE_MARGIN), frame: [0.15, 0] };
    }
  }
}

/** the numbers a figure shows at a step: the count of its parts, and its length, perimeter or area, with the label id of each and the digits it is written with */
export function figureRows(figure: ExperimentFigure, n: number): FigureRow[] {
  switch (figure) {
    case "koch":
      return [{ head: "panel.pieces", value: kochSegments(n), digits: 0 }, { head: "panel.length", value: kochLength(n), digits: 2 }];
    case "snow":
      return [
        { head: "panel.pieces", value: 3 * kochSegments(n), digits: 0 },
        { head: "perimeter.name", value: snowflakePerimeter(n), digits: 2 },
        { head: "panel.area", value: snowflakeArea(n), digits: 2 },
      ];
    case "sieve":
      return [{ head: "panel.parts", value: 3 ** n, digits: 0 }, { head: "panel.area", value: sieveArea(n), digits: 2 }];
    case "dust":
      return [{ head: "panel.parts", value: dustPieces(n), digits: 0 }, { head: "panel.total", value: dustLength(n), digits: 2 }];
  }
}
