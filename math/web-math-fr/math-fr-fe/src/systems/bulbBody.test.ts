import { describe, expect, it } from "vitest";
import { BULB_RADIUS, HORIZONTAL, VERTICAL, bulbAt, cutOf, facing, foldsAt, frameShare, inBody, marchOf, nearSurface, screenOf, toward, zoomFor } from "@/systems/bulbBody";
import { foldsOf } from "@/systems/bulbRecipe";
import type { V3 } from "@/systems/bulbRecipe";

describe("The solid as the code of the experiment decides it", () => {
  it("the centre is in the solid and a far point is out of it, with a distance that grows as the point goes away", () => {
    expect(inBody([0, 0, 0], 8)).toBe(true);
    expect(inBody([3, 0, 0], 8)).toBe(false);
    expect(bulbAt([2, 0, 0], 8).d).toBeLessThan(bulbAt([3, 0, 0], 8).d);
  });

  it("the folds round the vertical axis are one fewer than the power, found in the solid itself, for the powers 3 to 9", () => {
    for (const n of [3, 4, 5, 6, 7, 8, 9]) expect(foldsAt(n).length, `n = ${n}`).toBe(foldsOf(n));
  });

  it("the horizontal cut of the power 8 holds the centre and is the same after a turn of one fold", () => {
    const cols = 64;
    const cut = cutOf(8, HORIZONTAL, cols);
    expect(cut[(cols / 2) * cols + cols / 2]).toBe(1);
    expect(cut.reduce((sum, v) => sum + v, 0)).toBeGreaterThan(200);
    const turn = (2 * Math.PI) / foldsOf(8);
    for (const reach of [0.3, 0.7]) for (const a of [0.2, 1.1]) expect(inBody([reach * Math.cos(a), reach * Math.sin(a), 0], 8)).toBe(inBody([reach * Math.cos(a + turn), reach * Math.sin(a + turn), 0], 8));
  });
});

describe("The march along a ray", () => {
  const eye: V3 = [-4, 0, 0];
  const screen: V3 = [-2.4, 0, 0.3];
  const dir = toward(eye, screen);

  it("meets the solid, and no circle of a step holds any of the solid: the ray never jumps over it", () => {
    const march = marchOf(screen, dir, 8);
    expect(march.hit).toBe(true);
    expect(march.points.length).toBeGreaterThan(4);
    expect(march.radii).toHaveLength(march.points.length - 1);
    march.radii.forEach((radius, k) => {
      const [x, y, z] = march.points[k];
      // the points of the vertical cut that lie within the circle: none is held
      for (let i = 0; i < 24; i += 1) for (let j = 0; j < 12; j += 1) {
        const [a, b] = [(2 * Math.PI * i) / 24, 0.999 * radius * (j / 11)];
        expect(inBody([x + b * Math.cos(a), y, z + b * Math.sin(a)], 8), `step ${k}`).toBe(false);
      }
    });
  });

  it("the circles shrink as the ray comes near the solid: the last is a small share of the first", () => {
    const march = marchOf(screen, dir, 8);
    expect(march.radii[march.radii.length - 1]).toBeLessThan(0.2 * march.radii[0]);
  });

  it("the last point is on the solid, and the surface there faces out: its way points away from the centre", () => {
    const march = marchOf(screen, dir, 8);
    const hit = march.points[march.points.length - 1];
    const way = facing(hit, 8);
    expect(Math.hypot(...way)).toBeCloseTo(1, 9);
    expect(way[0] * hit[0] + way[1] * hit[1] + way[2] * hit[2]).toBeGreaterThan(-0.2);
    expect(Math.hypot(...hit)).toBeLessThan(BULB_RADIUS);
  });
});

describe("The camera of the shader and the enlargements", () => {
  const camera = { spin: 0.6, elevation: 0.45, zoom: 1 };

  it("the centre of the solid stands in the middle of the picture, and a point above it stands above", () => {
    const [x, y] = screenOf([0, 0, 0], camera);
    expect([Math.abs(x) < 1e-9, Math.abs(y) < 1e-9]).toEqual([true, true]);
    expect(screenOf([0, 0, 0.5], camera)[1]).toBeGreaterThan(0.1);
  });

  it("each enlargement halves the eye's distance to the surface, so the frame of it is half as wide again", () => {
    const near = nearSurface(8, camera);
    expect(near).toBeGreaterThan(0.6);
    expect(near).toBeLessThan(BULB_RADIUS + 0.1);
    const reaches = [0, 1, 2, 3, 4, 5].map((k) => 2.45 / zoomFor(8, camera, k) - near);
    reaches.slice(1).forEach((d, k) => expect(d).toBeCloseTo(reaches[k] / 2, 9));
    expect([0, 1, 2, 3, 4, 5].map(frameShare)).toEqual([1, 0.5, 0.25, 0.125, 0.0625, 0.03125]);
    expect(zoomFor(8, camera, 0)).toBeCloseTo(1, 9);
  });

  it("the vertical cut is not the horizontal one: the solid is not a ball", () => {
    expect(cutOf(8, VERTICAL, 32).join("")).not.toBe(cutOf(8, HORIZONTAL, 32).join(""));
  });
});
