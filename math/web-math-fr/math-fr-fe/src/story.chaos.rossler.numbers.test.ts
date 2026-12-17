import { describe, expect, it } from "vitest";
import { scene } from "@/scenes/chaos/rossler";
import { actValues, readOf, settle } from "@/scenes/stage/engine";
import { CS, MOST_PULLS, PAIRS, bandAt, circuitsDone, doughTime, heightsCount, heightsOf, pairGap, pairsOf, raisinGap } from "@/systems/rosslerRun";

/** every number the texts of the rossler page state, recomputed from the rule and from the settled scene */
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const MOST_REPEATING = 8;
// the least a peak may fall while the points still rise to the hump, and the most a point may stand off the curve, in units of x
const NOISE = 0.35;

const settled = (id: string, values: Record<string, number> = {}) => readOf(scene, settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0 }));

describe("The numbers of the rossler page", () => {
  it("the settings of c are the ones the texts name", () => {
    expect(CS).toEqual([2.5, 3.5, 4.1, 5.7]);
  });

  it("one: at c = 2.5 every peak has the same height, so the path closes after 1 loop", () => {
    expect(heightsCount(2.5)).toBe(1);
    const list = [1, 2, 3, 4, 5, 6].map((i) => settled("one").value(`hn${i}` as "hn1", "value"));
    expect(new Set(list.map((v) => v.toFixed(2))).size).toBe(1);
  });

  it("double: at c = 3.5 the peaks take 2 heights and at c = 4.1 they take 4", () => {
    expect(heightsCount(3.5)).toBe(2);
    expect(heightsCount(4.1)).toBe(4);
    expect(settled("double").value("lblC", "x")).toBeGreaterThan(0);
    const both = settled("double");
    expect(both.value("hn1", "value")).toBeCloseTo(heightsOf(3.5, 1)[0], 9);
    expect(both.value("hm1", "value")).toBeCloseTo(heightsOf(4.1, 1)[0], 9);
    expect(settled("double", { cTwo: 4.1 }).value("hn1", "value")).toBeCloseTo(heightsOf(3.5, 1)[0], 9);
  });

  it("raisins: after each pull the two raisins stand further apart, and the band stays in the machine", () => {
    const gaps = [0, 1, 2, 3].map((pulls) => raisinGap(pulls));
    for (let i = 0; i + 1 < gaps.length; i += 1) expect(gaps[i + 1]).toBeGreaterThan(gaps[i]);
    for (let phase = 0; phase <= MOST_PULLS; phase += 0.25) {
      const band = bandAt(phase);
      expect(Math.max(band.main, band.tail)).toBeLessThanOrEqual(1);
      expect(Math.min(band.main, band.tail)).toBeGreaterThanOrEqual(0);
    }
  });

  it("dough: the row goes through three circuits, and the gap of the pair ends above where it started", () => {
    expect(circuitsDone(doughTime())).toBe(3);
    expect(pairGap(doughTime())).toBeGreaterThan(pairGap(0));
  });

  it("chaos: at c = 5.7 no height repeats", () => {
    expect(heightsCount(5.7)).toBeGreaterThan(MOST_REPEATING);
    const list = heightsOf(5.7, 6);
    expect(new Set(list.map((v) => v.toFixed(2))).size).toBe(list.length);
  });

  it("hump: each peak of x against the next lies on one curve with a single hump", () => {
    const pairs = pairsOf().slice().sort((a, b) => a[0] - b[0]);
    expect(pairs.length).toBe(PAIRS);
    const top = pairs.reduce((m, p, i) => (p[1] > pairs[m][1] ? i : m), 0);
    expect(top).toBeGreaterThan(0);
    expect(top).toBeLessThan(pairs.length - 1);
    for (let i = 0; i < top; i += 1) expect(pairs[i + 1][1] - pairs[i][1]).toBeGreaterThan(-NOISE);
    for (let i = top; i + 1 < pairs.length; i += 1) expect(pairs[i + 1][1] - pairs[i][1]).toBeLessThan(NOISE);
  });
});
