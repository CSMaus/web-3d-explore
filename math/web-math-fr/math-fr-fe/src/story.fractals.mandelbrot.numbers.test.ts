import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, heroesOf, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { State } from "@/scenes/stage/types";
import { ESCAPE_RADIUS, MATCHES, escapeSteps, cycleLength, stays, zeroOrbit } from "@/systems/mandelbrotStory";
import type { C } from "@/systems/complex";

/**
 * every number the steps of the page on the Mandelbrot set put on their pictures, read from the settled scene and held to the maths of the chapter
 * (`src/systems/mandelbrotStory.ts` and, for the second half, `src/systems/mandelbrotMap.ts`), and what each action of a step changes. the page is read in Russian, the
 * language its texts are written in
 */
await i18n.changeLanguage("ru");
const { LABELS, scene } = await import("@/scenes/fractals/mandelbrot");
const { ACT_RANGE, C_RANGE, pickBud } = await import("@/scenes/fractals/mandelbrotActs");
const { COLOUR_POINTS } = await import("@/scenes/fractals/mandelbrotA");
const { SAME_AS_CHAPTER_8, SET_COLS, SET_RASTER, SET_ROWS } = await import("@/scenes/fractals/mandelbrotKit");
const { BUDS, holdInDisc, holdInHeart, inDisc, inHeart } = await import("@/systems/mandelbrotStory");
const { CHAPTER_IDS } = await import("@/storylines/fractals/mandelbrot");
const { ACT_RANGE_B, AXIS_RANGE, JULIA_START, SECOND_START, heldInPlane, heldOnAxis } = await import("@/scenes/fractals/mandelbrotBActs");
const { AXIS_FROM, AXIS_LENGTH, JUNCTIONS } = await import("@/scenes/fractals/mandelbrotBKit");
const { levelAt, pictureOf, work, workAll, finished } = await import("@/scenes/fractals/mandelbrotWindow");
const { ROWS, SLIDE, pointerOf } = await import("@/scenes/fractals/mandelbrotPointer");
const { DOUBLING_C, FEIGENBAUM, GAPS, GAP_RATIOS, LIMIT_C, MINI_C, SPIRAL_C, BOUNDARY_DIMENSION, cOfR, rOfC, centreNear } = await import("@/systems/mandelbrotStory");
const { COPY_AT, COPY_STEPS, COPY_VIEWS, DEEP_STEPS, DEEP_VIEWS, DIMENSIONS, THREADS, WHOLE_VIEW, WINDOW_C, mapColumns, mostFor, timesOf, valuesAt, zoomLevels } = await import("@/systems/mandelbrotMap");

const NARROWS = [false, true];
const SHOWN = 0.5;
const BRACKETED = /^\[.+\]$/;
const FIRST = CHAPTER_IDS.slice(0, 10);
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
const comma = (value: number, digits: number): string => String(Number(value.toFixed(digits))).replace(".", ",").replace("-", "−");

const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State =>
  settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
/** the numbers a state shows, as they are written on the picture, in the order the scene names them */
const numbersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [def.format(valuesOf(state, name).value)] : []));
/** the texts of the label items a state shows */
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name]] : []));
/** the places of the dots a state shows whose name has this start */
const dotsOf = (state: State, start: string): [number, number][] =>
  Object.keys(scene.items)
    .filter((n) => n.startsWith(start) && shown(state, n))
    .map((n): [number, number] => [valuesOf(state, n).x, valuesOf(state, n).y]);
/** how many different places a list of points holds, to a thousandth of a unit */
const places = (points: [number, number][]): number => new Set(points.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`)).size;

describe("The table of numbers of the chapter", () => {
  it("the orbit of zero at c = -1 stays (0, -1, 0, -1), at c = 1 leaves (0, 1, 2, 5, 26), at c = 0,25 creeps to 0,5", () => {
    expect(zeroOrbit([-1, 0], 3).map((p) => p[0])).toEqual([0, -1, 0, -1]);
    expect(zeroOrbit([1, 0], 4).map((p) => p[0])).toEqual([0, 1, 2, 5, 26]);
    expect(zeroOrbit([0.25, 0], 4).slice(1).map((p) => comma(p[0], 2))).toEqual(["0,25", "0,31", "0,35", "0,37"]);
    expect([stays([-1, 0]), stays([1, 0]), stays([0.25, 0])]).toEqual([true, false, true]);
    expect(ESCAPE_RADIUS).toBe(2);
  });

  it("the plane of values of c is the plane of chapter 8, and the match of r with c holds", () => {
    expect(SAME_AS_CHAPTER_8).toBe(true);
    expect(MATCHES.map((m) => m.c)).toEqual([-0.75, -1.25, -1.75, -2]);
  });
});

describe("The first ten steps of the page", () => {
  it("are in the order of the chapter, and the wide and the narrow pose of each name the same items", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    for (const step of scene.steps) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("show no label that has no approved text, on either stage", () => {
    for (const id of FIRST) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
    const approved = textsOf("fractals/mandelbrot", "ru");
    expect(LABELS.length).toBeGreaterThan(0);
    expect(LABELS.filter((id) => !approved?.labels[id]?.trim())).toEqual([]);
  });

  it("stays: the numbers of the orbit at c = -1 stand on the picture, 0, -1, 0, -1, and the point -1 is painted", () => {
    for (const narrow of NARROWS) expect(numbersOf(stateOf("stays", {}, narrow)), narrow ? "narrow" : "wide").toEqual(["0", "−1", "0", "−1"]);
    expect(labelsOf(stateOf("stays"))).toContain("Остаётся");
  });

  it("leaves: both orbits are written, 0, 1, 2, 5, 26 for c = 1 and 0,25; 0,31; 0,35; 0,37 for c = 0,25, with the limit 0,5", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("leaves", {}, narrow);
      expect(numbersOf(state).sort(), narrow ? "narrow" : "wide").toEqual(["0", "0,25", "0,31", "0,35", "0,37", "0,5", "1", "2", "26", "5"].sort());
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Убегает", "Остаётся", "c = 1", "c = 0,25"]));
    }
  });

  it("colour: three points outside the set, each with its number of steps and the cell of its colour, growing as the point nears the edge", () => {
    const steps = COLOUR_POINTS.map((c) => escapeSteps(c));
    steps.forEach((n) => expect(n).not.toBeNull());
    expect(steps[1]!).toBeGreaterThan(steps[0]!);
    expect(steps[2]!).toBeGreaterThan(steps[1]!);
    for (const narrow of NARROWS) {
      const numbers = numbersOf(stateOf("colour", {}, narrow));
      // each number stands once, at its point, over the cell of the colour that number gives
      expect(numbers, narrow ? "narrow" : "wide").toEqual(steps.map(String));
    }
  });

  it("scan: the button paints the plane row by row, the counter of points follows the rows, and the heavy picture is worked out once", () => {
    for (const narrow of NARROWS) {
      const layer = Object.keys(scene.items).find((n) => n === "mandelbrot_set") as string;
      const before = stateOf("scan", { scan: 0 }, narrow);
      const after = stateOf("scan", { scan: 1 }, narrow);
      expect(valuesOf(before, layer).reveal).toBe(0);
      expect(valuesOf(after, layer).reveal).toBe(SET_ROWS);
      expect(numbersOf(before)).toEqual(["0"]);
      expect(numbersOf(after)).toEqual([String(SET_ROWS * SET_COLS)]);
    }
    expect(ACT_RANGE.scan).toEqual({ min: 0, max: 1, step: 1, start: 0 });
    expect(SET_RASTER.stats().computed).toBeLessThanOrEqual(1);
  });

  it("set: the whole set is painted, it is named, and on a phone its plane takes the whole width", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("set", {}, narrow);
      expect(valuesOf(state, "mandelbrot_set").reveal).toBe(SET_ROWS);
      expect(labelsOf(state)).toContain("Множество Мандельброта");
    }
    const state = stateOf("set", {}, true);
    const axes = Object.keys(scene.items).filter((n) => n.startsWith("g_axes_") && shown(state, n));
    const width = Math.max(...axes.map((n) => valuesOf(state, n).x1 - valuesOf(state, n).x0));
    expect(width).toBeGreaterThan(80);
  });

  it("heart: for every c dragged inside it the orbit comes to one point, and a point dragged out is held inside", () => {
    const [re, im] = [ACT_RANGE.heartRe, ACT_RANGE.heartIm];
    const spots: C[] = [[re.start, im.start], [0, 0], [-0.5, 0.3], [0.2, -0.4], [-0.7, -0.1], [0.24, 0.02], [-0.1, 0.6]];
    for (const raw of spots) {
      const c = holdInHeart(raw);
      expect(inHeart(c)).toBe(true);
      for (const narrow of NARROWS) {
        const state = stateOf("heart", { heartRe: c[0], heartIm: c[1] }, narrow);
        const cycle = dotsOf(state, "heart_d_two_");
        expect(cycle.length, `${c}`).toBeGreaterThan(0);
        expect(places(cycle), `${c} ${narrow ? "narrow" : "wide"}`).toBe(1);
      }
    }
    for (const out of [[0.9, 0.9], [-2, 0], [0, -1.2]] as C[]) expect(inHeart(holdInHeart(out))).toBe(true);
    expect(labelsOf(stateOf("heart"))).toContain("Приходит к 1 точке");
  });

  it("disc: for every c dragged inside the circle the two points of the cycle stand on the picture, and its centre and radius are written", () => {
    const [re, im] = [ACT_RANGE.discRe, ACT_RANGE.discIm];
    const spots: C[] = [[re.start, im.start], [-1, 0], [-0.85, 0.1], [-1.2, -0.1], [-1.1, 0.15]];
    for (const raw of spots) {
      const c = holdInDisc(raw);
      expect(inDisc(c)).toBe(true);
      for (const narrow of NARROWS) {
        const state = stateOf("disc", { discRe: c[0], discIm: c[1] }, narrow);
        expect(places(dotsOf(state, "disc_d_two_")), `${c}`).toBe(2);
      }
    }
    for (const narrow of NARROWS) expect(numbersOf(stateOf("disc", {}, narrow)), narrow ? "narrow" : "wide").toContain("0,25");
    expect(labelsOf(stateOf("disc"))).toContain("Цикл из 2");
  });

  it("buds: each bud has its number, a press chooses it, and the orbit draws a polygon with as many corners", () => {
    BUDS.forEach((bud, i) => {
      for (const narrow of NARROWS) {
        const state = stateOf("buds", { bud: i }, narrow);
        expect(places(dotsOf(state, "buds_d_two_")), `${i} ${narrow ? "narrow" : "wide"}`).toBe(bud.period);
        // the number of the cycle that the counter reads is the number of the bud
        expect(numbersOf(state).filter((n) => n === String(bud.period)).length).toBeGreaterThan(1);
      }
    });
    expect(BUDS.map((b) => b.period)).toEqual([3, 3, 4, 5]);
    expect(ACT_RANGE.bud.max).toBe(BUDS.length - 1);
  });

  it("buds: a finger lands on a bud that is smaller than it is, and on nothing where there is no bud", () => {
    // the plane of a phone is about 54 units across for 3 of numbers, and a unit of stage is about 3 pixels: a bud of 5 is a few pixels wide
    const pixelsPerUnit = 60;
    BUDS.forEach((bud, i) => {
      expect(pickBud(bud.centre, pixelsPerUnit)).toBe(i);
      // 20 pixels from the middle, beyond the bud itself and within the finger
      expect(pickBud([bud.centre[0] + 20 / pixelsPerUnit, bud.centre[1]], pixelsPerUnit)).not.toBe(-1);
    });
    expect(pickBud([-1.5, 0], pixelsPerUnit)).toBe(-1);
    expect(pickBud([0, 0], pixelsPerUnit)).toBe(-1);
    expect(C_RANGE.xMax).toBe(1);
  });

  it("spokes: the switch of the bud counts as many spokes as its number, 3, 4 and 5", () => {
    for (const q of [3, 4, 5]) {
      for (const narrow of NARROWS) {
        const state = stateOf("spokes", { spokes: q }, narrow);
        const numbers = Object.keys(scene.items).filter((n) => n.startsWith("spokes_n_") && shown(state, n) && valuesOf(state, n).value <= 5);
        // the spoke numbers 1..q, and the number of the chosen bud beside its name
        expect(numbers.map((n) => valuesOf(state, n).value).sort(), `${q}`).toEqual([...Array.from({ length: q }, (_, k) => k + 1), q].sort());
      }
    }
    expect(cycleLength([-1, 0])).toBe(2);
  });
});

// --- the second half: steps 11 to 21 ---

const SECOND = CHAPTER_IDS.slice(10);
const flat = (tex: string): string => tex.replace(/[{}\s]/g, "");
const formulasOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(state, name) ? [flat(state.texts[name])] : []));
const namesOf = (state: State, part: string): string[] => Object.keys(scene.items).filter((n) => n.includes(part) && shown(state, n));
const oneOf = (state: State, part: string): string => {
  const names = namesOf(state, part);
  expect(names, `${part}: ${names.join(" ")}`).toHaveLength(1);
  return names[0];
};
const heroes = (id: (typeof CHAPTER_IDS)[number]): string[] => heroesOf(scene.steps[INDEX[id]]);
/** the stage x of a number c on a drawn plane or strip, from its axes */
const xOn = (state: State, axes: string, from: number, length: number, c: number): number => {
  const b = valuesOf(state, axes);
  return b.x0 + ((c - from) / length) * (b.x1 - b.x0);
};
/** the stage y of a number on a drawn plane, from its axes */
const yOn = (state: State, axes: string, from: number, length: number, v: number): number => {
  const b = valuesOf(state, axes);
  return b.y0 + ((v - from) / length) * (b.y1 - b.y0);
};
/** the numbers a state shows that are this value: their places */
const placesOf = (state: State, value: number): { x: number; y: number }[] =>
  Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) && Math.abs(valuesOf(state, name).value - value) < 1e-6 ? [{ x: valuesOf(state, name).x, y: valuesOf(state, name).y }] : []));

describe("The table of numbers of the second half", () => {
  it("the doublings on the axis stand at -0,75, -1,25 and -1,368, they end at -1,401, and the stretches between are 0,5 and 0,118 with the ratio 4,2", () => {
    expect(DOUBLING_C.slice(0, 3).map((c) => comma(c, 3))).toEqual(["−0,75", "−1,25", "−1,368"]);
    expect(comma(LIMIT_C, 3)).toBe("−1,401");
    expect(comma(GAPS[0], 1)).toBe("0,5");
    expect(comma(GAPS[1], 3)).toBe("0,118");
    expect(comma(GAP_RATIOS[0], 1)).toBe("4,2");
    // the ratios come to the number of Feigenbaum, 4,669, from below, each nearer than the one before
    expect(GAP_RATIOS[GAP_RATIOS.length - 1]).toBeGreaterThan(GAP_RATIOS[0]);
    expect(Math.abs(GAP_RATIOS[GAP_RATIOS.length - 1] - FEIGENBAUM)).toBeLessThan(Math.abs(GAP_RATIOS[0] - FEIGENBAUM));
    expect(Math.abs(GAP_RATIOS[GAP_RATIOS.length - 1] - FEIGENBAUM)).toBeLessThan(0.15);
  });

  it("the setting r of the pond matches the number c: r = 3 and c = -0,75, r = 3,449 and -1,25, r = 3,83 and -1,75, r = 4 and -2", () => {
    for (const m of MATCHES) expect(cOfR(m.r), `${m.r}`).toBeCloseTo(m.c, 2);
    expect(rOfC(-0.75)).toBeCloseTo(3, 9);
    expect(rOfC(-2)).toBeCloseTo(4, 9);
  });

  it("the step of the pond becomes the step z squared plus c with the change of letters: the orbit of the pond at r is the orbit of zero at c, turned over and scaled by r", () => {
    for (const r of [2.9, 3.2, 3.5]) {
      const pond: number[] = [];
      let x = 0.3;
      for (let i = 0; i < 4000; i += 1) x = r * x * (1 - x);
      for (let i = 0; i < 4; i += 1) {
        pond.push(x);
        x = r * x * (1 - x);
      }
      // the cycle of the pond has as many different values as the cycle of the orbit of zero, and each is one of them turned over and scaled
      const turned = pond.map((v) => r * (0.5 - v)).sort((a, b) => a - b);
      const values = valuesAt(cOfR(r)).sort((a, b) => a - b);
      expect(values, `${r}`).toHaveLength(new Set(turned.map((v) => v.toFixed(2))).size);
      values.forEach((v, k) => expect(v, `${r}`).toBeCloseTo(turned.find((t) => Math.abs(t - v) < 0.01) ?? NaN, 3 + 0 * k));
    }
  });

  it("the small copy on the axis is about c = -1,75, the spirals are near -0,75 + 0,1i, the boundary has dimension 2, the centres of the three small copies are centres of parts of 3, 4 and 4", () => {
    expect(MINI_C).toEqual([-1.75, 0]);
    expect(SPIRAL_C).toEqual([-0.75, 0.1]);
    expect(BOUNDARY_DIMENSION).toBe(2);
    expect(cycleLength(THREADS[0].copy)).toBe(3);
    expect(cycleLength(THREADS[1].copy)).toBe(4);
    expect(cycleLength(THREADS[2].copy)).toBe(4);
    expect(centreNear([-1.75, 0], 3)[0]).toBeCloseTo(THREADS[0].copy[0], 9);
    expect(THREADS[2].copy[1]).toBeCloseTo(-THREADS[1].copy[1], 9);
  });

  it("the map holds 1, 2, 4 and 8 values at the places the chapter names, and the line divides exactly at each doubling", () => {
    expect([-0.5, -1, -1.3, -1.38].map((c) => valuesAt(c).length)).toEqual([1, 2, 4, 8]);
    DOUBLING_C.slice(0, 3).forEach((c, k) => {
      expect(valuesAt(c - 0.01).length, `${c}`).toBe(2 * 2 ** k);
      expect(valuesAt(c + 0.01).length, `${c}`).toBe(2 ** k);
    });
    // the same function that draws the map of the pond draws this one: a column holds the values of one c, and a column that has left holds none
    const columns = mapColumns(0.35, -2.1, 5);
    expect(columns).toHaveLength(5);
    expect(columns[0].values).toHaveLength(0);
    expect(columns[4].values).toHaveLength(0);
  });

  it("the window of 3 on the axis holds three values, between the two edges of the stripe", () => {
    expect(WINDOW_C[0]).toBeLessThan(cOfR(3.8568));
    expect(WINDOW_C[1]).toBeGreaterThan(cOfR(1 + Math.sqrt(8)));
    expect(valuesAt(-1.755)).toHaveLength(3);
    expect(valuesAt(-1.72).length).toBeGreaterThan(3);
  });

  it("the dimensions of the axis: the circle 1, the Koch curve 1,26, the cluster about 1,7, the boundary of the set 2", async () => {
    expect(comma(DIMENSIONS.koch, 2)).toBe("1,26");
    expect([DIMENSIONS.circle, DIMENSIONS.cluster, DIMENSIONS.boundary]).toEqual([1, 1.7, 2]);
    // the cluster of the chapter on growth, 2000 particles, has the dimension the axis names
    const { MAIN } = await import("@/scenes/fractals/dlaKit");
    const { COUNTS, dimensionOf } = await import("@/systems/aggregate");
    expect(Math.abs((dimensionOf(MAIN(), COUNTS.thousand) ?? 0) - DIMENSIONS.cluster)).toBeLessThan(0.15);
  });
});

describe("The windows of the enlargements", () => {
  it("each window lies in the one before it, the point of the enlargement is in every one, and the copy fills the last of the first", () => {
    for (const views of [COPY_VIEWS, DEEP_VIEWS]) {
      views.slice(1).forEach((v, k) => {
        const before = views[k];
        expect(v.x - v.w / 2).toBeGreaterThanOrEqual(before.x - before.w / 2 - 1e-12);
        expect(v.x + v.w / 2).toBeLessThanOrEqual(before.x + before.w / 2 + 1e-12);
        expect(v.w).toBeLessThan(before.w);
      });
    }
    expect(COPY_VIEWS).toHaveLength(COPY_STEPS + 1);
    expect(DEEP_VIEWS).toHaveLength(DEEP_STEPS + 1);
    for (const v of COPY_VIEWS) expect(Math.abs(COPY_AT[0] - v.x)).toBeLessThan(v.w / 2);
    for (const v of DEEP_VIEWS) {
      expect(Math.abs(SPIRAL_C[0] - v.x)).toBeLessThan(v.w / 2);
      expect(Math.abs(SPIRAL_C[1] - v.y)).toBeLessThan(v.w / 2);
    }
    // the body of the small copy, from its circle at -1,786 to its cusp at -1,75, lies in the last window
    const last = COPY_VIEWS[COPY_STEPS];
    expect(last.x - last.w / 2).toBeLessThan(-1.7857);
    expect(last.x + last.w / 2).toBeGreaterThan(-1.75);
    expect(WHOLE_VIEW).toEqual({ x: -0.5, y: 0, w: 3 });
  });

  it("eight halvings of the window are well within the plain numbers of the machine: the smallest step between two points of the last picture is far above their last digit", () => {
    const last = DEEP_VIEWS[DEEP_STEPS];
    expect(timesOf(last)).toBeCloseTo(256, 6);
    expect(last.w / 240 / Math.abs(SPIRAL_C[0])).toBeGreaterThan(1e-8);
    expect(mostFor(last.w)).toBeGreaterThan(mostFor(WHOLE_VIEW.w));
    expect(zoomLevels(WHOLE_VIEW, [0, 0], 0.75, 2).map((v) => v.w)).toEqual([3, 1.5, 0.75]);
  });

  it("a window is worked out in slices that leave the page its turn, and its picture holds both the points that stay and those that leave", () => {
    const level = { ...DEEP_VIEWS[DEEP_STEPS], rows: 24, most: mostFor(DEEP_VIEWS[DEEP_STEPS].w) };
    const picture = pictureOf(level, 24);
    // a clock that moves a tenth of a millisecond at every look: a slice of a millisecond is ten looks, so ten rows
    let now = 0;
    work(picture, 1, () => (now += 0.1));
    expect(picture.done).toBeGreaterThan(0);
    expect(picture.done).toBeLessThan(level.rows);
    expect(finished(picture)).toBe(false);
    workAll(picture);
    expect(finished(picture)).toBe(true);
    expect(picture.shade.some((s) => s >= 0)).toBe(true);
    // the spirals have detail at every size: the points take many different shades
    expect(new Set(picture.shade).size).toBeGreaterThan(10);
    // the same window is the same picture, counted once
    expect(pictureOf(level, 24)).toBe(picture);
  });

  it("a frame of an enlargement that is on its way from one level to the next is no level, so nothing is counted for it and the picture of the last level is stretched", () => {
    const levels = COPY_VIEWS.map((v) => ({ ...v, rows: 240, most: mostFor(v.w) }));
    const mid = { vx: (COPY_VIEWS[1].x + COPY_VIEWS[2].x) / 2, vy: 0, vw: (COPY_VIEWS[1].w + COPY_VIEWS[2].w) / 2 };
    expect(levelAt(levels, mid)).toBe(-1);
    expect(levelAt(levels, { vx: COPY_VIEWS[3].x, vy: COPY_VIEWS[3].y, vw: COPY_VIEWS[3].w })).toBe(3);
  });
});

describe("The second half of the page", () => {
  it("has the steps of the chapter in its order, the starting values of its acts, and the same items on a wide and on a narrow stage", () => {
    expect(SECOND).toEqual(["axis", "doubling", "ratio", "pond", "window", "copy", "deep", "julia", "whole", "dim", "next"]);
    for (const [name, start] of Object.entries(SECOND_START)) expect(scene.acts[name]?.start, name).toBe(start);
    for (const step of scene.steps.slice(10)) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("axis: the thick line runs from -2 to 0,25 and the marks stand at the joins of the parts, -0,75 and -1,25, on both stages", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("axis", {}, narrow);
      const [axes, , line] = heroes("axis");
      const spec = C_RANGE;
      const length = spec.xMax - spec.xMin;
      const where = narrow ? "narrow" : "wide";
      const l = valuesOf(state, line);
      expect(l.x0, where).toBeCloseTo(xOn(state, axes, spec.xMin, length, AXIS_RANGE.min), 6);
      expect(l.x1, where).toBeCloseTo(xOn(state, axes, spec.xMin, length, AXIS_RANGE.max), 6);
      for (const c of [DOUBLING_C[0], DOUBLING_C[1]]) {
        const found = placesOf(state, c);
        expect(found, `${c} ${where}`).toHaveLength(1);
        expect(found[0].x, `${c} ${where}`).toBeCloseTo(xOn(state, axes, spec.xMin, length, c), 6);
        // the join is on the circle of the circle on the left and on the end of the heart
      }
      expect(numbersOf(state)).toEqual(expect.arrayContaining(["−0,75", "−1,25"]));
    }
    expect(inDisc([-1.24, 0])).toBe(true);
    expect(inDisc([-1.26, 0])).toBe(false);
    expect(inHeart([-0.74, 0])).toBe(true);
    expect(inHeart([-0.76, 0])).toBe(false);
  });

  it("doubling: the point goes along the axis, its column stands under it with 1, 2, 4 and 8 values, and the lines at the joins run through the set and the map", () => {
    for (const narrow of NARROWS) {
      const base = stateOf("doubling", {}, narrow);
      const [setAxes, dot, mapAxes] = heroes("doubling");
      const [setBox, mapBox] = [valuesOf(base, setAxes), valuesOf(base, mapAxes)];
      const where = narrow ? "narrow" : "wide";
      for (const [c, count] of [[-0.5, 1], [-1, 2], [-1.3, 4], [-1.38, 8]] as [number, number][]) {
        const state = stateOf("doubling", { doubling: c }, narrow);
        const column = oneOf(state, "doubling_u_column");
        const x = xOn(state, setAxes, AXIS_FROM, AXIS_LENGTH, c);
        expect(valuesOf(state, column).x, `${c} ${where}`).toBeCloseTo(x, 6);
        expect(valuesAt(valuesOf(state, column).c), `${c} ${where}`).toHaveLength(count);
        expect(valuesOf(state, dot).x, `${c} ${where}`).toBeCloseTo(x, 6);
        expect(valuesOf(state, dot).y, `${c} ${where}`).toBeCloseTo(setBox.y0, 6);
      }
      // a point that is dragged beyond the ends of the set is held to them
      expect(heldOnAxis(5)).toBe(AXIS_RANGE.max);
      expect(heldOnAxis(-5)).toBe(AXIS_RANGE.min);
      JUNCTIONS.forEach(({ c }, k) => {
        const line = valuesOf(base, `stack_line_${k}`);
        expect(line.x0, `${c} ${where}`).toBeCloseTo(xOn(base, setAxes, AXIS_FROM, AXIS_LENGTH, c), 6);
        expect(line.x1, `${c} ${where}`).toBeCloseTo(line.x0, 9);
        // from the foot of the map to the top of the set, a clear space under its number: it crosses both
        expect(line.y0, `${c} ${where}`).toBeCloseTo(mapBox.y0, 6);
        expect(line.y1, `${c} ${where}`).toBeGreaterThanOrEqual(setBox.y1 - 1e-9);
        expect(line.y0, `${c} ${where}`).toBeLessThan(setBox.y0);
      });
    }
  });

  it("doubling: the map holds the same columns whichever stage draws it, and the numbers of the joins are written with the digits of the table", () => {
    for (const narrow of NARROWS) expect(numbersOf(stateOf("doubling", {}, narrow))).toEqual(expect.arrayContaining(["−0,75", "−1,25", "−1,368"]));
    expect(ACT_RANGE_B.doubling.start).toBe(-1);
  });

  it("ratio: the two stretches are drawn to scale, 0,5 and 0,118, their numbers and the calculation of 4,2 stand beside them, and the next number is named", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("ratio", {}, narrow);
      const [setAxes] = heroes("ratio");
      const at = (c: number) => xOn(state, setAxes, AXIS_FROM, AXIS_LENGTH, c);
      // the three upright marks of the stretches: the ends of the long one, and the short one between -1,368 and -1,25
      const upright = Object.keys(scene.items)
        .filter((n) => /_s_(two|sky)2_/.test(n) && shown(state, n) && Math.abs(valuesOf(state, n).x0 - valuesOf(state, n).x1) < 1e-9)
        .map((n) => valuesOf(state, n).x0)
        .sort((a, b) => a - b);
      expect(upright).toHaveLength(4);
      const [first, second, third, fourth] = upright;
      expect(first).toBeCloseTo(at(DOUBLING_C[2]), 6);
      expect(second).toBeCloseTo(at(DOUBLING_C[1]), 6);
      expect(third).toBeCloseTo(second, 6);
      expect(fourth).toBeCloseTo(at(DOUBLING_C[0]), 6);
      // the long stretch over the short one is the ratio of the table, to the width of the line
      expect((fourth - third) / (second - first)).toBeCloseTo(GAP_RATIOS[0], 1);
      expect(numbersOf(state)).toEqual(expect.arrayContaining(["0,5", "0,118"]));
      // the calculation, the two numbers of the stretches and the ratio they give, in the colours of their brackets
      expect(formulasOf(state)).toHaveLength(1);
      expect(formulasOf(state)[0]).toMatch(/0,5.*0,118.*\\approx.*4,2/);
      expect(labelsOf(state)).toContain("Дальше: 4,669");
    }
  });

  it("pond: three pairs are joined by lines, r = 3 to c = -0,75, r = 3,449 to -1,25 and r = 4 to -2, and the two maps are the same map", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("pond", {}, narrow);
      const lines = Object.keys(scene.items).filter((n) => /_s_two1\.5_/.test(n) && shown(state, n));
      expect(lines, narrow ? "narrow" : "wide").toHaveLength(3);
      const pairs: [number, number][] = [[MATCHES[0].r, MATCHES[0].c], [MATCHES[1].r, MATCHES[1].c], [MATCHES[3].r, MATCHES[3].c]];
      pairs.forEach(([r, c], k) => {
        const [top, bottom] = [placesOf(state, r), placesOf(state, c)];
        expect(top, `${r}`).toHaveLength(1);
        expect(bottom, `${c}`).toHaveLength(1);
        const line = valuesOf(state, lines[k]);
        // the line starts under the number r and ends over the number c, and the number r is above the number c
        expect(line.x0).toBeCloseTo(top[0].x, 6);
        expect(line.x1).toBeCloseTo(bottom[0].x, 6);
        expect(line.y0).toBeLessThan(top[0].y);
        expect(line.y1).toBeGreaterThan(bottom[0].y);
        expect(top[0].y).toBeGreaterThan(bottom[0].y);
      });
      expect(numbersOf(state)).toEqual(expect.arrayContaining(["3", "3,449", "4", "−0,75", "−1,25", "−2"]));
      expect(formulasOf(state)).toEqual(["c=r/2-r^2/4"]);
    }
  });

  it("window: the stripe on the map and the frame on the set stand on one upright, over the window of 3, and the number of the window is written", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("window", {}, narrow);
      const stripe = valuesOf(state, oneOf(state, "_u_window_band"));
      const frames = Object.keys(scene.items).filter((n) => /_f_two1\.5_/.test(n) && shown(state, n));
      expect(frames).toHaveLength(1);
      const frame = valuesOf(state, frames[0]);
      expect(frame.x0).toBeCloseTo(stripe.x0, 6);
      expect(frame.x1).toBeCloseTo(stripe.x1, 6);
      const [setAxes] = heroes("window");
      expect(stripe.x0).toBeCloseTo(xOn(state, setAxes, AXIS_FROM, AXIS_LENGTH, WINDOW_C[0]), 6);
      expect(stripe.x1).toBeCloseTo(xOn(state, setAxes, AXIS_FROM, AXIS_LENGTH, WINDOW_C[1]), 6);
      expect(numbersOf(state)).toContain("−1,75");
    }
  });

  it("copy: each press of the button enlarges the window one step more toward the small copy, and the frame on the whole set and the counter follow it", () => {
    for (const narrow of NARROWS) {
      const [pane, axes] = heroes("copy");
      for (let k = 0; k <= COPY_STEPS; k += 1) {
        const state = stateOf("copy", { copy: k }, narrow);
        const view = valuesOf(state, pane);
        const where = `${k} ${narrow ? "narrow" : "wide"}`;
        expect([view.vx, view.vy, view.vw].map((v) => Number(v.toPrecision(9))), where).toEqual([COPY_VIEWS[k].x, COPY_VIEWS[k].y, COPY_VIEWS[k].w].map((v) => Number(v.toPrecision(9))));
        // the frame over the whole set is as wide, over the set, as the window is
        const [plane, frame] = [valuesOf(state, axes), valuesOf(state, oneOf(state, "_u_lens_two"))];
        expect((2 * frame.hw) / (plane.x1 - plane.x0), where).toBeCloseTo(COPY_VIEWS[k].w / WHOLE_VIEW.w, 6);
        expect(formulasOf(state), where).toEqual([`\\times${Math.round(timesOf(COPY_VIEWS[k]))}`]);
        // the window and the whole set stand in one size
        expect(view.x1 - view.x0, where).toBeCloseTo(plane.x1 - plane.x0, 6);
        expect(view.y1 - view.y0, where).toBeCloseTo(plane.y1 - plane.y0, 6);
      }
    }
    expect(ACT_RANGE_B.copy.max).toBe(COPY_STEPS);
  });

  it("deep: eight presses enlarge the window 256 times toward the gap between the heart and the circle, and the counter says so", () => {
    for (const narrow of NARROWS) {
      const [pane] = heroes("deep");
      for (let k = 0; k <= DEEP_STEPS; k += 1) {
        const state = stateOf("deep", { deep: k }, narrow);
        const view = valuesOf(state, pane);
        expect(view.vw, `${k}`).toBeCloseTo(WHOLE_VIEW.w / 2 ** k, 9);
        expect(formulasOf(state), `${k}`).toEqual([`\\times${2 ** k}`]);
      }
    }
    expect(ACT_RANGE_B.deep.max).toBe(8);
  });

  it("julia: the figure follows the point c, and the word is 'one piece' where the orbit of zero stays and 'dust' where it leaves, changing at the edge of the set", () => {
    for (const narrow of NARROWS) {
      const [axes, dot, figure] = heroes("julia");
      const cases: [[number, number], string][] = [
        [JULIA_START, "Один кусок"],
        [[-0.123, 0.745], "Один кусок"],
        [[0.24, 0], "Один кусок"],
        [[0.26, 0], "Пыль"],
        [[0.5, 0.8], "Пыль"],
        [[-1.8, 0.4], "Пыль"],
      ];
      for (const [c, word] of cases) {
        const state = stateOf("julia", { juliaRe: c[0], juliaIm: c[1] }, narrow);
        expect(numbersOf(state), `${c}`).toContain(word);
        expect(numbersOf(state).filter((n) => n === "Один кусок" || n === "Пыль"), `${c}`).toHaveLength(1);
        const [x, y] = [valuesOf(state, dot).x, valuesOf(state, dot).y];
        expect(xOn(state, axes, C_RANGE.xMin, C_RANGE.xMax - C_RANGE.xMin, c[0]), `${c}`).toBeCloseTo(x, 6);
        expect(yOn(state, axes, C_RANGE.yMin, C_RANGE.yMax - C_RANGE.yMin, c[1]), `${c}`).toBeCloseTo(y, 6);
        expect(valuesOf(state, figure).cre, `${c}`).toBeCloseTo(c[0], 6);
        expect(valuesOf(state, figure).cim, `${c}`).toBeCloseTo(c[1], 6);
      }
    }
    expect(heldInPlane([5, 5])).toEqual([C_RANGE.xMax, C_RANGE.yMax]);
    expect(heldInPlane([-5, -5])).toEqual([C_RANGE.xMin, C_RANGE.yMin]);
  });

  it("whole: three small copies stand in frames, each with a thread of its own to the body, and the copies are the centres of small copies of the set", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("whole", {}, narrow);
      const [axes] = heroes("whole");
      const frames = Object.keys(scene.items).filter((n) => /_f_two1\.5_/.test(n) && shown(state, n));
      expect(frames).toHaveLength(3);
      THREADS.forEach((t, k) => {
        const f = valuesOf(state, frames[k]);
        expect((f.x0 + f.x1) / 2).toBeCloseTo(xOn(state, axes, C_RANGE.xMin, C_RANGE.xMax - C_RANGE.xMin, t.copy[0]), 6);
        expect((f.y0 + f.y1) / 2).toBeCloseTo(yOn(state, axes, C_RANGE.yMin, C_RANGE.yMax - C_RANGE.yMin, t.copy[1]), 6);
        expect(namesOf(state, `_u_thread_${t.name}`)).toHaveLength(1);
        // a thread starts at its copy and ends at the body
        expect(t.path[0]).toEqual(t.copy);
      });
    }
    expect(THREADS[0].path[THREADS[0].path.length - 1]).toEqual([-1.25, 0]);
    expect(THREADS[1].path[THREADS[1].path.length - 1]).toEqual(BUDS[0].centre);
    expect(THREADS[2].path[THREADS[2].path.length - 1]).toEqual(BUDS[1].centre);
  });

  it("dim: the axis of dimension has the circle at 1, the Koch curve at 1,26, the cluster at 1,7 and the boundary of the set at 2, and the figures stand over their marks", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("dim", {}, narrow);
      expect(numbersOf(state)).toEqual(expect.arrayContaining(["1", "1,26", "1,7", "2"]));
      expect(labelsOf(state).map((t) => t.replace(/\n/g, " "))).toEqual(expect.arrayContaining(["Размерность", "Множество Мандельброта"]));
      expect(heroes("dim")).toHaveLength(4);
      // the mark 2 is the last on the axis and the boundary of the set the last of the figures
      const ticks = [1, DIMENSIONS.koch, 1.7, 2].map((v) => placesOf(state, v)[0]?.x ?? NaN);
      expect(ticks.every((t) => Number.isFinite(t))).toBe(true);
      expect([...ticks].sort((a, b) => a - b)).toEqual(ticks);
    }
  });

  it("next: the formula is the main item, over the set, and the axes of a space stand empty beside them with a question mark", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("next", {}, narrow);
      expect(formulasOf(state)).toEqual(["z^2+c"]);
      expect(namesOf(state, "_u_space_axes")).toHaveLength(1);
      expect(labelsOf(state)).toContain("?");
      const [formula] = heroes("next");
      expect(formula).toMatch(/formula/);
    }
  });
});

describe("The pointer of the page", () => {
  /** a picture the page would give the pointer: stage points as they are, the values of an item from a settled state of the step */
  const pictureOf2 = (id: (typeof CHAPTER_IDS)[number], narrow: boolean) => {
    const state = stateOf(id, {}, narrow);
    return { state, picture: { pointOf: (x: number, y: number) => ({ x, y, narrow }), layerValues: (name: string) => valuesOf(state, name) } };
  };
  const drag = (id: (typeof CHAPTER_IDS)[number], narrow: boolean, from: [number, number], to: [number, number]) => {
    const { picture } = pictureOf2(id, narrow);
    const pointer = pointerOf(scene, picture);
    let values = actValues(scene);
    const at = () => ({ step: { id }, values, change: (next: Record<string, number>) => (values = next) });
    pointer.onDrag(from[0], from[1], at());
    pointer.onDrag(to[0], to[1], at());
    pointer.onRelease();
    return values;
  };
  const stageOf = (id: (typeof CHAPTER_IDS)[number], narrow: boolean, c: C): [number, number] => {
    const { state } = pictureOf2(id, narrow);
    const axes = valuesOf(state, heroes(id)[0]);
    return [axes.x0 + ((c[0] - C_RANGE.xMin) / (C_RANGE.xMax - C_RANGE.xMin)) * (axes.x1 - axes.x0), axes.y0 + ((c[1] - C_RANGE.yMin) / (C_RANGE.yMax - C_RANGE.yMin)) * (axes.y1 - axes.y0)];
  };

  it("the point of heart and of disc is taken near it, not on it, and is held inside its part wherever the pointer goes", () => {
    for (const narrow of NARROWS) {
      for (const [id, across, up, inside] of [["heart", "heartRe", "heartIm", inHeart], ["disc", "discRe", "discIm", inDisc]] as const) {
        const start: C = [ACT_RANGE[across].start, ACT_RANGE[up].start];
        const from = stageOf(id, narrow, start);
        // a press a little off the point, within a finger, then a drag far out of the part
        const out = drag(id, narrow, [from[0] + 1, from[1] + 1], stageOf(id, narrow, [0.9, 0.9]));
        expect(inside([out[across], out[up]]), `${id} ${narrow ? "narrow" : "wide"}`).toBe(true);
        // a press far from the point takes nothing
        const still = drag(id, narrow, [from[0] + 40, from[1] + 40], stageOf(id, narrow, [-0.5, 0]));
        expect([still[across], still[up]]).toEqual(start);
      }
    }
    expect(ROWS.map((r) => r.step)).toEqual(["heart", "disc", "julia"]);
  });

  it("the point of step julia goes anywhere on the plane, and the point of step doubling goes along the axis only", () => {
    for (const narrow of NARROWS) {
      const start: C = JULIA_START;
      const from = stageOf("julia", narrow, start);
      const to: C = [0.7, -0.9];
      // the point is taken a little off its middle and keeps that distance from the pointer, so the answer is the pointer's place less that distance
      const off = 1;
      const unit = stageOf("julia", narrow, [1, 0])[0] - stageOf("julia", narrow, [0, 0])[0];
      const moved = drag("julia", narrow, [from[0] + off, from[1]], stageOf("julia", narrow, to));
      expect(moved.juliaRe).toBeCloseTo(to[0] - off / unit, 2);
      expect(moved.juliaIm).toBeCloseTo(to[1], 2);
      const exact = drag("julia", narrow, from, stageOf("julia", narrow, to));
      expect(exact.juliaRe).toBeCloseTo(to[0], 2);
      expect(exact.juliaIm).toBeCloseTo(to[1], 2);
      const { state } = pictureOf2("doubling", narrow);
      const [setAxes, dot] = heroes("doubling");
      const [box, p] = [valuesOf(state, setAxes), valuesOf(state, dot)];
      const target = box.x0 + ((-1.6 - AXIS_FROM) / AXIS_LENGTH) * (box.x1 - box.x0);
      const slid = drag("doubling", narrow, [p.x, p.y], [target, p.y + 30]);
      expect(slid[SLIDE.act]).toBeCloseTo(-1.6, 2);
      // the other acts stay where they were
      expect(slid.copy).toBe(ACT_RANGE_B.copy.start);
    }
  });

  it("a press on a bud chooses it, even where the bud is smaller than a finger, and a press on nothing does not", () => {
    for (const narrow of NARROWS) {
      BUDS.forEach((bud, i) => {
        const stage = stageOf("buds", narrow, bud.centre);
        const chosen = drag("buds", narrow, stage, stage);
        expect(chosen.bud, `${i} ${narrow ? "narrow" : "wide"}`).toBe(i);
      });
      const nowhere = stageOf("buds", narrow, [0, 0]);
      expect(drag("buds", narrow, nowhere, nowhere).bud).toBe(ACT_RANGE.bud.start);
    }
  });
});
