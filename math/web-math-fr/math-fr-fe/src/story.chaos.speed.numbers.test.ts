import { describe, expect, it } from "vitest";
import { scene } from "@/scenes/chaos/speed";
import { actValues, readOf, settle } from "@/scenes/stage/engine";
import { distanceAt, pieceWay, speedAt } from "@/systems/motion";

/** every number the texts of the speed page state, recomputed from the page's maths and from the settled scene */
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const START = 20;
const SPAN = 4;

const settled = (id: string, values: Record<string, number> = {}) => readOf(scene, settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0 }));

describe("The numbers of the speed page", () => {
  it("steady: 20 metres a second covers 20 metres every second", () => {
    for (let t = 1; t <= SPAN; t += 1) expect(distanceAt("steady", START, t) - distanceAt("steady", START, t - 1)).toBe(START);
    expect(settled("steady").value("wayLine", "draw")).toBe(1);
  });

  it("brake: 20, then 15, 10, 5, and a stop after 4 seconds", () => {
    expect([0, 1, 2, 3].map((t) => speedAt("brake", START, t))).toEqual([20, 15, 10, 5]);
    expect(speedAt("brake", START, SPAN)).toBe(0);
    expect(settled("brake").value("speedNo", "value")).toBe(0);
    expect(settled("dials").value("speedNo", "value")).toBe(START);
  });

  it("second: the speed falls by 5 metres a second every second", () => {
    expect(speedAt("brake", START, 1) - speedAt("brake", START, 0)).toBe(-5);
    expect(settled("second").value("spdLeg2", "y1") - settled("second").value("spdLeg2", "y0")).toBeLessThan(0);
  });

  it("reverse: 20 for all 4 seconds gives 80 metres, and the true distance is 40", () => {
    expect(START * SPAN).toBe(80);
    expect(distanceAt("brake", START, SPAN)).toBeCloseTo(40, 9);
  });

  it("pieces: 50 metres by the second, 45 by the half second, 40 true", () => {
    expect(pieceWay("brake", START, 1, SPAN)).toBeCloseTo(50, 9);
    expect(pieceWay("brake", START, 0.5, SPAN)).toBeCloseTo(45, 9);
    expect(settled("pieces").value("sumNo", "value")).toBeCloseTo(50, 9);
    expect(settled("pieces", { pieces: 1 }).value("sumNo", "value")).toBeCloseTo(45, 9);
    expect(settled("pieces").value("trueNo", "value")).toBeCloseTo(40, 9);
  });

  it("next: the answer line gives 40 metres", () => {
    expect(settled("next").value("trueNo", "value")).toBeCloseTo(40, 9);
  });
});
