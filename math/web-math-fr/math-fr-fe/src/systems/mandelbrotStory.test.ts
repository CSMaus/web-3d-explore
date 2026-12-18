import { describe, expect, it } from "vitest";
import {
  BUDS,
  DISC_CENTRE,
  DISC_RADIUS,
  DOUBLING_C,
  FEIGENBAUM,
  GAPS,
  GAP_RATIOS,
  LIMIT_C,
  MATCHES,
  antennaOf,
  budAt,
  budEdge,
  budRadius,
  cOfR,
  cycleLength,
  cycleOf,
  discEdge,
  escapeSteps,
  heartEdge,
  holdInDisc,
  holdInHeart,
  inBud,
  inDisc,
  inHeart,
  paletteShare,
  rOfC,
  stays,
  zeroOrbit,
} from "@/systems/mandelbrotStory";
import type { C } from "@/systems/complex";

/** the maths of the chapter on the Mandelbrot set: the orbits of the table of numbers, the parts of the set, the doublings and the match of r with c */

const close = (a: number, b: number, digits = 6): void => expect(a).toBeCloseTo(b, digits);

describe("the orbit of zero", () => {
  it("stays at c = -1: 0, -1, 0, -1", () => {
    expect(zeroOrbit([-1, 0], 3).map((p) => p[0])).toEqual([0, -1, 0, -1]);
    expect(stays([-1, 0])).toBe(true);
  });

  it("leaves at c = 1: 0, 1, 2, 5, 26", () => {
    expect(zeroOrbit([1, 0], 4).map((p) => p[0])).toEqual([0, 1, 2, 5, 26]);
    expect(stays([1, 0])).toBe(false);
    expect(escapeSteps([1, 0])).toBe(3);
  });

  it("stays at c = 0,25 and creeps towards 0,5: 0,25; 0,31; 0,35; 0,37", () => {
    const orbit = zeroOrbit([0.25, 0], 400).map((p) => p[0]);
    expect(orbit.slice(1, 5).map((v) => v.toFixed(2))).toEqual(["0.25", "0.31", "0.35", "0.37"]);
    expect(orbit[400]).toBeLessThan(0.5);
    expect(orbit[400]).toBeGreaterThan(0.48);
    expect(stays([0.25, 0])).toBe(true);
  });

  it("the share of the palette is -1 inside and between 0 and 1 outside", () => {
    expect(paletteShare([-1, 0])).toBe(-1);
    const outside = paletteShare([0.7, 0]);
    expect(outside).toBeGreaterThan(0);
    expect(outside).toBeLessThan(1);
    // the nearer to the edge, the longer the orbit holds, the larger the share
    expect(paletteShare([0.26, 0])).toBeGreaterThan(paletteShare([0.7, 0]));
  });
});

describe("the parts of the set", () => {
  it("the orbit comes to one point everywhere in the heart, to two in the circle on the left", () => {
    for (let i = 0; i < 400; i += 1) {
      const [a, r] = [i * 2.399963, 0.97 * Math.sqrt(((i * 37) % 100) / 100)];
      // a point of the heart: a multiplier of size under 1 gives c = (m / 2)(1 - m / 2)
      const m: C = [r * Math.cos(a), r * Math.sin(a)];
      const c: C = [(m[0] / 2) * (1 - m[0] / 2) + (m[1] / 2) * (m[1] / 2), (m[1] / 2) * (1 - m[0] / 2) - (m[0] / 2) * (m[1] / 2)];
      if (!inHeart(c, 0.97)) continue;
      expect(cycleLength(c)).toBe(1);
    }
    for (let i = 0; i < 100; i += 1) {
      const [a, r] = [i * 2.399963, 0.95 * DISC_RADIUS * Math.sqrt(((i * 37) % 100) / 100)];
      const c: C = [DISC_CENTRE[0] + r * Math.cos(a), r * Math.sin(a)];
      expect(inDisc(c)).toBe(true);
      expect(cycleLength(c)).toBe(2);
    }
  });

  it("the edge lines are the edges: the points of the heart edge are on the multiplier circle, those of the circle at the radius", () => {
    heartEdge().forEach((p) => expect(inHeart(p, 1.001)).toBe(true));
    heartEdge().forEach((p) => expect(inHeart(p, 0.999)).toBe(false));
    discEdge().forEach((p) => close(Math.hypot(p[0] - DISC_CENTRE[0], p[1]), DISC_RADIUS, 9));
  });

  it("a point dragged out of the heart and out of the circle is held inside it", () => {
    for (const out of [[0.9, 0.9], [-2, 0], [0.3, 0.1], [0, -1.2], [-0.8, 0.6]] as C[]) {
      const held = holdInHeart(out);
      expect(inHeart(held)).toBe(true);
      expect(cycleLength(held)).toBe(1);
      const kept = holdInDisc(out);
      expect(inDisc(kept)).toBe(true);
      expect(cycleLength(kept)).toBe(2);
    }
    // a point already inside stays where it is
    expect(holdInHeart([-0.1, 0.1])).toEqual([-0.1, 0.1]);
    expect(holdInDisc([-1, 0.1])).toEqual([-1, 0.1]);
  });

  it("the buds carry the numbers 3, 3, 4, 5, and the orbit comes to a cycle of that many points in each", () => {
    expect(BUDS.map((b) => b.period)).toEqual([3, 3, 4, 5]);
    for (const bud of BUDS) {
      expect(cycleLength(bud.centre)).toBe(bud.period);
      expect(cycleOf(bud.centre)).toHaveLength(bud.period);
      expect(inBud(bud.centre, bud)).toBe(true);
      // the upper bud of 3 stands near -0,12 + 0,75i, as the chapter says
    }
    close(BUDS[0].centre[0], -0.1226, 3);
    close(BUDS[0].centre[1], 0.7449, 3);
    expect(BUDS[1].centre).toEqual([BUDS[0].centre[0], -BUDS[0].centre[1]]);
  });

  it("a point within a bud has the length of its cycle: every point of the edge line is in the bud, the number is the same all over it", () => {
    for (const bud of BUDS) {
      for (const p of budEdge(bud, 12)) expect(cycleLength([bud.centre[0] + 0.97 * (p[0] - bud.centre[0]), bud.centre[1] + 0.97 * (p[1] - bud.centre[1])])).toBe(bud.period);
    }
  });

  it("a bud is touched within the reach of a finger even where the bud is smaller", () => {
    const small = BUDS[3];
    expect(budRadius(small)).toBeLessThan(0.08);
    const reach = 0.1;
    const near: C = [small.centre[0] + 0.07, small.centre[1]];
    expect(budAt(near, 0)).toBe(-1);
    expect(budAt(near, reach)).toBe(3);
    expect(budAt([0, 0], reach)).toBe(-1);
  });

  it("the spokes: as many meet over the bud as its number", () => {
    for (const period of [3, 4, 5] as const) {
      const antenna = antennaOf(period);
      expect(antenna.spokes).toHaveLength(period);
      expect(antenna.tip[1]).toBeGreaterThan(BUDS.find((b) => b.period === period && b.up)!.centre[1]);
    }
    // the three-armed star over the bud of 3, as the books give it
    close(antennaOf(3).tip[0], -0.1011, 3);
    close(antennaOf(3).tip[1], 0.9563, 3);
  });
});

describe("the axis and the pond", () => {
  it("the period doubles at c = -0,75; -1,25; -1,368, and the doublings end at -1,401", () => {
    close(DOUBLING_C[0], -0.75, 9);
    close(DOUBLING_C[1], -1.25, 9);
    close(DOUBLING_C[2], -1.368, 3);
    close(LIMIT_C, -1.401, 3);
  });

  it("the stretches between the doublings are 0,5 and 0,118, their ratio 4,2, and the ratios come up to 4,669", () => {
    close(GAPS[0], 0.5, 9);
    close(GAPS[1], 0.118, 3);
    close(GAP_RATIOS[0], 4.2, 1);
    expect(GAP_RATIOS[1]).toBeGreaterThan(GAP_RATIOS[0]);
    expect(GAP_RATIOS[1]).toBeLessThan(FEIGENBAUM);
  });

  it("the number r of the pond matches the number c: 3 to -0,75, 3,449 to -1,25, 3,83 to -1,75, 4 to -2", () => {
    for (const { r, c } of MATCHES) {
      close(cOfR(r), c, 2);
      close(rOfC(c), r, 2);
    }
    close(cOfR(3), -0.75, 12);
    close(cOfR(4), -2, 12);
  });

  it("the doublings of the axis are the places where the cycle changes its length", () => {
    // just before a doubling the orbit comes to a cycle of one length, just after it to a cycle twice as long
    expect(cycleLength([-0.74, 0])).toBe(1);
    expect(cycleLength([-0.76, 0])).toBe(2);
    expect(cycleLength([-1.24, 0])).toBe(2);
    expect(cycleLength([-1.26, 0])).toBe(4);
    expect(cycleLength([-1.36, 0])).toBe(4);
    expect(cycleLength([-1.38, 0])).toBe(8);
  });

  it("the small copy at c = -1,75 has a cycle of 3 and the set is not left there", () => {
    expect(cycleLength([-1.75, 0])).toBe(3);
    expect(stays([-1.75, 0])).toBe(true);
  });
});
