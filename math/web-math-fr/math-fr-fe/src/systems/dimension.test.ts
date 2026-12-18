import { describe, expect, it } from "vitest";
import {
  FIGURE_DIMS,
  REAL_COASTS,
  TRY_REACHED,
  ZOOMS,
  boxDimensionOf,
  coastOfReal,
  copiesOf,
  dimensionOf,
  growthOf,
  kochBoxDimension,
  modelCoastOf,
  shapeCopies,
  tryValue,
} from "@/systems/dimension";
import { COAST_POINTS, coastOf } from "@/systems/similar";

describe("The copies of an enlargement", () => {
  it("are the enlargement to the power of the dimension: 3, 9, 27 for 3, and 2, 4, 8 and 4, 16, 64", () => {
    expect(shapeCopies(3)).toEqual([3, 9, 27]);
    expect(shapeCopies(2)).toEqual([2, 4, 8]);
    expect(shapeCopies(4)).toEqual([4, 16, 64]);
    expect([...ZOOMS]).toEqual([2, 3, 4]);
    expect(copiesOf(3, 1.5)).toBeCloseTo(5.196, 3);
  });

  it("give the dimension back as the log of the copies over the log of the enlargement", () => {
    expect(dimensionOf(9, 3)).toBeCloseTo(2, 12);
    expect(dimensionOf(4, 3)).toBeCloseTo(1.2619, 4);
    expect([FIGURE_DIMS.koch, FIGURE_DIMS.sieve, FIGURE_DIMS.dust].map((d) => d.toFixed(2))).toEqual(["1.26", "1.58", "0.63"]);
  });

  it("are tried for the Koch curve: 3 to 1 is 3, to 1.5 is 5.20, to 1.26 is 3.99, to 2 is 9, and 4 is reached at 1.26 only", () => {
    expect([1, 1.5, 1.26, 2].map((d) => tryValue(d).toFixed(2))).toEqual(["3.00", "5.20", "3.99", "9.00"]);
    const reached = Array.from({ length: 101 }, (_, k) => 1 + k / 100).filter((d) => Math.abs(tryValue(d) - 4) < TRY_REACHED);
    expect(reached.map((d) => d.toFixed(2))).toEqual(["1.26"]);
  });
});

describe("The model coasts", () => {
  it("are the walk of chapter 1 when the dimension is 1.25, and the same everywhere else", () => {
    expect(modelCoastOf(1.25).pts).toHaveLength(COAST_POINTS + 1);
    expect(modelCoastOf(1.25).pts).toEqual(coastOf().pts);
    expect(modelCoastOf(1.52)).toBe(modelCoastOf(1.52));
    expect(coastOfReal("gb")).toBe(modelCoastOf(1.25));
  });

  it("are rougher with the dimension: the boxes count it near the dimension they were made with, in the order of the real coasts", () => {
    const found = REAL_COASTS.map((c) => boxDimensionOf(modelCoastOf(c.dimension).pts) ?? 0);
    expect(found[0]).toBeLessThan(found[1]);
    expect(found[1]).toBeLessThan(found[2]);
    found.slice(0, 2).forEach((d, k) => expect(Math.abs(d - REAL_COASTS[k].dimension), `${REAL_COASTS[k].id} ${d}`).toBeLessThan(0.12));
    // the boxes of a hundred and twenty-eighth reach the points of the roughest walk only partly, so its count stays below its dimension, and well above the coast of Britain
    expect(found[2]).toBeGreaterThan(1.3);
  });

  it("the model coast of 1.25: dimension by boxes 1.20 to 1.30, and the boxes halved grow 2.3 to 2.5 times", () => {
    const d = boxDimensionOf(modelCoastOf(1.25).pts) ?? 0;
    expect(d).toBeGreaterThan(1.2);
    expect(d).toBeLessThan(1.3);
    expect(growthOf(d)).toBeGreaterThan(2.3);
    expect(growthOf(d)).toBeLessThan(2.5);
  });

  it("have a height over their width of 0.1 to 0.2 for South Africa, and more for Britain and Norway, so the three differ at a glance", () => {
    const [za, gb, no] = REAL_COASTS.map((c) => modelCoastOf(c.dimension).aspect);
    expect(za).toBeGreaterThan(0.1);
    expect(za).toBeLessThan(0.2);
    expect(gb).toBeGreaterThan(za * 2);
    expect(no).toBeGreaterThan(gb);
  });

  it("the Koch curve by boxes: 1.22 to 1.30", () => {
    const d = kochBoxDimension() ?? 0;
    expect(d).toBeGreaterThan(1.22);
    expect(d).toBeLessThan(1.3);
  });
});
