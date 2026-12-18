import { describe, expect, it } from "vitest";
import { BOX_COAST_SEED, boxesDimensionOf, cellsHeld, figureOf, gridSize, holds, occupiedOf, sideAt } from "@/systems/dimensionBoxes";
import type { BoxId } from "@/systems/dimensionBoxes";

describe("The figures the boxes are counted on", () => {
  it("each is a cloud of points in the unit of its longer side, from the origin", () => {
    for (const id of ["koch", "sieve", "dust", "coast", "fern"] as BoxId[]) {
      const f = figureOf(id);
      expect(Math.max(f.width, f.height)).toBeLessThanOrEqual(1 + 1e-9);
      expect(Math.min(...f.pts.map((p) => p[0]))).toBe(0);
      expect(Math.min(...f.pts.map((p) => p[1]))).toBe(0);
    }
  });

  it("the dimension by the boxes of each is the one boxDim gives: Koch about 1.3, Sierpinski about 1.6, dust about 0.66, the fern about 1.76", () => {
    expect(boxesDimensionOf(figureOf("koch"))).toBeCloseTo(1.29, 1);
    expect(boxesDimensionOf(figureOf("sieve"))).toBeCloseTo(1.6, 1);
    expect(boxesDimensionOf(figureOf("dust"))).toBeCloseTo(0.66, 1);
    expect(boxesDimensionOf(figureOf("fern"))).toBeCloseTo(1.76, 1);
  });

  it("the cells that hold a figure are counted once for a side, and the rule of a grid agrees with the count", () => {
    const f = figureOf("coast", 1.25, BOX_COAST_SEED);
    const size = sideAt(1);
    const { cols, rows } = gridSize(f, size);
    let held = 0;
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) if (holds(f)(i * size, j * size, (i + 1) * size)) held += 1;
    expect(held).toBe(cellsHeld(f, size));
    expect(occupiedOf(f, size)).toBe(occupiedOf(f, size));
  });

  it("the fern is the same at every opening", () => {
    expect(figureOf("fern").pts[100]).toEqual(figureOf("fern").pts[100]);
  });
});
