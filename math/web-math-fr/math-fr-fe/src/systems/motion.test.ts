import { describe, expect, it } from "vitest";
import { MODES, PUSH, SPAN, curveOf, distanceAt, pieceWay, speedAt, stopTime } from "./motion";

const SMALL = 1e-4;

describe("A car with a steady push", () => {
  it("covers 20 metres every second at a steady 20 metres a second", () => {
    for (let t = 0; t <= SPAN; t += 1) expect(distanceAt("steady", 20, t)).toBeCloseTo(20 * t, 9);
    expect(speedAt("steady", 20, 3)).toBe(20);
  });

  it("brakes from 20 to 0 in 4 seconds, 15, 10, 5 on the way, and stops after 40 metres", () => {
    expect([1, 2, 3, 4].map((t) => speedAt("brake", 20, t))).toEqual([15, 10, 5, 0]);
    expect(stopTime("brake", 20)).toBe(4);
    expect(distanceAt("brake", 20, 4)).toBeCloseTo(40, 9);
    expect(distanceAt("brake", 20, SPAN)).toBeCloseTo(40, 9);
    expect(speedAt("brake", 20, SPAN)).toBe(0);
  });

  it("gives 80 metres when the first speed is held for 4 seconds, 50 for each second, 45 for each half second", () => {
    expect(20 * 4).toBe(80);
    const sum = (piece: number) => {
      let total = 0;
      for (let t = 0; t < 4 - 1e-9; t += piece) total += speedAt("brake", 20, t) * piece;
      return total;
    };
    expect(sum(1)).toBeCloseTo(50, 9);
    expect(sum(0.5)).toBeCloseTo(45, 9);
  });

  it("holds the speed of each piece: 50 by the second, 45 by the half second, and part way inside a piece", () => {
    expect(pieceWay("brake", 20, 1, 4)).toBeCloseTo(50, 9);
    expect(pieceWay("brake", 20, 0.5, 4)).toBeCloseTo(45, 9);
    expect(pieceWay("brake", 20, 1, 2)).toBeCloseTo(35, 9);
    expect(pieceWay("brake", 20, 1, 1.5)).toBeCloseTo(20 + 15 * 0.5, 9);
    expect(pieceWay("steady", 20, 0.5, 3)).toBeCloseTo(60, 9);
  });

  it("speeds up by the push each second", () => {
    expect(speedAt("speedup", 10, 2)).toBe(10 + 2 * PUSH);
    expect(distanceAt("speedup", 10, 2)).toBeCloseTo(10 * 2 + (PUSH * 4) / 2, 9);
  });

  it("has a speed that is the steepness of its distance in every mode", () => {
    for (const mode of MODES) {
      for (const t of [0.3, 1.7, 3.2, 5.5, 7.1]) {
        const slope = (distanceAt(mode, 20, t + SMALL) - distanceAt(mode, 20, t - SMALL)) / (2 * SMALL);
        expect(slope, `${mode} at ${t}`).toBeCloseTo(speedAt(mode, 20, t), 3);
      }
    }
  });

  it("samples a curve from 0 to the span", () => {
    const curve = curveOf((t) => t, 8);
    expect(curve.length).toBe(9);
    expect(curve[0]).toEqual([0, 0]);
    expect(curve[8]).toEqual([SPAN, SPAN]);
  });
});
