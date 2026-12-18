import { describe, expect, it } from "vitest";
import { expand, parseRules, turtle, LSYS_PRESETS } from "@/systems/lsystem";
import {
  COAST_DIMENSION,
  COAST_KM,
  COAST_POINTS,
  COPIES,
  KOCH_MAPS,
  RICHARDSON,
  RULERS_KM,
  applySimilarity,
  circlePoints,
  coastOf,
  coastRuler,
  dustIntervals,
  dustLength,
  kochAt,
  kochLength,
  kochPoints,
  kochSegments,
  perimeterAt,
  polygonAt,
  polygonPerimeter,
  richardsonTrend,
  rulerWalk,
  sieveArea,
  sieveTriangles,
  snowflakeArea,
  snowflakePerimeter,
  snowflakePoints,
  snowflakeRadius,
  traceDimension,
  triangleArea,
} from "@/systems/similar";
import type { Point } from "@/systems/similar";

const near = (a: Point, b: Point, tol = 1e-9): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;

describe("The model coast", () => {
  it("is the same at every opening, one unit wide, with the points of its walk", () => {
    const [first, second] = [coastOf(), coastOf()];
    expect(second).toBe(first);
    expect(first.pts).toHaveLength(COAST_POINTS + 1);
    expect(Math.max(...first.pts.map((p) => p[0]))).toBeCloseTo(1, 9);
    expect(Math.min(...first.pts.map((p) => p[0]))).toBeCloseTo(0, 9);
    expect(first.aspect).toBeGreaterThan(0.3);
    expect(first.aspect).toBeLessThan(0.7);
  });

  it("has a dimension near 1.25, counted by boxes", () => {
    expect(Math.abs(traceDimension(coastOf().pts, [8, 16, 32, 64, 128]) - COAST_DIMENSION)).toBeLessThan(0.1);
  });

  it("is longer with each shorter ruler, by a tenth at least", () => {
    const lengths = RULERS_KM.map((km) => coastRuler(km).length);
    expect(lengths[1]).toBeGreaterThan(lengths[0] * 1.1);
    expect(lengths[2]).toBeGreaterThan(lengths[1] * 1.1);
  });

  it("is measured by a ruler whose every step is exactly its reach", () => {
    const { marks, steps } = coastRuler(RULERS_KM[1]);
    expect(steps).toBe(marks.length - 1);
    marks.slice(1).forEach((mark, i) => expect(Math.hypot(mark[0] - marks[i][0], mark[1] - marks[i][1])).toBeCloseTo(RULERS_KM[1] / COAST_KM, 9));
  });
});

describe("The ruler", () => {
  it("takes the whole steps of a straight line", () => {
    const line: Point[] = [[0, 0], [0.5, 0], [1, 0]];
    expect(rulerWalk(line, 0.3).steps).toBe(3);
    expect(rulerWalk(line, 0.25).steps).toBe(4);
    expect(rulerWalk(line, 2).steps).toBe(0);
  });
});

describe("The measures of Richardson", () => {
  it("are those of the chapter, and the trend through them keeps rising toward a short ruler", () => {
    expect(RICHARDSON.map((m) => [m.ruler, m.length])).toEqual([[200, 2400], [100, 2800], [50, 3400]]);
    const trend = richardsonTrend();
    expect(trend.at(25)).toBeGreaterThan(3400);
    expect(trend.at(10)).toBeGreaterThan(trend.at(25));
    expect(trend.power).toBeGreaterThan(0);
  });
});

describe("The circle", () => {
  it("has the perimeters of the polygons of the chapter", () => {
    expect([6, 12, 24].map((n) => polygonPerimeter(n).toFixed(2))).toEqual(["6.00", "6.21", "6.27"]);
    expect(polygonPerimeter(48).toFixed(2)).toBe("6.28");
    expect((2 * Math.PI).toFixed(2)).toBe("6.28");
  });

  it("gives the same perimeters from the corners of a polygon at each doubling, and grows in between", () => {
    [0, 1, 2, 3].forEach((level) => expect(perimeterAt(level)).toBeCloseTo(polygonPerimeter(6 * 2 ** level), 9));
    expect(polygonAt(0)).toHaveLength(7);
    expect(polygonAt(1)).toHaveLength(13);
    expect(perimeterAt(0.5)).toBeGreaterThan(perimeterAt(0));
    expect(perimeterAt(0.5)).toBeLessThan(perimeterAt(1));
    expect(circlePoints()).toHaveLength(721);
  });
});

describe("The Koch curve", () => {
  it("grows by 4/3 and by four times the segments with each step", () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => kochLength(n).toFixed(2))).toEqual(["1.00", "1.33", "1.78", "2.37", "3.16", "4.21"]);
    expect([0, 1, 2, 3, 4, 5].map(kochSegments)).toEqual([1, 4, 16, 64, 256, 1024]);
  });

  it("has the length and the segments the numbers say, and the L-system of the topic draws the same curve", () => {
    for (const n of [1, 2, 3]) {
      const pts = kochPoints(n);
      expect(pts).toHaveLength(4 ** n + 1);
      const length = pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
      expect(length).toBeCloseTo(kochLength(n), 9);
      const rule = LSYS_PRESETS["Koch curve"];
      const segs = turtle(expand(rule.axiom, parseRules(rule.rules), n, 1e6).word, rule.angle, 0, () => 0.5);
      expect(segs).toHaveLength(4 ** n);
      // the turtle's curve is turned and scaled: take it back to the segment from (0, 0) to (1, 0)
      const [ox, oy, ex, ey] = [segs[0].x0, segs[0].y0, segs[segs.length - 1].x1, segs[segs.length - 1].y1];
      const [dx, dy] = [ex - ox, ey - oy];
      const chord = dx * dx + dy * dy;
      const back = (x: number, y: number): Point => [((x - ox) * dx + (y - oy) * dy) / chord, ((y - oy) * dx - (x - ox) * dy) / chord];
      segs.forEach((seg, i) => expect(near(back(seg.x0, seg.y0), pts[i], 1e-6)).toBe(true));
    }
  });

  it("is on its way between two steps with its new teeth risen part of the way", () => {
    expect(kochAt(2)).toEqual(kochPoints(2));
    const half = kochAt(1.5);
    expect(half).toHaveLength(4 ** 2 + 1);
    expect(half[2][1]).toBeCloseTo(kochPoints(2)[2][1] / 2, 9);
    expect(kochAt(1)[2][1]).toBeGreaterThan(0);
  });

  it("is made of four copies of itself, each a third the size", () => {
    expect(COPIES.koch).toEqual({ copies: 4, ratio: 3 });
    const [whole, bigger] = [kochPoints(2), kochPoints(3)];
    KOCH_MAPS.forEach((map, k) => {
      whole.forEach((p, i) => expect(near(applySimilarity(map, p), bigger[k * 4 ** 2 + i], 1e-9)).toBe(true));
    });
  });
});

describe("The Koch snowflake", () => {
  it("has the areas of the chapter, which stop at 1.6, and a perimeter that grows without stopping", () => {
    expect([0, 1, 2, 3].map((n) => snowflakeArea(n).toFixed(2))).toEqual(["1.00", "1.33", "1.48", "1.55"]);
    expect(snowflakeArea(40)).toBeCloseTo(1.6, 6);
    expect(snowflakePerimeter(3)).toBeCloseTo(3 * kochLength(3), 9);
    expect(snowflakePerimeter(5)).toBeGreaterThan(snowflakePerimeter(4));
  });

  it("has the area its corners enclose", () => {
    const area = (pts: Point[]): number => Math.abs(pts.slice(1).reduce((sum, p, i) => sum + (pts[i][0] * p[1] - p[0] * pts[i][1]), 0)) / 2;
    const triangle = (Math.sqrt(3) / 4);
    [0, 1, 2, 3].forEach((n) => expect(area(snowflakePoints(n)) / triangle).toBeCloseTo(snowflakeArea(n), 9));
  });

  it("lies inside its circle", () => {
    const centre: Point = [0.5, Math.sqrt(3) / 6];
    const radius = snowflakeRadius();
    expect(snowflakePoints(5).every((p) => Math.hypot(p[0] - centre[0], p[1] - centre[1]) < radius)).toBe(true);
  });
});

describe("The Sierpinski triangle and the Cantor dust", () => {
  it("lose area and length by the factors of the chapter", () => {
    expect([0, 1, 2, 3, 4].map((n) => sieveArea(n).toFixed(2))).toEqual(["1.00", "0.75", "0.56", "0.42", "0.32"]);
    expect([0, 1, 2, 3, 4].map((n) => dustLength(n).toFixed(2))).toEqual(["1.00", "0.67", "0.44", "0.30", "0.20"]);
  });

  it("have the area and the length their pieces add up to, and as many pieces as the numbers say", () => {
    const whole = Math.sqrt(3) / 4;
    [0, 1, 2, 3].forEach((n) => {
      const triangles = sieveTriangles(n);
      expect(triangles).toHaveLength(3 ** n);
      expect(triangles.reduce((sum, t) => sum + triangleArea(t), 0) / whole).toBeCloseTo(sieveArea(n), 9);
      const pieces = dustIntervals(n);
      expect(pieces).toHaveLength(2 ** n);
      expect(pieces.reduce((sum, [a, b]) => sum + (b - a), 0)).toBeCloseTo(dustLength(n), 9);
    });
    expect(COPIES.sieve).toEqual({ copies: 3, ratio: 2 });
    expect(COPIES.dust).toEqual({ copies: 2, ratio: 3 });
  });
});
