import { dbmCreate, dbmStep, relax, rngFrom } from "./growth";
import type { Dbm } from "./growth";
import { boxDim } from "./ifs";

/**
 * the maths of the story of the page on dielectric breakdown (chapter 6 of the fractals topic), taken from the model of the experiment under it (`dbmCreate` and
 * `dbmStep` of `growth.ts`, the block between two plates): the potential of the cells after a number of rounds of averaging, the lines of equal potential, the field at a cell, the
 * candidates with the shares of the lottery at a power eta, one burn, and a trail of a number of cells grown with a seed, with its dimension. in the model the burnt cells and the
 * plate at the top have the potential 0, the far edge (the bottom row) has 1, and the two sides keep the field along them from leaving (each takes the value of its neighbour)
 */

/** the block of the story: rows from the plate at the top (row 0) to the far edge (the last row), columns across; a cell is its row times `cols` plus its column */
export const BLOCK = { rows: 6, cols: 5 } as const;
export type Size = { rows: number; cols: number };

/** the cell where the spark starts: under the plate, in the middle, as the model puts it */
export const START_CELL = BLOCK.cols + (BLOCK.cols >> 1);
/** the rounds of averaging after each burn that the experiment starts with */
export const WARM_ROUNDS = 12;
/** the rounds that settle the potential of the first cell at 300, which is what the model starts with */
const FULL_ROUNDS = 300;

const cellAt = (size: Size, row: number, col: number): number => row * size.cols + col;
export const rowOf = (size: Size, cell: number): number => Math.floor(cell / size.cols);
export const colOf = (size: Size, cell: number): number => cell % size.cols;

/** the state of the model for a block with the first cell burnt and the other burnt cells fixed too, the potential set by the ramp from the plate to the far edge */
function stateOf(size: Size, track: readonly number[]): Dbm {
  const st = dbmCreate(size.rows, size.cols, 1, 0, "gap");
  for (const cell of track.slice(1)) burn(st, cell);
  return st;
}

function burn(st: Dbm, cell: number): void {
  st.cluster[cell] = 1;
  st.fixed[cell] = 1;
  st.phi[cell] = 0;
  st.order.push(cell);
}

const kept = new Map<string, Float64Array>();

/**
 * the rounds of averaging that make the numbers of the first cell stop changing at two digits, found once: the least count after which the numbers the page writes (two digits after the
 * point) are the numbers they come to after 300 rounds and stay so
 */
function settledRounds(size: Size): number {
  const st = stateOf(size, [START_CELL]);
  const rounded = (phi: Float64Array): string => Array.from(phi, (v) => v.toFixed(2)).join();
  const full = stateOf(size, [START_CELL]);
  relax(full, FULL_ROUNDS);
  const target = rounded(full.phi);
  let last = 0;
  for (let n = 1; n <= FULL_ROUNDS; n += 1) {
    relax(st, 1);
    if (rounded(st.phi) !== target) last = n;
  }
  return last + 1;
}

/** the rounds after which the potential of a block reads the same to two digits as after a great many; the last press of the button of averaging */
export const SETTLED = settledRounds(BLOCK);

/**
 * the potential of every cell of a block after `rounds` rounds of averaging, with the cells of `track` burnt (the first is where the spark starts). the first cell is averaged from the ramp of
 * the model; each later burn takes the settled potential before it, sets the new cell to 0 and averages `rounds` rounds
 */
export function potentialAfter(track: readonly number[], rounds: number, size: Size = BLOCK): Float64Array {
  const whole = Math.max(0, Math.round(rounds));
  const key = `${size.rows}x${size.cols}:${track.join(",")}:${whole}`;
  const known = kept.get(key);
  if (known) return known;
  const st = stateOf(size, track);
  if (track.length > 1) st.phi.set(potentialAfter(track.slice(0, -1), SETTLED, size));
  for (const cell of track) st.phi[cell] = 0;
  relax(st, whole);
  kept.set(key, st.phi);
  return st.phi;
}

/** the potential a block settles at, with these cells burnt */
export const settledPotential = (track: readonly number[], size: Size = BLOCK): Float64Array => potentialAfter(track, SETTLED, size);

// --- lines of equal potential ---

/** a piece of a line of equal potential, in units of a cell from the left and the top of the block: x0, y0, x1, y1 */
export type Piece = [number, number, number, number];

/**
 * the lines of equal potential at the given levels, as pieces: the potential is taken at the centres of the cells, and between them by a straight rise; beyond the first and the last column it
 * goes on level, as the sides of the model keep it. the pieces of one level join into lines, and lines of different levels never cross
 */
export function levelPieces(phi: ArrayLike<number>, size: Size, levels: readonly number[]): { level: number; pieces: Piece[] }[] {
  const { rows, cols } = size;
  // the nodes: a column of ghosts either side of the block, equal to the column next to them
  const node = (r: number, c: number): number => phi[cellAt(size, r, Math.min(cols - 1, Math.max(0, c)))];
  // the place of a column of nodes across the block: the centre of its cells, and the two sides for the ghosts
  const xAt = (c: number): number => (c < 0 ? 0 : c >= cols ? cols : c + 0.5);
  return levels.map((level) => {
    const pieces: Piece[] = [];
    for (let r = 0; r + 1 < rows; r += 1) {
      for (let c = -1; c < cols; c += 1) {
        // the corners of the square in the order around it: top left, top right, bottom right, bottom left, at their places in cell units
        const corners: [number, number, number][] = [
          [xAt(c), r + 0.5, node(r, c)],
          [xAt(c + 1), r + 0.5, node(r, c + 1)],
          [xAt(c + 1), r + 1.5, node(r + 1, c + 1)],
          [xAt(c), r + 1.5, node(r + 1, c)],
        ];
        const cuts: [number, number][] = [];
        for (let k = 0; k < 4; k += 1) {
          const [a, b] = [corners[k], corners[(k + 1) % 4]];
          if ((a[2] - level) * (b[2] - level) < 0) {
            const t = (level - a[2]) / (b[2] - a[2]);
            cuts.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
          }
        }
        if (cuts.length === 2) pieces.push([cuts[0][0], cuts[0][1], cuts[1][0], cuts[1][1]]);
        // a saddle (four cuts) joins its cuts in the two ways that do not cross
        if (cuts.length === 4) pieces.push([cuts[0][0], cuts[0][1], cuts[1][0], cuts[1][1]], [cuts[2][0], cuts[2][1], cuts[3][0], cuts[3][1]]);
      }
    }
    return { level, pieces };
  });
}

/** the height, in units of a cell from the top, at which a line of equal potential stands at the left side of the block (the first column), or none where it does not reach it */
export function levelAtSide(phi: ArrayLike<number>, size: Size, level: number, side: "left" | "right"): number | null {
  const c = side === "left" ? 0 : size.cols - 1;
  for (let r = 0; r + 1 < size.rows; r += 1) {
    const [a, b] = [phi[cellAt(size, r, c)], phi[cellAt(size, r + 1, c)]];
    if ((a - level) * (b - level) <= 0 && a !== b) return r + 0.5 + (level - a) / (b - a);
  }
  return null;
}

// --- the field and the lottery ---

/** the field between two neighbouring cells: how much the potential changes from one to the other */
export const fieldBetween = (phi: ArrayLike<number>, a: number, b: number): number => Math.abs(phi[a] - phi[b]);

const NEIGHBOURS = (size: Size, cell: number): number[] => [cell - size.cols, cell + size.cols, cell - 1, cell + 1].filter((n) => n >= 0 && n < size.rows * size.cols);

export type Candidate = { cell: number; row: number; col: number; field: number; weight: number; share: number };

/**
 * the cells that may burn next: those inside the block (not the plate, the far edge or the two sides) that touch a burnt cell by a side, in the order of the model (rows from the top, each from the
 * left). the field of a candidate is its potential, which is how much the potential changes from the burnt cell beside it (0) to it, and its weight is that field to the power `eta`; the share is
 * its part of the sum of the weights
 */
export function candidatesOf(track: readonly number[], phi: ArrayLike<number>, eta: number, size: Size = BLOCK): Candidate[] {
  const burnt = new Set(track);
  const found: Candidate[] = [];
  for (let r = 1; r < size.rows - 1; r += 1) {
    for (let c = 1; c < size.cols - 1; c += 1) {
      const cell = cellAt(size, r, c);
      if (burnt.has(cell) || !NEIGHBOURS(size, cell).some((n) => burnt.has(n))) continue;
      const field = Math.max(phi[cell], 0);
      found.push({ cell, row: r, col: c, field, weight: Math.pow(field, eta), share: 0 });
    }
  }
  const total = found.reduce((sum, k) => sum + k.weight, 0);
  return found.map((k) => ({ ...k, share: total > 0 ? k.weight / total : 0 }));
}

/** the candidate a roll `u`, from 0 to 1, picks: the first whose weights so far pass `u` times the sum, as the model walks them */
export function pickCandidate(found: readonly Candidate[], u: number): number {
  const total = found.reduce((sum, k) => sum + k.weight, 0);
  let left = u * total;
  let k = 0;
  while (k < found.length - 1 && left > found[k].weight) {
    left -= found[k].weight;
    k += 1;
  }
  return k;
}

/** the rolls of a lottery with a seed: the same at every opening of the page */
export const rollsOf = (seed: number, count: number): number[] => {
  const next = rngFrom(seed);
  return Array.from({ length: count }, () => next());
};

/** one burn: the cell the roll `u` picks among the candidates at the power `eta`, put after the cells burnt so far; none where nothing can burn */
export function burnOnce(track: readonly number[], eta: number, u: number, rounds: number = SETTLED, size: Size = BLOCK): { track: number[]; chosen: Candidate; phi: Float64Array } | null {
  const found = candidatesOf(track, potentialAfter(track, rounds, size), eta, size);
  if (!found.length) return null;
  const chosen = found[pickCandidate(found, u)];
  const next = [...track, chosen.cell];
  return { track: next, chosen, phi: potentialAfter(next, rounds, size) };
}

/** the cells burnt after this many burns of a lottery with a seed at the power `eta`, the first the cell where the spark starts */
export function trackOf(burns: number, eta: number, seed: number, size: Size = BLOCK): number[] {
  const rolls = rollsOf(seed, burns);
  let track = [START_CELL];
  for (const u of rolls) {
    const next = burnOnce(track, eta, u, SETTLED, size);
    if (!next) break;
    track = next.track;
  }
  return track;
}

// --- a trail of a number of cells, and its dimension ---

/** the block a trail is grown in, one for the three powers of the story: the plates at the top and the bottom, and the sides far enough that the blob of eta = 0 does not touch them */
export const TRAIL_BLOCK: Size = { rows: 300, cols: 81 };
/** the rounds of averaging after each burn of a trail, as the experiment starts with */
export const TRAIL_WARM = WARM_ROUNDS;
/** the cells of the trails of the steps that compare the three powers */
export const TRAIL_CELLS = 600;
/** the powers of the steps that compare them */
export const TRAIL_ETAS = [0, 1, 3] as const;
/**
 * the seed of the trail at each of the three powers, chosen among the seeds 1 to 70 so that the dimension of the trail (`massDimension`) falls in the window of the table of numbers of the
 * chapter: from 1,85 to 2 at 0, from 1,55 to 1,85 at 1, from 1,05 to 1,4 at 3
 */
export const TRAIL_SEEDS: Record<(typeof TRAIL_ETAS)[number], number> = { 0: 8, 1: 38, 3: 11 };
/** the windows the dimension of the trail at each power must fall in, from the table of numbers of the chapter */
export const DIMENSION_WINDOWS: Record<(typeof TRAIL_ETAS)[number], readonly [number, number]> = { 0: [1.85, 2], 1: [1.55, 1.85], 3: [1.05, 1.4] };
/** the boxes that the dimension of a trail is counted with: the same cuts as the experiment's */
export const DIM_CUTS = { least: 120, cuts: [2, 4, 8, 16] } as const;

export type Trail = { eta: number; seed: number; rows: number; cols: number; order: number[]; done: boolean };

/** a trail being grown, which can be taken a few cells at a time so a page never stops for the whole of it */
export type Growing = { st: Dbm; eta: number; seed: number; warm: number };

export function startTrail(eta: number, seed: number, size: Size = TRAIL_BLOCK, warm: number = TRAIL_WARM): Growing {
  return { st: dbmCreate(size.rows, size.cols, seed, 300, "gap"), eta, seed, warm };
}

/** burns cells until the trail has `cells` of them, or `most` more have burnt, or nothing more can burn; whether it can still grow */
export function growMore(run: Growing, cells: number, most = Infinity): boolean {
  const { st } = run;
  let added = 0;
  while (!st.done && st.order.length < cells && added < most) {
    if (!dbmStep(st, run.eta, run.warm)) break;
    added += 1;
  }
  return !st.done && st.order.length < cells;
}

export const trailOfRun = (run: Growing): Trail => ({ eta: run.eta, seed: run.seed, rows: run.st.rows, cols: run.st.cols, order: run.st.order.slice(), done: run.st.done });

/** a trail of `cells` burnt cells (fewer where the burn reaches the far edge first) grown by the model with a seed at the power `eta` */
export function growTrail(eta: number, cells: number, seed: number, size: Size = TRAIL_BLOCK, warm: number = TRAIL_WARM): Trail {
  const run = startTrail(eta, seed, size, warm);
  growMore(run, cells);
  return trailOfRun(run);
}

/** a trail grown from a point in the middle of a block that the far edge goes round on all four sides, as the experiment's first choice does: the figure of the first step */
export function growPoint(eta: number, cells: number, seed: number, size: Size, warm: number = TRAIL_WARM): Trail {
  const st = dbmCreate(size.rows, size.cols, seed, 300, "point");
  while (!st.done && st.order.length < cells) if (!dbmStep(st, eta, warm)) break;
  return { eta, seed, rows: size.rows, cols: size.cols, order: st.order.slice(), done: st.done };
}

/**
 * the lines that draw a trail as a branching figure: each burnt cell is joined to the cell beside it that burnt before it (the first such, where there are two), as pieces in units of a
 * cell from the left and the top of the block, from the centre of one cell to the centre of the other
 */
export function branchesOf(trail: Pick<Trail, "order" | "cols">): Piece[] {
  const when = new Map<number, number>(trail.order.map((cell, i) => [cell, i]));
  const pieces: Piece[] = [];
  trail.order.forEach((cell, i) => {
    const near = [cell - trail.cols, cell + trail.cols, cell - 1, cell + 1].filter((n) => (when.get(n) ?? Infinity) < i);
    if (!near.length) return;
    const from = near.reduce((a, b) => ((when.get(a) ?? 0) <= (when.get(b) ?? 0) ? a : b));
    const [r0, c0, r1, c1] = [Math.floor(cell / trail.cols), cell % trail.cols, Math.floor(from / trail.cols), from % trail.cols];
    pieces.push([c0 + 0.5, r0 + 0.5, c1 + 0.5, r1 + 0.5]);
  });
  return pieces;
}

const trails = new Map<number, Trail>();
/** the trail of the steps that compare the powers at 0, 1 or 3: `TRAIL_CELLS` cells with the seed chosen for that power, grown once */
export function trailAt(eta: (typeof TRAIL_ETAS)[number]): Trail {
  const known = trails.get(eta);
  if (known) return known;
  const made = growTrail(eta, TRAIL_CELLS, TRAIL_SEEDS[eta]);
  trails.set(eta, made);
  return made;
}

/** the radii, as shares of the farthest burnt cell from where the spark starts, in which the cells are counted for the dimension of a trail */
export const MASS_SHARES = [0.12, 0.2, 0.33, 0.5, 0.75] as const;

/**
 * the dimension of a trail by counting the burnt cells inside circles round the cell where the spark starts, as the chapter on the cluster does: a circle twice as wide holds four
 * times the cells of a filled spot, twice the cells of a line. none for a trail of fewer than 60 cells
 */
export function massDimension(trail: Pick<Trail, "order" | "cols">, shares: readonly number[] = MASS_SHARES): number | null {
  if (trail.order.length < 60) return null;
  const start = trail.order[0];
  const [r0, c0] = [Math.floor(start / trail.cols), start % trail.cols];
  const radii = trail.order.map((cell) => Math.hypot(Math.floor(cell / trail.cols) - r0, (cell % trail.cols) - c0));
  const reach = Math.max(...radii);
  if (!(reach > 4)) return null;
  const pairs: [number, number][] = [];
  for (const f of shares) {
    const r = reach * f;
    const n = radii.filter((d) => d <= r).length;
    if (n > 0) pairs.push([Math.log(r), Math.log(n)]);
  }
  if (pairs.length < 3) return null;
  const [mx, my] = [pairs.reduce((a, p) => a + p[0], 0) / pairs.length, pairs.reduce((a, p) => a + p[1], 0) / pairs.length];
  const num = pairs.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0);
  const den = pairs.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
  return den === 0 ? null : num / den;
}

// --- the second half of the chapter: the cycle of a burn, the field of a growing trail, the window a trail is drawn in, the three places of a trail ---

export type Burn = {
  /** the cells burnt before this burn */
  before: readonly number[];
  /** the candidates before it, with the shares of the lottery */
  found: Candidate[];
  /** the roll of the lottery and the index among `found` that it picks */
  roll: number;
  pick: number;
  /** the cells burnt after it */
  after: number[];
};

/** `count` burns in a row from a track, the rolls taken in order: the lottery, the burn and the new candidates of each, as the model walks them; fewer where nothing can burn */
export function burnsOf(start: readonly number[], rolls: readonly number[], eta: number, count: number, size: Size = BLOCK): Burn[] {
  const out: Burn[] = [];
  let track = [...start];
  for (let k = 0; k < count && k < rolls.length; k += 1) {
    const found = candidatesOf(track, settledPotential(track, size), eta, size);
    if (!found.length) break;
    const pick = pickCandidate(found, rolls[k]);
    const after = [...track, found[pick].cell];
    out.push({ before: track, found, roll: rolls[k], pick, after });
    track = after;
  }
  return out;
}

/** the window of cells of the block a trail is drawn in: from the column `col0` and the row `row0`, `cols` across and `rows` down */
export type Window = { col0: number; row0: number; cols: number; rows: number };

/** the least width of a window, as a share of its height, so a trail that is a line is still drawn as a figure and not a hair */
const LEAST_WIDTH = 0.3;
/** the cells of margin round a trail in its window */
const MARGIN = 2;

/** the window that holds a trail of `cells` burnt cells with a margin, centred on the column of the plate's middle, at least `LEAST_WIDTH` as wide as it is high; from the plate (row 0) down */
export function windowOf(order: readonly number[], cols: number): Window {
  const columns = order.map((cell) => cell % cols);
  const rows = order.map((cell) => Math.floor(cell / cols));
  const middle = cols >> 1;
  const half = Math.max(middle - Math.min(...columns), Math.max(...columns) - middle) + MARGIN;
  const high = Math.max(...rows) + 1 + MARGIN;
  const wide = Math.max(2 * half + 1, Math.ceil(LEAST_WIDTH * high));
  const odd = wide % 2 === 0 ? wide + 1 : wide;
  return { col0: middle - (odd >> 1), row0: 0, cols: odd, rows: high };
}

/**
 * the window of the trail at each power, worked out from its 600 cells with `windowOf` and written here so the scene never grows a trail to know where to put a picture (a test holds the
 * table to the trails)
 */
export const TRAIL_WINDOWS: Record<(typeof TRAIL_ETAS)[number], Window> = {
  0: { col0: 14, row0: 0, cols: 53, rows: 24 },
  1: { col0: 7, row0: 0, cols: 67, rows: 59 },
  3: { col0: 4, row0: 0, cols: 73, rows: 178 },
};
export const trailWindow = (eta: (typeof TRAIL_ETAS)[number]): Window => TRAIL_WINDOWS[eta];

/** the dimension of the first `n` cells of the trail at a power, by counting the cells inside circles round the start; 0 for fewer than 60 */
const dimensions = new Map<string, number>();
export function trailDimensionAt(eta: (typeof TRAIL_ETAS)[number], n: number): number {
  const whole = Math.max(0, Math.min(TRAIL_CELLS, Math.round(n)));
  const key = `${eta}:${whole}`;
  const known = dimensions.get(key);
  if (known !== undefined) return known;
  const trail = trailAt(eta);
  const d = massDimension({ order: trail.order.slice(0, whole), cols: trail.cols }) ?? 0;
  dimensions.set(key, d);
  return d;
}

/** the cells between two snapshots of a growing trail */
export const SNAP_EVERY = 50;
/** the row of the block, from the plate, whose potential the levels of the lines of a growing trail are taken from: the trail at the power 1 reaches about this far */
export const LEVEL_ROW = 64;
/**
 * the levels of the lines of equal potential of a growing trail: a fifth, two fifths, three fifths and four fifths of the potential the block has at `LEVEL_ROW`, so the lines lie round the
 * trail and not far under it
 */
export const TRAIL_LEVELS: readonly number[] = [0.2, 0.4, 0.6, 0.8].map((f) => (f * (LEVEL_ROW - 1)) / (TRAIL_BLOCK.rows - 1));

export type Snapshot = { cells: number; pieces: Piece[][]; phi: Float64Array };

const snapshots = new Map<string, Snapshot[]>();
/**
 * the potential of a trail as the model has it every `every` cells while it grows (the same growth as `trailAt`, taken in portions), with the lines of equal potential at the levels
 * `TRAIL_LEVELS`: the pieces of each level in units of a cell from the left and the top of the block
 */
export function trailSnapshots(eta: (typeof TRAIL_ETAS)[number], every: number = SNAP_EVERY): Snapshot[] {
  const key = `${eta}:${every}`;
  const known = snapshots.get(key);
  if (known) return known;
  const run = startTrail(eta, TRAIL_SEEDS[eta]);
  const out: Snapshot[] = [];
  for (let n = every; n <= TRAIL_CELLS; n += every) {
    growMore(run, n);
    out.push({ cells: run.st.order.length, pieces: levelPieces(run.st.phi, TRAIL_BLOCK, TRAIL_LEVELS).map((l) => l.pieces), phi: run.st.phi.slice() });
  }
  snapshots.set(key, out);
  return out;
}

/** the snapshot a trail of `n` cells shows: the last one taken at or before `n` cells, none before the first */
export const snapshotAt = (list: readonly Snapshot[], n: number): Snapshot | null => list.reduce<Snapshot | null>((best, s) => (s.cells <= n ? s : best), null);

export type Spots = {
  /** a cell at the live tip, one at the place where a side branch left a branch, and the last cell of a branch that has stopped */
  grows: number;
  fork: number;
  stalled: number;
  window: Window;
};

/** the field at a cell of a trail at its last snapshot: the largest potential among the free cells that touch it, which is how steeply the potential falls from them to the burnt cell */
export function fieldAround(phi: ArrayLike<number>, burnt: ReadonlySet<number>, cell: number, cols: number): number {
  return Math.max(0, ...[cell - cols, cell + cols, cell - 1, cell + 1].filter((n) => !burnt.has(n)).map((n) => phi[n]));
}

/** the size of the enlarged part of a trail, in cells */
export const SPOT_WINDOW = { cols: 45, rows: 36 } as const;
// the live tip is among the last tenth of the burnt cells; a branch that has stopped is among the first six tenths, with at least this many cells of its own; a side branch has at least this many cells
const LIVE = 0.9;
const STOPPED = 0.6;
const OWN_CELLS = 6;
const SIDE_CELLS = 8;

/**
 * three places on a trail of 600 cells at the power 1 that the picture of the chapter names: the live tip (a leaf among the last burnt, with the strongest field of the leaves there), a fork
 * (a cell with two branches that go on, the shorter of at least `SIDE_CELLS` cells) and a branch that has stopped (a leaf among the first burnt whose own branch has at least `OWN_CELLS` cells, with the
 * weakest field of such leaves), all in one window of `SPOT_WINDOW` cells; the window is the one with the most room left round the three, and the places are those nearest the tip
 */
export function spotsOf(eta: (typeof TRAIL_ETAS)[number] = 1): Spots | null {
  const trail = trailAt(eta);
  const final = snapshotAt(trailSnapshots(eta), TRAIL_CELLS);
  if (!final) return null;
  const { order, cols } = trail;
  const when = new Map<number, number>(order.map((cell, i) => [cell, i]));
  const parent = new Map<number, number>();
  const children = new Map<number, number[]>();
  order.forEach((cell, i) => {
    const near = [cell - cols, cell + cols, cell - 1, cell + 1].filter((n) => (when.get(n) ?? Infinity) < i);
    if (!near.length) return;
    const from = near.reduce((a, b) => ((when.get(a) ?? 0) <= (when.get(b) ?? 0) ? a : b));
    parent.set(cell, from);
    children.set(from, [...(children.get(from) ?? []), cell]);
  });
  // the number of cells under a cell, itself counted: each cell is added to its parent, the latest first
  const size = new Map<number, number>(order.map((cell) => [cell, 1]));
  for (let i = order.length - 1; i > 0; i -= 1) {
    const up = parent.get(order[i]);
    if (up !== undefined) size.set(up, (size.get(up) ?? 1) + (size.get(order[i]) ?? 1));
  }
  const burnt = new Set(order);
  const field = (cell: number): number => fieldAround(final.phi, burnt, cell, cols);
  const row = (cell: number): number => Math.floor(cell / cols);
  const col = (cell: number): number => cell % cols;
  const leaves = order.filter((cell) => !children.has(cell));
  const own = (leaf: number): number => {
    let n = 0;
    for (let at: number | undefined = leaf; at !== undefined && (children.get(at)?.length ?? 0) < 2 && parent.has(at); at = parent.get(at)) n += 1;
    return n;
  };
  const live = leaves.filter((cell) => (when.get(cell) as number) >= LIVE * order.length);
  const stopped = leaves.filter((cell) => (when.get(cell) as number) <= STOPPED * order.length && own(cell) >= OWN_CELLS);
  const forks = order.filter((cell) => {
    const kids = children.get(cell) ?? [];
    return kids.length >= 2 && Math.min(...kids.map((k) => size.get(k) as number)) >= SIDE_CELLS;
  });
  const inside = (w: Window, cell: number): boolean => col(cell) >= w.col0 && col(cell) < w.col0 + w.cols && row(cell) >= w.row0 && row(cell) < w.row0 + w.rows;
  const deepest = Math.max(...order.map(row)) + 1;
  let best: { score: number; spots: Spots } | null = null;
  for (let row0 = 0; row0 + SPOT_WINDOW.rows <= Math.max(SPOT_WINDOW.rows, deepest); row0 += 2) {
    for (let col0 = 0; col0 + SPOT_WINDOW.cols <= cols; col0 += 2) {
      const w: Window = { col0, row0, cols: SPOT_WINDOW.cols, rows: SPOT_WINDOW.rows };
      const [tips, sides, ends] = [live.filter((c) => inside(w, c)), forks.filter((c) => inside(w, c)), stopped.filter((c) => inside(w, c))];
      if (!tips.length || !sides.length || !ends.length) continue;
      const grows = tips.reduce((a, b) => (field(a) >= field(b) ? a : b));
      const stalled = ends.reduce((a, b) => (field(a) <= field(b) ? a : b));
      const fork = sides.reduce((a, b) => (Math.hypot(row(a) - row(grows), col(a) - col(grows)) <= Math.hypot(row(b) - row(grows), col(b) - col(grows)) ? a : b));
      // the contrast of the field is what the picture is for; the three at least a few cells from the window's edge
      const margin = Math.min(...[grows, fork, stalled].map((c) => Math.min(col(c) - w.col0, w.col0 + w.cols - 1 - col(c), row(c) - w.row0, w.row0 + w.rows - 1 - row(c))));
      if (margin < 3) continue;
      const score = field(grows) / Math.max(field(stalled), 1e-9) + margin;
      if (!best || score > best.score) best = { score, spots: { grows, fork, stalled, window: w } };
    }
  }
  return best ? best.spots : null;
}

/** the three places of the trail at the power 1, worked out with `spotsOf` and written here for the same reason as `TRAIL_WINDOWS` (a test holds them to the trail) */
export const SPOTS: Spots = { grows: 4008, fork: 3201, stalled: 2557, window: { col0: 6, row0: 18, cols: SPOT_WINDOW.cols, rows: SPOT_WINDOW.rows } };

/** the dimension of a trail by counting boxes, as the experiment writes it; none for a trail of fewer than 120 cells */
export function trailDimension(trail: Pick<Trail, "order" | "cols">): number | null {
  const xs = new Float64Array(trail.order.length);
  const ys = new Float64Array(trail.order.length);
  trail.order.forEach((cell, i) => {
    xs[i] = cell % trail.cols;
    ys[i] = Math.floor(cell / trail.cols);
  });
  return boxDim(xs, ys, trail.order.length, { least: DIM_CUTS.least, cuts: [...DIM_CUTS.cuts] });
}
