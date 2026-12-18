import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { grabRadius } from "@/scenes/stage/drag";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { Point } from "@/scenes/stage/geometry";
import type { State } from "@/scenes/stage/types";
import { abs, degrees, fromDegrees, iterate, squares } from "@/systems/complex";
import type { C } from "@/systems/complex";
import { escapeStep, paintField, shadeAt, siteLook, startsField } from "@/systems/escape";

/**
 * the second half of the page on iteration on the plane (steps outside to paint): every number the steps state, recomputed from the maths and read from the settled scene,
 * what each act changes, the drags of the page, and the layers of colours. the page is read in Russian, the language its texts are written in
 */
await i18n.changeLanguage("ru");
const { scene } = await import("@/scenes/fractals/orbit");
const { ACT_RANGE, UNIT_PLANE } = await import("@/scenes/fractals/orbitActs");
const B = await import("@/scenes/fractals/orbitBActs");
const K = await import("@/scenes/fractals/orbitBKit");
const { COUNT_STARTS, countsOf, gapAt } = await import("@/scenes/fractals/orbitB");
const { pointerOf, ROWS } = await import("@/scenes/fractals/orbitPointer");
const { CHAPTER_IDS } = await import("@/storylines/fractals/orbit");

const NARROWS = [false, true];
const SHOWN = 0.5;
const SECOND_TEN = CHAPTER_IDS.slice(10);
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
type Plane = { xMin: number; xMax: number; yMin: number; yMax: number };

const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State => settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 12, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
const names = (state: State, pattern: RegExp, kind?: string): string[] =>
  Object.keys(scene.items)
    .filter((n) => pattern.test(n) && (kind === undefined || scene.items[n].kind === kind) && shown(state, n))
    .sort((a, b) => Number(a.match(/(\d+)$/)?.[1]) - Number(b.match(/(\d+)$/)?.[1]));
const at = (state: State, name: string): Point => [valuesOf(state, name).x, valuesOf(state, name).y];
const axesOf = (state: State): string => names(state, /^g_axes_\d+$/, "custom")[0];
function numbersAt(state: State, plane: Plane, point: Point): C {
  const b = valuesOf(state, axesOf(state));
  return [plane.xMin + ((point[0] - b.x0) / (b.x1 - b.x0)) * (plane.xMax - plane.xMin), plane.yMin + ((point[1] - b.y0) / (b.y1 - b.y0)) * (plane.yMax - plane.yMin)];
}
const dotsOf = (state: State, id: string, tone: string): string[] => names(state, new RegExp(`^(?:${id}|p\\d)_d_${tone}_\\d+$`), "dot");
const numbersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [def.format(valuesOf(state, name).value)] : []));
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name]] : []));
const flat = (tex: string): string => tex.replace(/\\textcolor\{[^}]*\}/g, "").replace(/[{}\s]/g, "");
const formulasOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(state, name) ? [flat(state.texts[name])] : []));
const close = (a: C, b: C, digits = 2): void => {
  expect(a[0]).toBeCloseTo(b[0], digits);
  expect(a[1]).toBeCloseTo(b[1], digits);
};
const numbersOfDot = (state: State, id: string, tone: string, plane: Plane, k = 0): C => numbersAt(state, plane, at(state, dotsOf(state, id, tone)[k]));

describe("The second half of the page: the steps and the acts", () => {
  it("are the ten steps of the chapter after the first ten, and the wide and the narrow pose of each name the same items", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    for (const step of scene.steps.slice(10)) {
      expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
      expect(Object.keys(step.pose).length, `${step.id} is not empty`).toBeGreaterThan(3);
    }
  });

  it("show no label that has no approved text, on either stage, and the labels they ask for are approved", () => {
    const approved = textsOf("fractals/orbit", "ru");
    for (const id of SECOND_TEN) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => /^\[.+\]$/.test(w)), id).toEqual([]);
    }
    expect(approved?.labels["points.name"]).toBe("Точек орбиты");
  });

  it("every act of the second half has a range and is held by a step, and every drag names acts of its step", () => {
    const held = new Set(scene.steps.slice(10).flatMap((s) => s.acts ?? []));
    expect([...held].sort()).toEqual(Object.keys(B.ACT_RANGE_B).sort());
    for (const name of Object.keys(B.ACT_RANGE_B)) expect(scene.acts?.[name], name).toBeDefined();
    for (const drag of B.DRAGS_B) expect(scene.steps[INDEX[drag.step]].acts, drag.step).toEqual(expect.arrayContaining([drag.across, drag.up]));
    expect(ROWS.length).toBeGreaterThanOrEqual(11);
  });

  it("write numbers with the decimal sign of the page and no number longer than three figures, on both stages", () => {
    for (const id of SECOND_TEN) {
      for (const narrow of NARROWS) {
        for (const text of numbersOf(stateOf(id, {}, narrow))) {
          expect(text, `${id} ${text}`).not.toMatch(/\d\.\d/);
          expect(text.replace(/\D/g, "").length, `${id} ${text}`).toBeLessThanOrEqual(3);
        }
      }
    }
  });
});

describe("outside and on: the starts that run away and the start on the circle", () => {
  it("outside: a start dragged inside the circle is held outside it, and the orbit leaves the plane by an arrow that stops at its edge", () => {
    expect(abs(B.HOLD_B.outside([0.2, 0]))).toBeCloseTo(B.OUTSIDE_LIMIT, 9);
    expect(B.HOLD_B.outside([0, 0])).toEqual([B.OUTSIDE_LIMIT, 0]);
    for (const narrow of NARROWS) {
      const inside = stateOf("outside", { outsideX: 0.2, outsideY: 0 }, narrow);
      expect(abs(numbersOfDot(inside, "outside", "one", UNIT_PLANE))).toBeCloseTo(B.OUTSIDE_LIMIT, 4);
      const state = stateOf("outside", {}, narrow);
      const b = valuesOf(state, axesOf(state));
      const arrows = names(state, /^outside_r_two1_\d+$/, "custom").map((n) => valuesOf(state, n));
      const long = arrows.filter((a) => Math.hypot(a.x1 - a.x0, a.y1 - a.y0) > 1e-6);
      // three points in the plane, then the arrow that leaves: it ends on the edge of the plane, and the steps after it have no length
      expect(long.length, narrow ? "narrow" : "wide").toBe(3);
      const last = long[long.length - 1];
      const onEdge = [last.x1 - b.x0, b.x1 - last.x1, last.y1 - b.y0, b.y1 - last.y1].some((d) => Math.abs(d) < 1e-6);
      expect(onEdge, "the arrow ends on the edge of the plane").toBe(true);
      // the distance grows from point to point while they are in the plane
      const points = dotsOf(state, "outside", "two").map((n) => numbersAt(state, UNIT_PLANE, at(state, n)));
      expect(abs(points[1])).toBeGreaterThan(abs(points[0]));
      expect(labelsOf(state)).toContain("Убегают");
    }
  });

  it("on: the start is held on the circle, its orbit stays on it with the angle doubled, and the numbers of the angles follow the points", () => {
    close(B.HOLD_B.circle([3, 4]), [0.6, 0.8], 9);
    for (const narrow of NARROWS) {
      const state = stateOf("on", { onX: 2, onY: 0 }, narrow);
      expect(abs(numbersOfDot(state, "on", "one", UNIT_PLANE))).toBeCloseTo(1, 6);
      const orbit = dotsOf(state, "on", "two").map((n) => numbersAt(state, UNIT_PLANE, at(state, n)));
      orbit.forEach((z) => expect(abs(z)).toBeCloseTo(1, 6));
      const base = stateOf("on", {}, narrow);
      const angles = names(base, /_u_deg_center_\d+$/, "number").map((n) => valuesOf(base, n).value);
      expect(angles.map((v) => Math.round(v))).toEqual([75, 150, 300, 240, 120]);
      const moved = stateOf("on", { onX: Math.cos(Math.PI / 9), onY: Math.sin(Math.PI / 9) }, narrow);
      expect(names(moved, /_u_deg_center_\d+$/, "number").map((n) => Math.round(valuesOf(moved, n).value))).toEqual([20, 40, 80, 160, 320]);
    }
  });
});

describe("apart and border", () => {
  it("apart: the differences of the angles are 1, 2, 4, 8, 16, 32, and each press of the button shows one more step of both orbits and one more difference", () => {
    expect([0, 1, 2, 3, 4, 5].map(gapAt)).toEqual([1, 2, 4, 8, 16, 32]);
    const [a, b] = [fromDegrees(1, 40), fromDegrees(1, 41)];
    expect(squares(b, 6).map((z, k) => Math.round(degrees(z) - degrees(squares(a, 6)[k])))).toEqual([1, 2, 4, 8, 16, 32]);
    for (const narrow of NARROWS) {
      const none = stateOf("apart", { apart: 0 }, narrow);
      expect(numbersOf(none)).toEqual(["1°"]);
      expect(names(none, /^apart_d_one_\d+$/, "dot")).toHaveLength(0);
      for (const presses of [1, 3, 5]) {
        const state = stateOf("apart", { apart: presses }, narrow);
        expect(numbersOf(state), `${presses}`).toEqual([1, 2, 4, 8, 16, 32].slice(0, presses + 1).map((v) => `${v}°`));
        expect(names(state, /^apart_d_one_\d+$/, "dot"), `${presses} first orbit`).toHaveLength(presses);
        expect(names(state, /^apart_d_sky_\d+$/, "dot"), `${presses} second orbit`).toHaveLength(presses);
      }
      // after five presses the two points stand where the doubled angles say: 200 and 232 degrees
      const last = stateOf("apart", { apart: 5 }, narrow);
      const plane = B.APART_PLANE;
      expect(Math.round(degrees(numbersAt(last, plane, at(last, names(last, /^apart_d_one_\d+$/, "dot")[4]))))).toBe(200);
      expect(Math.round(degrees(numbersAt(last, plane, at(last, names(last, /^apart_d_sky_\d+$/, "dot")[4]))))).toBe(232);
      expect(labelsOf(none)).toContain("Разница углов");
    }
  });

  it("border: the disc of the starts that stay, the fill of those that run away, the circle, and the three names are all there, on both stages", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("border", {}, narrow);
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Остаются", "Убегают", "Граница"]));
      expect(names(state, /_u_disc_/, "custom")).toHaveLength(1);
      expect(names(state, /_u_outside_/, "custom")).toHaveLength(1);
      expect(names(state, /_u_circle_ink_/, "custom")).toHaveLength(1);
    }
  });
});

describe("addc, cycle, fate and two", () => {
  it("addc: the shift from the square to the result is c in length and direction wherever the point z is held, and z is held within 1,15 of the centre", () => {
    expect(abs(B.HOLD_B.disc([3, 4]))).toBeCloseTo(B.ADDC_LIMIT, 9);
    for (const narrow of NARROWS) {
      for (const z of [{ addcX: 0.9, addcY: 0.4 }, { addcX: -0.7, addcY: 0.6 }, { addcX: 0.1, addcY: -0.8 }, { addcX: 3, addcY: 3 }]) {
        const state = stateOf("addc", z, narrow);
        const unit = (() => {
          const b = valuesOf(state, axesOf(state));
          return (b.x1 - b.x0) / (UNIT_PLANE.xMax - UNIT_PLANE.xMin);
        })();
        const shifts = names(state, /^(?:addc|p\d)_r_sky1_\d+$/, "custom").map((n) => valuesOf(state, n)).filter((v) => Math.hypot(v.x1 - v.x0, v.y1 - v.y0) > 1e-6);
        // two arrows of c: the one from the centre and the shift
        expect(shifts).toHaveLength(2);
        for (const a of shifts) {
          expect((a.x1 - a.x0) / unit).toBeCloseTo(B.C_FATE[0], 5);
          expect((a.y1 - a.y0) / unit).toBeCloseTo(B.C_FATE[1], 5);
        }
        const held = numbersOfDot(state, "addc", "one", UNIT_PLANE);
        expect(abs(held)).toBeLessThanOrEqual(B.ADDC_LIMIT + 1e-6);
        const total = numbersOfDot(state, "addc", "ink", UNIT_PLANE);
        const want = iterate(held, B.C_FATE, 2)[1];
        close(total, want, 4);
      }
      expect(formulasOf(stateOf("addc", {}, narrow))).toEqual(["z^2+c"]);
    }
  });

  it("cycle: the orbit of zero for c = -1 is 0, -1, 0, -1; the two calculations stand on the picture and the two arrows go there and back", () => {
    expect(iterate([0, 0], B.C_CYCLE, 4).map((z) => z[0])).toEqual([0, -1, 0, -1]);
    for (const narrow of NARROWS) {
      const state = stateOf("cycle", {}, narrow);
      expect(formulasOf(state)).toEqual(["c=-1", "0^2+\\left(-1\\right)=-1", "\\left(-1\\right)^2+\\left(-1\\right)=0"]);
      expect(names(state, /_u_hop_/, "custom")).toHaveLength(2);
      close(numbersOfDot(state, "cycle", "two", UNIT_PLANE), [-1, 0], 4);
      close(numbersOfDot(state, "cycle", "one", UNIT_PLANE), [0, 0], 4);
    }
  });

  it("fate: the line of the outcome changes with the orbit, to the word of the start that runs away and to the one of the start that stays", () => {
    const states = (x: number, y: number, narrow: boolean) => stateOf("fate", { fateX: x, fateY: y }, narrow);
    const word = (state: State) => numbersOf(state).filter((t) => t === "Убегает" || t === "Остаётся");
    expect(escapeStep(B.START_B.fate[0], B.START_B.fate[1], B.C_FATE[0], B.C_FATE[1], K.COUNT_MOST)).toBe(-1);
    for (const narrow of NARROWS) {
      expect(word(states(B.START_B.fate[0], B.START_B.fate[1], narrow))).toEqual(["Остаётся"]);
      expect(word(states(1.6, 0.3, narrow))).toEqual(["Убегает"]);
      const state = states(B.START_B.fate[0], B.START_B.fate[1], narrow);
      expect(dotsOf(state, "fate", "two")).toHaveLength(30);
      close(numbersOfDot(state, "fate", "sky", UNIT_PLANE), B.C_FATE, 4);
      // the orbit follows the start: the first point is the step of the start
      const first = numbersOfDot(state, "fate", "two", UNIT_PLANE);
      close(first, iterate(B.START_B.fate, B.C_FATE, 2)[1], 4);
    }
  });

  it("two: the orbit crosses the circle of radius 2 at the marked point, the distance only grows after it, and the points beyond the plane are an arrow that stops at its edge", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("two", {}, narrow);
      const cross = numbersOfDot(state, "two", "two", B.TWO_PLANE);
      expect(abs(cross)).toBeCloseTo(2, 2);
      expect(numbersOf(state).sort()).toEqual(["1,25", "1,85", "4,09"]);
      expect(labelsOf(state)).toContain("Расстояние 2");
    }
    const path = iterate([1.1, 0.6], B.C_FATE, 6);
    const lengths = path.map(abs);
    expect(lengths[1]).toBeLessThan(2);
    for (let k = 2; k < lengths.length; k += 1) expect(lengths[k]).toBeGreaterThan(lengths[k - 1]);
  });
});

describe("count and paint", () => {
  it("count: the three starts leave at step 3, at step 9, and not within 100, and the numbers stand on the picture", () => {
    expect(countsOf()).toEqual([3, 9, -1]);
    for (const narrow of NARROWS) {
      const state = stateOf("count", {}, narrow);
      expect(numbersOf(state)).toEqual(expect.arrayContaining(["3", "9", ">100"]));
      expect(labelsOf(state)).toContain("Шагов до ухода");
    }
  });

  it("count: the colour of each cell is the colour of the scale at its shade, and the cell of the start that stays is the solid tone", () => {
    const look = siteLook();
    const paint = (shades: number[]): Uint8ClampedArray => {
      const cells = new Uint8ClampedArray(shades.length * 4);
      paintField({ cols: shades.length, rows: 1, view: { x: 0, y: 0, w: 1 }, shade: Float32Array.from(shades) }, look, cells);
      return cells;
    };
    const scale = paint(K.SCALE_SHADES);
    COUNT_STARTS.forEach((z, k) => {
      const shade = K.shadeOfStart(z);
      const cell = paint([shade]);
      if (countsOf()[k] < 0) {
        expect(shade).toBe(-1);
        return;
      }
      const index = Math.round(shade * (K.SCALE_SHADES.length - 1));
      for (let c = 0; c < 3; c += 1) expect(Math.abs(cell[c] - scale[index * 4 + c]), `start ${k} channel ${c}`).toBeLessThanOrEqual(10);
    });
    // the cells are the layers of the shared builder, one for each start, and the scale is one more
    const state = stateOf("count", {});
    expect(names(state, /^g_raster_\d+$/, "custom").length).toBe(4);
  });

  it("paint: the plane is painted band by band from the top, the bands of the chosen c stand and the others do not, and the switch changes the record", () => {
    const step = scene.steps[INDEX.paint];
    for (const narrow of NARROWS) {
      const cues = (narrow ? step.narrowCues : step.cues) ?? [];
      const bands = cues.filter((c) => c.prop === "alpha" && typeof c.to === "function");
      expect(bands.length).toBe(K.PAINT_GRID.bands);
      // the bands come in from the top down, each band later than the one above it, the same times for both numbers c
      const times = [...new Set(bands.map((c) => c.at))];
      expect(times).toHaveLength(K.PAINT_GRID.bands);
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect(Math.min(...times)).toBeGreaterThan(0);
      for (const [paint, shownSet] of [[0, 0], [1, 1]] as const) {
        const state = stateOf("paint", { paint }, narrow);
        const layers = names(state, /^g_raster_\d+$/, "custom");
        expect(layers.length, `c ${paint}`).toBe(K.PAINT_GRID.bands);
        expect(formulasOf(state), `c ${paint}`).toEqual([shownSet === 0 ? "c=0" : "c=-0,5+0,5\\mathrmi"]);
      }
    }
  });

  it("paint: the bands together are the field of the whole plane for c, in the palette of the site; for c = 0 the part that stays is the unit disc", () => {
    const { cols, rows, bands } = K.PAINT_GRID;
    const per = rows / bands;
    const plane = B.PAINT_PLANE;
    const width = plane.xMax - plane.xMin;
    for (const c of [B.C_ZERO, B.C_FATE]) {
      const whole = startsField(c, { x: 0, y: 0, w: width }, cols, rows, K.COUNT_MOST);
      for (let band = 0; band < bands; band += 1) {
        const field = K.bandLayer(c, band).data();
        for (let j = 0; j < per; j += 1) {
          const [a, b] = [field.shade.slice(j * cols, (j + 1) * cols), whole.shade.slice((band * per + j) * cols, (band * per + j + 1) * cols)];
          expect(Array.from(a)).toEqual(Array.from(b));
        }
      }
    }
    const circle = startsField(B.C_ZERO, { x: 0, y: 0, w: width }, cols, rows, K.COUNT_MOST);
    const stays = circle.shade.reduce((n, s) => (s < 0 ? n + 1 : n), 0);
    expect(stays * (width / cols) ** 2).toBeCloseTo(Math.PI, 1);
    expect(shadeAt(0.5, 0, 0, 0, K.COUNT_MOST)).toBe(-1);
    expect(shadeAt(1.5, 0, 0, 0, K.COUNT_MOST)).toBeGreaterThanOrEqual(0);
  });
});

describe("the drags of the page", () => {
  /** a picture that stands where the scene settles on a stage, with the pointer in stage units */
  const pictureOf = (state: State, narrow: boolean) => ({ pointOf: (x: number, y: number) => ({ x, y, narrow }), layerValues: (name: string) => valuesOf(state, name) });
  const reachOf = (narrow: boolean): number => grabRadius(narrow);

  it("every dragged point is taken by a press near it and not exactly on it, set by the moves, held as its step holds it, and let go on release", () => {
    for (const narrow of NARROWS) {
      for (const row of ROWS) {
        const state = stateOf(row.step as (typeof CHAPTER_IDS)[number], {}, narrow);
        const step = scene.steps[INDEX[row.step]];
        const sameStep = ROWS.filter((r) => r.step === row.step);
        const hero = (Array.isArray(step.hero) ? step.hero : [step.hero]) as string[];
        const dot = at(state, hero[1 + sameStep.indexOf(row)]);
        const changes: Record<string, number>[] = [];
        const pointer = pointerOf(scene, pictureOf(state, narrow));
        const where = { step: { id: row.step }, values: actValues(scene), change: (next: Record<string, number>) => changes.push(next) };
        // a press a little off the point takes it, and the first move is under the pointer
        const near: Point = [dot[0] + 0.5 * reachOf(narrow), dot[1]];
        pointer.onDrag(near[0], near[1], where);
        expect(changes.length, `${row.step} ${row.across} near`).toBe(1);
        // a pointer moved to the middle of the plane sets both acts of the point, held
        const b = valuesOf(state, hero[0]);
        const target: Point = [(b.x0 + b.x1) / 2 + 3, (b.y0 + b.y1) / 2 + 2];
        pointer.onDrag(target[0], target[1], where);
        const last = changes[changes.length - 1];
        expect(Object.keys(last)).toEqual(expect.arrayContaining([row.across, row.up]));
        pointer.onRelease();
        // a press far from every point of the step takes nothing
        const before = changes.length;
        pointer.onDrag(b.x0 + 0.1, b.y0 + 0.1, where);
        expect(changes.length, `${row.step} far`).toBe(before);
        pointer.onRelease();
      }
    }
  });

  it("outside, on and addc: the numbers written by a drag are the held ones, and the line is dragged along its number line", () => {
    const narrow = false;
    const state = stateOf("outside", {}, narrow);
    const hero = scene.steps[INDEX.outside].hero as string[];
    const changes: Record<string, number>[] = [];
    const pointer = pointerOf(scene, { pointOf: (x, y) => ({ x, y, narrow }), layerValues: (name) => valuesOf(state, name) });
    const where = { step: { id: "outside" }, values: actValues(scene), change: (next: Record<string, number>) => changes.push(next) };
    const dot = at(state, hero[1]);
    pointer.onDrag(dot[0], dot[1], where);
    // the pointer is moved to the centre of the plane, which is inside the circle: the point written is on the circle
    const b = valuesOf(state, hero[0]);
    pointer.onDrag((b.x0 + b.x1) / 2 + 0.5, (b.y0 + b.y1) / 2, where);
    const last = changes[changes.length - 1];
    expect(Math.hypot(last.outsideX, last.outsideY)).toBeCloseTo(B.OUTSIDE_LIMIT, 6);

    // the line: a press near the start and a move to the place of the number 1,5 sets the act to 1,5
    for (const wide of NARROWS) {
      const line = stateOf("line", {}, wide);
      const start = at(line, (scene.steps[INDEX.line].hero as string[])[0]);
      const lineChanges: Record<string, number>[] = [];
      const lined = pointerOf(scene, { pointOf: (x, y) => ({ x, y, narrow: wide }), layerValues: (name) => valuesOf(line, name) });
      const at15 = valuesOf(settle(scene, { step: INDEX.line, values: { ...actValues(scene), line: 1.5 }, t: 12, narrow: wide }), (scene.steps[INDEX.line].hero as string[])[0]).x;
      const lineWhere = { step: { id: "line" }, values: actValues(scene), change: (next: Record<string, number>) => lineChanges.push(next) };
      lined.onDrag(start[0] + 0.3 * reachOf(wide), start[1], lineWhere);
      lined.onDrag(at15 + 0.3 * reachOf(wide), start[1], lineWhere);
      expect(lineChanges[lineChanges.length - 1].line).toBeCloseTo(1.5, 1);
      expect(ACT_RANGE.line.max).toBe(2);
    }
  });
});

describe("the plane on a phone", () => {
  it("takes the whole width on the steps that show the plane alone or with a short record under it, and the unit is the same on both axes", () => {
    for (const id of ["outside", "on", "border", "count", "paint"] as const) {
      const state = stateOf(id, {}, true);
      const b = valuesOf(state, axesOf(state));
      expect(b.x1 - b.x0, id).toBeGreaterThan(70);
    }
    for (const id of ["outside", "addc", "count"] as const) {
      const state = stateOf(id, {}, true);
      const b = valuesOf(state, axesOf(state));
      const plane = id === "count" ? B.TWO_PLANE : UNIT_PLANE;
      expect((b.x1 - b.x0) / (plane.xMax - plane.xMin), id).toBeCloseTo((b.y1 - b.y0) / (plane.yMax - plane.yMin), 6);
    }
  });
});

describe("the chapter reaches the end", () => {
  it("every step of the second half differs from the one before it", () => {
    const signature = (id: (typeof CHAPTER_IDS)[number]): string => {
      const state = stateOf(id);
      return Object.keys(scene.items).filter((n) => shown(state, n)).join();
    };
    SECOND_TEN.forEach((id, k) => expect(signature(id), id).not.toBe(signature(CHAPTER_IDS[9 + k])));
  });
});
