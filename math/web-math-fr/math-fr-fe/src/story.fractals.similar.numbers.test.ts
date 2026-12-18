import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { fieldSizes } from "@/scenes/stage/field";
import type { Point } from "@/scenes/stage/geometry";
import type { State } from "@/scenes/stage/types";
import { extentsOf } from "@/test/stageField";
import {
  CIRCLE_LENGTH,
  COPIES,
  EXPERIMENT_FIGURES,
  EXPERIMENT_MOST,
  FERN_DEPTH,
  KOCH_HEIGHT,
  KOCH_MOST,
  RICHARDSON,
  RULERS_KM,
  SIDES,
  coastRuler,
  dustLength,
  dustPieces,
  fernOf,
  figureAt,
  figureRows,
  kochLength,
  kochPoints,
  kochSegments,
  polygonPerimeter,
  sieveArea,
  snowflakeArea,
  snowflakePerimeter,
} from "@/systems/similar";

/**
 * every number the steps of the page on self-similarity state, recomputed from the maths of the chapter (`src/systems/similar.ts`) and read from the
 * settled scene: the table of numbers of the chapter, and the numbers each step puts on its picture, with what each act of a step changes. the page is read in
 * Russian, the language its texts are written in: the scene takes the words of its labels when it is loaded, so the language is set before it is
 */
await i18n.changeLanguage("ru");
const { LABELS, scene } = await import("@/scenes/fractals/similar");
const { ACT_RANGE } = await import("@/scenes/fractals/similarActs");
const { PER_LEVEL } = await import("@/scenes/fractals/similarKit");
const { ACTS, CHAPTER_IDS, STEPS } = await import("@/storylines/fractals/similar");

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
/** a tex with its braces and spaces dropped, so a formula and the text it is made from can be compared */
const flat = (tex: string): string => tex.replace(/[{}\s]/g, "");
/** the formulas a state shows, as their tex through `flat` */
const formulasOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(state, name) ? [flat(state.texts[name])] : []));
/** the texts of the label items a state shows */
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name]] : []));
const levelOf = (state: State): number => valuesOf(state, "koch_curve").lv / PER_LEVEL;
const canvasOf = (narrow: boolean) => fieldSizes()[narrow ? 0 : 1];
const drawnOf = (state: State, narrow: boolean) => {
  const { w, h } = canvasOf(narrow);
  return extentsOf(scene, state, w, h).items.filter((e) => e.alpha >= SHOWN);
};

describe("The table of numbers of the chapter", () => {
  it("the measures of Richardson: 2400, 2800 and 3400 kilometres with rulers of 200, 100 and 50", () => {
    expect(RICHARDSON.map((m) => [m.ruler, m.length])).toEqual([[200, 2400], [100, 2800], [50, 3400]]);
    expect([...RULERS_KM]).toEqual([200, 100, 50]);
  });

  it("the perimeter of the polygon in the circle of radius 1: 6.00 with 6 sides, 6.21 with 12, 6.27 with 24, and the circle is 6.28", () => {
    expect(SIDES.slice(0, 3).map((n) => comma(polygonPerimeter(n), 2))).toEqual(["6,00", "6,21", "6,27"]);
    expect(comma(CIRCLE_LENGTH, 2)).toBe("6,28");
  });

  it("the Koch curve: the length grows by 4/3 and the segments by four", () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => comma(kochLength(n), 2))).toEqual(["1,00", "1,33", "1,78", "2,37", "3,16", "4,21"]);
    expect([0, 1, 2, 3, 4, 5].map(kochSegments)).toEqual([1, 4, 16, 64, 256, 1024]);
    expect(COPIES.koch).toEqual({ copies: 4, ratio: 3 });
  });

  it("the Koch snowflake: the area is 1.33, 1.48, 1.55 of the triangle and tends to 1.6", () => {
    expect([1, 2, 3].map((n) => comma(snowflakeArea(n), 2))).toEqual(["1,33", "1,48", "1,55"]);
    expect(snowflakeArea(60)).toBeCloseTo(1.6, 9);
  });

  it("the Sierpinski triangle keeps 3/4 of its area each step, and the Cantor dust 2/3 of its length", () => {
    expect([0, 1, 2, 3, 4].map((n) => comma(sieveArea(n), 2))).toEqual(["1,00", "0,75", "0,56", "0,42", "0,32"]);
    expect([0, 1, 2, 3, 4].map((n) => comma(dustLength(n), 2))).toEqual(["1,00", "0,67", "0,44", "0,30", "0,20"]);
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
    // every label the scene asked its book for has an approved text
    const approved = textsOf("fractals/similar", "ru");
    expect(LABELS.length).toBeGreaterThan(0);
    expect(LABELS.filter((id) => !approved?.labels[id]?.trim())).toEqual([]);
  });

  it("coast: the ruler of 200 kilometres goes the whole way, and the counters say its steps and the length of the coast", () => {
    const walked = coastRuler(200);
    for (const narrow of NARROWS) expect(numbersOf(stateOf("coast", {}, narrow)), narrow ? "narrow" : "wide").toEqual(["200", String(walked.steps), String(walked.steps * 200)]);
    expect(walked.steps).toBeGreaterThan(5);
  });

  it("ruler: each shorter ruler gives a longer coast, the counters follow the switch, and the longer rulers stay on the picture as side items", () => {
    const lengths = RULERS_KM.map((km, k) => {
      const [state, walked] = [stateOf("ruler", { ruler: k }), coastRuler(km)];
      expect(numbersOf(state)).toEqual([String(km), String(walked.steps), String(walked.steps * km)]);
      // the rulers chosen so far are drawn, the later ones are not, and every one before the chosen is a side item
      const names = Object.keys(scene.items).filter((n) => n.includes("_u_ruler"));
      expect(names.filter((n) => shown(state, n))).toHaveLength(k + 1);
      expect(names.filter((n) => valuesOf(state, n).side > 0.5)).toHaveLength(k);
      return walked.length;
    });
    expect(lengths[1]).toBeGreaterThan(lengths[0]);
    expect(lengths[2]).toBeGreaterThan(lengths[1]);
  });

  it("never: the three measures are on the picture, and they do not level off", () => {
    for (const narrow of NARROWS) expect(numbersOf(stateOf("never", {}, narrow)).sort()).toEqual(["2400", "2800", "3400"]);
    const [a, b, c] = RICHARDSON.map((m) => m.length);
    expect(b - a).toBeGreaterThan(0);
    expect(c - b).toBeGreaterThan(b - a);
  });

  it("circle: each press doubles the sides, and the perimeter reads 6.00, 6.21, 6.27, 6.28 under the length of the circle", () => {
    SIDES.forEach((sides, k) => {
      for (const narrow of NARROWS) expect(numbersOf(stateOf("circle", { circle: k }, narrow)).slice(0, 1), `${sides} sides`).toEqual([comma(polygonPerimeter(sides), 2)]);
    });
    expect(numbersOf(stateOf("circle"))).toContain("6,28");
    expect(ACT_RANGE.circle.max).toBe(SIDES.length - 1);
    // the dots of the small graph come in with the sides: one for each polygon so far
    SIDES.forEach((_, k) => {
      const dots = Object.keys(scene.items).filter((n) => scene.items[n].kind === "dot" && shown(stateOf("circle", { circle: k }), n));
      expect(dots, `${k}`).toHaveLength(k + 1);
    });
  });

  it("smooth: the frame and the enlargement halve with each press, and after the fourth the arc is as straight as a segment", () => {
    const bend = (k: number, narrow: boolean): number => {
      const zoom = drawnOf(stateOf("smooth", { smooth: k }, narrow), narrow).find((e) => e.item.includes("_zoom_"));
      const run = (zoom?.geometry ?? []).filter((g) => g.kind === "line").map((g) => g.pts as Point[]).sort((x, y) => y.length - x.length)[0];
      const [a, b] = [run[0], run[run.length - 1]];
      const chord = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // how far the arc is from the straight line between its ends, in widths of the chord
      return Math.max(...run.map(([x, y]) => Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / chord)) / chord;
    };
    for (const narrow of NARROWS) {
      const bends = [0, 1, 2, 3, 4].map((k) => bend(k, narrow));
      for (let k = 1; k < bends.length; k += 1) expect(bends[k], `${k}`).toBeLessThan(bends[k - 1]);
      expect(bends[0]).toBeGreaterThan(0.05);
      expect(bends[4]).toBeLessThan(0.01);
    }
    const widths = [0, 1, 2, 3, 4].map((k) => valuesOf(stateOf("smooth", { smooth: k }), Object.keys(scene.items).find((n) => n.includes("_zoom_") && n.startsWith("p0")) as string).vw);
    widths.slice(1).forEach((w, k) => expect(w).toBeCloseTo(widths[k] / 2, 9));
  });

  it("rough: the coast does not straighten, so the part in the frame is as rough after the fourth enlargement as the whole", () => {
    const roughness = (k: number, narrow: boolean): number => {
      const zoom = drawnOf(stateOf("rough", { rough: k }, narrow), narrow).find((e) => e.item.includes("_zoom_"));
      const run = (zoom?.geometry ?? []).filter((g) => g.kind === "line").map((g) => g.pts as Point[]).sort((x, y) => y.length - x.length)[0];
      const length = run.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - run[i][0], p[1] - run[i][1]), 0);
      return length / Math.hypot(run[run.length - 1][0] - run[0][0], run[run.length - 1][1] - run[0][1]);
    };
    for (const narrow of NARROWS) for (const k of [0, 1, 2, 3, 4]) expect(roughness(k, narrow), `${k}`).toBeGreaterThan(1.1);
  });

  it("segment: a segment of length 1, drawn as the curve at step 0", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("segment", {}, narrow);
      expect(levelOf(state)).toBe(0);
      expect(labelsOf(state)).toEqual(["Длина 1"]);
    }
  });

  it("hat: the rule is applied once, the curve has 4 segments, and the length says 4/3 = 1,33 with a third written on each segment", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("hat", {}, narrow);
      expect(levelOf(state)).toBe(1);
      expect(formulasOf(state)).toEqual([flat(`\\frac{4}{3}=${comma(kochLength(1), 2)}`)]);
      expect(labelsOf(state).filter((t) => t === "1/3")).toHaveLength(4);
    }
  });

  it("again: the button applies the rule to all four segments at once: 4 segments and 4/3 before, 16 and 16/9 = 1,78 after", () => {
    for (const narrow of NARROWS) {
      const [before, after] = [stateOf("again", { again: 0 }, narrow), stateOf("again", { again: 1 }, narrow)];
      expect([levelOf(before), levelOf(after)]).toEqual([1, 2]);
      expect(numbersOf(before)).toEqual(["4"]);
      expect(numbersOf(after)).toEqual(["16"]);
      expect(formulasOf(before)).toEqual([flat("\\frac{4}{3}=1,33")]);
      expect(formulasOf(after)).toEqual([flat("\\frac{16}{9}=1,78")]);
    }
  });

  it("grow: each press multiplies the length by 4/3 up to the fifth step: 2,37, 3,16 and 4,21", () => {
    for (const narrow of NARROWS) {
      const rows = [2, 3, 4, 5].map((step) => {
        const state = stateOf("grow", { grow: step }, narrow);
        expect(levelOf(state)).toBe(step);
        expect(numbersOf(state).slice(0, 2), `${step}`).toEqual([String(step), String(kochSegments(step))]);
        expect(formulasOf(state)[0], `${step}`).toBe(flat(`\\frac{${kochSegments(step)}}{${3 ** step}}=${comma(kochLength(step), 2)}`));
        // the bars of the steps so far stand, each 4/3 as tall as the one before it
        const bars = Object.keys(scene.items).filter((n) => scene.items[n].kind === "bar" && shown(state, n));
        expect(bars, `${step}`).toHaveLength(step + 1);
        return bars.map((n) => valuesOf(state, n).height);
      });
      for (const heights of rows) heights.slice(1).forEach((h, k) => expect(h / heights[k], `${k}`).toBeCloseTo(4 / 3, 9));
    }
    expect(ACT_RANGE.grow).toEqual({ min: 2, max: 5, step: 1, start: 2 });
  });
});

// --- the second half of the chapter: steps 11 to 20, the acts of every step, and the experiment under the story ---

// the share of a frame that it leaves beyond a figure on each side, as the scene sets it
const MARGIN = 0.04;
const sorted = (xs: string[]): string[] => [...xs].sort();
/** the names of the items a state shows whose name has this part in it */
const namesOf = (state: State, part: string): string[] => Object.keys(scene.items).filter((n) => n.includes(part) && shown(state, n));
const runsOf = (state: State, narrow: boolean, name: string): Point[][] => drawnOf(state, narrow).filter((e) => e.item === name).flatMap((e) => e.geometry.flatMap((g) => (g.kind === "line" ? [g.pts as Point[]] : [])));
const boxOfItem = (state: State, name: string): { x0: number; y0: number; w: number; h: number } => {
  const v = valuesOf(state, name);
  return { x0: v.x0, y0: v.y0, w: v.x1 - v.x0, h: v.y1 - v.y0 };
};
/** the points of a drawn item in the width of its own box, from its lower left corner */
const unitsOfItem = (state: State, narrow: boolean, name: string): Point[] => {
  const box = boxOfItem(state, name);
  return runsOf(state, narrow, name).flatMap((run) => run.map(([x, y]): Point => [(x - box.x0) / box.w, (y - box.y0) / box.w]));
};
const toSegment = (p: Point, a: Point, b: Point): number => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const long = dx * dx + dy * dy;
  const t = long === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / long));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
/** the least distance from a point to a set of runs of points */
const toRuns = (p: Point, runs: Point[][]): number => Math.min(...runs.flatMap((run) => run.slice(1).map((b, i) => toSegment(p, run[i], b))));
const every = (n: number, points: Point[]): Point[] => points.filter((_, i) => i % n === 0);
const THIRD = 1 / COPIES.koch.ratio;

describe("The second ten steps of the page", () => {
  it("show no label that has no approved text, on either stage", () => {
    for (const id of CHAPTER_IDS.slice(10)) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
  });

  it("endless: the curve is at step 6, the frame says 1 and no height, the length is a sign of infinity, and the bars of the length grow by 4/3 and go on over the top", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("endless", {}, narrow);
      expect(levelOf(state)).toBe(KOCH_MOST);
      expect(sorted(numbersOf(state)), narrow ? "narrow" : "wide").toEqual(sorted(["1", "0", "2", "4", "6"]));
      expect(formulasOf(state)).toEqual([flat("\\infty")]);
      expect(labelsOf(state)).toContain("Кривая Коха");
      const bars = Object.keys(scene.items).filter((n) => scene.items[n].kind === "bar" && shown(state, n)).map((n) => valuesOf(state, n).height);
      expect(bars).toHaveLength(KOCH_MOST + 1);
      bars.slice(1).forEach((h, k) => expect(h / bars[k], `${k}`).toBeCloseTo(4 / 3, 9));
      // the arrow that goes on over the last bar: one item of arrows is shown
      expect(Object.keys(scene.items).filter((n) => n.includes("_r_") && shown(state, n))).toHaveLength(1);
    }
    expect(KOCH_HEIGHT).toBeCloseTo(0.2887, 4);
  });

  it("part: the frame of the left third is a third of the curve wide, then the whole of it, then a third again, and the press enlarges the copy 3 times each time", () => {
    for (const narrow of NARROWS) {
      const widths = [0, 1, 2].map((press) => {
        const state = stateOf("part", { part: press }, narrow);
        const curve = boxOfItem(state, "koch_curve");
        const frames = namesOf(state, "_f_two2");
        expect(frames, `${press}`).toHaveLength(1);
        const frame = valuesOf(state, frames[0]);
        expect(frame.x0, `${press}`).toBeLessThan(curve.x0 + 1e-9);
        const copy = valuesOf(state, namesOf(state, "_u_copy0")[0]);
        expect(copy.vw, `${press}`).toBeCloseTo(3 ** -press, 9);
        return (frame.x1 - frame.x0) / curve.w;
      });
      [THIRD, 1, THIRD].forEach((share, press) => expect(widths[press], `${press}`).toBeCloseTo(share * (1 + 2 * MARGIN), 9));
    }
  });

  it("part: the switch puts the frame and the copy on the right third, the fourth copy", () => {
    for (const narrow of NARROWS) {
      const [left, right] = [stateOf("part", { partAt: 0 }, narrow), stateOf("part", { partAt: 1 }, narrow)];
      const curve = boxOfItem(right, "koch_curve");
      const middle = curve.x0 + curve.w / 2;
      expect(namesOf(left, "_u_copy1")).toEqual([]);
      expect(namesOf(right, "_u_copy0")).toEqual([]);
      const [frameL, frameR] = [valuesOf(left, namesOf(left, "_f_two2")[0]), valuesOf(right, namesOf(right, "_f_two2")[0])];
      expect(frameL.x1).toBeLessThan(middle);
      expect(frameR.x0).toBeGreaterThan(middle);
    }
    expect(ACT_RANGE.partAt).toEqual({ min: 0, max: 1, step: 1, start: 0 });
  });

  it("part: the enlarged part lies exactly on the whole curve after each press, on either third", () => {
    for (const [partAt, press] of [[0, 1], [0, 2], [1, 1], [1, 2]]) {
      for (const narrow of NARROWS) {
        const state = stateOf("part", { part: press, partAt }, narrow);
        const whole = runsOf(state, narrow, "koch_curve");
        const copy = runsOf(state, narrow, namesOf(state, `_u_copy${partAt}`)[0]).flat();
        expect(copy.length).toBeGreaterThan(100);
        // the copy has a level less of detail than the curve, so it keeps within the teeth of the last level of it
        const least = boxOfItem(state, "koch_curve").w * 1e-3;
        for (const p of every(4, copy)) expect(toRuns(p, whole), `${partAt} ${press}`).toBeLessThan(least);
      }
    }
  });

  it("four: the curve is in four parts of four tones, numbered 1 to 4, and the small whole curve says 4 copies, each 3 times smaller", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("four", {}, narrow);
      expect(sorted(numbersOf(state)), narrow ? "narrow" : "wide").toEqual(["1", "2", "3", "4"]);
      expect(namesOf(state, "_u_copy_")).toHaveLength(COPIES.koch.copies);
      expect(labelsOf(state).join(" ")).toContain("4 копии");
    }
    expect(COPIES.koch).toEqual({ copies: 4, ratio: 3 });
    // the four parts are the four quarters of the curve of step 6, end to end
    expect((kochPoints(KOCH_MOST).length - 1) % COPIES.koch.copies).toBe(0);
  });

  it("term: three frames, the whole, a third and a ninth, hold three pictures of one size that cannot be told apart", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("term", {}, narrow);
      const pictures = namesOf(state, "_u_term_picture");
      expect(pictures).toHaveLength(3);
      const sizes = pictures.map((n) => boxOfItem(state, n));
      for (const size of sizes) {
        expect(size.w).toBeCloseTo(sizes[0].w, 9);
        expect(size.h).toBeCloseTo(sizes[0].h, 9);
      }
      expect(namesOf(state, "_f_two2")).toHaveLength(3);
      // the part drawn for the whole is a line of every fourth point: each point of it is on the fine line of the third and of the ninth, and each fine point is on it nearly
      const [whole, ...rest] = pictures.map((n) => runsOf(state, narrow, n));
      const unit = (name: string, runs: Point[][]): Point[][] => {
        const box = boxOfItem(state, name);
        return runs.map((run) => run.map(([x, y]): Point => [(x - box.x0) / box.w, (y - box.y0) / box.w]));
      };
      const base = unit(pictures[0], whole);
      rest.forEach((runs, k) => {
        const fine = unit(pictures[k + 1], runs);
        for (const p of every(8, fine.flat())) expect(toRuns(p, base), `${k}`).toBeLessThan(0.004);
        for (const p of every(8, base.flat())) expect(toRuns(p, fine), `${k}`).toBeLessThan(0.004);
      });
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Самоподобие", "Фрактал"]));
    }
  });

  it("snow: each press puts a curve on each side, the perimeter grows without end, the area reads 1,33, 1,48, 1,55 and stays in the circle", () => {
    for (const narrow of NARROWS) {
      [0, 1, 2, 3, 4, 5].forEach((k) => {
        const state = stateOf("snow", { snow: k }, narrow);
        expect(sorted(numbersOf(state)), `${k}`).toEqual(sorted([String(k), comma(snowflakePerimeter(k), 2)]));
        // the area is written with its limit beside it: 1,33 → 1,6
        expect(formulasOf(state), `${k}`).toEqual([flat(`${k === 0 ? "1" : comma(snowflakeArea(k), 2)}\\to 1,6`)]);
      });
      const last = stateOf("snow", { snow: 5 }, narrow);
      const [flake, ring] = [namesOf(last, "_u_snowflake_")[0], namesOf(last, "_u_snow_ring_")[0]];
      const [centre, box] = [valuesOf(last, flake), boxOfItem(last, ring)];
      const radius = box.w / 2;
      for (const [x, y] of runsOf(last, narrow, flake).flat()) expect(Math.hypot(x - centre.cx, y - centre.cy)).toBeLessThan(radius);
    }
    expect([1, 2, 3].map((n) => comma(snowflakeArea(n), 2))).toEqual(["1,33", "1,48", "1,55"]);
    expect(snowflakePerimeter(5)).toBeGreaterThan(snowflakePerimeter(4));
    // the step comes in with the first curve already on each side, so the first star and the limit stand over the text
    expect(ACT_RANGE.snow).toEqual({ min: 0, max: 5, step: 1, start: 1 });
  });

  it("sieve: the corners are numbered 1 to 3, and each press cuts the middles: the area reads 0,75, 0,56, 0,42", () => {
    for (const narrow of NARROWS) {
      [0, 1, 2, 3].forEach((k) => {
        const numbers = numbersOf(stateOf("sieve", { sieve: k }, narrow));
        expect(sorted(numbers), `${k}`).toEqual(sorted(["1", "2", "3", String(k), comma(sieveArea(k), 2)]));
      });
      expect(labelsOf(stateOf("sieve", {}, narrow)).join(" ")).toContain("3 копии");
    }
    expect([1, 2, 3].map((n) => comma(sieveArea(n), 2))).toEqual(["0,75", "0,56", "0,42"]);
    expect(ACT_RANGE.sieve.max).toBe(6);
  });

  it("dust: each press doubles the pieces, 2, 4, 8, 16, and the length reads 0,67, 0,44, 0,30", () => {
    for (const narrow of NARROWS) {
      [0, 1, 2, 3, 4].forEach((k) => {
        const numbers = numbersOf(stateOf("dust", { dust: k }, narrow));
        expect(sorted(numbers), `${k}`).toEqual(sorted([String(k), String(dustPieces(k)), comma(dustLength(k), 2)]));
      });
      expect(labelsOf(stateOf("dust", {}, narrow)).join(" ")).toContain("2 копии");
    }
    expect([1, 2, 3].map((n) => comma(dustLength(n), 2))).toEqual(["0,67", "0,44", "0,30"]);
    expect([1, 2, 3, 4].map(dustPieces)).toEqual([2, 4, 8, 16]);
  });

  it("the steps again, snow and dust come in with their rule applied once, so the numbers on entry are those of the text", () => {
    for (const narrow of NARROWS) {
      const again = stateOf("again", {}, narrow);
      expect(levelOf(again)).toBe(2);
      expect(numbersOf(again)).toEqual(["16"]);
      expect(formulasOf(again)).toEqual([flat("\\frac{16}{9}=1,78")]);
      expect(sorted(numbersOf(stateOf("snow", {}, narrow)))).toEqual(sorted(["1", comma(snowflakePerimeter(1), 2)]));
      expect(formulasOf(stateOf("snow", {}, narrow))).toEqual([flat(`${comma(snowflakeArea(1), 2)}\\to 1,6`)]);
      expect(sorted(numbersOf(stateOf("dust", {}, narrow)))).toEqual(sorted(["1", String(dustPieces(1)), comma(dustLength(1), 2)]));
    }
  });

  it("the steps coast, ruler, rough and back name the coast as the model coast", () => {
    for (const narrow of NARROWS) for (const id of ["coast", "ruler", "rough", "back"] as const) expect(labelsOf(stateOf(id, {}, narrow)), id).toContain("Модельный берег");
  });

  it("nature: three frames of one size hold the leaf, its branch and the branch of that: alike in shape, not the same", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("nature", {}, narrow);
      const frames = namesOf(state, "_f_muted1").map((n) => boxOfItem(state, n));
      expect(frames).toHaveLength(3);
      for (const f of frames) {
        expect(f.w).toBeCloseTo(frames[0].w, 9);
        expect(f.h).toBeCloseTo(frames[0].h, 9);
      }
      expect(namesOf(state, "_u_fern")).toHaveLength(3);
      expect(labelsOf(state).join(" ")).toContain("Три масштаба");
    }
    const ferns = [FERN_DEPTH, FERN_DEPTH - 1, FERN_DEPTH - 2].map(fernOf);
    expect(new Set(ferns.map((f) => f.pts.length)).size).toBe(3);
    const shape = ferns.map((f) => f.aspect);
    expect(Math.max(...shape) / Math.min(...shape)).toBeLessThan(1.4);
    expect(Math.max(...shape) / Math.min(...shape)).toBeGreaterThan(1.01);
  });

  it("back: the coast and the curve each have a figure, a frame and what it holds; the curve's part is the whole exactly, the coast's is not", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("back", {}, narrow);
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Самоподобен в среднем", "Самоподобна точно"]));
      expect(namesOf(state, "back_u_lens_")).toHaveLength(2);
      const [curve, curveZoom] = [namesOf(state, "_u_koch_row_0")[0], namesOf(state, "_u_koch_row_zoom_0")[0]];
      const [coast, coastZoom] = [namesOf(state, "_u_coast_row_0")[0], namesOf(state, "_u_coast_row_zoom_0")[0]];
      // a part is drawn in the width of its own box from the bottom of its window: the window of the curve's frame starts under the base of the curve, so the part is as high up
      const lift = (zoom: string): number => {
        const v = valuesOf(state, zoom);
        const box = boxOfItem(state, zoom);
        return (-(v.vy - (v.vw * box.h) / box.w / 2)) / v.vw;
      };
      const whole = unitsOfItem(state, narrow, curve);
      const wholeRuns = runsOf(state, narrow, curve).map((run) => run.map(([x, y]): Point => [(x - boxOfItem(state, curve).x0) / boxOfItem(state, curve).w, (y - boxOfItem(state, curve).y0) / boxOfItem(state, curve).w]));
      expect(whole.length).toBeGreaterThan(100);
      const exact = unitsOfItem(state, narrow, curveZoom).map(([x, y]): Point => [x, y - lift(curveZoom)]);
      for (const p of every(8, exact)) expect(toRuns(p, wholeRuns)).toBeLessThan(0.004);
      // the coast's part in its frame is not the coast: a good share of its points stand away from the whole
      const coastWhole = runsOf(state, narrow, coast).map((run) => run.map(([x, y]): Point => [(x - boxOfItem(state, coast).x0) / boxOfItem(state, coast).w, (y - boxOfItem(state, coast).y0) / boxOfItem(state, coast).w]));
      const part = every(8, unitsOfItem(state, narrow, coastZoom));
      expect(part.filter((p) => toRuns(p, coastWhole) > 0.01).length / part.length).toBeGreaterThan(0.3);
    }
  });

  it("next: the curve, the triangle and the dust are as wide as each other, with the length endless, the area 0 and the length 0 under them", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("next", {}, narrow);
      const names = ["_u_next_koch_", "_u_next_sieve_", "_u_next_dust_"].map((part) => namesOf(state, part)[0]);
      const widths = names.map((n) => {
        const v = valuesOf(state, n);
        return v.x1 - v.x0;
      });
      for (const w of widths) expect(w).toBeCloseTo(widths[0], 9);
      expect(numbersOf(state)).toEqual(["0", "0"]);
      expect(formulasOf(state)).toEqual([flat("\\infty")]);
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Длина", "Площадь", "Какая изрезаннее?"]));
      expect(labelsOf(state).filter((t) => t === "Длина")).toHaveLength(2);
    }
  });
});

describe("The acts of the page", () => {
  it("every act is the act of the step named like it, in the story and in the scene, and has a range with its start inside", () => {
    expect(Object.keys(ACT_RANGE).sort()).toEqual(Object.keys(scene.acts).sort());
    for (const act of ACTS) {
      const step = scene.steps.find((s) => s.id === act);
      expect(step?.acts, act).toContain(act);
      expect(STEPS.find((s) => s.id === act)?.act, act).toBe(act);
    }
    for (const range of Object.values(ACT_RANGE)) {
      expect(range.start).toBeGreaterThanOrEqual(range.min);
      expect(range.start).toBeLessThanOrEqual(range.max);
    }
  });

  it("every act of a step changes what the step shows, on either stage: its last value draws something its first does not", () => {
    scene.steps.forEach((step, i) => {
      for (const act of step.acts ?? []) {
        const range = ACT_RANGE[act as keyof typeof ACT_RANGE];
        for (const narrow of NARROWS) {
          const [first, last] = [range.min, range.max].map((v) => settle(scene, { step: i, values: { ...actValues(scene), [act]: v }, t: 0, narrow }));
          const moved = Object.keys(first.cells).some((key) => Math.abs(first.cells[key].v - last.cells[key].v) > 1e-9) || Object.keys(first.texts).some((key) => first.texts[key] !== last.texts[key]);
          expect(moved, `${step.id} ${act} ${narrow ? "narrow" : "wide"}`).toBe(true);
        }
      }
    });
  });
});

describe("The experiment under the story", () => {
  it("has four figures and a step of 0 to 6, and gives each its parts, and its length, perimeter or area", () => {
    expect([...EXPERIMENT_FIGURES]).toEqual(["koch", "snow", "sieve", "dust"]);
    expect(EXPERIMENT_MOST).toBe(6);
    const rows = (figure: (typeof EXPERIMENT_FIGURES)[number], n: number): string[] => figureRows(figure, n).map((r) => (r.digits === 0 ? String(r.value) : comma(r.value, r.digits)));
    expect(rows("koch", 3)).toEqual(["64", "2,37"]);
    expect(rows("snow", 2)).toEqual(["48", "5,33", "1,48"]);
    expect(rows("sieve", 3)).toEqual(["27", "0,42"]);
    expect(rows("dust", 3)).toEqual(["8", "0,30"]);
  });

  it("builds each figure at each step with what it should hold: the pieces of the curve, the triangles, the rows of the dust", () => {
    for (let n = 0; n <= EXPERIMENT_MOST; n += 1) {
      expect(figureAt("koch", n).lines[0]).toHaveLength(kochSegments(n) + 1);
      expect(figureAt("sieve", n).fills).toHaveLength(3 ** n);
      expect(figureAt("dust", n).lines).toHaveLength(2 ** (n + 1) - 1);
      expect(figureAt("snow", n).lines[0]).toHaveLength(3 * kochSegments(n) + 1);
      // the box and the frame of each figure do not move with the step, and the frame starts inside the box
      for (const figure of EXPERIMENT_FIGURES) {
        const [a, b] = [figureAt(figure, n), figureAt(figure, 0)];
        expect(a.bounds).toEqual(b.bounds);
        expect(a.frame[0]).toBeGreaterThan(a.bounds.x0);
        expect(a.frame[0]).toBeLessThan(a.bounds.x1);
        expect(a.frame[1]).toBeGreaterThan(a.bounds.y0);
        expect(a.frame[1]).toBeLessThan(a.bounds.y1);
      }
    }
  });
});

// --- the frame of magnification of the steps smooth and rough and the window of its enlargement are set by one act, each in its own unit, so they agree at every press ---

describe("The frame and its enlargement", () => {
  it.each([
    ["smooth", "smooth"],
    ["rough", "rough"],
  ] as const)("agree on the step %s at every press", (id, act) => {
    const step = scene.steps.findIndex((s) => s.id === id);
    for (const narrow of [false, true]) {
      const widths: number[] = [];
      for (let k = ACT_RANGE[act].min; k <= ACT_RANGE[act].max; k += ACT_RANGE[act].step) {
        const state = settle(scene, { step, values: { ...actValues(scene), [act]: k }, t: 0, narrow });
        const names = Object.keys(scene.items);
        const frame = valuesOf(state, names.find((n) => n.startsWith(`${id}_u_lens`)) as string);
        const figure = valuesOf(state, names.find((n) => n.includes("_figure_") && valuesOf(state, n).vw === 1) as string);
        const zoom = valuesOf(state, names.find((n) => n.includes("_zoom_") && valuesOf(state, n).vw > 0) as string);
        // the frame is 2 hw stage units wide and the figure is x1 - x0 units across the unit of its figure
        expect((2 * frame.hw) / (figure.x1 - figure.x0), `${id} ${k}`).toBeCloseTo(zoom.vw, 9);
        widths.push(zoom.vw);
      }
      widths.slice(1).forEach((w, k) => expect(w).toBeCloseTo(widths[k] / 2, 9));
    }
  });
});
