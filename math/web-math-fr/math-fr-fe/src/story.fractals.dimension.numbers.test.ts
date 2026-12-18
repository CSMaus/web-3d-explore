import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { State } from "@/scenes/stage/types";
import {
  FIGURE_DIMS,
  KOCH_COPIES,
  KOCH_ZOOM,
  REAL_COASTS,
  ZOOMS,
  boxDimensionOf,
  copiesOf,
  dimensionOf,
  growthOf,
  kochBoxDimension,
  modelCoastOf,
  shapeCopies,
  tryValue,
} from "@/systems/dimension";
import { boxDim } from "@/systems/ifs";
import { COPIES } from "@/systems/similar";

/**
 * every number the first ten steps of the page on dimension state, recomputed from the maths of the chapter (`src/systems/dimension.ts`) and read from the settled scene: the table
 * of numbers of the chapter, and the numbers each step puts on its picture, with what each act of a step changes. the page is read in Russian, the language its texts are
 * written in: the scene takes the words of its labels when it is loaded, so the language is set before it is
 */
await i18n.changeLanguage("ru");
const { LABELS, scene } = await import("@/scenes/fractals/dimension");
const { ACT_RANGE } = await import("@/scenes/fractals/dimensionActs");
const { DEPTH } = await import("@/scenes/fractals/dimensionKit");
const { scaleMarksAt } = await import("@/scenes/fractals/dimensionB");
const { CHAPTER_IDS } = await import("@/storylines/fractals/dimension");

const comma = (value: number, digits: number): string => value.toFixed(digits).replace(".", ",");
const NARROWS = [false, true];
const SHOWN = 0.5;
const BRACKETED = /^\[.+\]$/;
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));

const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State =>
  settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
/** the numbers a state shows, as they are written on the picture, in the order the scene names them */
const numbersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [def.format(valuesOf(state, name).value)] : []));
/** a tex without its colours, braces and spaces, so a formula and the text it is made from can be compared */
const flat = (tex: string): string => tex.replace(/\\textcolor\{[^}]*\}/g, "").replace(/[{}\s]/g, "");
/** the formulas a state shows, as their tex through `flat` */
const formulasOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(state, name) && !(valuesOf(state, name).side > SHOWN) ? [flat(state.texts[name])] : []));
/** the formulas a state shows as side items */
const sideFormulasOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(state, name) && valuesOf(state, name).side > SHOWN ? [flat(state.texts[name])] : []));
/** the texts of the label items a state shows */
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name]] : []));
/** the names of the shown items of a custom kind whose name has this look */
const shapesOf = (state: State, look: string): string[] => Object.keys(scene.items).filter((n) => n.includes(`_u_${look}_`) && shown(state, n));

describe("The table of numbers of the chapter", () => {
  it("the copies of an enlargement: 3, 9, 27 for 3; 2, 4, 8 for 2; 4, 16, 64 for 4", () => {
    expect(shapeCopies(3)).toEqual([3, 9, 27]);
    expect(shapeCopies(2)).toEqual([2, 4, 8]);
    expect(shapeCopies(4)).toEqual([4, 16, 64]);
  });

  it("the Koch curve tried: 3 to the power 1 is 3, to 1.5 is 5.20, to 1.26 is 3.99, to 2 is 9", () => {
    expect([1, 1.5, 1.26, 2].map((d) => comma(tryValue(d), 2))).toEqual(["3,00", "5,20", "3,99", "9,00"]);
  });

  it("the dimension from the copies: the Koch curve 1.26, the Sierpinski triangle 1.58, the Cantor dust 0.63", () => {
    expect([FIGURE_DIMS.koch, FIGURE_DIMS.sieve, FIGURE_DIMS.dust].map((d) => comma(d, 2))).toEqual(["1,26", "1,58", "0,63"]);
    expect(COPIES.koch).toEqual({ copies: KOCH_COPIES, ratio: KOCH_ZOOM });
    expect(comma(dimensionOf(COPIES.sieve.copies, COPIES.sieve.ratio), 2)).toBe("1,58");
  });

  it("the boxes of the model coast: the count grows about 2.4 times when the boxes are halved (2.3 to 2.5), the dimension is about 1.25 (1.20 to 1.30)", () => {
    const d = boxDimensionOf(modelCoastOf(1.25).pts) ?? 0;
    expect(d).toBeGreaterThan(1.2);
    expect(d).toBeLessThan(1.3);
    expect(growthOf(d)).toBeGreaterThan(2.3);
    expect(growthOf(d)).toBeLessThan(2.5);
  });

  it("the real coasts: South Africa 1.02 and Britain 1.25 by Richardson, Norway 1.52 by Feder", () => {
    expect(REAL_COASTS.map((c) => [c.id, c.dimension, c.source])).toEqual([["za", 1.02, "Richardson"], ["gb", 1.25, "Richardson"], ["no", 1.52, "Feder"]]);
  });

  it("the boxes of the Koch curve: 1.22 to 1.30", () => {
    const d = kochBoxDimension() ?? 0;
    expect(d).toBeGreaterThan(1.22);
    expect(d).toBeLessThan(1.3);
  });
});

const { BOX_COAST_SEED, BOX_HALVINGS, boxesDimensionOf: boxesOf, cellsHeld, figureOf, sideAt } = await import("@/systems/dimensionBoxes");
const COAST = figureOf("coast", 1.25, BOX_COAST_SEED);
const KOCH = figureOf("koch");
/** the names of the items of a step that start with a prefix and that have a given look in their name */
const named = (prefix: string, look: string): string[] => Object.keys(scene.items).filter((n) => n.startsWith(prefix) && n.includes(look));
/** the value an item holds in a state */
const valueOf = (state: State, name: string, prop = "value"): number => valuesOf(state, name)[prop];
const HALVINGS = Array.from({ length: BOX_HALVINGS + 1 }, (_, k) => k);

describe("The table of numbers of the boxes", () => {
  it("the model coast of the boxes: the count grows 2.3 to 2.5 times at every halving of the cells, and the dimension by the boxes is 1.25 (1.20 to 1.30)", () => {
    for (const k of HALVINGS.slice(1)) {
      const grew = cellsHeld(COAST, sideAt(k)) / cellsHeld(COAST, sideAt(k - 1));
      expect(grew, `${k}`).toBeGreaterThanOrEqual(2.3);
      expect(grew, `${k}`).toBeLessThanOrEqual(2.5);
    }
    expect(comma(boxesOf(COAST) ?? 0, 2)).toBe("1,25");
  });

  it("the cells of the grid count as boxDim counts: the slope of the cells of two grids is the dimension boxDim gives for those two cuts", () => {
    const [a, b] = [16, 128];
    const slope = Math.log(cellsHeld(KOCH, 1 / b) / cellsHeld(KOCH, 1 / a)) / Math.log(b / a);
    const given = boxDim(Float64Array.from(KOCH.pts, (p) => p[0]), Float64Array.from(KOCH.pts, (p) => p[1]), KOCH.pts.length, { cuts: [a, b] }) ?? 0;
    expect(Math.abs(slope - given)).toBeLessThan(0.03);
  });
});

describe("The last ten steps of the page", () => {
  it("show no label that has no approved text, on either stage", () => {
    for (const id of CHAPTER_IDS.slice(10)) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
  });

  it("sieve: the enlargement of 2 times is made of 3 copies numbered 1 to 3, with 2 to the power D is 3 and D = log 3 over log 2 = 1.58", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("sieve", {}, narrow);
      expect(numbersOf(state)).toEqual(["1", "2", "3"]);
      expect(formulasOf(state)).toEqual(["2^D=3", `D=\\frac\\log3\\log2=${comma(dimensionOf(3, 2), 2)}`]);
      expect(labelsOf(state)).toContain("×2");
      expect(shapesOf(state, "sieve_two")).toHaveLength(3);
    }
  });

  it("dust: the enlargement of 3 times is made of 2 copies, with 3 to the power D is 2 and D = log 2 over log 3 = 0.63", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("dust", {}, narrow);
      expect(numbersOf(state)).toEqual(["1", "2"]);
      expect(formulasOf(state)).toEqual(["3^D=2", `D=\\frac\\log2\\log3=${comma(dimensionOf(2, 3), 2)}`]);
      expect(shapesOf(state, "dust_two")).toHaveLength(2);
    }
  });

  it("scale: the act picks one of the six figures: its mark, its big picture and its number change, and the marks stand to scale", () => {
    expect(ACT_RANGE.scale).toEqual({ min: 0, max: 5, step: 1, start: 3 });
    for (const narrow of NARROWS) {
      const marks = scaleMarksAt(narrow);
      expect((marks[3] - marks[0]) / (marks[5] - marks[0])).toBeCloseTo(FIGURE_DIMS.koch / 2, 6);
      expect((marks[1] - marks[0]) / (marks[5] - marks[0])).toBeCloseTo(FIGURE_DIMS.dust / 2, 6);
      const values: number[] = [];
      const dots: number[] = [];
      for (let k = 0; k <= 5; k += 1) {
        const state = stateOf("scale", { scale: k }, narrow);
        const readout = named("scale_n_", "inkcenter2")[0];
        values.push(valueOf(state, readout));
        const dot = named("scale_d_", "two")[0];
        dots.push(valueOf(state, dot, narrow ? "y" : "x"));
        // exactly one big picture is shown
        const bigs = Object.keys(scene.items).filter((n) => n.startsWith("scale_") && !n.includes("_n_") && !n.includes("_d_two") && shown(state, n));
        expect(bigs.length, `${k}`).toBe(1);
      }
      expect(values.map((v) => comma(v, 2))).toEqual(["0,00", "0,63", "1,00", "1,26", "1,58", "2,00"]);
      expect(dots[0]).toBeLessThan(dots[5]);
      expect(new Set(dots.map((d) => d.toFixed(3))).size).toBe(6);
    }
  });

  it("boxes: the grid of 8 cells across lies over the model coast, and the counter shows the cells that hold it", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("boxes", {}, narrow);
      expect(valueOf(state, "cells_boxes_coast", "size")).toBeCloseTo(sideAt(0), 9);
      expect(valueOf(state, named("boxes_n_", "inkrightw")[0])).toBe(cellsHeld(COAST, sideAt(0)));
      expect(labelsOf(state)).toContain("Занятых клеток");
    }
  });

  it("finer: each press halves the cells; the count and its growth of the coast follow the grid, the growth is 2.3 to 2.5, and the segment and the square grow 2 and 4 times, as counts", () => {
    expect(ACT_RANGE.finer).toEqual({ min: 0, max: 4, step: 1, start: 0 });
    for (const narrow of NARROWS) {
      for (const k of HALVINGS) {
        const state = stateOf("finer", { finer: k }, narrow);
        const n = 8 * 2 ** k;
        expect(valueOf(state, "cells_boxes_coast", "size"), `${k}`).toBeCloseTo(sideAt(k), 9);
        expect(valueOf(state, named("finer_n_", "inkrightw")[0]), `${k}`).toBe(cellsHeld(COAST, sideAt(k)));
        expect(valueOf(state, "cells_segment", "size")).toBeCloseTo(1 / n, 9);
        const [segment, square] = named("finer_n_", "inkleftw");
        expect([valueOf(state, segment), valueOf(state, square)]).toEqual([n, n * n]);
        const grew = valueOf(state, named("finer_n_", "inkright1")[0]);
        const [growSegment, growSquare] = named("finer_u_growth_number", "").map((name) => valueOf(state, name));
        if (k === 0) {
          expect(shown(state, named("finer_n_", "inkright1")[0])).toBe(false);
        } else {
          expect(shown(state, named("finer_n_", "inkright1")[0])).toBe(true);
          expect(grew, `${k}`).toBeGreaterThanOrEqual(2.3);
          expect(grew, `${k}`).toBeLessThanOrEqual(2.5);
          expect([growSegment, growSquare]).toEqual([2, 4]);
        }
      }
    }
  });

  it("slope: the three rows are 2 to the power 1 is 2, 2 to the power D is 2.4 and 2 to the power 2 is 4, and D is about 1.25", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("slope", {}, narrow);
      expect(formulasOf(state)).toEqual(["2^1=2", "2^D=2,4", "2^2=4", "D\\approx1,25"]);
    }
  });

  it("coasts: the three coasts at one scale over the axis from 1 to 2, their names with the numbers 1.02, 1.25 and 1.52, and the source", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("coasts", {}, narrow);
      expect(numbersOf(state)).toEqual(["1,02", "1,25", "1,52"]);
      const texts = labelsOf(state).map((t) => t.replace(/\s+/g, " "));
      for (const id of ["za", "gb", "no"]) expect(texts).toContain(textsOf("fractals/dimension", "ru")?.labels[`coast.${id}`]);
      expect(texts.some((t) => t.includes("Ричардсон") && t.includes("Федер"))).toBe(true);
      const coasts = ["za", "gb", "no"].map((id) => valuesOf(state, shapesOf(state, `coast_${id}`)[0]));
      expect(coasts[0].x1 - coasts[0].x0).toBeCloseTo(coasts[2].x1 - coasts[2].x0, 9);
    }
  });

  it("test: each press halves the cells of the Koch curve; the dimension by the boxes (1.22 to 1.30) shows after the last, with the exact 1.26 beside it", () => {
    for (const narrow of NARROWS) {
      for (const k of HALVINGS) {
        const state = stateOf("test", { test: k }, narrow);
        expect(valueOf(state, "cells_test_koch", "size")).toBeCloseTo(sideAt(k), 9);
        expect(valueOf(state, named("test_n_", "inkrightw")[0])).toBe(cellsHeld(KOCH, sideAt(k)));
        const found = named("test_n_", "inkright2")[0];
        expect(shown(state, found), `${k}`).toBe(k === BOX_HALVINGS);
        expect(labelsOf(state)).toContain("Точно: 1,26");
        if (k === BOX_HALVINGS) {
          expect(valueOf(state, found)).toBeGreaterThan(1.22);
          expect(valueOf(state, found)).toBeLessThan(1.3);
        }
      }
    }
    expect(ACT_RANGE.test).toEqual({ min: 0, max: 4, step: 1, start: 0 });
  });

  it("rough: the six figures and the three coasts stand on one axis, with their numbers", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("rough", {}, narrow);
      expect(numbersOf(state).sort()).toEqual(["0", "0,63", "1", "1,02", "1,25", "1,26", "1,52", "1,58", "2"].sort());
    }
  });

  it("next: the row Размерность under the fern gives the dimension by the boxes of the fern", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("next", {}, narrow);
      expect(labelsOf(state)).toContain("Размерность");
      const fern = boxesOf(figureOf("fern")) ?? 0;
      expect(fern).toBeGreaterThan(1.5);
      expect(fern).toBeLessThan(2);
      expect(numbersOf(state)).toEqual([comma(fern, 2)]);
    }
  });
});

describe("The first ten steps of the page", () => {
  it("are in the order of the chapter, and the wide and the narrow pose of each name the same items", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    for (const step of scene.steps) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("show no label that has no approved text, on either stage", () => {
    for (const id of CHAPTER_IDS.slice(0, 10)) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
    const approved = textsOf("fractals/dimension", "ru");
    expect(LABELS.length).toBeGreaterThan(0);
    expect(LABELS.filter((id) => !approved?.labels[id]?.trim())).toEqual([]);
  });

  it("ask: two model coasts at one scale, the rougher the taller, each with an empty place for a number with a question mark", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("ask", {}, narrow);
      const [za, no] = [shapesOf(state, "coast_za"), shapesOf(state, "coast_no")];
      expect([za.length, no.length]).toEqual([1, 1]);
      const [a, b] = [valuesOf(state, za[0]), valuesOf(state, no[0])];
      expect(a.x1 - a.x0).toBeCloseTo(b.x1 - b.x0, 9);
      expect(labelsOf(state)).toEqual(["?", "?"]);
      expect(modelCoastOf(REAL_COASTS[2].dimension).aspect).toBeGreaterThan(modelCoastOf(REAL_COASTS[0].dimension).aspect);
    }
  });

  it("line: the enlargement of the segment is cut into 3 copies, numbered 1, 2, 3, and the label says 3 copies", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("line", {}, narrow);
      expect(numbersOf(state)).toEqual(["1", "2", "3"]);
      expect(labelsOf(state)).toContain("3 копии");
      const [small, big] = [shapesOf(state, "rule1")[0], shapesOf(state, "rule3")[0]];
      expect(valuesOf(state, small).n).toBe(1);
      expect(valuesOf(state, big).n).toBe(ZOOMS[1]);
      expect(valuesOf(state, big).size / valuesOf(state, small).size).toBeCloseTo(KOCH_ZOOM, 9);
    }
  });

  it("square: the enlargement is cut into 9 copies numbered 1 to 9, and the label carries the count 3 × 3 = 9", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("square", {}, narrow);
      expect(numbersOf(state)).toEqual(Array.from({ length: 9 }, (_, k) => String(k + 1)));
      expect(labelsOf(state)).toContain("9 копий = 3 × 3");
      expect(valuesOf(state, shapesOf(state, "square3")[0]).n).toBe(3);
      expect(copiesOf(3, 2)).toBe(9);
    }
  });

  it("cube: the enlargement is cut into 27 small cubes, three layers of 9, and on a phone the cube is not smaller than the square", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("cube", {}, narrow);
      expect(labelsOf(state)).toContain("27 копий = 3 × 3 × 3");
      expect(valuesOf(state, shapesOf(state, "cube3")[0]).n).toBe(3);
      expect(copiesOf(3, 3)).toBe(27);
    }
    const [cube, square] = [stateOf("cube", {}, true), stateOf("square", {}, true)];
    const widthOfCube = valuesOf(cube, shapesOf(cube, "cube3")[0]).size * (1 + DEPTH);
    const widthOfSquare = valuesOf(square, shapesOf(square, "square3")[0]).size;
    expect(widthOfCube).toBeGreaterThanOrEqual(widthOfSquare * 0.95);
    expect(valuesOf(cube, shapesOf(cube, "cube3")[0]).size * (1 + DEPTH)).toBeGreaterThan(valuesOf(square, shapesOf(square, "square3")[0]).size * 0.95);
  });

  it("power: the three rows say 3 to the power 1, 2 and 3 are 3, 9 and 27, with the words Размерность 1, 2, 3, and the general formula in the words of the labels: the number of copies is the enlargement to the power D", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("power", {}, narrow);
      const [rows, general] = [formulasOf(state).slice(0, 3), formulasOf(state)[3]];
      expect(rows).toEqual(["3^1=3", "3^2=9", "3^3=27"]);
      expect(general).toContain("Числокопий");
      expect(general).toContain("Увеличение^D");
      expect(general).not.toContain("N=k");
      expect(labelsOf(state)).toEqual(["Размерность 1", "Размерность 2", "Размерность 3"]);
    }
  });

  it("check: at the enlargement 2 the copies are 2, 4, 8, at 3 they are 3, 9, 27, at 4 they are 4, 16, 64, and the power in each row stays", () => {
    expect(ACT_RANGE.check).toEqual({ min: 2, max: 4, step: 1, start: 3 });
    for (const zoom of ZOOMS) {
      const copies = shapeCopies(zoom);
      for (const narrow of NARROWS) {
        const state = stateOf("check", { check: zoom }, narrow);
        expect(formulasOf(state), `${zoom}`).toEqual([`${zoom}^1=${copies[0]}`, `${zoom}^2=${copies[1]}`, `${zoom}^3=${copies[2]}`]);
        expect(numbersOf(state)).toEqual([`×${zoom}`]);
      }
    }
  });

  it("koch: the curve and its enlargement of 3 times made of 4 copies numbered 1 to 4, the formula 3 to the power D is 4 with D unknown, 3 to 1 and 3 to 2 at the side", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("koch", {}, narrow);
      expect(numbersOf(state)).toEqual(["1", "2", "3", "4"]);
      expect(formulasOf(state)).toEqual(["3^D=4", "D=\\,?"]);
      expect(sideFormulasOf(state)).toEqual(["3^1=3", "3^2=9"]);
      expect(labelsOf(state)).toContain("×3");
    }
  });

  it("try: the value of 3 to the power D is 3.00 at 1, 5.20 at 1.5, 3.99 at 1.26 and 9.00 at 2; the goal glows at 1.26 only and the dot moves right as D grows", () => {
    const glow = (state: State): number => readOf(scene, state).alpha(Object.keys(scene.items).find((n) => n.includes("_d_ink") && scene.items[n].kind === "dot" && valuesOf(state, n).size > 10) as string);
    for (const narrow of NARROWS) {
      const xs: number[] = [];
      for (const [d, value] of [[1, "3,00"], [1.5, "5,20"], [1.26, "3,99"], [2, "9,00"]] as const) {
        const state = stateOf("try", { try: d }, narrow);
        expect(formulasOf(state), `${d}`).toEqual([`3^${comma(d, 2)}=${value}`]);
        const dot = Object.keys(scene.items).find((n) => n.includes("_d_two") && shown(state, n)) as string;
        xs.push(valuesOf(state, dot).x);
        if (d === 1.26) expect(glow(state)).toBeGreaterThan(0.9);
        else expect(glow(state)).toBeLessThan(0.1);
      }
      // the order of the dots is the order of the values: 1, 1.26, 1.5, 2
      expect(xs[0]).toBeLessThan(xs[2]);
      expect(xs[2]).toBeLessThan(xs[1]);
      expect(xs[1]).toBeLessThan(xs[3]);
    }
    expect(ACT_RANGE.try).toEqual({ min: 1, max: 2, step: 0.01, start: 1 });
  });

  it("log: the question 3 to what power is 4, and the answer D = log 4 over log 3 = 1.26", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("log", {}, narrow);
      const [question, answer] = formulasOf(state);
      // the 3 and the 4 are named by the two words of the labels, each in the colour of its number
      expect(question).toContain("Увеличение3");
      expect(question).toContain("Числокопий4");
      expect(question).toContain("^?=");
      expect(answer).toBe(`D=\\frac\\log4\\log3=${comma(dimensionOf(KOCH_COPIES, KOCH_ZOOM), 2)}`);
    }
  });

  it("between: the three figures stand over the line of dimension, the numbers 1, 1.26 and 2 under it, and 1.26 stands at its place of the line between 1 and 2", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("between", {}, narrow);
      expect(numbersOf(state)).toEqual(["1", "1,26", "2"]);
      const at = (text: string): number => valuesOf(state, Object.entries(scene.items).find(([name, def]) => def.kind === "number" && shown(state, name) && def.format(valuesOf(state, name).value) === text)?.[0] as string).x;
      expect((at("1,26") - at("1")) / (at("2") - at("1"))).toBeCloseTo(FIGURE_DIMS.koch - 1, 2);
      expect(labelsOf(state)).toContain("Размерность");
    }
  });
});
