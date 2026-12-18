import { dlaCreate, dlaLaunch, massDim, rngFrom } from "@/systems/growth";
import type { Dla } from "@/systems/growth";

/**
 * the numbers of the chapter on diffusion-limited aggregation (chapter 5 of the fractals topic): a cluster grown from one fixed particle by particles that wander at
 * random and stop beside it, the path of one particle, trial particles that are not kept and only show where they would touch, the particles in a circle of a given
 * radius, the dimension, and a cluster grown from particles that fly straight. the growth is the one of the experiment under the story (`dlaLaunch` of
 * `src/systems/growth.ts`): there is one rule of sticking, a particle stops in a cell that shares a side with a fixed one. every number a picture shows is worked
 * out here, and `src/story.fractals.dla.numbers.test.ts` holds them to the table of the chapter. a cluster is grown once for a seed and the picture of k particles is
 * the first k of it, because the particles are fixed one after the other
 */

/** the widest grid of the experiment, in cells across (its slider runs from 81 to 201), so a cluster of 2000 particles never reaches the edge; how far a wanderer may stray (times the ring it was released on) and how long it may wander */
export const GRID = 201;
export const KILL = 2.5;
export const WANDER_CAP = 6000;

/** the seeds of the pictures: the cluster of the story, the second cluster of step 16, the trial particles, the cluster of particles that fly straight */
export const CLUSTER_SEED = 10;
export const OTHER_SEED = 2;
export const PROBE_SEED = 1;
export const STRAIGHT_SEED = 1;

/** the particles of the cluster of the story at the steps of the history, and the number of trial particles of step 9 */
export const COUNTS = { seed: 1, two: 2, hundred: 100, thousand: 2000 } as const;
export const PROBES = 500;
/** the cluster of this many particles is grown to the end once; the paths of the first `KEPT_PATHS` particles are kept, the others are not needed */
export const KEPT_PATHS = 110;
/** the outer quarter of a cluster is the part of its reach that lies beyond this share of it */
export const OUTER_FROM = 0.75;
/** the shares of the reach that the circles of the dimension are drawn at, as in the experiment */
export const SHARES = [0.1, 0.17, 0.28, 0.41, 0.59];
/** the radii, in cells, that the slider of step 14 takes for the cluster of the story: from this one in whole cells up to the one the doubled circle still fits in the cluster at */
export const RADIUS_FROM = 6;
/** a doubled circle is kept inside this share of the reach of the cluster, so it does not hold the empty space round it */
export const DOUBLE_INSIDE = 0.35;

export type Point = [number, number];

/** a cluster: the fixed cells in the order they were fixed (flat indices of the grid, the first the seed at the centre) and the cells walked by each of the first particles */
export type Cluster = { size: number; half: number; order: number[]; paths: number[][] };

/** the offset of a flat cell from the centre of the grid, x to the right and y up */
export const offsetOf = (size: number, cell: number): Point => [(cell % size) - (size >> 1), (size >> 1) - Math.floor(cell / size)];

/** the offsets of the first `count` fixed cells */
export const fixedOffsets = (c: Cluster, count: number): Point[] => c.order.slice(0, count).map((cell) => offsetOf(c.size, cell));

/** whether a cell of a grid shares a side with a fixed cell: the rule of sticking, the same for every kind of particle of the chapter */
export const touches = (grid: Uint8Array, size: number, x: number, y: number): boolean =>
  grid[(y - 1) * size + x] === 1 || grid[(y + 1) * size + x] === 1 || grid[y * size + x - 1] === 1 || grid[y * size + x + 1] === 1;

/** a cluster of this many particles for a seed, grown by the wandering of the experiment */
export function growCluster(particles: number, seed: number): Cluster {
  const st = dlaCreate(GRID, seed);
  const paths: number[][] = [[]];
  let guard = 0;
  while (st.order.length < particles && !st.done && guard < particles * 400) {
    guard += 1;
    const before = st.order.length;
    if (dlaLaunch(st, KILL, WANDER_CAP, before < KEPT_PATHS ? 1 : 0) && before < KEPT_PATHS) paths.push(st.tracks[st.tracks.length - 1]);
  }
  return { size: GRID, half: GRID >> 1, order: st.order, paths };
}

/** how far the first `count` particles reach from the centre, in cells */
export function reachOf(c: Cluster, count: number): number {
  return fixedOffsets(c, count).reduce((far, [x, y]) => Math.max(far, Math.hypot(x, y)), 0);
}

/** the particles among the first `count` that lie within a circle of radius `r` round the first particle */
export const massWithin = (c: Cluster, count: number, r: number): number => fixedOffsets(c, count).filter(([x, y]) => Math.hypot(x, y) <= r).length;

/** the cells of the grid that lie within a circle of radius `r` round the centre cell */
export function cellsWithin(r: number): number {
  const edge = Math.ceil(r);
  let n = 0;
  for (let x = -edge; x <= edge; x += 1) for (let y = -edge; y <= edge; y += 1) if (Math.hypot(x, y) <= r) n += 1;
  return n;
}

/** how many times more particles a circle of radius `2 r` holds than one of radius `r` */
export const doubling = (c: Cluster, count: number, r: number): number => massWithin(c, count, 2 * r) / massWithin(c, count, r);

/** the radii of the slider of step 14, whole cells: the doubled circle stays inside the cluster */
export function radiusRange(c: Cluster, count: number): { from: number; to: number } {
  return { from: RADIUS_FROM, to: Math.floor((reachOf(c, count) * DOUBLE_INSIDE) / 2) };
}

/** the power of 2 that a doubling is: log of the factor over log 2 */
export const dimensionOfFactor = (factor: number): number => Math.log2(factor);

/** the dimension of the first `count` particles by the particles in circles of growing radius, as the experiment finds it; null while there are too few */
export const dimensionOf = (c: Cluster, count: number): number | null => massDim(c.order.slice(0, count), c.size, SHARES);

// --- trial particles ---

/** the state of a growth that holds the first `count` particles of a cluster, for particles that are released and not kept */
function stateOf(c: Cluster, count: number, seed: number): Dla {
  const grid = new Uint8Array(c.size * c.size);
  const order = c.order.slice(0, count);
  for (const cell of order) grid[cell] = 1;
  return { size: c.size, grid, order, tracks: [], radius: Math.max(2, reachOf(c, count) + 1), rand: rngFrom(seed), done: false };
}

/** one particle released on the ring and let wander: the cell it would stop in and the cells it walked, or null when it strays too far; nothing is kept */
function releaseOnce(st: Dla): { site: number; path: number[] } | null {
  const [before, radius] = [st.order.length, st.radius];
  if (!dlaLaunch(st, KILL, WANDER_CAP, 1)) return null;
  const site = st.order[before];
  const path = st.tracks[st.tracks.length - 1];
  st.grid[site] = 0;
  st.order.length = before;
  st.tracks.length = 0;
  Object.assign(st, { radius, done: false });
  return { site, path };
}

/** the cells where this many trial particles would stop on the first `count` particles of a cluster, in the order they were released */
export function probeSites(c: Cluster, count: number, probes: number, seed: number): number[] {
  const st = stateOf(c, count, seed);
  const sites: number[] = [];
  let guard = 0;
  while (sites.length < probes && guard < probes * 400) {
    guard += 1;
    const hit = releaseOnce(st);
    if (hit) sites.push(hit.site);
  }
  return sites;
}

/** how many trial particles stopped in each cell: the cells and their counts, the most hit first */
export function tally(sites: readonly number[]): { cell: number; hits: number }[] {
  const hits = new Map<number, number>();
  for (const cell of sites) hits.set(cell, (hits.get(cell) ?? 0) + 1);
  return [...hits.entries()].map(([cell, n]) => ({ cell, hits: n })).sort((a, b) => b.hits - a.hits || a.cell - b.cell);
}

/** the share of the trial particles that stopped on the outer quarter of the cluster: a site farther from the centre than `OUTER_FROM` of the reach */
export function outerShare(c: Cluster, count: number, sites: readonly number[]): number {
  if (!sites.length) return 0;
  const edge = OUTER_FROM * reachOf(c, count);
  return sites.filter((cell) => Math.hypot(...offsetOf(c.size, cell)) >= edge).length / sites.length;
}

/**
 * a trial particle that comes from outside and stops on the tip of the cluster: its path inside a window, neither a few steps nor a very long one, the first of the
 * seeds that does; offsets from the centre
 */
export function tipPath(c: Cluster, count: number, within: number, length: { least: number; most: number }): { path: Point[]; site: Point; seed: number } | null {
  const st = stateOf(c, count, 0);
  const edge = (1 - (1 - OUTER_FROM) / 2) * reachOf(c, count);
  for (let seed = 1; seed <= TIP_SEEDS; seed += 1) {
    st.rand = rngFrom(seed);
    const hit = releaseOnce(st);
    if (!hit || hit.path.length > length.most || hit.path.length < length.least) continue;
    const path = hit.path.map((cell) => offsetOf(c.size, cell));
    const site = offsetOf(c.size, hit.site);
    if (Math.hypot(...site) >= edge && path.every(([x, y]) => Math.abs(x) <= within && Math.abs(y) <= within)) return { path, site, seed };
  }
  return null;
}
const TIP_SEEDS = 600;

/** the particles of the first `count` that have the fewest fixed cells in the eight round them, which are the tips: the farthest of them from the centre first */
export function tipsOf(c: Cluster, count: number): Point[] {
  return fixedOffsets(c, count)
    .sort((a, b) => Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1]))
    .slice(0, TIPS);
}
const TIPS = 3;

/** the empty cell that lies deepest in a bay: the empty cell next to a fixed one, at least `from` of the reach out, that has most fixed cells within two cells of it; the one nearest `near` among equals */
export function bayOf(c: Cluster, count: number, near: Point, from: number): Point {
  const fixed = new Set(c.order.slice(0, count));
  const reach = reachOf(c, count);
  let best: { at: Point; depth: number; away: number } | null = null;
  for (let x = -Math.ceil(reach); x <= Math.ceil(reach); x += 1) {
    for (let y = -Math.ceil(reach); y <= Math.ceil(reach); y += 1) {
      const cell = (c.half - y) * c.size + c.half + x;
      if (fixed.has(cell) || Math.hypot(x, y) < from * reach) continue;
      const beside = [cell - 1, cell + 1, cell - c.size, cell + c.size].some((n) => fixed.has(n));
      if (!beside) continue;
      let depth = 0;
      for (let dx = -2; dx <= 2; dx += 1) for (let dy = -2; dy <= 2; dy += 1) if (fixed.has(cell - dy * c.size + dx)) depth += 1;
      const away = Math.hypot(x - near[0], y - near[1]);
      if (!best || depth > best.depth || (depth === best.depth && away < best.away)) best = { at: [x, y], depth, away };
    }
  }
  return best ? best.at : near;
}

// --- one branch at three moments ---

/** the trial particles of each frame of step 10, and how near the end of the branch a particle stops to be counted as caught by it, in cells */
export const FRAME_PROBES = 800;
export const CATCH_RADIUS = 2.5;
/** the ends of the branch that the frames are tried at, in cells back along it from its tip: a small bump, a shoot and the whole branch */
const FRAME_BACKS: readonly (readonly [number, number, number])[] = [[12, 6, 0], [10, 5, 0], [14, 7, 0], [8, 4, 0], [16, 8, 0], [9, 4, 0], [6, 3, 0], [7, 3, 0], [5, 2, 0]];
/** the number caught at the last frame is at least this many times the number caught at the first, so the growth is a thing to see and not a wobble */
const GROWTH = 1.15;

export type BranchFrames = {
  /** the tip of the branch in the cluster of `count` particles, offsets from the centre */
  tip: Point;
  /** the particles of the cluster at each frame: the first k that were fixed when the end of the branch was fixed */
  counts: [number, number, number];
  /** the end of the branch at each frame, offsets */
  ends: [Point, Point, Point];
  /** the trial particles of `FRAME_PROBES` that stopped within `CATCH_RADIUS` cells of the end of the branch at each frame */
  caught: [number, number, number];
};

/**
 * one branch of the cluster at three moments of its growth, for the picture of step 10: the line of particles that led to a tip, each particle fixed beside the one before.
 * the first tip and the first set of moments for which the number of trial particles that the end of the branch catches grows from frame to frame; none when no pair does
 */
export function branchFrames(c: Cluster, count: number, seed: number): BranchFrames | null {
  const at = new Map(c.order.slice(0, count).map((cell, i) => [cell, i]));
  // the line of the branch back from a particle: each is fixed beside the most recent particle that was there before it
  const lineOf = (last: number): number[] => {
    const line = [last];
    for (let cell = c.order[last]; ; ) {
      const before = [cell - 1, cell + 1, cell - c.size, cell + c.size].flatMap((n) => (at.has(n) && (at.get(n) as number) < (at.get(cell) as number) ? [at.get(n) as number] : []));
      if (!before.length) break;
      line.push(Math.max(...before));
      cell = c.order[line[line.length - 1]];
    }
    return line;
  };
  for (const tip of tipsOf(c, count)) {
    const last = at.get((c.half - tip[1]) * c.size + c.half + tip[0]) as number;
    const line = lineOf(last);
    for (const backs of FRAME_BACKS) {
      if (line.length <= backs[0]) continue;
      const members = backs.map((back) => line[back]) as [number, number, number];
      const counts = members.map((i) => i + 1) as [number, number, number];
      const ends = members.map((i) => offsetOf(c.size, c.order[i])) as [Point, Point, Point];
      const caught = counts.map((k, f) => {
        const sites = probeSites(c, k, FRAME_PROBES, seed);
        return sites.filter((cell) => Math.hypot(offsetOf(c.size, cell)[0] - ends[f][0], offsetOf(c.size, cell)[1] - ends[f][1]) <= CATCH_RADIUS).length;
      }) as [number, number, number];
      if (caught[0] < caught[1] && caught[1] < caught[2] && caught[2] >= GROWTH * caught[0]) return { tip, counts, ends, caught };
    }
  }
  return null;
}

// --- particles that fly straight ---

/** how far a straight particle goes between two looks at its cell, in cells */
const FLIGHT_STEP = 0.5;

/** a cluster grown from particles that come from a random direction and fly straight to the centre until they touch it, for the same number of particles as a wandering one */
export function growStraight(particles: number, seed: number): Cluster {
  const st = dlaCreate(GRID, seed);
  const half = GRID >> 1;
  let guard = 0;
  while (st.order.length < particles && !st.done && guard < particles * 400) {
    guard += 1;
    const [ring, angle] = [st.radius + 2, st.rand() * Math.PI * 2];
    const [dx, dy] = [-Math.cos(angle) * FLIGHT_STEP, -Math.sin(angle) * FLIGHT_STEP];
    let [fx, fy] = [half + Math.cos(angle) * ring, half + Math.sin(angle) * ring];
    for (let k = 0; k < (2 * ring) / FLIGHT_STEP; k += 1) {
      [fx, fy] = [fx + dx, fy + dy];
      const [x, y] = [Math.round(fx), Math.round(fy)];
      if (st.grid[y * GRID + x] === 0 && touches(st.grid, GRID, x, y)) {
        const at = y * GRID + x;
        st.grid[at] = 1;
        st.order.push(at);
        st.radius = Math.max(st.radius, Math.hypot(x - half, y - half) + 1);
        if (st.radius >= half - 2) st.done = true;
        break;
      }
    }
  }
  return { size: GRID, half, order: st.order, paths: [[]] };
}
