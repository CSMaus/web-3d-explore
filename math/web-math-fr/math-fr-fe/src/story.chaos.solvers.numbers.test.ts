import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { plainTo } from "@/scenes/stage/plain";
import type { State } from "@/scenes/stage/types";
import { AIMS, COARSE, FIRST, METHODS, TURN, errorAfter, factorOf, orderOf, readsOf, rowOf, totalReads } from "@/systems/solvers";

/**
 * every number the picture of the numerical solution states, recomputed from the maths of the page (`src/systems/solvers.ts`) and read from the settled
 * scene: the table of numbers of the chapter, the numbers each step puts on its picture, and what each act of a step changes. the page is read in Russian,
 * the language its texts are written in: the scene takes the words of its labels when it is loaded, so the language is set before it is
 */
await i18n.changeLanguage("ru");
const { LABELS, scene, PIECES_MOST, HALVE_MOST } = await import("@/scenes/chaos/solvers");

const SHOWN = 0.5;
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const stateOf = (id: string, values: Record<string, number> = {}, narrow = false): State => settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shownNames = (st: State): string[] => Object.keys(scene.items).filter((name) => readOf(scene, st).alpha(name) >= SHOWN);

/** the texts a settled step shows: its labels, its formulas and its numbers as they are written */
const textsOfState = (st: State): string[] =>
  shownNames(st).flatMap((name) => {
    const def = scene.items[name];
    if (def.kind === "label" || def.kind === "formula") return st.texts[name]?.trim() ? [st.texts[name].trim()] : [];
    return def.kind === "number" ? [def.format(valuesOf(st, name).value)] : [];
  });
const shown = (id: string, values: Record<string, number> = {}, narrow = false): string[] => textsOfState(stateOf(id, values, narrow));
/** the names of the items of a step that stand in the pool of one kind and look, such as the solid lines of the step euler */
const poolOf = (id: string, kind: string, look: string): string[] => Object.keys(scene.items).filter((name) => name.startsWith(`${id}_${kind}_${look}_`));
const round = (value: number): string => String(Math.round(value));
const NARROWS = [false, true];
/** an error as its first digit times a power of ten, written with raised digits: 0.077 is 8·10⁻² */
const powerOfTen = (value: number): string => {
  const [digit, power] = value.toExponential(0).split("e");
  const exponent = Number(power);
  const raised = String(Math.abs(exponent)).replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]);
  return `${digit}·10${exponent < 0 ? "⁻" : ""}${raised}`;
};

describe("The steps of the page", () => {
  it("are the 13 of the chapter, in its order, on both stages", () => {
    expect(scene.steps.map((s) => s.id)).toEqual(["why", "spring", "euler", "outward", "cause", "energy", "midpoint", "four", "halve", "order", "cost", "tiny", "next"]);
    expect(LABELS.length).toBeGreaterThan(0);
  });

  it("use the word step and never the word piece of a segment in their texts and labels", () => {
    const file = textsOf("chaos/solvers", "ru");
    const all = [...Object.values(file?.steps ?? {}).flatMap((s) => s.lines), ...Object.values(file?.labels ?? {}), ...Object.values(file?.page ?? {})];
    expect(all.filter((text) => /отрезк/i.test(text))).toEqual([]);
  });
});

describe("The numbers of the page of the numerical solution", () => {
  it("outward: with 16 steps a turn the path of Euler's method ends outside the loop, and the picture says 16", () => {
    const { trail } = errorAfter("euler", COARSE, 1);
    expect(trail.length).toBe(COARSE + 1);
    const end = trail[trail.length - 1];
    expect(Math.hypot(end[0], end[1])).toBeGreaterThan(1);
    expect(rowOf("euler", COARSE).error).toBeGreaterThan(1);
    for (const narrow of NARROWS) expect(shown("outward", {}, narrow)).toContain(round(COARSE));
  });

  it("energy: three swings, each wider than the last, and the three swing numbers are the radii of the path at the end of each turn", () => {
    const [perTurn, turns] = [COARSE * 2, 3];
    const { trail } = errorAfter("euler", perTurn * turns, turns);
    const radius = trail.map((p) => Math.hypot(p[0], p[1]));
    expect(radius.every((r, i) => i === 0 || r > radius[i - 1])).toBe(true);
    const swings = [1, 2, 3].map((turn) => radius[turn * perTurn]);
    expect(swings).toHaveLength(3);
    expect(swings[0]).toBeGreaterThan(radius[0]);
    expect(swings[1]).toBeGreaterThan(swings[0]);
    expect(swings[2]).toBeGreaterThan(swings[1]);
    for (const narrow of NARROWS) {
      const texts = shown("energy", {}, narrow);
      expect(texts).toEqual(expect.arrayContaining(swings.map((r) => plainTo(r, 1))));
    }
    expect(radius[0]).toBe(1);
  });

  it("halve: halving the step divides the errors by 2, 4 and 16, and each press brings in the next error and its factor", () => {
    expect(factorOf("euler", 0)).toBeCloseTo(2, 1);
    expect(factorOf("midpoint", 0)).toBeCloseTo(4, 1);
    expect(factorOf("rk4", 0)).toBeCloseTo(16, 0);
    const factors = (k: number) => METHODS.map((how) => `÷${round(factorOf(how, k))}`);
    expect(factors(0)).toEqual(["÷2", "÷4", "÷16"]);
    for (const narrow of NARROWS) {
      const before = shown("halve", { halve: 0 }, narrow);
      expect(before.filter((text) => text.startsWith("÷"))).toEqual([]);
      for (let k = 1; k <= HALVE_MOST; k += 1) {
        const texts = shown("halve", { halve: k }, narrow);
        expect(texts.filter((text) => text.startsWith("÷")).length, `after ${k} presses`).toBe(k * METHODS.length);
        METHODS.forEach((how, r) => {
          expect(texts).toContain(`÷${round(factorOf(how, k - 1))}`);
          expect(texts).toContain(powerOfTen(rowOf(how, FIRST * 2 ** k).error));
          expect(factors(k - 1)[r]).toBe(`÷${round(factorOf(how, k - 1))}`);
        });
      }
    }
  });

  it("order: the factors are 2 multiplied by itself 1, 2 and 4 times, and the three calculations are on the picture", () => {
    expect(METHODS.map((how) => Math.round(orderOf(how)))).toEqual([1, 2, 4]);
    expect([2 ** 1, 2 ** 2, 2 ** 4]).toEqual([2, 4, 16]);
    for (const narrow of NARROWS) {
      const texts = shown("order", {}, narrow);
      expect(texts).toEqual(expect.arrayContaining(["2", "2 × 2", "2 × 2 × 2 × 2"]));
      METHODS.forEach((how) => {
        expect(texts).toContain(round(orderOf(how)));
        // a phone has no room in the row of a method for the factor as well, and the calculation gives it there
        if (!narrow) expect(texts).toContain(`÷${round(factorOf(how, 0))}`);
      });
    }
  });

  it("cost: Runge-Kutta takes 4 directions a step, Euler 1, and Euler needs far more in total, read from the bars at each accuracy", () => {
    expect(readsOf("euler")).toBe(1);
    expect(readsOf("rk4")).toBe(4);
    for (const aim of AIMS) expect(totalReads("euler", aim)).toBeGreaterThan(totalReads("rk4", aim));
    AIMS.forEach((aim, index) => {
      const st = stateOf("cost", { aim: index });
      const read = readOf(scene, st);
      const bars = Object.keys(scene.items).filter((name) => name.startsWith("cost_u_bar_"));
      expect(bars.length).toBe(2);
      const totals = Object.keys(scene.items).filter((name) => name.startsWith("cost_n_"));
      expect(textsOfState(st)).toEqual(expect.arrayContaining([round(totalReads("euler", aim)), round(totalReads("rk4", aim))]));
      // a bar is as tall as its share of the work of Euler, so the numbers are read back from the heights
      expect(read.value(bars[1], "height") / read.value(bars[0], "height")).toBeCloseTo(totalReads("rk4", aim) / totalReads("euler", aim), 9);
      expect(totals.length).toBeGreaterThan(0);
      expect(textsOfState(st)).toEqual(expect.arrayContaining([`${round(totalReads("euler", aim) / readsOf("euler"))} × 1`, `${round(totalReads("rk4", aim) / readsOf("rk4"))} × 4`]));
    });
  });

  it("cost and tiny: the bands keep the ratio of the totals, and the picture says it", () => {
    const [euler, rk] = [totalReads("euler", AIMS[2]), totalReads("rk4", AIMS[2])];
    for (const narrow of NARROWS) {
      const texts = shown("tiny", {}, narrow);
      expect(texts).toEqual(expect.arrayContaining([round(euler), round(rk), `÷${round(euler / rk)}`]));
    }
  });

  it("euler: one straight step is drawn on entering, each press adds one step of Euler's method and no more, to the path of its own data", () => {
    const path = rowOf("euler", COARSE).trail;
    const solid = poolOf("euler", "u", "act_two3");
    const dots = poolOf("euler", "d", "two");
    // the steps of the path are the pieces walked and the step to walk next, which stands there from the start
    expect(solid.length).toBe(PIECES_MOST + 1);
    expect(path.length).toBeGreaterThan(PIECES_MOST + 1);
    for (let k = 0; k <= PIECES_MOST; k += 1) {
      const read = readOf(scene, stateOf("euler", { piece: k }));
      expect(solid.filter((name) => read.alpha(name) >= SHOWN).length, `after ${k} presses`).toBe(k + 1);
      expect(dots.filter((name) => read.alpha(name) >= SHOWN).length, `after ${k} presses`).toBe(k + 1);
    }
  });

  it("euler: the formula names its step and its derivative, in the colours of the step and of the arrow of the direction, on both stages", () => {
    for (const narrow of NARROWS) {
      const texts = shown("euler", {}, narrow);
      expect(texts.some((text) => text.includes("\\frac{dx}{dt}") && text.includes("x_{k+1}=x_k+"))).toBe(true);
      expect(texts).toEqual(expect.arrayContaining(["Шаг", "Производная"]));
    }
  });

  it("midpoint and four: the close view of one step has a frame and its name, on both stages", () => {
    for (const id of ["midpoint", "four"]) for (const narrow of NARROWS) expect(shown(id, {}, narrow)).toContain("Один шаг крупно");
  });

  it("next: the path in space, the path of Runge-Kutta lifted by the third quantity, is drawn whole on both stages", () => {
    for (const narrow of NARROWS) {
      const read = readOf(scene, stateOf("next", {}, narrow));
      const lifted = Object.keys(scene.items).filter((name) => name.includes("_u_trace_lift_"));
      expect(lifted.length).toBe(1);
      expect(read.alpha(lifted[0])).toBeGreaterThanOrEqual(SHOWN);
      expect(read.value(lifted[0], "n")).toBe(rowOf("rk4", COARSE).trail.length - 1);
    }
  });

  it("the turn of the test is a whole period, so the exact end is the start", () => {
    expect(TURN).toBeCloseTo(2 * Math.PI, 12);
  });
});
