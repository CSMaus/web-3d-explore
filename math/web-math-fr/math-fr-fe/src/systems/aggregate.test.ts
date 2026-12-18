import { describe, expect, it } from "vitest";
import {
  CLUSTER_SEED,
  COUNTS,
  GRID,
  OTHER_SEED,
  PROBES,
  PROBE_SEED,
  STRAIGHT_SEED,
  bayOf,
  branchFrames,
  cellsWithin,
  dimensionOf,
  dimensionOfFactor,
  doubling,
  fixedOffsets,
  growCluster,
  growStraight,
  massWithin,
  offsetOf,
  outerShare,
  probeSites,
  radiusRange,
  reachOf,
  tally,
  tipPath,
  tipsOf,
  touches,
} from "@/systems/aggregate";

/**
 * the maths of the chapter on diffusion-limited aggregation: the growth is the one rule of the experiment, the cluster of k particles is the first k of the cluster
 * of 2000, the same seed gives the same cluster, trial particles keep nothing, and the numbers of the table of the chapter hold for the seeds the pictures use
 */
const main = growCluster(COUNTS.thousand, CLUSTER_SEED);
const other = growCluster(COUNTS.thousand, OTHER_SEED);
const straight = growStraight(COUNTS.thousand, STRAIGHT_SEED);

describe("The growth of a cluster", () => {
  it("fixes one particle at the centre first and grows to the number asked for", () => {
    expect(main.order[0]).toBe((GRID >> 1) * GRID + (GRID >> 1));
    expect(offsetOf(GRID, main.order[0])).toEqual([0, 0]);
    expect(main.order.length).toBe(COUNTS.thousand);
    expect(growCluster(COUNTS.two, CLUSTER_SEED).order.length).toBe(COUNTS.two);
  });

  it("gives the same cluster for the same seed and another for another seed", () => {
    expect(growCluster(COUNTS.hundred, CLUSTER_SEED).order).toEqual(main.order.slice(0, COUNTS.hundred));
    expect(other.order.slice(0, COUNTS.hundred)).not.toEqual(main.order.slice(0, COUNTS.hundred));
  });

  it("is made of cells that share a side with an earlier cell: the one rule of sticking", () => {
    const earlier = new Uint8Array(GRID * GRID);
    earlier[main.order[0]] = 1;
    for (const cell of main.order.slice(1, 600)) {
      expect(touches(earlier, GRID, cell % GRID, Math.floor(cell / GRID))).toBe(true);
      earlier[cell] = 1;
    }
  });

  it("keeps the path of each of the first particles, and it ends in the cell the particle was fixed in", () => {
    expect(main.paths.length).toBeGreaterThan(COUNTS.hundred);
    for (let k = 1; k <= COUNTS.hundred; k += 1) expect(main.paths[k][main.paths[k].length - 1]).toBe(main.order[k]);
    // the first particle wanders for a good while before it touches the seed
    expect(main.paths[1].length).toBeGreaterThanOrEqual(40);
  });
});

describe("The numbers of the chapter", () => {
  it("the cluster of 100 is not a disc: it reaches beyond the disc of its own area and has empty cells inside the disc", () => {
    const area = Math.sqrt(COUNTS.hundred / Math.PI);
    expect(reachOf(main, COUNTS.hundred)).toBeGreaterThan(1.5 * area);
    expect(massWithin(main, COUNTS.hundred, area)).toBeLessThan(cellsWithin(area));
  });

  it("500 trial particles: more than half stop on the outer quarter, between 55 % and 90 %", () => {
    const sites = probeSites(main, COUNTS.hundred, PROBES, PROBE_SEED);
    expect(sites.length).toBe(PROBES);
    const share = outerShare(main, COUNTS.hundred, sites);
    expect(share).toBeGreaterThanOrEqual(0.55);
    expect(share).toBeLessThanOrEqual(0.9);
  });

  it("trial particles keep nothing: the cluster is the same after them, and a trial site is a cell beside a fixed one", () => {
    const before = [...main.order];
    const sites = probeSites(main, COUNTS.hundred, 50, 3);
    expect(main.order).toEqual(before);
    const grid = new Uint8Array(GRID * GRID);
    for (const cell of main.order.slice(0, COUNTS.hundred)) grid[cell] = 1;
    for (const cell of sites) {
      expect(grid[cell]).toBe(0);
      expect(touches(grid, GRID, cell % GRID, Math.floor(cell / GRID))).toBe(true);
    }
    expect(tally(sites).reduce((all, t) => all + t.hits, 0)).toBe(sites.length);
  });

  it("the tips catch more than the bays: the most visited cell is on the tips, the deepest bay is hit less", () => {
    const sites = probeSites(main, COUNTS.hundred, PROBES, PROBE_SEED);
    const hits = new Map(tally(sites).map((t) => [t.cell, t.hits]));
    const tip = tipsOf(main, COUNTS.hundred)[0];
    const bay = bayOf(main, COUNTS.hundred, tip, 0.4);
    const bayCell = (GRID >> 1) * GRID + (GRID >> 1) - bay[1] * GRID + bay[0];
    expect(hits.get(bayCell) ?? 0).toBeLessThan(tally(sites)[0].hits);
    expect(Math.hypot(bay[0], bay[1])).toBeLessThan(reachOf(main, COUNTS.hundred));
  });

  it("the particles in a circle: twice the radius gives between 3,0 and 3,6 times as many, for every radius the slider takes", () => {
    const range = radiusRange(main, COUNTS.thousand);
    expect(range.from).toBe(6);
    expect(range.to).toBeGreaterThan(range.from + 6);
    for (let r = range.from; r <= range.to; r += 1) {
      expect(doubling(main, COUNTS.thousand, r)).toBeGreaterThanOrEqual(3);
      expect(doubling(main, COUNTS.thousand, r)).toBeLessThanOrEqual(3.6);
    }
  });

  it("a line gives 2, a solid disc gives 4: the cells in a circle grow by a factor that approaches 4", () => {
    expect(cellsWithin(40) / cellsWithin(20)).toBeGreaterThan(3.9);
    expect(cellsWithin(40) / cellsWithin(20)).toBeLessThan(4.1);
    expect(dimensionOfFactor(2)).toBe(1);
    expect(dimensionOfFactor(4)).toBe(2);
  });

  it("the dimension of the cluster of 2000 is between 1,6 and 1,8, and so is that of the second cluster, near the first", () => {
    const [d1, d2] = [dimensionOf(main, COUNTS.thousand) as number, dimensionOf(other, COUNTS.thousand) as number];
    for (const d of [d1, d2]) {
      expect(d).toBeGreaterThanOrEqual(1.6);
      expect(d).toBeLessThanOrEqual(1.8);
    }
    expect(Math.abs(d1 - d2)).toBeLessThan(0.1);
    expect(dimensionOfFactor(3.3)).toBeCloseTo(1.72, 2);
  });

  it("the cluster of particles that fly straight is denser: its dimension is higher than that of the wandering one", () => {
    expect(straight.order.length).toBe(COUNTS.thousand);
    expect(dimensionOf(straight, COUNTS.thousand) as number).toBeGreaterThan((dimensionOf(main, COUNTS.thousand) as number) + 0.15);
    expect(reachOf(straight, COUNTS.thousand)).toBeLessThan(reachOf(main, COUNTS.thousand));
    const earlier = new Uint8Array(GRID * GRID);
    earlier[straight.order[0]] = 1;
    for (const cell of straight.order.slice(1, 400)) {
      expect(touches(earlier, GRID, cell % GRID, Math.floor(cell / GRID))).toBe(true);
      earlier[cell] = 1;
    }
  });
});

describe("The room the first pictures need", () => {
  const edge = (pts: readonly (readonly [number, number])[]) => Math.max(...pts.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y))));

  it("the first wanderer ends beside the seed, in the cell the second particle is fixed in, and stays within 8 cells", () => {
    const path = main.paths[1].map((cell) => offsetOf(GRID, cell));
    expect(path[path.length - 1]).toEqual(fixedOffsets(main, COUNTS.two)[1]);
    expect(edge(path)).toBeLessThanOrEqual(8);
  });

  it("the cluster of 100 stays within 11 cells of the centre, and the trial particles keep to the order the tips are told in", () => {
    expect(edge(fixedOffsets(main, COUNTS.hundred))).toBeLessThanOrEqual(11);
    const [first, second] = tipsOf(main, COUNTS.hundred);
    expect(Math.hypot(...first)).toBeGreaterThanOrEqual(Math.hypot(...second));
  });
});

describe("The pictures of the first half", () => {
  it("a path from outside to a tip: it stays in the window and is short, and its end is on the outer part", () => {
    const found = tipPath(main, COUNTS.hundred, 14, { least: 40, most: 250 });
    expect(found).not.toBeNull();
    const { path, site } = found as NonNullable<typeof found>;
    expect(path.length).toBeGreaterThanOrEqual(40);
    expect(path.length).toBeLessThanOrEqual(250);
    expect(Math.hypot(...site)).toBeGreaterThanOrEqual(0.8 * reachOf(main, COUNTS.hundred));
    expect(path[path.length - 1]).toEqual(site);
  });

  it("one branch at three moments: the number of trial particles it catches grows from frame to frame", () => {
    const frames = branchFrames(main, COUNTS.hundred, PROBE_SEED);
    expect(frames).not.toBeNull();
    const { counts, caught, ends } = frames as NonNullable<typeof frames>;
    expect(counts[0]).toBeLessThan(counts[1]);
    expect(counts[1]).toBeLessThan(counts[2]);
    expect(caught[0]).toBeLessThan(caught[1]);
    expect(caught[1]).toBeLessThan(caught[2]);
    ends.forEach((end, f) => expect(fixedOffsets(main, counts[f])).toContainEqual(end));
  });
});
