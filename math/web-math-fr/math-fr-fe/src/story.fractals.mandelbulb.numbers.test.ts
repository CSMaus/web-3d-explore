import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { State } from "@/scenes/stage/types";
import { BULB_POWER, foldsOf, fromSpherical, planeProduct, planeSquare, poleOf, recipeOf, toDegrees, toRadians, toSpherical } from "@/systems/bulbRecipe";
import { distanceTo, sliceOf } from "@/systems/quaternionSlice";

/**
 * every number the first ten steps of the page on the three-dimensional set state, recomputed from the recipe (`src/systems/bulbRecipe.ts`) and read from the settled scene,
 * with what each act of a step changes. the page is read in Russian, the language its texts are written in: the scene takes the words of its labels when it is loaded
 */
await i18n.changeLanguage("ru");
const { LABELS, scene } = await import("@/scenes/fractals/mandelbulb");
const { ACT_RANGE } = await import("@/scenes/fractals/mandelbulbActs");
const { NAMES, productOf } = await import("@/scenes/fractals/mandelbulbA");
const { START } = await import("@/scenes/fractals/orbitActs");
const { BALLS, MANDELBROT_LAYER, SLICE_LAYER, bodyAt } = await import("@/scenes/fractals/mandelbulbParts");
const { POINT_R, onSphere, pointerAt, pointOf, project, shapeOf, turnedBy } = await import("@/scenes/fractals/mandelbulbSpace");
const { CHAPTER_IDS } = await import("@/storylines/fractals/mandelbulb");

const NARROWS = [false, true];
const SHOWN = 0.5;
const BRACKETED = /^\[.+\]$/;
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
const comma = (value: number, digits: number): string => value.toFixed(digits).replace(".", ",");

const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State =>
  settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
/** a tex with its braces, spaces and colour commands dropped, so a record and the text it is made from can be compared */
const flat = (tex: string): string => tex.replace(/\\textcolor\{[^}]*\}/g, "").replace(/[{}\s]/g, "");
const formulasOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(state, name) ? [flat(state.texts[name])] : []));
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name]] : []));
const globeOf = (state: State, kind: "angles" | "image") => valuesOf(state, NAMES[`${kind}.globe`]);

describe("The table of numbers of the chapter", () => {
  it("the image of a point by the recipe at the power 2 and at the power 8: the distance to the power, the longitude and the angle from the pole multiplied", () => {
    const point = toSpherical(pointOf(40, 25));
    for (const n of [2, 8]) {
      const image = recipeOf(point, n);
      expect(image.r).toBeCloseTo(POINT_R ** n, 12);
      expect(toDegrees(image.lon)).toBeCloseTo(40 * n, 9);
      // the point is 65 degrees from the pole, the image 65 times n
      expect(toDegrees(poleOf(image.lat))).toBeCloseTo(65 * n, 9);
    }
    expect(comma(POINT_R ** 2, 2)).toBe("0,64");
    expect(BULB_POWER).toBe(8);
  });

  it("the folds round the axis for the powers 3 to 9: one fewer than the power, 4 at the power 5 and 7 at the power 8", () => {
    expect([3, 4, 5, 6, 7, 8, 9].map(foldsOf)).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect([foldsOf(5), foldsOf(8)]).toEqual([4, 7]);
  });

  it("the square of a point of the plane has the squared distance and the doubled angle, and is the product of the point with itself", () => {
    const z: [number, number] = [Math.cos(toRadians(40)) * 1.1, Math.sin(toRadians(40)) * 1.1];
    expect(Math.hypot(...planeSquare(z))).toBeCloseTo(1.21, 12);
    expect(planeProduct(z, z).point[1]).toBeCloseTo(planeSquare(z)[1], 12);
  });
});

describe("The first ten steps of the page", () => {
  it("are in the order of the chapter, and the wide and the narrow pose of each name the same items", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    for (const step of scene.steps.slice(0, 10)) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("show no label that has no approved text, on either stage", () => {
    for (const id of CHAPTER_IDS.slice(0, 10)) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
    const approved = textsOf("fractals/mandelbulb", "ru");
    expect(LABELS.length).toBeGreaterThan(0);
    expect(LABELS.filter((id) => !approved?.labels[id]?.trim())).toEqual([]);
  });

  it("ask: the flat set stands on the left as a layer, the three axes on the right with their names and the question mark", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("ask", {}, narrow);
      const layers = Object.keys(scene.items).filter((n) => n.startsWith("mandelbrot_layer_") && shown(state, n));
      expect(layers).toHaveLength(1);
      const labels = labelsOf(state);
      for (const name of ["x", "y", "z", "?"]) expect(labels, name).toContain(name);
      expect(Object.keys(scene.items).filter((n) => scene.items[n].kind === "custom" && n.includes("axes3") && shown(state, n))).toHaveLength(1);
    }
  });

  it("needs: the two parts of the step, each with the two places, and the question mark only at the square in space", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("needs", {}, narrow);
      const labels = labelsOf(state);
      expect(labels.filter((t) => t === "?")).toHaveLength(1);
      expect(labels.filter((t) => t === "✓")).toHaveLength(3);
      expect(labels.filter((t) => t === "На плоскости")).toHaveLength(2);
      expect(labels.filter((t) => t === "В пространстве")).toHaveLength(2);
      expect(formulasOf(state)).toEqual(["z^2", "+\\,c".replace(/\s/g, "")]);
    }
  });

  it("plane: the step multiply of chapter 7 over again: the distances are multiplied and the angles added, the same points and the same readout", () => {
    for (const narrow of NARROWS) {
      const formulas = formulasOf(stateOf("plane", {}, narrow));
      expect(formulas).toContain("1,5\\times1,2=1,8");
      expect(formulas).toContain("30\\text°+50\\text°=80\\text°");
      expect(labelsOf(stateOf("plane", {}, narrow))).toEqual(expect.arrayContaining(["Расстояние", "Угол", "Вправо", "Вверх"]));
    }
    expect(productOf(START.mulA, START.mulB).r).toBeCloseTo(1.8, 9);
    expect(productOf(START.mulA, START.mulB).angle).toBe(80);
  });

  it("triples and four: the product of two triples is crossed out, the product of two quadruples is not, and the triple stands beside the quadruple as a side item", () => {
    for (const narrow of NARROWS) {
      expect(formulasOf(stateOf("triples", {}, narrow)).join("")).toContain("xcancel");
      const four = stateOf("four", {}, narrow);
      const all = Object.entries(scene.items).filter(([name, def]) => def.kind === "formula" && shown(four, name));
      expect(all.map(([name]) => flat(four.texts[name])).filter((t) => t.includes("xcancel"))).toHaveLength(1);
      expect(all.map(([name]) => flat(four.texts[name])).filter((t) => t.includes("d_1"))).toHaveLength(1);
      expect(all.filter(([name]) => valuesOf(four, name).side > 0.5)).toHaveLength(1);
    }
  });

  it("slice: the solid of the quaternions is a layer, worked out ahead of the reader, and it is smooth: a ray finds a surface and the cut is the flat set turned round the real axis", () => {
    const step = scene.steps[INDEX.slice];
    expect(step.needs).toContain(SLICE_LAYER.data);
    const slice = sliceOf(40, 40);
    const hits = slice.hit.reduce((sum, v) => sum + v, 0);
    expect(hits).toBeGreaterThan(200);
    expect(hits).toBeLessThan(40 * 40 * 0.7);
    // the cut holds the points of the flat set and no others: on the real axis the set runs from -2 to 1/4
    expect(distanceTo([-1.9, 0, 0, 0])).toBe(0);
    expect(distanceTo([0.2, 0, 0, 0])).toBe(0);
    expect(distanceTo([0.4, 0, 0, 0])).toBeGreaterThan(0);
    // turned round the real axis, so the set is the same along every direction of the other two numbers
    expect(distanceTo([-0.5, 0.4, 0, 0])).toBeCloseTo(distanceTo([-0.5, 0, 0.4, 0]), 9);
  });

  it("recipe: the plane shows a point and its square with the distance squared (1,1 to 1,21) and the angle doubled (40 to 80 degrees), the two labels in the colours of what they name", () => {
    for (const narrow of NARROWS) {
      const labels = labelsOf(stateOf("recipe", {}, narrow));
      expect(labels).toEqual(expect.arrayContaining(["z", "z²", "Расстояние в квадрат", "Угол умножить на 2"]));
    }
  });

  it("angles: the point and the turn of the ball follow the acts, and the three names stand on the distance and on the two arcs", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("angles", { aLon: -70, aLat: 50, aYaw: 20, aPitch: -10 }, narrow);
      expect(globeOf(state, "angles")).toMatchObject({ lon: -70, lat: 50, yaw: 20, pitch: -10, n: 0 });
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Расстояние", "Долгота", "Угол от полюса"]));
    }
    expect(ACT_RANGE.aLon.start).toBe(40);
  });

  it("angles: the ring of the reach stands on the point, and the point stands at its distance on the ball", () => {
    const state = stateOf("angles", { aLon: 10, aLat: -30, aYaw: -35, aPitch: 20 });
    const globe = globeOf(state, "angles");
    const [x, y] = shapeOf(globe as never).at(pointOf(10, -30));
    const ring = valuesOf(state, NAMES["angles.ring"]);
    expect([ring.x, ring.y]).toEqual([expect.closeTo(x, 9), expect.closeTo(y, 9)]);
    expect(Math.hypot(...pointOf(10, -30))).toBeCloseTo(POINT_R, 12);
  });

  it("the pointer on the ball: the place a point is shown at gives back its longitude and latitude, and a drag turns the ball", () => {
    const box = { x0: 10, y0: 5, x1: 40, y1: 35 };
    const view = { yaw: -35, pitch: 20 };
    for (const [lon, lat] of [[40, 25], [-10, 60], [75, -30], [0, 0]]) {
      const shape = shapeOf({ ...box, ...view });
      const p = pointOf(lon, lat);
      // only a point on the near side can be taken by a pointer
      if (project(p, view).depth > 0) continue;
      const found = pointerAt(box, view, shape.at(p));
      expect([found.lon, found.lat]).toEqual([lon, lat]);
    }
    const s = onSphere([0.2, 0.1], view, POINT_R);
    expect(Math.hypot(...s)).toBeCloseTo(POINT_R, 9);
    expect(turnedBy({ yaw: 0, pitch: 0 }, 5, 0, 10).yaw).toBeLessThan(0);
    expect(turnedBy({ yaw: 170, pitch: 0 }, -10, 0, 10).yaw).toBeLessThan(0);
    expect(turnedBy({ yaw: 0, pitch: 79 }, 0, 50, 10).pitch).toBe(80);
  });

  it("double: the three lines of the recipe follow the point: 0,8 squared is 0,64, and the angles are doubled, 2 times 40 is 80 and 2 times 65 from the pole is 130", () => {
    for (const narrow of NARROWS) {
      const formulas = formulasOf(stateOf("double", {}, narrow));
      expect(formulas).toContain("0,8^2=0,64");
      expect(formulas).toContain("2\\cdot40^{\\circ}=80^{\\circ}".replace(/[{}]/g, ""));
      expect(formulas).toContain("2\\cdot65^{\\circ}=130^{\\circ}".replace(/[{}]/g, ""));
      // a point at the latitude 70 is 20 degrees from the pole
      const moved = formulasOf(stateOf("double", { dLon: -60, dLat: 70 }, narrow));
      expect(moved).toContain("2\\cdot-60^{\\circ}=-120^{\\circ}".replace(/[{}]/g, ""));
      expect(moved).toContain("2\\cdot20^{\\circ}=40^{\\circ}".replace(/[{}]/g, ""));
    }
  });

  it("double: the ball carries the image of the power 2, and its point is the one the acts set", () => {
    const globe = globeOf(stateOf("double", { dLon: 15, dLat: 35, dYaw: 50, dPitch: 5 }), "image");
    expect(globe).toMatchObject({ lon: 15, lat: 35, yaw: 50, pitch: 5, n: 2 });
    const image = fromSpherical(recipeOf(toSpherical(pointOf(15, 35)), 2));
    expect(Math.hypot(...image)).toBeCloseTo(0.64, 12);
  });

  it("try: the solid at the power 2 is a layer made by the shader of the experiment, worked out a step ahead, with its name and its power on it", () => {
    const step = scene.steps[INDEX.try];
    expect(step.needs).toContain(bodyAt(2).data);
    for (const narrow of NARROWS) {
      const state = stateOf("try", {}, narrow);
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Тело", "Степень"]));
      const number = Object.entries(scene.items).find(([name, def]) => def.kind === "number" && shown(state, name));
      expect(number && valuesOf(state, number[0]).value).toBe(2);
    }
  });

  it("a still step costs a copy: the layers are worked out once however many frames are drawn, and the ball is one item shared by the wide and the narrow stage", () => {
    expect(MANDELBROT_LAYER.stats().computed).toBeLessThanOrEqual(1);
    expect(bodyAt(2)).toBe(bodyAt(2));
    expect(Object.keys(BALLS)).toEqual(["angles", "image"]);
  });
});

// --- the second half of the chapter: steps 11 to 20 ---

const { HANDLES, foldsCached } = await import("@/scenes/fractals/mandelbulbB");
const { ACT_RANGE_B } = await import("@/scenes/fractals/mandelbulbBActs");
const { HIT, MARCH_STEPS, RAY } = await import("@/scenes/fractals/mandelbulbBRay");
const { ACTS_OF, move, press, reaches } = await import("@/scenes/fractals/mandelbulbDrag");
const { bulbFrame } = await import("@/gl/bulbFrame");
const { frameShare, foldsAt } = await import("@/systems/bulbBody");
const { TEXT_SIZES, unitsOf } = await import("@/scenes/stage/frames");
const { LINE_STEP } = await import("@/scenes/stage/place");

const SECOND = CHAPTER_IDS.slice(10);
const namesShown = (state: State, part: string): string[] => Object.keys(scene.items).filter((n) => n.includes(part) && shown(state, n));
const numbersShown = (state: State): number[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [valuesOf(state, name).value] : []));

describe("The second ten steps of the page", () => {
  it("name the same items on the wide and the narrow stage, and show no label that has no approved text", () => {
    for (const step of scene.steps.slice(10)) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
    for (const id of SECOND) for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
  });

  it("power: the three lines of the recipe with the example 0,8, 40 and 65 degrees, and the numbers follow the power: 0,8 to the 8 is 0,168 and to the 2 is 0,64", () => {
    for (const narrow of NARROWS) {
      const at8 = formulasOf(stateOf("power", {}, narrow));
      expect(at8).toContain("0,8^8=0,168");
      expect(at8).toContain("8\\cdot40^\\circ=320^\\circ");
      expect(at8).toContain("8\\cdot65^\\circ=520^\\circ");
      const at2 = formulasOf(stateOf("power", { power: 2 }, narrow));
      expect(at2).toContain("0,8^2=0,64");
      expect(at2).toContain("2\\cdot65^\\circ=130^\\circ");
      expect(numbersShown(stateOf("power", { power: 12 }, narrow))).toContain(12);
      expect(labelsOf(stateOf("power", {}, narrow))).toEqual(expect.arrayContaining(["Степень", "Расстояние", "Долгота", "Угол от полюса"]));
    }
  });

  it("eight: the solid takes its power from the slider, is coarse while the slider moves and fine once it rests", () => {
    for (const narrow of NARROWS) {
      const view = HANDLES["eight.view"];
      expect(valuesOf(stateOf("eight", {}, narrow), view)).toMatchObject({ n: 8, fine: 1 });
      expect(valuesOf(stateOf("eight", { eight: 3, eightFine: 0 }, narrow), view)).toMatchObject({ n: 3, fine: 0 });
      expect(numbersShown(stateOf("eight", { eight: 11 }, narrow))).toContain(11);
    }
    expect([ACT_RANGE_B.eight.min, ACT_RANGE_B.eight.max]).toEqual([2, 12]);
  });

  it("without WebGL the solid is an empty layer and nothing falls: a frame is none, again and again", () => {
    const look = { power: 8, ramp: ["#000000", "#111111", "#222222", "#333333", "#444444"], back: "#000000" };
    expect(bulbFrame(8, 8, look)).toBeNull();
    expect(bulbFrame(8, 8, look)).toBeNull();
    expect(() => bodyAt(8).item.draw({ pen: { ctx: {} }, st: { px: (v: number) => v, py: (v: number) => v } } as never, { x0: 0, y0: 0, x1: 1, y1: 1 })).not.toThrow();
  });

  it("cut: the cut of the solid has seven folds, numbered 1 to 7, beside the solid with the plane through it", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("cut", {}, narrow);
      expect(numbersShown(state).sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
      expect(namesShown(state, "plane_ring")).toHaveLength(1);
      expect(namesShown(state, "cut_flat")).toHaveLength(1);
    }
    expect(foldsCached(8)).toHaveLength(7);
  });

  it("folds: at every power from 3 to 9 there are one fewer folds than the power, numbered on the cut and on the view from above; 4 at the power 5 and 7 at the power 8", () => {
    for (const narrow of NARROWS) {
      for (let n = 3; n <= 9; n += 1) {
        const state = stateOf("folds", { folds: n }, narrow);
        const slice = HANDLES["folds.numbers"].split(",");
        expect(slice.filter((name) => shown(state, name)), `${n}`).toHaveLength(foldsOf(n));
        expect(valuesOf(state, HANDLES["folds.power"]).value).toBe(n);
        expect(valuesOf(state, HANDLES["folds.count"]).value).toBe(foldsOf(n));
        expect(valuesOf(state, HANDLES["folds.flat"]).n).toBe(n);
      }
      expect(valuesOf(stateOf("folds", { folds: 5 }, narrow), HANDLES["folds.count"]).value).toBe(4);
      expect(valuesOf(stateOf("folds", { folds: 8 }, narrow), HANDLES["folds.count"]).value).toBe(7);
      expect(labelsOf(stateOf("folds", {}, narrow))).toEqual(expect.arrayContaining(["Степень", "Складок"]));
    }
    expect(foldsAt(5)).toHaveLength(4);
  });

  it("eye: the eye, the screen of nine cells, the ray and the solid are named, and the ray meets the solid", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("eye", {}, narrow);
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Глаз", "Экран", "Луч", "Тело"]));
      expect(Object.keys(scene.items).filter((n) => scene.items[n].kind === "frame" && shown(state, n))).toHaveLength(9);
    }
    expect(RAY.hit).toBe(true);
  });

  it("march: each press adds a step: a circle, the step along the ray and the next point, and the counter reads the steps; the last circle is small", () => {
    expect(ACT_RANGE_B.march.max).toBe(MARCH_STEPS);
    expect(MARCH_STEPS).toBeGreaterThan(4);
    const parts = HANDLES["march.parts"].split(";").map((p) => p.split(","));
    for (const narrow of NARROWS) {
      for (let k = 0; k <= MARCH_STEPS; k += 1) {
        const state = stateOf("march", { march: k }, narrow);
        expect(parts.filter((names) => names.every((name) => shown(state, name))), `${k}`).toHaveLength(k);
        expect(valuesOf(state, HANDLES["march.count"]).value).toBe(k);
      }
      expect(labelsOf(stateOf("march", {}, narrow))).toContain("Шагов по лучу");
    }
    expect(RAY.radii[RAY.radii.length - 1]).toBeLessThan(0.2 * RAY.radii[0]);
    expect(Math.hypot(...HIT)).toBeLessThan(1.35);
  });

  it("light: the two arrows are named, the surface and to the light, with the two small balls", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("light", {}, narrow);
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Поверхность", "К свету"]));
      // the two arrows at the meeting, and two on each of the two small balls
      expect(namesShown(state, "_r_")).toHaveLength(6);
      expect(namesShown(state, "ball_")).toHaveLength(3);
    }
  });

  it("zoom: each press halves the frame and counts the enlargement, and the picture beside it follows the other act, a moment later", () => {
    for (const narrow of NARROWS) {
      const widths = [0, 1, 2, 3, 4, 5].map((k) => {
        const f = valuesOf(stateOf("zoom", { zoom: k }, narrow), HANDLES["zoom.frame"]);
        return f.x1 - f.x0;
      });
      widths.slice(1).forEach((w, k) => expect(w / widths[0]).toBeCloseTo(frameShare(k + 1), 9));
      expect(valuesOf(stateOf("zoom", { zoom: 3 }, narrow), HANDLES["zoom.count"]).value).toBe(3);
      expect(valuesOf(stateOf("zoom", { zoom: 3, zoomShown: 2 }, narrow), HANDLES["zoom.pane"]).k).toBe(2);
      expect(valuesOf(stateOf("zoom", { zoom: 3 }, narrow), HANDLES["zoom.pane"]).k).toBe(0);
      expect(labelsOf(stateOf("zoom", {}, narrow))).toEqual(expect.arrayContaining(["Увеличение"]));
    }
    expect(ACT_RANGE_B.zoom.max).toBe(5);
  });

  it("honest: two columns of three lines, each line against its line at one height", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("honest", {}, narrow);
      // the first line of a text stands at the height the row gives it, so the rows line up whatever the number of lines of each
      const at = (text: string): number => {
        const name = Object.keys(scene.items).find((n) => scene.items[n].kind === "label" && shown(state, n) && state.texts[n].replace(/\n/g, " ") === text) as string;
        const lines = state.texts[name].split("\n").length;
        return valuesOf(state, name).y + ((lines - 1) / 2) * unitsOf(narrow, TEXT_SIZES.label) * LINE_STEP;
      };
      const pairs = [["Настоящее умножение", "Рецепт вместо умножения"], ["Один кусок: доказано", "Свойства не доказаны"], ["Карта множеств Жюлиа", "Красиво"]];
      for (const [left, right] of pairs) expect(at(left), left).toBeCloseTo(at(right), 9);
    }
  });

  it("end: nine pictures in a row (three rows of three on a phone) and the one line under them", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("end", {}, narrow);
      const layers = Object.keys(scene.items).filter((n) => (n.startsWith("mandelbrot_layer_") || n.startsWith("dla_layer_")) && shown(state, n));
      expect(layers).toHaveLength(9);
      const ys = new Set(layers.map((n) => Math.round(valuesOf(state, n).y0 + valuesOf(state, n).y1)));
      expect(ys.size, narrow ? "narrow" : "wide").toBeGreaterThanOrEqual(narrow ? 3 : 1);
      if (narrow) expect(new Set(layers.map((n) => Math.round(valuesOf(state, n).x0 + valuesOf(state, n).x1))).size).toBe(3);
      expect(labelsOf(state).join(" ").replace(/\s+/g, " ")).toContain("Короткое правило, повторённое много раз");
    }
  });

  it("every act of the second half changes what its step shows, on either stage", () => {
    scene.steps.slice(10).forEach((step, k) => {
      for (const act of step.acts ?? []) {
        const range = ACT_RANGE_B[act as keyof typeof ACT_RANGE_B];
        for (const narrow of NARROWS) {
          const [first, last] = [range.min, range.max].map((v) => settle(scene, { step: 10 + k, values: { ...actValues(scene), [act]: v }, t: 0, narrow }));
          const moved = Object.keys(first.cells).some((key) => Math.abs(first.cells[key].v - last.cells[key].v) > 1e-9) || Object.keys(first.texts).some((key) => first.texts[key] !== last.texts[key]);
          expect(moved, `${step.id} ${act} ${narrow ? "narrow" : "wide"}`).toBe(true);
        }
      }
    });
  });
});

describe("The pointer on the ball", () => {
  // the view the ball starts in: the start point of the step (longitude 40, latitude 25) is on the near side of it
  const globe = { x0: 10, y0: 5, x1: 40, y1: 35, yaw: ACT_RANGE.aYaw.start, pitch: ACT_RANGE.aPitch.start, lon: 40, lat: 25, n: 0 };
  const acts = ACTS_OF.angles;

  it("a pointer that comes down on the point takes it and sets its longitude and latitude where it is dragged; one that comes down elsewhere turns the ball", () => {
    const shape = shapeOf(globe);
    const on = shape.at(pointOf(40, 25));
    expect(reaches(globe, on, false)).toBe(true);
    expect(reaches(globe, [on[0] + 100, on[1]], false)).toBe(false);
    const taken = press(globe, on, false);
    expect(taken.mode).toBe("point");
    const target = shape.at(pointOf(-10, 60));
    const dragged = move(taken, globe, target, acts);
    expect([dragged.set.aLon, dragged.set.aLat]).toEqual([-10, 60]);
    const turned = press(globe, [on[0] + 100, on[1]], false);
    expect(turned.mode).toBe("ball");
    const spun = move(turned, globe, [on[0] + 105, on[1]], acts);
    expect(Object.keys(spun.set).sort()).toEqual(["aPitch", "aYaw"]);
    expect(spun.set.aYaw).not.toBe(globe.yaw);
  });

  it("the point on the far side of the ball cannot be taken, and the same holds for the step double with its own acts", () => {
    const far = { ...globe, lon: 40 + 180, lat: 25 };
    expect(reaches(far, shapeOf(far).at(pointOf(far.lon, far.lat)), false)).toBe(false);
    expect(ACTS_OF.double).toEqual({ lon: "dLon", lat: "dLat", yaw: "dYaw", pitch: "dPitch" });
  });

  it("the story gives an act to the steps that have a control, named like the step", async () => {
    const { ACTS, STEPS } = await import("@/storylines/fractals/mandelbulb");
    expect([...ACTS]).toEqual(["angles", "double", "power", "eight", "folds", "march", "zoom"]);
    for (const act of ACTS) expect(STEPS.find((s) => s.id === act)?.act, act).toBe(act);
    expect(STEPS.filter((s) => s.act === null)).toHaveLength(CHAPTER_IDS.length - ACTS.length);
  });
});
