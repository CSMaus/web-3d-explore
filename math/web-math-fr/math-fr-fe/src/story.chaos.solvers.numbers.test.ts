import { describe, expect, it } from "vitest";
import { scene } from "@/scenes/chaos/solvers";
import { actValues, readOf, settle } from "@/scenes/stage/engine";
import { AIMS, COARSE, FIRST, METHODS, TURN, errorAfter, factorOf, orderOf, readsOf, rowOf, totalReads } from "@/systems/solvers";

/** every number the texts of the solvers page state, recomputed from the page's maths and from the settled scene */
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const settled = (id: string, values: Record<string, number> = {}) => readOf(scene, settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0 }));

describe("The numbers of the solvers page", () => {
  it("outward: with 16 pieces a turn the path of Euler's method ends outside the loop", () => {
    const { trail } = errorAfter("euler", COARSE, 1);
    expect(trail.length).toBe(COARSE + 1);
    const end = trail[trail.length - 1];
    expect(Math.hypot(end[0], end[1])).toBeGreaterThan(1);
    expect(rowOf("euler", COARSE).error).toBeGreaterThan(1);
  });

  it("energy: each swing is wider than the last, and the swing after one turn is the one the picture ends on", () => {
    const { trail } = errorAfter("euler", COARSE, 1);
    const radius = trail.map((p) => Math.hypot(p[0], p[1]));
    expect(radius.every((r, i) => i === 0 || r > radius[i - 1])).toBe(true);
    expect(settled("energy").value("swingNo", "value")).toBeCloseTo(radius[radius.length - 1], 9);
  });

  it("halve: halving the piece divides the errors by 2, 4 and 16", () => {
    expect(factorOf("euler", 0)).toBeCloseTo(2, 1);
    expect(factorOf("midpoint", 0)).toBeCloseTo(4, 1);
    expect(factorOf("rk4", 0)).toBeCloseTo(16, 0);
    METHODS.forEach((how, r) => {
      expect(settled("halve").value(`f${r}` as "f0", "value")).toBeCloseTo(factorOf(how, 0), 9);
      expect(settled("halve").value(`a${r}` as "a0", "value")).toBeCloseTo(rowOf(how, FIRST).error, 12);
      expect(settled("halve").value(`b${r}` as "b0", "value")).toBeCloseTo(rowOf(how, FIRST * 2).error, 12);
      expect(settled("halve", { halve: 1 }).value(`g${r}` as "g0", "alpha")).toBe(1);
    });
  });

  it("order: the factors are 2 multiplied by itself 1, 2 and 4 times", () => {
    expect(METHODS.map((how) => Math.round(orderOf(how)))).toEqual([1, 2, 4]);
    expect([2 ** 1, 2 ** 2, 2 ** 4]).toEqual([2, 4, 16]);
    METHODS.forEach((how, r) => expect(settled("order").value(`o${r}` as "o0", "value")).toBe(Math.round(orderOf(how))));
  });

  it("cost: Runge-Kutta takes 4 directions a piece, Euler 1, and Euler needs far more in total", () => {
    expect(readsOf("euler")).toBe(1);
    expect(readsOf("rk4")).toBe(4);
    for (const aim of AIMS) expect(totalReads("euler", aim)).toBeGreaterThan(totalReads("rk4", aim));
    const read = settled("cost");
    expect(read.value("nE", "value")).toBeCloseTo(totalReads("euler", AIMS[2]), 6);
    expect(read.value("nR", "value")).toBeCloseTo(totalReads("rk4", AIMS[2]), 6);
  });

  it("cost and tiny: the pieces of each bar times the directions of a piece are the totals, and the bands keep the ratio of the totals", () => {
    const cost = settled("cost");
    expect(cost.value("partE", "value") * readsOf("euler")).toBeCloseTo(totalReads("euler", AIMS[2]), 6);
    expect(cost.value("partR", "value") * readsOf("rk4")).toBeCloseTo(totalReads("rk4", AIMS[2]), 6);
    const tiny = settled("tiny");
    expect(tiny.value("ratio", "value")).toBeCloseTo(totalReads("euler", AIMS[2]) / totalReads("rk4", AIMS[2]), 9);
    expect(tiny.value("tE", "value")).toBe(totalReads("euler", AIMS[2]));
    expect(tiny.value("tR", "value")).toBe(totalReads("rk4", AIMS[2]));
  });

  it("energy: the first swing is 1", () => {
    expect(settled("energy").value("swingStart", "value")).toBe(1);
  });

  it("the turn of the test is a whole period, so the exact end is the start", () => {
    expect(TURN).toBeCloseTo(2 * Math.PI, 12);
  });
});
