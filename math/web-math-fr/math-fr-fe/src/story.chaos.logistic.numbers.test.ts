import { describe, expect, it } from "vitest";
import { MOST_PRESSES, RS, scene } from "@/scenes/chaos/logistic";
import { CHAIN, CALM, CHAOS_R, FISH, FOUR_R, GAP_LOW, GAP_STAIRS, REST, START, TWIN, TWIN_A, TWIN_B, TWO_R, YEARS_RUN, apartAt, cycleOf, gapPowerAt } from "@/scenes/chaos/logisticData";
import { word } from "@/scenes/chaos/logisticText";
import { actValues, readOf, settle } from "@/scenes/stage/engine";
import { TEXT_PIXELS } from "@/scenes/stage/type";
import { logistic } from "@/systems/maps";

/** every number the texts of the logistic page state, recomputed from the rule and from the settled scene, and what the actions of the steps change */
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const rule = logistic(CALM);

const at = (id: string, values: Record<string, number> = {}, narrow = false) =>
  readOf(scene, settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0, narrow }));

/** the values of every item of the settled step that is a number item and shown, read by their texts */
const shown = (id: string, values: Record<string, number> = {}) => {
  const state = settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0 });
  const read = readOf(scene, state);
  return Object.keys(scene.items).filter((name) => read.alpha(name) > 0.5 && scene.items[name].kind === "number").map((name) => state.cells[`${name}.value`].v);
};
const texts = (id: string, values: Record<string, number> = {}) => {
  const state = settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0 });
  const read = readOf(scene, state);
  return Object.entries(state.texts).filter(([name, text]) => text && read.alpha(name) > 0.5).map(([, text]) => text);
};
const itemsOf = (id: string, prop: string, narrow = false) => {
  const read = at(id, {}, narrow);
  return Object.keys(scene.items).filter((name) => read.alpha(name) > 0.5 && (scene.items[name] as { props?: string[] }).props?.includes(prop));
};

describe("The numbers of the logistic page", () => {
  it("the page has 12 steps in the order of the chapter", () => {
    expect(scene.steps.map((s) => s.id)).toEqual(["may", "fish", "rule", "repeat", "hump", "mirror", "two", "four", "chaos", "nature", "twin", "next"]);
  });

  it("fish: 0.2 of 1000 places is 200 fish, and the years of the scale are separate marks", () => {
    expect(START * FISH).toBeCloseTo(200, 9);
    expect(shown("fish")).toEqual(expect.arrayContaining([FISH, 200]));
    const marks = Object.keys(scene.items).filter((name) => at("fish").alpha(name) > 0.5 && scene.items[name].kind === "dot");
    expect(marks).toHaveLength(3);
    expect(Object.keys(scene.items).filter((name) => at("fish").alpha(name) > 0.5 && ["segment", "scale"].includes(scene.items[name].kind))).toHaveLength(0);
  });

  it("rule: 2.8 times 0.2 times 0.8 is 0.448, that is 448 fish, and the calculation stands on the picture", () => {
    expect(rule(START)).toBeCloseTo(0.448, 9);
    expect(rule(START) * FISH).toBeCloseTo(448, 6);
    expect(shown("rule").some((v) => Math.abs(v - 448) < 1e-6)).toBe(true);
    expect(texts("rule").some((t) => t.includes("0.448") && t.includes("2.8") && t.includes("0.2") && t.includes("0.8"))).toBe(true);
  });

  it("repeat: 0.448, 0.692, 0.596, 0.674, and the numbers close in on 0.643, which a line marks", () => {
    expect(Array.from(CHAIN.slice(1, 5), (v) => v.toFixed(3))).toEqual(["0.448", "0.692", "0.596", "0.674"]);
    expect(REST.toFixed(3)).toBe("0.643");
    expect(Math.abs(CHAIN[MOST_PRESSES] - REST)).toBeLessThan(Math.abs(CHAIN[4] - REST));
    for (const presses of [1, 2, 3, 4]) expect(at("repeat", { year: presses }).value(itemsOf("repeat", "count")[0], "count")).toBeCloseTo(presses, 9);
    expect(at("repeat", { year: 2 }).value(itemsOf("repeat", "fill")[0], "fill")).toBeCloseTo(CHAIN[2], 9);
    expect(texts("repeat", { year: 3 }).some((t) => t.includes("0.692") && t.includes("0.596"))).toBe(true);
  });

  it("repeat: each press of the button adds one year, and the level is on the picture from the fourth", () => {
    const [chain] = itemsOf("repeat", "count");
    const counts = [0, 1, 2, 3, 4, 5].map((year) => at("repeat", { year }).value(chain, "count"));
    expect(counts).toEqual([0, 1, 2, 3, 4, 5]);
    const line = (year: number) => Object.keys(scene.items).filter((name) => at("repeat", { year }).alpha(name) > 0.5 && scene.items[name].kind === "frame").length;
    expect(line(4)).toBeGreaterThan(line(3));
  });

  it("two: r = 3.2 alternates between 0.513 and 0.799, set by the slider, and shows both as numbers", () => {
    expect(cycleOf(TWO_R).map((v) => v.toFixed(3))).toEqual(["0.513", "0.799"]);
    expect(shown("two").map((v) => v.toFixed(3))).toEqual(expect.arrayContaining(["0.513", "0.799"]));
    // the slider changes the picture: at 3.5 the same step shows four levels
    expect(shown("two", { rTwo: FOUR_R })).toHaveLength(shown("two").length + 2);
  });

  it("four: r = 3.5 takes 4 values in turn, four numbers can be counted, and the slider at 3.2 leaves two", () => {
    expect(cycleOf(FOUR_R)).toHaveLength(4);
    expect(shown("four").filter((v) => v < 1 && v > 0)).toHaveLength(4);
    expect(shown("four", { rFour: TWO_R })).toHaveLength(2);
  });

  it("mirror: the staircase is built one segment at a time, up and then across", () => {
    const step = scene.steps[STEP.mirror];
    const stairs = Object.keys(step.pose).find((name) => (scene.items[name] as { props?: string[] }).props?.includes("count"));
    const counts = (step.cues ?? []).filter((cue) => cue.item === stairs && cue.prop === "count").map((cue) => cue.to);
    expect(counts.slice(0, 2)).toEqual([0.5, 1]);
  });

  it("chaos: r = 3.7 never repeats, and the slider at 3.2 gives two levels on the same step", () => {
    expect(cycleOf(CHAOS_R)).toHaveLength(0);
    expect(shown("chaos")).toHaveLength(0);
    expect(shown("chaos", { rChaos: TWO_R })).toHaveLength(2);
  });

  it("the settings of the texts are the four of the page", () => {
    expect(RS).toEqual([2.8, 3.2, 3.5, 3.7]);
  });

  it("twin: a start 0.000001 away is apart in about 30 years, and the button runs the two ponds", () => {
    expect(TWIN_B[0] - TWIN_A[0]).toBeCloseTo(TWIN, 12);
    expect(apartAt()).toBeGreaterThanOrEqual(25);
    expect(apartAt()).toBeLessThanOrEqual(35);
    expect(Math.round(apartAt() / 10) * 10).toBe(30);
    // running: both runs are over 40 years and the gap is the one of the ponds; put back: nothing has run and the second pond is gone
    const [runA] = itemsOf("twin", "count");
    expect(at("twin", { twin: 1 }).value(runA, "count")).toBe(YEARS_RUN);
    expect(at("twin", { twin: 0 }).value(runA, "count")).toBe(0);
    const ponds = itemsOf("twin", "fill");
    expect(ponds).toHaveLength(2);
    expect(at("twin", { twin: 1 }).alpha(ponds[1])).toBeGreaterThan(0.5);
    expect(at("twin", { twin: 0 }).alpha(ponds[1])).toBeLessThan(0.5);
  });

  it("twin: the gap is a graph in stairs on powers of ten that the run draws, the mark is named year 32, and the single number of the gap is gone", () => {
    // the stairs stand at the years the largest gap passes each power of ten, from the start gap 10^-6 up
    expect(GAP_LOW).toBe(-6);
    expect(GAP_STAIRS.map((s) => s.power)).toEqual([-5, -4, -3, -2, -1]);
    for (const { power, year } of GAP_STAIRS) {
      const largest = (k: number) => Math.max(...Array.from({ length: k + 1 }, (_, i) => Math.abs(TWIN_A[i] - TWIN_B[i])));
      expect(largest(year)).toBeGreaterThanOrEqual(10 ** power * (1 - 1e-9));
      if (year > 0) expect(largest(year - 1)).toBeLessThan(10 ** power * (1 - 1e-9));
    }
    expect(GAP_STAIRS.map((s) => s.year)).toEqual([...GAP_STAIRS.map((s) => s.year)].sort((a, b) => a - b));
    expect(gapPowerAt(YEARS_RUN)).toBe(-1);
    // the graph follows the run: its count is the year the run has reached, and it grows with the run
    const [graph] = itemsOf("twin", "count").filter((name) => scene.items[name] !== undefined && (scene.items[name] as { props?: string[] }).props?.length === 5);
    expect(at("twin", { twin: 1 }).value(graph, "count")).toBe(YEARS_RUN);
    expect(at("twin", { twin: 1 }).alpha(graph)).toBeGreaterThan(0.5);
    expect(at("twin", { twin: 0 }).alpha(graph)).toBeLessThan(0.5);
    // no number shows the gap on its own any more, and the mark of the year is a name with the year
    expect(shown("twin").find((v) => v > 0 && v < 1 && Math.abs(v - Math.abs(TWIN_A[YEARS_RUN] - TWIN_B[YEARS_RUN])) < 1e-12)).toBeUndefined();
    expect(texts("twin", { twin: 1 })).toContain(`${word("year.mark")} ${apartAt()}`);
    expect(apartAt()).toBe(32);
  });

  it("may: the bars have a name on the vertical axis, as on the step nature", () => {
    expect(texts("may")).toContain(word("nature.fish"));
  });

  it("fish, rule, repeat: the calculations are set at the size of a number, not smaller", () => {
    for (const id of ["fish", "rule", "repeat"]) {
      for (const pose of [scene.steps[STEP[id]].pose, scene.steps[STEP[id]].narrow ?? {}]) {
        const scales = Object.values(pose as unknown as Record<string, { scale?: number }>).flatMap((p) => (typeof p.scale === "number" ? [p.scale] : []));
        expect(scales.length, id).toBeGreaterThan(0);
        for (const scale of scales) expect(scale, id).toBeGreaterThanOrEqual(TEXT_PIXELS.number / TEXT_PIXELS.main - 1e-9);
      }
    }
  });
});
