import { describe, expect, it } from "vitest";
import {
  BLOCK,
  DIMENSION_WINDOWS,
  SETTLED,
  START_CELL,
  TRAIL_CELLS,
  TRAIL_ETAS,
  TRAIL_SEEDS,
  branchesOf,
  burnOnce,
  candidatesOf,
  fieldBetween,
  growMore,
  growPoint,
  growTrail,
  levelAtSide,
  levelPieces,
  massDimension,
  pickCandidate,
  potentialAfter,
  rollsOf,
  settledPotential,
  startTrail,
  trackOf,
  trailAt,
  trailDimension,
  trailOfRun,
} from "./breakdown";
import { dbmCreate, dbmStep, relax } from "./growth";

const two = (phi: ArrayLike<number>): string => Array.from(phi as number[], (v) => v.toFixed(2)).join();

describe("The potential of the block", () => {
  it("keeps the plate at 0, the far edge at 1 and the burnt cell at 0 after any number of rounds", () => {
    for (const rounds of [0, 1, 5, SETTLED]) {
      const phi = potentialAfter([START_CELL], rounds);
      for (let c = 0; c < BLOCK.cols; c += 1) {
        expect(phi[c]).toBe(0);
        expect(phi[(BLOCK.rows - 1) * BLOCK.cols + c]).toBe(1);
      }
      expect(phi[START_CELL]).toBe(0);
    }
  });

  it("makes every free cell the mean of its four neighbours once the rounds have settled it, as the model does", () => {
    const phi = settledPotential([START_CELL]);
    const at = (r: number, c: number): number => phi[r * BLOCK.cols + c];
    for (let r = 1; r < BLOCK.rows - 1; r += 1) {
      for (let c = 1; c < BLOCK.cols - 1; c += 1) {
        if (r * BLOCK.cols + c === START_CELL) continue;
        expect(Math.abs(at(r, c) - (at(r - 1, c) + at(r + 1, c) + at(r, c - 1) + at(r, c + 1)) / 4)).toBeLessThan(0.01);
      }
    }
  });

  it("stops changing at two digits after SETTLED rounds, and not before", () => {
    const whole = dbmCreate(BLOCK.rows, BLOCK.cols, 1, 0, "gap");
    relax(whole, 300);
    expect(two(potentialAfter([START_CELL], SETTLED))).toBe(two(whole.phi));
    expect(two(potentialAfter([START_CELL], SETTLED - 1))).not.toBe(two(whole.phi));
    expect(SETTLED).toBeGreaterThan(5);
    expect(SETTLED).toBeLessThan(40);
  });

  it("is the potential of the model: the same numbers as `dbmCreate` gives after 300 rounds", () => {
    const model = dbmCreate(BLOCK.rows, BLOCK.cols, 1, 300, "gap");
    potentialAfter([START_CELL], 300).forEach((v, i) => expect(v).toBeCloseTo(model.phi[i], 12));
  });

  it("puts the field at the tip of a burnt track at least twice what it is at its sides", () => {
    const track = trackOf(2, 1, 5);
    expect(track).toHaveLength(3);
    const phi = settledPotential(track);
    const tip = fieldBetween(phi, track[2], track[2] + BLOCK.cols);
    const side = fieldBetween(phi, track[2], track[2] - 1);
    const high = fieldBetween(phi, track[1], track[1] + 1);
    expect(tip).toBeGreaterThan(2 * side);
    expect(tip).toBeGreaterThan(5 * high);
  });
});

describe("The lines of equal potential", () => {
  it("run across the block at the levels, in order, and the pieces lie at the level they are named for", () => {
    const phi = settledPotential([START_CELL]);
    const lines = levelPieces(phi, BLOCK, [0.2, 0.4, 0.6, 0.8]);
    for (const { pieces } of lines) expect(pieces.length).toBeGreaterThan(3);
    const ends = [0.2, 0.4, 0.6, 0.8].map((level) => levelAtSide(phi, BLOCK, level, "right") as number);
    ends.slice(1).forEach((y, k) => expect(y).toBeGreaterThan(ends[k]));
  });

  it("do not cross: each level's pieces keep to the side of the others by the potential", () => {
    const phi = settledPotential(trackOf(2, 1, 5));
    const lines = levelPieces(phi, BLOCK, [0.2, 0.4, 0.6, 0.8]);
    // a point on a piece has the potential of its level, so the pieces of two levels never meet
    const value = (x: number, y: number): number => {
      const c = Math.min(BLOCK.cols - 1, Math.max(0, Math.round(x - 0.5)));
      const r = Math.min(BLOCK.rows - 1, Math.max(0, Math.floor(y)));
      return phi[r * BLOCK.cols + c];
    };
    for (const { level, pieces } of lines) {
      for (const [x0, y0, x1, y1] of pieces) expect(Math.abs(value((x0 + x1) / 2, (y0 + y1) / 2) - level)).toBeLessThan(0.45);
    }
  });
});

describe("The candidates and the lottery", () => {
  it("are the cells inside the block beside the burnt track, with the field of each as its potential", () => {
    const track = trackOf(2, 1, 5);
    const phi = settledPotential(track);
    const found = candidatesOf(track, phi, 1);
    expect(found).toHaveLength(7);
    for (const k of found) {
      expect(k.field).toBe(phi[k.cell]);
      expect(k.row).toBeGreaterThanOrEqual(1);
      expect(k.col).toBeGreaterThanOrEqual(1);
      expect(track).not.toContain(k.cell);
    }
    expect(found.reduce((sum, k) => sum + k.share, 0)).toBeCloseTo(1, 12);
    const tip = found.find((k) => k.row === 4 && k.col === 2) as (typeof found)[number];
    expect(Math.max(...found.map((k) => k.share))).toBe(tip.share);
  });

  it("give equal shares at the power 0, and a share that rises with the power for the tip", () => {
    const track = trackOf(2, 1, 5);
    const phi = settledPotential(track);
    const shares = (eta: number): number[] => candidatesOf(track, phi, eta).map((k) => k.share);
    shares(0).forEach((v) => expect(v).toBeCloseTo(1 / 7, 12));
    const tipAt = (eta: number): number => Math.max(...shares(eta));
    expect(tipAt(1)).toBeGreaterThan(tipAt(0));
    expect(tipAt(3)).toBeGreaterThan(tipAt(1));
    expect(tipAt(3)).toBeGreaterThan(0.8);
  });

  it("pick the cell the model picks for the same roll, at the powers 0, 1 and 3", () => {
    for (const eta of [0, 1, 3]) {
      for (const u of rollsOf(7, 12)) {
        const model = dbmCreate(BLOCK.rows, BLOCK.cols, 1, 300, "gap");
        model.rand = () => u;
        expect(dbmStep(model, eta, 300)).toBe(true);
        const mine = burnOnce([START_CELL], eta, u, 300);
        expect(mine?.chosen.cell, `${eta} ${u}`).toBe(model.order[model.order.length - 1]);
      }
    }
  });

  it("picks the last candidate for a roll just under 1 and the first for a roll of 0", () => {
    const found = candidatesOf([START_CELL], settledPotential([START_CELL]), 1);
    expect(pickCandidate(found, 0)).toBe(0);
    expect(pickCandidate(found, 0.999999)).toBe(found.length - 1);
  });

  it("burns the cell and sets it to 0 in the next potential", () => {
    const next = burnOnce([START_CELL], 1, 0.5);
    expect(next?.track).toHaveLength(2);
    expect(next?.phi[next.chosen.cell]).toBe(0);
  });
});

describe("The trail of 600 cells", () => {
  it("has the dimension of the table of numbers of the chapter at the powers 0, 1 and 3, with the seed chosen for each", () => {
    for (const eta of TRAIL_ETAS) {
      const trail = trailAt(eta);
      expect(trail.order, `${eta}`).toHaveLength(TRAIL_CELLS);
      expect(trail.seed).toBe(TRAIL_SEEDS[eta]);
      const d = massDimension(trail) as number;
      const [low, high] = DIMENSION_WINDOWS[eta];
      expect(d, `${eta}`).toBeGreaterThanOrEqual(low);
      expect(d, `${eta}`).toBeLessThanOrEqual(high);
    }
  });

  it("thins as the power rises: the dimension falls from 0 to 1 to 3, and the trail goes deeper", () => {
    const [a, b, c] = TRAIL_ETAS.map((eta) => massDimension(trailAt(eta)) as number);
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(c);
    const depth = (eta: (typeof TRAIL_ETAS)[number]): number => Math.max(...trailAt(eta).order.map((cell) => Math.floor(cell / trailAt(eta).cols)));
    expect(depth(3)).toBeGreaterThan(depth(1));
    expect(depth(1)).toBeGreaterThan(depth(0));
  });

  it("is the same at every opening, and a trail grown a few cells at a time is the trail grown at once", () => {
    const whole = growTrail(1, 150, 38);
    const run = startTrail(1, 38);
    while (growMore(run, 150, 7)) expect(run.st.order.length).toBeLessThanOrEqual(150);
    expect(trailOfRun(run).order).toEqual(whole.order);
    expect(growTrail(1, 150, 38).order).toEqual(whole.order);
  });

  it("is read by the experiment's count of boxes too, which gives a number for a trail of 120 cells or more and none for fewer", () => {
    expect(trailDimension(growTrail(1, 100, 38))).toBeNull();
    expect(trailDimension(growTrail(1, 200, 38))).toBeGreaterThan(1);
  });

  it("is drawn as lines: one for each cell but the first, each joining a cell to the neighbour that burnt before it", () => {
    const trail = growPoint(1, 80, 4, { rows: 41, cols: 41 });
    const pieces = branchesOf(trail);
    expect(pieces).toHaveLength(trail.order.length - 1);
    for (const [x0, y0, x1, y1] of pieces) expect(Math.abs(x0 - x1) + Math.abs(y0 - y1)).toBeCloseTo(1, 12);
  });
});
