import { describe, expect, it } from "vitest";
import { FERN, IDENTITY, SIERPINSKI, TRIANGLE, applyAffine, composeAffine, distancesUnder, lerpAffine, pickMap, pieceMaps, playGame, seeded, sharesOf } from "./ifs";

describe("The maps of the story of the page on iterated maps", () => {
  it("takes the composition as the first map after the second", () => {
    const [m1, m3] = [SIERPINSKI[0], SIERPINSKI[2]];
    const both = composeAffine(m3, m1);
    expect(applyAffine(both, [1, 1])).toEqual(applyAffine(m3, applyAffine(m1, [1, 1])));
    expect(composeAffine(IDENTITY, m3)).toMatchObject({ a: m3.a, b: m3.b, c: m3.c, d: m3.d, e: m3.e, f: m3.f });
  });

  it("goes from one map to another number by number", () => {
    const mid = lerpAffine(IDENTITY, SIERPINSKI[1], 0.5);
    expect(mid.a).toBeCloseTo(0.75, 12);
    expect(mid.e).toBeCloseTo(0.25, 12);
    expect(lerpAffine(IDENTITY, SIERPINSKI[1], 1)).toEqual({ a: 0.5, b: 0, c: 0, d: 0.5, e: 0.5, f: 0 });
  });

  it("cuts a figure into 3, 9, 27 and 81 pieces, each the child of the piece before it", () => {
    expect([0, 1, 2, 3, 4].map((k) => pieceMaps(SIERPINSKI, k).length)).toEqual([1, 3, 9, 27, 81]);
    const [parents, children] = [pieceMaps(SIERPINSKI, 2), pieceMaps(SIERPINSKI, 3)];
    expect(children[1 * 3 + 2]).toEqual(composeAffine(SIERPINSKI[2], parents[1]));
  });

  it("leads the three maps of the triangle to the triangle: each corner goes to a corner of a half-size copy", () => {
    SIERPINSKI.forEach((m) => {
      const [x, y] = applyAffine(m, TRIANGLE[0]);
      expect(Math.hypot(applyAffine(m, TRIANGLE[1])[0] - x, applyAffine(m, TRIANGLE[1])[1] - y)).toBeCloseTo(0.5, 12);
    });
  });

  it("halves the distance of two points at each map of the triangle", () => {
    for (const m of SIERPINSKI) {
      const d = distancesUnder(m, [0, 0], [1, 0], 4);
      expect(d.slice(1).map((x, k) => x / d[k])).toEqual([0.5, 0.5, 0.5, 0.5]);
    }
  });
});

describe("The game of chance with a seed", () => {
  it("is the same game at every opening", () => {
    const [a, b] = [0, 1].map(() => playGame(SIERPINSKI, { throws: 500, seed: 7, startx: 0.3, starty: 0.2 }));
    expect([...a.xs]).toEqual([...b.xs]);
    expect([...a.who]).toEqual([...b.who]);
    expect([...seeded(3)().toString()]).toEqual([...seeded(3)().toString()]);
  });

  it("takes the start for the first place, and each place from the one before by the map thrown", () => {
    const played = playGame(SIERPINSKI, { throws: 60, seed: 4, startx: 1.4, starty: 1 });
    expect([played.xs[0], played.ys[0]]).toEqual([1.4, 1]);
    for (let i = 1; i <= 60; i += 1) {
      const [x, y] = applyAffine(SIERPINSKI[played.who[i]], [played.xs[i - 1], played.ys[i - 1]]);
      expect([played.xs[i], played.ys[i]]).toEqual([x, y]);
      expect(played.before[i]).toBe(played.who[i - 1]);
    }
  });

  it("jumps half way to the corner the die names", () => {
    const played = playGame(SIERPINSKI, { throws: 40, seed: 5, startx: 0.4, starty: 0.3 });
    for (let i = 1; i <= 40; i += 1) {
      const corner = TRIANGLE[played.who[i]];
      expect(played.xs[i]).toBeCloseTo((played.xs[i - 1] + corner[0]) / 2, 2);
    }
  });

  it("throws the maps of the fern as often as their chances say, and the maps of the triangle one third each", () => {
    const fern = sharesOf(playGame(FERN, { throws: 60000, seed: 2, startx: 0, starty: 0 }), 4);
    expect(fern.map((x) => Math.round(x * 100))).toEqual([1, 85, 7, 7]);
    const equal = sharesOf(playGame(FERN, { throws: 60000, seed: 2, startx: 0, starty: 0, equal: true }), 4);
    equal.forEach((x) => expect(x).toBeCloseTo(0.25, 1));
    sharesOf(playGame(SIERPINSKI, { throws: 30000, seed: 9, startx: 0, starty: 0 }), 3).forEach((x) => expect(x).toBeCloseTo(1 / 3, 1));
    expect(pickMap(FERN, 0.005)).toBe(0);
    expect(pickMap(FERN, 0.5)).toBe(1);
    expect(pickMap(FERN, 0.999)).toBe(3);
  });
});
