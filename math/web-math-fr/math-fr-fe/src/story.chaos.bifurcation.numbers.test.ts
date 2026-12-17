import { describe, expect, it } from "vitest";
import { rossSplits, scene } from "@/scenes/chaos/bifurcation";
import { actValues, readOf, settle } from "@/scenes/stage/engine";
import { firstSplits } from "@/systems/doubling";
import { SEED, logistic, logisticSlope, orbit, period } from "@/systems/maps";

/** every number the texts of the bifurcation page state, recomputed from the page's maths and from the settled scene */
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const SPLITS = firstSplits(logistic, logisticSlope);
const FEIGENBAUM = 4.669;
const SETTLE = 4000;
const WINDOW = 3.83;

const settled = (id: string, values: Record<string, number> = {}) => readOf(scene, settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0 }));
const LOOK = 200;
const cycleAt = (r: number) => period(orbit(logistic(r), SEED, LOOK, SETTLE), 1e-6);

describe("The numbers of the bifurcation page", () => {
  it("column: at r = 2.8 the share lands on 0.643", () => {
    const landed = orbit(logistic(2.8), SEED, 1, SETTLE)[0];
    expect(landed).toBeCloseTo(0.643, 3);
    expect(settled("column").value("lvlNo", "value")).toBeCloseTo(0.643, 3);
  });

  it("split, again: the splits stand at r = 3, 3.449 and 3.544", () => {
    expect(SPLITS[0]).toBeCloseTo(3, 6);
    expect(SPLITS[1]).toBeCloseTo(1 + Math.sqrt(6), 6);
    expect(Number(SPLITS[1].toFixed(3))).toBe(3.449);
    expect(Number(SPLITS[2].toFixed(3))).toBe(3.544);
    expect(cycleAt(2.99)).toBe(1);
    expect(cycleAt(3.01)).toBe(2);
    expect(cycleAt(3.46)).toBe(4);
    expect(cycleAt(3.55)).toBe(8);
    expect(settled("again", { again: 1 }).value("lnB", "x0")).toBeGreaterThan(settled("again", { again: 1 }).value("lnA", "x0"));
  });

  it("ratio: the gaps are 0.449 and 0.095, about 4.7 times less", () => {
    const one = SPLITS[1] - SPLITS[0];
    const two = SPLITS[2] - SPLITS[1];
    expect(Number(one.toFixed(3))).toBe(0.449);
    expect(Number(two.toFixed(3))).toBe(0.095);
    expect(Number((0.449 / 0.095).toFixed(1))).toBe(4.7);
    expect(one / two).toBeGreaterThan(FEIGENBAUM);
  });

  it("chaos: the doublings run out at r = 3.57, and beyond it the values do not repeat", () => {
    expect(cycleAt(3.56)).toBe(8);
    expect(cycleAt(3.7)).toBe(0);
    expect(settled("chaos", { chaos: 1 }).value("nLnD", "value")).toBeCloseTo(3.57, 2);
  });

  it("window: near r = 3.83 the rule returns to a cycle of 3 values", () => {
    expect(cycleAt(WINDOW)).toBe(3);
    expect(settled("window").value("nLnE", "value")).toBe(WINDOW);
  });

  it("other: the Rossler diagram splits 1, 2, 4, 8 in order, and its first gaps shrink", () => {
    const splits = rossSplits();
    expect(splits).toHaveLength(3);
    expect([...splits].sort((a, b) => a - b)).toEqual(splits);
    const shrink = (splits[1] - splits[0]) / (splits[2] - splits[1]);
    // the splits are looked for on a grid of 0.005; the first gap divided by the second is the factor the text calls about 4
    expect(splits[0]).toBeCloseTo(2.815, 2);
    expect(splits[1]).toBeCloseTo(3.88, 2);
    expect(splits[2]).toBeCloseTo(4.17, 2);
    expect(shrink).toBeCloseTo(3.67, 1);
    expect(Math.round(shrink)).toBe(4);
    expect(settled("other", { other: 1 }).alpha("ross")).toBe(1);
  });

  it("map: the four small charts stand at r = 2.8, 3.2, 3.5 and 3.7", () => {
    const map = settled("map");
    expect([map.value("qn0", "value"), map.value("qn1", "value"), map.value("qn2", "value"), map.value("qn3", "value")]).toEqual([2.8, 3.2, 3.5, 3.7]);
    expect(cycleAt(3.2)).toBe(2);
    expect(cycleAt(3.5)).toBe(4);
    expect(cycleAt(3.7)).toBe(0);
  });

  it("feigenbaum, real: the factor 4.669 stands between the two maps", () => {
    expect(settled("feigenbaum").value("nBrk1", "value")).toBeCloseTo(0.449, 3);
    expect(settled("feigenbaum").value("nBrk2", "value")).toBeCloseTo(0.095, 3);
    expect(settled("real").value("nReal", "value")).toBe(FEIGENBAUM);
    expect(settled("real").alpha("ross")).toBe(1);
  });

  it("zoom: the piece of the first map is shown whole beside it on the next step", () => {
    expect(settled("zoom", { zoom: 1 }).alpha("zoom")).toBe(1);
    expect(settled("next").alpha("zoom")).toBe(1);
    expect(settled("next").alpha("diag")).toBe(1);
  });
});
