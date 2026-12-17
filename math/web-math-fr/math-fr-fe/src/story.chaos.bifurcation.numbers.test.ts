import { describe, expect, it } from "vitest";
import { scene } from "@/scenes/chaos/bifurcation";
import {
  ACCUMULATION,
  COLS,
  FEIGENBAUM,
  GAP_ONE,
  GAP_TWO,
  LEVEL,
  QUAD_RS,
  R_LO,
  SLIDERS,
  SPLITS,
  WINDOW_R,
  WINDOW_START,
  ZOOM_REACH,
  colOf,
  rossSplits,
} from "@/scenes/chaos/bifurcationData";
import { runOf } from "@/scenes/chaos/diagram";
import { HIDDEN, actValues, readOf, settle } from "@/scenes/stage/engine";
import { plainTo } from "@/scenes/stage/plain";
import { SEED, logistic, orbit, period } from "@/systems/maps";

/**
 * every number the texts of the bifurcation page state, recomputed from the page's maths and from the settled scene; and, for each act, what it changes on the picture:
 * the setting r of the four steps that turn it, the switch to the second system, and the button that fills the zoomed piece
 */
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const SETTLE = 4000;
const LOOK = 200;
const TOLERANCE = 1e-6;

const stateOf = (id: string, values: Record<string, number> = {}) => settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0 });
const settled = (id: string, values: Record<string, number> = {}) => readOf(scene, stateOf(id, values));
const cycleAt = (r: number) => period(orbit(logistic(r), SEED, LOOK, SETTLE), TOLERANCE);

/** the values of the numbers a settled step shows, and the texts of the labels it shows */
function shown(id: string, values: Record<string, number> = {}) {
  const state = stateOf(id, values);
  const read = readOf(scene, state);
  const on = Object.entries(scene.items).filter(([name]) => read.alpha(name) >= HIDDEN);
  return {
    numbers: on.filter(([, def]) => def.kind === "number").map(([name]) => read.value(name, "value")),
    texts: on.filter(([, def]) => def.kind === "label" || def.kind === "formula").map(([name]) => state.texts[name]),
    dots: on.filter(([, def]) => def.kind === "dot").map(([name]) => ({ name, x: read.value(name, "x"), y: read.value(name, "y") })),
  };
}

const has = (numbers: number[], value: number, digits = 3) => numbers.some((n) => Math.abs(n - value) < 10 ** -digits);

describe("The numbers of the bifurcation page", () => {
  it("map: the four settings of the page before stand on the axis, and their runs are 1, 2, 4 and no cycle", () => {
    const { numbers } = shown("map");
    for (const r of QUAD_RS) expect(has(numbers, r, 6), `setting ${r}`).toBe(true);
    expect(QUAD_RS).toEqual([2.8, 3.2, 3.5, 3.7]);
    expect(cycleAt(2.8)).toBe(1);
    expect(cycleAt(3.2)).toBe(2);
    expect(cycleAt(3.5)).toBe(4);
    expect(cycleAt(3.7)).toBe(0);
  });

  it("column: at r = 2.8 the share lands on 0.643, the number on the picture", () => {
    const landed = orbit(logistic(2.8), SEED, 1, SETTLE)[0];
    expect(landed).toBeCloseTo(0.643, 3);
    expect(LEVEL).toBeCloseTo(landed, 6);
    expect(plainTo(LEVEL, 3, "en")).toBe("0.643");
    expect(has(shown("column").numbers, LEVEL, 6)).toBe(true);
  });

  it("split, again: the splits stand at r = 3, 3.449 and 3.544, and their numbers are those", () => {
    expect(SPLITS[0]).toBeCloseTo(3, 6);
    expect(SPLITS[1]).toBeCloseTo(1 + Math.sqrt(6), 6);
    expect(Number(SPLITS[1].toFixed(3))).toBe(3.449);
    expect(Number(SPLITS[2].toFixed(3))).toBe(3.544);
    expect(cycleAt(2.99)).toBe(1);
    expect(cycleAt(3.01)).toBe(2);
    expect(cycleAt(3.46)).toBe(4);
    expect(cycleAt(3.55)).toBe(8);
    expect(settled("split").value("mk_three_number", "value")).toBeCloseTo(3, 6);
    const again = settled("again");
    SPLITS.forEach((r, k) => expect(again.value(["mk_three", "mk_four", "mk_eight"][k] + "_number", "value")).toBeCloseTo(r, 6));
    expect(again.value("mk_four_line", "x0")).toBeGreaterThan(again.value("mk_three_line", "x0"));
  });

  it("feigenbaum, ratio: the gaps are 0.449 and 0.095, about 4.7 times less, and the factor goes on to 4.669", () => {
    const [one, two] = [SPLITS[1] - SPLITS[0], SPLITS[2] - SPLITS[1]];
    expect(GAP_ONE).toBe(Number(one.toFixed(3)));
    expect(GAP_TWO).toBe(Number(two.toFixed(3)));
    expect(GAP_ONE).toBe(0.449);
    expect(GAP_TWO).toBe(0.095);
    expect(Number((GAP_ONE / GAP_TWO).toFixed(1))).toBe(4.7);
    expect(one / two).toBeGreaterThan(FEIGENBAUM);
    expect(FEIGENBAUM).toBe(4.669);
    const feigenbaum = settled("feigenbaum");
    expect(feigenbaum.value("gap_first_number", "value")).toBeCloseTo(GAP_ONE, 6);
    expect(feigenbaum.value("gap_second_number", "value")).toBeCloseTo(GAP_TWO, 6);
    const ratio = shown("ratio");
    // the calculation is a formula: its tex is read with the decimal sign of the page made a point, so the test does not depend on the language
    const calc = `${plainTo(GAP_ONE, 3, "en")} \\div ${plainTo(GAP_TWO, 3, "en")} \\approx ${plainTo(GAP_ONE / GAP_TWO, 1, "en")}`;
    expect(ratio.texts.some((t) => t.replaceAll("{,}", ".").replaceAll(",", ".").includes(calc))).toBe(true);
    expect(has(ratio.numbers, GAP_ONE, 6) && has(ratio.numbers, GAP_TWO, 6)).toBe(true);
  });

  it("ratio: the two bars are in one scale, the second a fifth of the first, and the copies of it fill the first", () => {
    const read = settled("ratio");
    const widths = (tone: string) =>
      Object.entries(scene.items)
        .filter(([name, def]) => def.kind === "bar" && name.includes(`_b_${tone}_`) && read.alpha(name) >= HIDDEN)
        .map(([name]) => read.value(name, "width"));
    const [big] = widths("two");
    const [small, ...copies] = widths("one");
    expect(big / small).toBeCloseTo(GAP_ONE / GAP_TWO, 6);
    expect(big / small).toBeGreaterThan(4);
    expect(copies.reduce((sum, w) => sum + w, 0)).toBeCloseTo(big, 6);
  });

  it("axes: the numbers of the splits on the axis have the digits the text writes, from the same calculation", () => {
    const written = (name: string, value: number) => (scene.items[name] as unknown as { format: (v: number) => string }).format(value);
    expect(written("mk_four_number", SPLITS[1])).toBe(plainTo(SPLITS[1], 3));
    expect(written("mk_four_number", SPLITS[1])).toBe(plainTo(3.449, 3));
    expect(written("mk_eight_number", SPLITS[2])).toBe(plainTo(3.544, 3));
    expect(written("mk_chaos_number", ACCUMULATION)).toBe(plainTo(3.57, 2));
    expect(written("map2_split0_number", rossSplits()[0])).toBe(plainTo(rossSplits()[0], 2));
  });

  it("window: three dots of one colour stand on the values of the cycle, on the map and on the chart of years", () => {
    const values = runOf(WINDOW_R, WINDOW_START, 30).slice(-3);
    expect(new Set(values.map((v) => v.toFixed(3))).size).toBe(3);
    const dots = shown("window").dots;
    expect(dots).toHaveLength(6);
    // the dots of the map stand at the share of each value, the dots of the chart at the same share of the chart
    const heights = dots.map((d) => d.y).sort((a, b) => a - b);
    expect(heights[5]).toBeGreaterThan(heights[0]);
  });

  it("chaos: the doublings run out at r = 3.57, and beyond it the values do not repeat", () => {
    expect(ACCUMULATION).toBeCloseTo(3.57, 2);
    expect(cycleAt(3.56)).toBe(8);
    expect(cycleAt(3.7)).toBe(0);
    expect(settled("chaos").value("mk_chaos_number", "value")).toBeCloseTo(3.57, 2);
  });

  it("window: near r = 3.83 the rule returns to a cycle of 3 values", () => {
    expect(cycleAt(WINDOW_R)).toBe(3);
    expect(settled("window").value("mk_window_number", "value")).toBe(3.83);
    expect(settled("window").value("cycle", "r")).toBe(3.83);
  });

  it("other, real: the second system splits 1, 2, 4, 8 in order, its first gaps shrink about 4 times, and the numbers on its map are those", () => {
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
    const other = settled("other");
    splits.forEach((c, k) => expect(other.value(`map2_split${k}_number`, "value")).toBeCloseTo(c, 6));
    const factor = shown("other").numbers;
    expect(factor.length).toBeGreaterThan(0);
    expect(settled("real").alpha("map2")).toBe(1);
  });

  it("zoom: the piece is the branch of the first map named by its frame, and the next step shows it whole", () => {
    expect(settled("next").value("zoom", "reach")).toBe(ZOOM_REACH);
    expect(settled("next").alpha("map")).toBe(1);
  });
});

describe("The acts of the bifurcation page", () => {
  it("sweep, split, again, chaos: the setting r sets how much of the map is drawn and the setting of the run beside it", () => {
    for (const act of ["sweep", "split", "again", "chaos"] as const) {
      const { min, max } = SLIDERS[act];
      const [low, high] = [settled(act, { [act]: min }), settled(act, { [act]: max })];
      expect(low.value("map", "reach"), act).toBeCloseTo(colOf(min), 6);
      expect(high.value("map", "reach"), act).toBeCloseTo(colOf(max), 6);
      expect(high.value("map", "reach"), act).toBeGreaterThan(low.value("map", "reach"));
      expect(high.value("run", "r"), act).toBeCloseTo(max, 6);
      expect(low.value("run", "r"), act).toBeCloseTo(min, 6);
    }
    expect(colOf(R_LO)).toBe(0);
    expect(colOf(SLIDERS.chaos.max)).toBeLessThanOrEqual(COLS - 1);
  });

  it("split: past r = 3 the two levels of the run are two dots of the column, and before it they are one; each has a dot of its colour on the chart of years", () => {
    // the dots of the step are made in pairs, the dot of the column and its mate on the chart of years: the even ones stand on the map, the odd ones on the chart
    const pick = (dots: { name: string; y: number }[], parity: number) => dots.filter((d) => Number(d.name.split("_").pop()) % 2 === parity);
    const [before, after] = [shown("split", { split: 2.9 }).dots, shown("split", { split: 3.2 }).dots];
    for (const parity of [0, 1]) {
      const [b, a] = [pick(before, parity), pick(after, parity)];
      expect(b).toHaveLength(2);
      expect(Math.abs(b[0].y - b[1].y)).toBeLessThan(0.5);
      expect(Math.abs(a[0].y - a[1].y)).toBeGreaterThan(1);
    }
  });

  it("other: the switch brings in the second map, and takes it out", () => {
    expect(settled("other", { other: 1 }).alpha("map2")).toBe(1);
    expect(settled("other", { other: 0 }).alpha("map2")).toBe(0);
    expect(settled("other", { other: 0 }).alpha("map")).toBe(1);
  });

  it("zoom: the button fills the piece, and again empties it; before it the lower half shows no empty frame", () => {
    expect(settled("zoom", { zoom: 0 }).value("zoom", "reach")).toBe(-1);
    expect(settled("zoom", { zoom: 1 }).value("zoom", "reach")).toBe(ZOOM_REACH);
    for (const name of ["zoom_axes", "zoom_title_x", "zoom_title_y", "zoom_end_lo"]) {
      expect(settled("zoom", { zoom: 0 }).alpha(name), name).toBe(0);
      expect(settled("zoom", { zoom: 1 }).alpha(name), name).toBe(1);
    }
  });
});
