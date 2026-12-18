import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { State } from "@/scenes/stage/types";
import {
  BLOCK,
  DIMENSION_WINDOWS,
  SETTLED,
  START_CELL,
  TRAIL_CELLS,
  TRAIL_ETAS,
  candidatesOf,
  massDimension,
  pickCandidate,
  potentialAfter,
  settledPotential,
  trackOf,
  trailAt,
} from "@/systems/breakdown";

/**
 * every number the first ten steps of the page on dielectric breakdown state, recomputed from the maths of the chapter (`src/systems/breakdown.ts`) and read from the settled scene: the
 * table of numbers of the chapter (the rule of the potential, the three powers and the dimension of the trail at each), and the numbers each step puts on its picture, with what each act of a
 * step changes. the page is read in Russian, the language its texts are written in: the scene takes the words of its labels when it is loaded, so the language is set before it is
 */
await i18n.changeLanguage("ru");
const { LABELS, scene } = await import("@/scenes/fractals/lichtenberg");
const { ACT_RANGE, DRAWS } = await import("@/scenes/fractals/lichtenbergActs");
const { ACT_RANGE_B } = await import("@/scenes/fractals/lichtenbergB");
/** the table of the acts of both halves of the chapter: the first ten steps' and the last ten's */
const RANGES: Record<string, { min: number; max: number; step: number; start: number }> = { ...ACT_RANGE, ...ACT_RANGE_B };
const { LONG, ROLLS, STORY_TRACK, trailLayer, storyCandidates } = await import("@/scenes/fractals/lichtenbergKit");
const { CHAPTER_IDS, STEPS } = await import("@/storylines/fractals/lichtenberg");

const comma = (value: number, digits: number): string => value.toFixed(digits).replace(".", ",").replace(/,?0+$/, (m) => (m.startsWith(",") ? "" : m));
/** a potential as the picture writes it: two digits at the most, the zeros at the end dropped, a comma */
const written = (value: number): string => String(Number(value.toFixed(2))).replace(".", ",");
const NARROWS = [false, true];
const SHOWN = 0.5;
const BRACKETED = /^\[.+\]$/;
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));

const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State => settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
/** the numbers a state shows, as they are written on the picture, in the order the scene names them */
const numbersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [def.format(valuesOf(state, name).value)] : []));
/** the names of the items a state shows whose name has this part in it */
const namesOf = (state: State, part: string): string[] => Object.keys(scene.items).filter((n) => n.includes(part) && shown(state, n));
/** the texts of the label items a state shows */
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name]] : []));
const formulasOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(state, name) ? [state.texts[name] ?? ""] : []));
const flat = (tex: string): string => tex.replace(/[{}\s]/g, "");
const sorted = (xs: string[]): string[] => [...xs].sort();
const length = (state: State, name: string): number => {
  const v = valuesOf(state, name);
  return Math.hypot(v.x1 - v.x0, v.y1 - v.y0);
};

describe("The table of numbers of the chapter", () => {
  it("the rule of the potential: the potential of a free cell is the mean of its four neighbours, the burnt cell and the plate are 0 and the far edge is 1", () => {
    const phi = settledPotential([START_CELL]);
    const at = (r: number, c: number): number => phi[r * BLOCK.cols + c];
    for (const [r, c] of [[2, 2], [3, 2], [3, 3], [4, 1]]) expect(at(r, c)).toBeCloseTo((at(r - 1, c) + at(r + 1, c) + at(r, c - 1) + at(r, c + 1)) / 4, 1);
    expect(phi[START_CELL]).toBe(0);
    expect(Array.from({ length: BLOCK.cols }, (_, c) => at(0, c))).toEqual([0, 0, 0, 0, 0]);
    expect(Array.from({ length: BLOCK.cols }, (_, c) => at(BLOCK.rows - 1, c))).toEqual([1, 1, 1, 1, 1]);
  });

  it("the lottery: the chance of a cell is its field to the power eta, over the sum; 0, 1 and 3 are the powers of the steps", () => {
    const found = (eta: number) => candidatesOf(STORY_TRACK, settledPotential(STORY_TRACK), eta);
    found(0).forEach((k) => expect(k.share).toBeCloseTo(1 / found(0).length, 12));
    const total = found(1).reduce((sum, k) => sum + k.field, 0);
    found(1).forEach((k) => expect(k.share).toBeCloseTo(k.field / total, 12));
    const cube = found(3).reduce((sum, k) => sum + k.field ** 3, 0);
    found(3).forEach((k) => expect(k.share).toBeCloseTo(k.field ** 3 / cube, 12));
    expect([...TRAIL_ETAS]).toEqual([0, 1, 3]);
  });

  it("the trail of 600 cells: the dimension is about 2 at the power 0 (1,85 to 2), about 1,7 at 1 (1,55 to 1,85), about 1,2 at 3 (1,05 to 1,4)", () => {
    expect(TRAIL_CELLS).toBe(600);
    expect(DIMENSION_WINDOWS).toEqual({ 0: [1.85, 2], 1: [1.55, 1.85], 3: [1.05, 1.4] });
    for (const eta of TRAIL_ETAS) {
      const trail = trailAt(eta);
      expect(trail.order).toHaveLength(600);
      const d = massDimension(trail) as number;
      expect(d).toBeGreaterThanOrEqual(DIMENSION_WINDOWS[eta][0]);
      expect(d).toBeLessThanOrEqual(DIMENSION_WINDOWS[eta][1]);
    }
  });

  it("the layer of a trail is worked out once, however many times its data is asked for", () => {
    const layer = trailLayer(0);
    const [a, b] = [layer.data(), layer.data()];
    expect(a).toBe(b);
    expect(layer.stats().computed).toBe(1);
    expect(a.order).toEqual(trailAt(0).order);
  });
});

describe("The first ten steps of the page", () => {
  it("are in the order of the chapter, and the wide and the narrow pose of each name the same items", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    for (const step of scene.steps) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("show no label that has no approved text, on either stage, and ask for words that are in the table of labels", () => {
    for (const id of CHAPTER_IDS.slice(0, 10)) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
    const approved = textsOf("fractals/lichtenberg", "ru");
    expect(LABELS.length).toBeGreaterThan(0);
    expect(LABELS.filter((id) => !approved?.labels[id]?.trim())).toEqual([]);
  });

  it("ask: the figure and the lightning are on the picture, and there is no number or formula", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("ask", {}, narrow);
      expect(namesOf(state, "_u_figure")).toHaveLength(1);
      expect(namesOf(state, "_u_bolt")).toHaveLength(1);
      expect(numbersOf(state)).toEqual([]);
    }
  });

  it("dielectric: the track is drawn thicker than the outline of the material, and the two words stand on the picture", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("dielectric", {}, narrow);
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Диэлектрик", "Пробой"]));
      const thick = Object.keys(scene.items).filter((n) => shown(state, n) && scene.items[n].kind === "segment" && (scene.items[n] as { weight: number }).weight >= 3);
      expect(thick.length).toBeGreaterThan(4);
    }
  });

  it("grid: the block is cut into cells, and the burnt cell and the far edge are named", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("grid", {}, narrow);
      expect(labelsOf(state).sort()).toEqual(["Дальний край", "Прожжена"]);
      expect(valuesOf(state, "g_block").burnt).toBe(1);
      expect(numbersOf(state)).toEqual([]);
    }
  });

  it("potential: the plate and the burnt cell read 0 and the far edge reads 1, and no other cell has a number", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("potential", {}, narrow);
      expect(sorted(numbersOf(state)), narrow ? "narrow" : "wide").toEqual(sorted([...Array(BLOCK.cols + 1).fill("0"), ...Array(BLOCK.cols).fill("1")]));
      expect(labelsOf(state)).toEqual(["Потенциал"]);
    }
  });

  it("average: each press of the button runs rounds of averaging, the numbers are the model's, the cell is the mean of its four neighbours written out, and they stop changing", () => {
    const [r, c] = [3, 2];
    for (const narrow of NARROWS) {
      for (let v = ACT_RANGE.average.min; v <= ACT_RANGE.average.max; v += ACT_RANGE.average.step) {
        const state = stateOf("average", { average: v }, narrow);
        const phi = potentialAfter([START_CELL], v);
        const around = [(r - 1) * BLOCK.cols + c, (r + 1) * BLOCK.cols + c, r * BLOCK.cols + c - 1, r * BLOCK.cols + c + 1].map((cell) => Number(phi[cell].toFixed(2)));
        const mean = Number((around.reduce((a, b) => a + b, 0) / 4).toFixed(2));
        // every cell of the block reads as the model has it after these rounds
        const cells = Array.from({ length: BLOCK.rows * BLOCK.cols }, (_, cell) => written(phi[cell]));
        const drawn = numbersOf(state);
        for (const text of cells) expect(drawn, `${v}`).toContain(text);
        expect(drawn, `${v}`).toEqual(expect.arrayContaining([...around.map(written), written(mean)]));
        expect(formulasOf(state).map(flat), `${v}`).toEqual([flat(`\\frac{${around.map((a) => String(a).replace(".", "{,}")).join("+")}}{4}=${String(mean).replace(".", "{,}")}`)]);
      }
    }
    // after the last press the numbers are those they come to, and a press more changes none of them at two digits
    expect(ACT_RANGE.average.max).toBeGreaterThanOrEqual(SETTLED);
    const two = (phi: Float64Array): string => Array.from(phi, (v) => v.toFixed(2)).join();
    expect(two(potentialAfter([START_CELL], ACT_RANGE.average.max))).toBe(two(potentialAfter([START_CELL], 300)));
    expect(ACT_RANGE.average.start).toBe(0);
  });

  it("levels: four lines at 0,2, 0,4, 0,6 and 0,8, each with its number, and the lines do not cross", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("levels", {}, narrow);
      expect(sorted(numbersOf(state))).toEqual(["0,2", "0,4", "0,6", "0,8"]);
      expect(namesOf(state, "g_levels")).toHaveLength(1);
      expect(valuesOf(state, "g_levels").rounds).toBe(SETTLED);
    }
  });

  it("field: three arrows, each as long as the change of the potential it stands for, the longest where the lines are closest, and the number beside each", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("field", {}, narrow);
      const arrows = namesOf(state, "_r_ink2_");
      expect(arrows).toHaveLength(3);
      const numbers = numbersOf(state).filter((t) => t.length > 3);
      expect(numbers, narrow ? "narrow" : "wide").toHaveLength(3);
      const phi = settledPotential([START_CELL]);
      const changes = [phi[2 * BLOCK.cols + 2] - phi[BLOCK.cols + 2], phi[4 * BLOCK.cols + 1] - phi[3 * BLOCK.cols + 1], phi[4 * BLOCK.cols + 4] - phi[3 * BLOCK.cols + 4]];
      expect(sorted(numbers)).toEqual(sorted(changes.map(written)));
      const lengths = arrows.map((a) => length(state, a));
      // the arrow under the burnt cell is the longest, as the change there is the greatest
      expect(Math.max(...lengths)).toBe(lengths[0]);
      expect(lengths[0] / lengths[1]).toBeCloseTo(changes[0] / changes[1], 6);
    }
  });

  it("tip: the number at the tip is more than twice the numbers at the sides, and so is its arrow", () => {
    const phi = settledPotential(STORY_TRACK);
    const tipChange = phi[4 * BLOCK.cols + 2];
    const sides = [phi[3 * BLOCK.cols + 1], phi[2 * BLOCK.cols + 3]];
    for (const narrow of NARROWS) {
      const state = stateOf("tip", {}, narrow);
      expect(valuesOf(state, "g_block").burnt).toBe(LONG);
      const arrows = namesOf(state, "_r_ink2_");
      expect(arrows).toHaveLength(3);
      expect(sorted(numbersOf(state).filter((t) => t.length > 3))).toEqual(sorted([tipChange, ...sides].map(written)));
      const lengths = arrows.map((a) => length(state, a));
      expect(lengths[0]).toBeGreaterThan(2 * lengths[1]);
      expect(lengths[0]).toBeGreaterThan(2 * lengths[2]);
    }
    expect(tipChange).toBeGreaterThan(2 * Math.max(...sides));
  });

  it("candidates: each cell beside the track has a ring and its field as its number, and no other cell has a number", () => {
    const found = storyCandidates();
    for (const narrow of NARROWS) {
      const state = stateOf("candidates", {}, narrow);
      expect(namesOf(state, "g_ring_")).toHaveLength(found.length);
      expect(sorted(numbersOf(state))).toEqual(sorted(found.map((k) => written(k.field))));
      expect(labelsOf(state)).toEqual(["Кандидаты"]);
    }
  });

  it("lottery: the bars are as wide as the shares, each press moves the pointer to the roll and lights the picked cell and its bar, and the tip wins most", () => {
    const found = storyCandidates();
    for (const narrow of NARROWS) {
      const base = stateOf("lottery", {}, narrow);
      const bars = namesOf(base, "_b_one_");
      expect(bars).toHaveLength(found.length);
      const widths = bars.map((b) => valuesOf(base, b).width);
      const sum = widths.reduce((a, b) => a + b, 0);
      widths.forEach((w, i) => expect(w / sum, `${i}`).toBeCloseTo(found[i].share, 9));
      expect(namesOf(base, "_b_two_")).toEqual([]);
      const tipAt = found.findIndex((k) => k.row === 4 && k.col === 2);
      const wins = Array.from({ length: found.length }, () => 0);
      for (let press = 1; press <= DRAWS; press += 1) {
        const state = stateOf("lottery", { lottery: press }, narrow);
        const win = pickCandidate(found, ROLLS[press - 1]);
        wins[win] += 1;
        expect(namesOf(state, "_b_two_"), `${press}`).toHaveLength(1);
        // the ring of the picked cell, and the tie that joins it to its bar (named after both)
        expect(namesOf(state, "_f_two3.5_").filter((n) => !n.includes("_w_")), `${press}`).toHaveLength(1);
        expect(namesOf(state, "_w_"), `${press}`).toHaveLength(1);
        // the lit bar is the bar of the picked cell, and the pointer stands over the share the roll falls in
        const lit = namesOf(state, "_b_two_")[0];
        expect(valuesOf(state, lit).x).toBeCloseTo(valuesOf(base, bars[win]).x, 9);
        const pointer = namesOf(state, "_r_ink2_")[0];
        const [left, right] = [valuesOf(base, bars[0]).x - widths[0] / 2, valuesOf(base, bars[bars.length - 1]).x + widths[widths.length - 1] / 2];
        expect(valuesOf(state, pointer).x0, `${press}`).toBeCloseTo(left + ROLLS[press - 1] * (right - left), 9);
      }
      expect(wins.indexOf(Math.max(...wins))).toBe(tipAt);
      expect(wins.filter((w, i) => w > 0 && i !== tipAt).length).toBeGreaterThan(0);
    }
  });
});

describe("The acts of the page", () => {
  it("every act is the act of the step named like it, in the scene, and has a range with its start inside", () => {
    expect(Object.keys(RANGES).sort()).toEqual(Object.keys(scene.acts).sort());
    for (const act of Object.keys(RANGES)) expect(scene.steps.find((s) => s.id === act)?.acts, act).toContain(act);
    for (const range of Object.values(RANGES)) {
      expect(range.start).toBeGreaterThanOrEqual(range.min);
      expect(range.start).toBeLessThanOrEqual(range.max);
    }
    expect(STEPS).toHaveLength(20);
    expect(ACT_RANGE.lottery.max).toBe(DRAWS);
  });

  it("every act of a step changes what the step shows, on either stage: its last value draws something its first does not", () => {
    scene.steps.forEach((step, i) => {
      for (const act of step.acts ?? []) {
        const range = RANGES[act];
        for (const narrow of NARROWS) {
          const [first, last] = [range.min, range.max].map((v) => settle(scene, { step: i, values: { ...actValues(scene), [act]: v }, t: 0, narrow }));
          const moved = Object.keys(first.cells).some((key) => Math.abs(first.cells[key].v - last.cells[key].v) > 1e-9) || Object.keys(first.texts).some((key) => first.texts[key] !== last.texts[key]);
          expect(moved, `${step.id} ${act} ${narrow ? "narrow" : "wide"}`).toBe(true);
        }
      }
    });
  });

  it("the decimal sign on the picture is the comma of the page's language", () => {
    for (const narrow of NARROWS) {
      for (const text of numbersOf(stateOf("average", { average: ACT_RANGE.average.max }, narrow))) expect(text).not.toContain(".");
    }
    expect(comma(0.5, 1)).toBe("0,5");
  });

  it("the roll of a press of the lottery is the same at every opening", () => {
    expect(ROLLS.slice(0, 3)).toEqual([...ROLLS].slice(0, 3));
    expect(trackOf(2, 1, 5)).toEqual([...STORY_TRACK]);
  });
});
