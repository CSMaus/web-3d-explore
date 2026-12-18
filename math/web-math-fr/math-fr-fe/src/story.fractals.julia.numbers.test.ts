import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { State } from "@/scenes/stage/types";
import type { Surface } from "@/scenes/stage/raster";
import {
  ESCAPE_MOST,
  cycleOf,
  edgeAlong,
  edgeCells,
  escapeStep,
  meetingPoint,
  orbitOf,
  paintField,
  preimagesOf,
  rampAt,
  shadeAt,
  shownBytes,
  siteLook,
  startsField,
  stayCount,
  valuesField,
  zeroEscapes,
} from "@/systems/escape";
import type { C } from "@/systems/escape";

/**
 * every number the first ten steps of the page on Julia sets state, recomputed from the maths of the chapter (`src/systems/escape.ts`) and read from the settled scene:
 * the table of numbers of the chapter, the numbers each step puts on its picture, and what each act of a step changes. the second task adds the second half below. the
 * page is read in Russian, the language its texts are written in: the scene takes the words of its labels when it is loaded, so the language is set before it is
 */
await i18n.changeLanguage("ru");
const { LABELS, scene } = await import("@/scenes/fractals/julia");
const { ACT_RANGE, ACT_START } = await import("@/scenes/fractals/juliaActs");
const { C_AT, COARSE_COLS, FINE_COLS, JULIA_SPEC, figureLayer, movingFigure, orbitItem, valuesLayer } = await import("@/scenes/fractals/juliaKit");
const { pairAt } = await import("@/scenes/fractals/juliaA");
const { CHAPTER_IDS } = await import("@/storylines/fractals/julia");

const NARROWS = [false, true];
const SHOWN = 0.5;
const BRACKETED = /^\[.+\]$/;
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
const FIRST_TEN = CHAPTER_IDS.slice(0, 10);

const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State =>
  settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
/** the names of the items a state shows whose name has this part in it */
const namesOf = (state: State, part: string): string[] => Object.keys(scene.items).filter((n) => n.includes(part) && shown(state, n));
const oneOf = (state: State, part: string): string => {
  // the tags that stand beside an item carry its name; they are not the item
  const names = namesOf(state, part).filter((n) => !n.includes("_t_"));
  expect(names, `${part}: ${names.join(" ")}`).toHaveLength(1);
  return names[0];
};
const flat = (tex: string): string => tex.replace(/[{}\s]/g, "");
const formulasOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(state, name) ? [flat(state.texts[name])] : []));
/** the texts of the label items a state shows; a name set in two lines on a phone is read as one line */
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name].replace(/\n/g, " ")] : []));
const numbersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [def.format(valuesOf(state, name).value)] : []));
/** the pair of numbers an item stands at on the plane of the step, from the drawn plane */
const numbersAt = (state: State, name: string): C => {
  const box = valuesOf(state, oneOf(state, "g_axes_"));
  const v = valuesOf(state, name);
  return [JULIA_SPEC.xMin + ((v.x - box.x0) / (box.x1 - box.x0)) * (JULIA_SPEC.xMax - JULIA_SPEC.xMin), JULIA_SPEC.yMin + ((v.y - box.y0) / (box.y1 - box.y0)) * (JULIA_SPEC.yMax - JULIA_SPEC.yMin)];
};
const near = (a: C, b: C, digits = 6): void => {
  expect(a[0]).toBeCloseTo(b[0], digits);
  expect(a[1]).toBeCloseTo(b[1], digits);
};

describe("The table of numbers of the chapter", () => {
  it("the values of c of the steps: 0, -0,1 + 0,1i, -0,123 + 0,745i, -1, i and 0,3", () => {
    expect(C_AT).toEqual({ circle: [0, 0], crumpled: [-0.1, 0.1], rabbit: [-0.123, 0.745], two: [-1, 0], branch: [0, 1], dust: [0.3, 0] });
  });

  it("the orbit of zero at c = -1 is 0, -1, 0, -1 and does not escape", () => {
    expect(orbitOf([0, 0], C_AT.two, 3)).toEqual([[0, 0], [-1, 0], [0, 0], [-1, 0]]);
    expect(zeroEscapes(C_AT.two)).toBeNull();
  });

  it("the orbit of zero at c = 0,3 is 0; 0,3; 0,39; 0,45; 0,50; 0,55 and goes past 2 at the 12th step, within the 10th to the 14th", () => {
    const orbit = orbitOf([0, 0], C_AT.dust, 5).map(([x]) => x.toFixed(2));
    expect(orbit).toEqual(["0.00", "0.30", "0.39", "0.45", "0.50", "0.55"]);
    const step = zeroEscapes(C_AT.dust);
    expect(step).toBe(12);
    expect(step).toBeGreaterThanOrEqual(10);
    expect(step).toBeLessThanOrEqual(14);
  });

  it("zero stays at the first three values of c, so the figure is whole, and escapes at 0,3 and at no value of the table else", () => {
    for (const c of [C_AT.circle, C_AT.crumpled, C_AT.rabbit, C_AT.two]) expect(zeroEscapes(c), `${c}`).toBeNull();
    expect(zeroEscapes(C_AT.dust)).not.toBeNull();
    // i is on the edge of the Mandelbrot set: zero does not escape there
    expect(zeroEscapes(C_AT.branch)).toBeNull();
  });

  it("the cycle inside the figure at c = -0,123 + 0,745i has 3 points, and at c = -1 it has 2: 0 and -1", () => {
    expect(cycleOf([0, 0], C_AT.rabbit)).toHaveLength(3);
    const two = cycleOf([0, 0], C_AT.two) ?? [];
    expect(two).toHaveLength(2);
    expect(two.map(([x]) => Math.round(x)).sort()).toEqual([-1, 0]);
  });

  it("at c = 0 the figure is the disc of radius 1: the edge along every ray is at 1", () => {
    for (const degrees of [0, 40, 123, 200, 300]) {
      const edge = edgeAlong(C_AT.circle, (degrees * Math.PI) / 180);
      expect(Math.hypot(...(edge?.stays ?? [0, 0])), `${degrees}`).toBeCloseTo(1, 3);
    }
  });

  it("the meeting point of the lobes of the rabbit is a fixed point on the edge, and its preimages are on the edge too", () => {
    const c = C_AT.rabbit;
    const a = meetingPoint(c);
    near([a[0] * a[0] - a[1] * a[1] + c[0], 2 * a[0] * a[1] + c[1]], a, 9);
    expect(Math.hypot(2 * a[0], 2 * a[1])).toBeGreaterThan(1);
    const [first, second] = preimagesOf(a, c, 2);
    expect(first).toHaveLength(2);
    expect(second).toHaveLength(4);
    // a point a little off an edge point on either side is a point that stays and one that escapes, for the meeting point and the ones that go to it
    for (const p of [a, ...first, ...second]) {
      const around = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => escapeStep(p[0] + 0.01 * Math.cos((k * Math.PI) / 4), p[1] + 0.01 * Math.sin((k * Math.PI) / 4), c[0], c[1]) < 0);
      expect(around.some(Boolean) && around.some((v) => !v), `${p}`).toBe(true);
    }
  });
});

describe("The shading of the plane (src/systems/escape.ts)", () => {
  it("a point that does not escape has no shade, and an escaping one has a shade from 0 to 1 that is larger the longer it takes", () => {
    expect(shadeAt(0, 0, 0, 0)).toBe(-1);
    expect(escapeStep(0.5, 0.5, 0, 0)).toBe(-1);
    const [soon, late] = [shadeAt(1.5, 1.5, 0, 0), shadeAt(1.02, 0, 0, 0)];
    expect(soon).toBeGreaterThanOrEqual(0);
    expect(late).toBeLessThanOrEqual(1);
    expect(late).toBeGreaterThan(soon);
  });

  it("the plane of starts at c = 0 stays inside the unit disc and its edge is a line one cell thick", () => {
    const field = startsField([0, 0], { x: 0, y: 0, w: 3.6 }, 120, 120);
    const share = stayCount(field) / (120 * 120);
    expect(share).toBeCloseTo(Math.PI / 3.6 ** 2, 1);
    const edge = edgeCells(field);
    const cells = edge.reduce((n, v) => n + v, 0);
    // a circle of radius 1 is about 2 * pi * 120 / 3.6 cells long
    expect(cells).toBeGreaterThan(0.8 * ((2 * Math.PI * 120) / 3.6));
    expect(cells).toBeLessThan(2 * ((2 * Math.PI * 120) / 3.6));
  });

  it("the plane of the values of c stays where the orbit of zero does: the middle of the main cardioid, and not 0,3", () => {
    const field = valuesField({ x: -0.5, y: 0, w: 3 }, 60, 60);
    const at = (x: number, y: number): number => field.shade[Math.floor((0.5 - y / 3) * 60) * 60 + Math.floor((x + 2) * 20)];
    expect(at(-0.1, 0.05)).toBe(-1);
    expect(at(0.5, 0)).toBeGreaterThanOrEqual(0);
  });

  it("the palette is the one of the site, in the bytes the shader of the experiments shows, and a painted field has the solid tone, the ramp and the line", () => {
    const look = siteLook();
    expect(look.ramp.length).toBeGreaterThanOrEqual(5);
    const stops = look.ramp.slice(0, 5).map(shownBytes);
    expect(rampAt(stops, 0)).toEqual(stops[0]);
    // as in the shader, the last stop is reached just short of 1: at 1 itself the fraction is 0 and the step starts from the fourth stop
    expect(rampAt(stops, 0.999999).map(Math.round)).toEqual(stops[4].map(Math.round));
    const field = startsField([0, 0], { x: 0, y: 0, w: 3.6 }, 60, 60);
    const cells = new Uint8ClampedArray(60 * 60 * 4);
    paintField(field, look, cells);
    const body = shownBytes(look.body).map(Math.round);
    const middle = (30 * 60 + 30) * 4;
    expect([...cells.slice(middle, middle + 3)]).toEqual(body);
    const corner = [...cells.slice(0, 3)];
    expect(corner).not.toEqual(body);
    const lined = new Uint8ClampedArray(60 * 60 * 4);
    paintField(field, look, lined, { edge: "#ff0000" });
    expect(lined.filter((_, k) => k % 4 === 0 && lined[k] === 255 && lined[k + 1] === 0 && lined[k + 2] === 0).length).toBeGreaterThan(20);
  });
});

describe("The layers and the moving figure", () => {
  it("a layer for a c is worked out once and the bitmap painted once, however many frames are drawn", () => {
    const layer = figureLayer(C_AT.crumpled);
    expect(figureLayer(C_AT.crumpled)).toBe(layer);
    expect(layer.stats()).toEqual({ computed: 0, coloured: 0, drawn: 0 });
    layer.data();
    layer.data();
    expect(layer.stats().computed).toBe(1);
    expect(layer.data().cols).toBe(FINE_COLS);
    expect(valuesLayer()).toBe(valuesLayer());
  });

  it("a figure that moves is coarse while its c changes, sharp once it has stopped, and a figure that stands still is not worked out again", () => {
    let now = 0;
    const made: [number, number][] = [];
    const surface = (cols: number, rows: number): Surface => {
      made.push([cols, rows]);
      return { put: () => undefined, image: {} as CanvasImageSource };
    };
    const moving = movingFigure({ clock: () => now, surface });
    let drawn = 0;
    const ctx = { pen: { ctx: { drawImage: () => (drawn += 1), imageSmoothingEnabled: false } }, st: { px: (x: number) => x, py: (y: number) => y } };
    const props = { x0: 0, y0: 0, x1: 40, y1: 40, cre: 0, cim: 0, vx: 0, vy: 0, vw: 3.6 };
    // the c moves: every frame is coarse
    for (let k = 1; k <= 5; k += 1) {
      now += 10;
      moving.item.draw(ctx as never, { ...props, cre: -0.02 * k, cim: 0.02 * k });
    }
    expect(moving.stats()).toMatchObject({ coarse: 5, sharp: 0, drawn: 5 });
    expect(made.every(([cols]) => cols === COARSE_COLS)).toBe(true);
    // the coarse surface is made once and drawn into again
    expect(made).toHaveLength(1);
    // the c stops: the next frame at the same value is sharp, and the ones after it only lay the bitmap over the canvas
    for (let k = 0; k < 4; k += 1) moving.item.draw(ctx as never, { ...props, cre: -0.1, cim: 0.1 });
    expect(moving.stats()).toMatchObject({ coarse: 5, sharp: 1, drawn: 9 });
    expect(made.filter(([cols]) => cols === FINE_COLS)).toHaveLength(1);
    // a figure the step asked for a step ahead is worked out before it is drawn
    moving.warm({ ...props, cre: 0.3, cim: 0 });
    expect(moving.stats().sharp).toBe(2);
    moving.item.draw(ctx as never, { ...props, cre: 0.3, cim: 0 });
    expect(moving.stats()).toMatchObject({ coarse: 5, sharp: 2, drawn: 10 });
  });

  it("the orbit item draws the orbit of its start and cuts the one that escapes at the edge of the plane", () => {
    const item = orbitItem(JULIA_SPEC, 40, "ink");
    const ctx = { st: { unit: 10 } };
    const props = { x0: 0, y0: 0, x1: 36, y1: 36, zx: 0.5, zy: 0, cre: -1, cim: 0 };
    const marks = item.marks?.(ctx as never, props) ?? [];
    const pointsOf = (mark: { pts: [number, number][] } | { box: unknown } | undefined): [number, number][] => (mark && "pts" in mark ? mark.pts : []);
    expect(pointsOf(marks[0]).length).toBeGreaterThan(30);
    const gone = item.marks?.(ctx as never, { ...props, zx: 1.2, zy: 1.2 }) ?? [];
    for (const [x, y] of pointsOf(gone[0])) {
      expect(x).toBeGreaterThanOrEqual(-1e-9);
      expect(x).toBeLessThanOrEqual(36 + 1e-9);
      expect(y).toBeGreaterThanOrEqual(-1e-9);
      expect(y).toBeLessThanOrEqual(36 + 1e-9);
    }
    expect(ESCAPE_MOST).toBe(180);
  });
});

describe("The first ten steps of the page", () => {
  it("are in the order of the chapter, and the wide and the narrow pose of each name the same items", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    expect(CHAPTER_IDS).toHaveLength(20);
    for (const step of scene.steps) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("show no label that has no approved text, on either stage, and every label the scene asked for is in the file of the page", () => {
    for (const id of FIRST_TEN) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
    const approved = textsOf("fractals/julia", "ru");
    expect(LABELS.length).toBeGreaterThan(0);
    expect(LABELS.filter((id) => !approved?.labels[id]?.trim())).toEqual([]);
  });

  it("the words on the pictures are the ones of the table of labels", () => {
    const want: Record<string, string[]> = {
      ask: ["60 лет"],
      filled: ["Остаются", "Убегают", "Множество Жюлиа"],
      zero: ["Остаются", "Множество Жюлиа"],
      inside: ["Цикл из 3"],
      edge: ["Остаётся", "Убегает"],
      two: ["Цикл из 2"],
    };
    for (const [id, words] of Object.entries(want)) {
      for (const narrow of NARROWS) {
        const labels = labelsOf(stateOf(id as (typeof CHAPTER_IDS)[number], {}, narrow));
        for (const w of words) expect(labels, `${id} ${narrow ? "narrow" : "wide"}`).toContain(w);
      }
    }
  });

  it("ask: a page of text with no pictures, the figure of the rabbit, and an arrow between them", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("ask", {}, narrow);
      expect(namesOf(state, "_s_muted")).toHaveLength(9);
      expect(namesOf(state, "g_raster_")).toHaveLength(1);
      expect(namesOf(state, "_r_ink")).toHaveLength(1);
    }
  });

  it("zero: the radius 1 is marked on the axis, from the centre to the unit mark", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("zero", {}, narrow);
      const radius = valuesOf(state, oneOf(state, "_s_two"));
      const box = valuesOf(state, oneOf(state, "g_axes_"));
      const unit = (box.x1 - box.x0) / (JULIA_SPEC.xMax - JULIA_SPEC.xMin);
      expect(Math.abs(radius.x1 - radius.x0)).toBeCloseTo(unit, 6);
    }
  });

  it("small: the slider takes c from 0 to -0,1 + 0,1i, the figure and the point follow it, and the record says c with two digits", () => {
    expect(ACT_RANGE.shift).toMatchObject({ min: 0, max: 1, start: 0 });
    for (const narrow of NARROWS) {
      const [begin, end] = [stateOf("small", { shift: 0 }, narrow), stateOf("small", { shift: 1 }, narrow)];
      const figure = oneOf(end, "_u_moving");
      const [a, b] = [valuesOf(begin, figure), valuesOf(end, figure)];
      near([a.cre, a.cim], [0, 0]);
      near([b.cre, b.cim], C_AT.crumpled);
      near(numbersAt(end, oneOf(end, "small_d_two")), C_AT.crumpled, 5);
      expect(formulasOf(begin)).toEqual([flat("c=0,00+0,00i")]);
      expect(formulasOf(end)).toEqual([flat("c=-0,10+0,10i")]);
      const half = stateOf("small", { shift: 0.5 }, narrow);
      near([valuesOf(half, figure).cre, valuesOf(half, figure).cim], [-0.05, 0.05]);
      expect(formulasOf(half)).toEqual([flat("c=-0,05+0,05i")]);
    }
  });

  it("zoom: each press halves the frame and the window of the enlargement together, and the counter says 1, 2, 4 up to 64", () => {
    expect(ACT_RANGE.zoom).toMatchObject({ min: 0, max: 6, start: 0 });
    for (const narrow of NARROWS) {
      const rows = [0, 1, 2, 3, 4, 5, 6].map((k) => {
        const state = stateOf("zoom", { zoom: k }, narrow);
        const [frame, view] = [valuesOf(state, oneOf(state, "_u_lens")), valuesOf(state, oneOf(state, "_u_zoom_view"))];
        expect(formulasOf(state), `${k}`).toEqual([`\\times${2 ** k}`]);
        return { hw: frame.hw, vw: view.vw, x: view.vx, y: view.vy };
      });
      rows.slice(1).forEach((row, k) => {
        expect(row.hw).toBeCloseTo(rows[k].hw / 2, 9);
        expect(row.vw).toBeCloseTo(rows[k].vw / 2, 9);
        // the window stays on the same point of the edge
        expect([row.x, row.y]).toEqual([rows[0].x, rows[0].y]);
      });
      // the frame is on the edge of the figure
      expect(escapeStep(rows[0].x, rows[0].y, C_AT.crumpled[0], C_AT.crumpled[1])).toBe(-1);
    }
  });

  it("mirror: the second start is -z, and the arrows of the first step of both end at one point, z squared plus c", () => {
    const z: C = [0.3, -0.6];
    for (const narrow of NARROWS) {
      const state = stateOf("mirror", { mirrorRe: z[0], mirrorIm: z[1] }, narrow);
      const second = oneOf(state, "mirror_d_sky");
      near(numbersAt(state, second), [-z[0], -z[1]], 5);
      near(numbersAt(state, oneOf(state, "mirror_d_one")), z, 5);
      const [first, other] = [valuesOf(state, oneOf(state, "mirror_r_one")), valuesOf(state, oneOf(state, "mirror_r_sky"))];
      expect(first.x1).toBeCloseTo(other.x1, 6);
      expect(first.y1).toBeCloseTo(other.y1, 6);
      const want: C = [z[0] * z[0] - z[1] * z[1] + C_AT.crumpled[0], 2 * z[0] * z[1] + C_AT.crumpled[1]];
      near(numbersAt(state, oneOf(state, "mirror_d_ink")), want, 5);
      // the line joins the two starts through the centre
      const line = valuesOf(state, oneOf(state, "mirror_s_muted"));
      expect((line.x0 + line.x1) / 2).toBeCloseTo((first.x0 + other.x0) / 2, 6);
      expect((line.y0 + line.y1) / 2).toBeCloseTo((first.y0 + other.y0) / 2, 6);
    }
    // the same square: z and -z escape together, and so do their orbits from the first step
    for (const at of [[0.3, -0.6], [1.1, 0.2], [0.9, 0.9]] as C[]) expect(escapeStep(at[0], at[1], -0.1, 0.1)).toBe(escapeStep(-at[0], -at[1], -0.1, 0.1));
  });

  it("rabbit: the meeting point is marked, with six smaller ones of the points that go to it", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("rabbit", {}, narrow);
      const dots = namesOf(state, "_d_two");
      expect(dots).toHaveLength(7);
      const big = dots.filter((n) => valuesOf(state, n).size === 6);
      expect(big).toHaveLength(1);
      near(numbersAt(state, big[0]), meetingPoint(C_AT.rabbit), 5);
    }
  });

  it("inside: the orbit of the start the reader holds follows it, and the start and every other point inside come to the same 3 points", () => {
    const start: C = [ACT_START.insideRe, ACT_START.insideIm];
    const home = cycleOf(start, C_AT.rabbit) ?? [];
    expect(home).toHaveLength(3);
    for (const narrow of NARROWS) {
      const state = stateOf("inside", {}, narrow);
      const orbit = valuesOf(state, oneOf(state, "inside_u_orbit_ink"));
      near([orbit.zx, orbit.zy], start, 5);
      const moved = stateOf("inside", { insideRe: 0.1, insideIm: -0.2 }, narrow);
      const after = valuesOf(moved, oneOf(moved, "inside_u_orbit_ink"));
      near([after.zx, after.zy], [0.1, -0.2], 5);
      const dots = namesOf(state, "_d_two").map((n) => numbersAt(state, n));
      expect(dots).toHaveLength(3);
      for (const d of dots) expect(Math.min(...home.map((h) => Math.hypot(h[0] - d[0], h[1] - d[1])))).toBeLessThan(1e-5);
    }
    // from each lobe the orbit comes to the same three points
    const around = cycleOf([0, 0], C_AT.rabbit) ?? [];
    for (const [x, y] of [[-0.25, 0.25], [0.2, 0.55], [-0.45, 0.5], [0.4, 0.1]] as C[]) {
      if (escapeStep(x, y, C_AT.rabbit[0], C_AT.rabbit[1]) >= 0) continue;
      const mine = cycleOf([x, y], C_AT.rabbit) ?? [];
      expect(mine, `${x},${y}`).toHaveLength(3);
      for (const m of mine) expect(Math.min(...around.map((a) => Math.hypot(a[0] - m[0], a[1] - m[1])))).toBeLessThan(1e-5);
    }
  });

  it("edge: at every angle the pair has one start that stays and one that escapes, less than 0,02 apart; the act moves the pair and the labels name the outcomes", () => {
    for (let degrees = 0; degrees < 360; degrees += 1) {
      const pair = pairAt(C_AT.rabbit, degrees);
      expect(escapeStep(pair.a[0], pair.a[1], C_AT.rabbit[0], C_AT.rabbit[1]), `${degrees} stays`).toBe(-1);
      expect(escapeStep(pair.b[0], pair.b[1], C_AT.rabbit[0], C_AT.rabbit[1]), `${degrees} escapes`).toBeGreaterThan(0);
      expect(pair.gap, `${degrees} gap`).toBeLessThan(0.021);
      expect(pair.gap).toBeGreaterThan(0);
    }
    for (const narrow of NARROWS) {
      const [one, other] = [stateOf("edge", { edgeAt: 20 }, narrow), stateOf("edge", { edgeAt: 200 }, narrow)];
      const [kept, gone] = ["edge_d_one", "edge_d_sky"].map((p) => oneOf(one, p));
      near(numbersAt(one, kept), pairAt(C_AT.rabbit, 20).a, 5);
      near(numbersAt(one, gone), pairAt(C_AT.rabbit, 20).b, 5);
      near(numbersAt(other, kept), pairAt(C_AT.rabbit, 200).a, 5);
      // each orbit starts where its dot is
      const orbit = valuesOf(other, oneOf(other, "edge_u_orbit_sky"));
      near([orbit.zx, orbit.zy], pairAt(C_AT.rabbit, 200).b, 5);
      expect(labelsOf(one)).toEqual(expect.arrayContaining(["Остаётся", "Убегает"]));
      expect(formulasOf(one)[0]).toMatch(/^\\Deltaz=0,0\d+$/);
    }
  });

  it("two: the cycle of 2 points, 0 and -1, is marked on the axis with its numbers, and the orbit of the start follows the dragged point", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("two", {}, narrow);
      expect(numbersOf(state).sort()).toEqual(["-1", "0"]);
      const marks = namesOf(state, "_d_two").map((n) => numbersAt(state, n));
      expect(marks.map(([x]) => Math.round(x)).sort()).toEqual([-1, 0]);
      for (const [, y] of marks) expect(y).toBeCloseTo(0, 5);
      const moved = stateOf("two", { twoRe: -0.2, twoIm: 0.1 }, narrow);
      const orbit = valuesOf(moved, oneOf(moved, "two_u_orbit_ink"));
      near([orbit.zx, orbit.zy], [-0.2, 0.1], 5);
    }
    const [x, y] = [ACT_START.twoRe, ACT_START.twoIm];
    expect(escapeStep(x, y, -1, 0)).toBe(-1);
    expect(cycleOf([x, y], C_AT.two)).toHaveLength(2);
  });
});

// --- the second ten steps: thin to next, their acts, and the drags of the page ---

const B = await import("@/scenes/fractals/juliaBActs");
const BK = await import("@/scenes/fractals/juliaBKit");
const { VALUES_SPEC, PLANE_VIEW, VALUES_INSET_VIEW } = await import("@/scenes/fractals/juliaKit");
const { boundaryDimension, boundaryPoints, isWhole, leavesAt, testedValue } = await import("@/systems/juliaSets");
const { EDGE, ROWS, degreesAround, pointerOf } = await import("@/scenes/fractals/juliaPointer");
const { grabRadius } = await import("@/scenes/stage/drag");

const SECOND_TEN = CHAPTER_IDS.slice(10);
const RANGES: Record<string, { min: number; max: number }> = { ...ACT_RANGE, ...B.ACT_RANGE_B };
type Spec ={ xMin: number; xMax: number; yMin: number; yMax: number };
const copy = (c: readonly number[]): C => [c[0], c[1]];
const [CIRCLE, CRUMPLED, RABBIT, BRANCH, DUST] = [C_AT.circle, C_AT.crumpled, C_AT.rabbit, C_AT.branch, C_AT.dust].map(copy);

/** the pair of numbers an item stands at on a plane drawn by the axes item `axes`, for the plane `spec` */
const onPlane = (state: State, axes: string, spec: Spec, name: string): C => {
  const [box, v] = [valuesOf(state, axes), valuesOf(state, name)];
  return [spec.xMin + ((v.x - box.x0) / (box.x1 - box.x0)) * (spec.xMax - spec.xMin), spec.yMin + ((v.y - box.y0) / (box.y1 - box.y0)) * (spec.yMax - spec.yMin)];
};
const heroesAt = (id: (typeof CHAPTER_IDS)[number]): string[] => {
  const hero = scene.steps[INDEX[id]].hero;
  return hero === undefined ? [] : typeof hero === "string" ? [hero] : [...hero];
};
/** the figures of a step that stay, by the number the row of the outcome shows: "Остаётся" or "Убегает" */
const outcomeOf = (state: State): string[] => numbersOf(state).filter((t) => t === "Остаётся" || t === "Убегает");

describe("The second ten steps of the page", () => {
  it("are the ten steps of the chapter after the first ten, the wide and the narrow pose of each name the same items, and none stands empty", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    for (const step of scene.steps.slice(10)) {
      expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
      expect(Object.keys(step.pose).length, `${step.id} is not empty`).toBeGreaterThan(3);
    }
  });

  it("show no label that has no approved text, on either stage, and every extra label is in the file of the page and in the table of the chapter", () => {
    for (const id of SECOND_TEN) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
    const approved = textsOf("fractals/julia", "ru");
    expect(approved?.labels["escape.step"]).toBe("Шаг ухода");
    expect(approved?.labels["edge.at"]).toBe("Место на границе");
  });

  it("the words on the pictures are the ones of the table of labels, and every plane is named by its two axes", () => {
    const want: Record<string, string[]> = {
      thin: ["Вправо", "Вверх"],
      dust: ["Пыль", "Вправо", "Вверх"],
      either: ["Один кусок", "Пыль"],
      test: ["Орбита нуля", "Шаг ухода", "Вправо", "Вверх"],
      try: ["Орбита нуля", "Вправо", "Вверх"],
      walk: ["Орбита нуля", "Вправо", "Вверх"],
      mark: ["Плоскость начал", "Плоскость значений c", "Вправо", "Вверх"],
      map: ["Вправо", "Вверх"],
      dim: ["Размерность границы"],
      next: ["Вправо", "Вверх"],
    };
    for (const [id, words] of Object.entries(want)) {
      for (const narrow of NARROWS) {
        const labels = labelsOf(stateOf(id as (typeof CHAPTER_IDS)[number], {}, narrow));
        for (const w of words) expect(labels, `${id} ${narrow ? "narrow" : "wide"}`).toContain(w);
      }
    }
  });

  it("every number on a picture is written with the decimal sign of the page and with no more than three figures", () => {
    for (const id of SECOND_TEN) {
      for (const narrow of NARROWS) {
        const state = stateOf(id, id === "try" ? { try: 3 } : id === "map" ? { more: 3 } : {}, narrow);
        const texts = [...numbersOf(state), ...formulasOf(state)];
        for (const text of texts) {
          expect(text, `${id}`).not.toMatch(/\d\.\d/);
          for (const digits of text.match(/\d+(?:,\d+)?/g) ?? []) expect(digits.replace(",", "").replace(/^0+/, "").length, `${id}: ${text}`).toBeLessThanOrEqual(3);
        }
      }
    }
  });
});

describe("thin and dust: the figure with no inside, and the figure that has fallen to dust", () => {
  it("thin: the figure for c = i has no solid part to speak of, only its line, and the record names c", () => {
    expect(isWhole(BRANCH)).toBe(true);
    const field = figureLayer(BRANCH, { view: PLANE_VIEW }).data();
    expect(stayCount(field) / (field.cols * field.rows)).toBeLessThan(0.005);
    for (const narrow of NARROWS) {
      const state = stateOf("thin", {}, narrow);
      expect(namesOf(state, "g_raster_")).toHaveLength(1);
      expect(formulasOf(state)).toEqual([flat("c=\\mathrm{i}")]);
    }
  });

  it("dust: each press of the button halves the frame and the window of the enlargement together, on a point of the boundary, and the counter says 1, 2, 4 up to 64", () => {
    expect(B.ACT_RANGE_B.dust).toMatchObject({ min: 0, max: 6, start: 0 });
    for (const narrow of NARROWS) {
      const rows = [0, 1, 2, 3, 4, 5, 6].map((k) => {
        const state = stateOf("dust", { dust: k }, narrow);
        const [frame, view] = [valuesOf(state, oneOf(state, "_u_lens")), valuesOf(state, oneOf(state, "_u_dust_view"))];
        expect(formulasOf(state), `${k}`).toEqual([`\\times${2 ** k}`]);
        return { hw: frame.hw, vw: view.vw, x: view.vx, y: view.vy, c: [view.cre, view.cim] };
      });
      rows.slice(1).forEach((row, k) => {
        expect(row.hw).toBeCloseTo(rows[k].hw / 2, 9);
        expect(row.vw).toBeCloseTo(rows[k].vw / 2, 9);
        expect([row.x, row.y]).toEqual([rows[0].x, rows[0].y]);
      });
      near(rows[0].c as C, DUST, 9);
      // the frame stands on one of the points of the boundary that the step takes back to
      const points = boundaryPoints(DUST, 6);
      expect(Math.min(...points.map(([x, y]) => Math.hypot(x - rows[0].x, y - rows[0].y)))).toBeLessThan(1e-9);
    }
  });

  it("dust: the Cantor dust of the first chapter stands beside the figure, five rows of it, each with twice the pieces of the one above", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("dust", {}, narrow);
      const rows = valuesOf(state, oneOf(state, "_u_dust_rows"));
      expect(rows.gap).toBeGreaterThan(0);
      expect(rows.x1).toBeGreaterThan(rows.x0);
      const item = scene.items[oneOf(state, "_u_dust_rows")];
      const marks = item.kind === "custom" ? (item.marks?.({ st: { unit: 10 } } as never, valuesOf(state, oneOf(state, "_u_dust_rows")) as never) ?? []) : [];
      // 1 + 2 + 4 + 8 + 16 pieces
      expect(marks).toHaveLength(31);
    }
  });
});

describe("either: the two outcomes side by side", () => {
  it("shows the three figures in one piece and the dust at one size, the line between them, and the two names", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("either", {}, narrow);
      const rasters = namesOf(state, "g_raster_").map((n) => valuesOf(state, n));
      expect(rasters).toHaveLength(4);
      for (const r of rasters) {
        expect(r.x1 - r.x0).toBeCloseTo(rasters[0].x1 - rasters[0].x0, 6);
        expect(r.y1 - r.y0).toBeCloseTo(r.x1 - r.x0, 6);
      }
      // the dust is the last: at the right on a wide stage, under the three on a phone
      const dust = rasters[3];
      for (const whole of rasters.slice(0, 3)) {
        if (narrow) expect(dust.y1).toBeLessThan(whole.y0);
        else expect(dust.x0).toBeGreaterThan(whole.x1);
      }
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Один кусок", "Пыль"]));
      expect(namesOf(state, "_s_ink")).toHaveLength(1);
    }
    for (const c of [CIRCLE, RABBIT, BRANCH]) expect(isWhole(c), `${c}`).toBe(true);
    expect(isWhole(DUST)).toBe(false);
  });
});

describe("test and try: the orbit of zero tells the outcome", () => {
  it("test: zero is marked, its orbit for c = 0,3 goes past the circle of radius 2 at the step of the table, and the row says it runs away", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("test", {}, narrow);
      const axes = oneOf(state, "g_axes_");
      const orbit = valuesOf(state, oneOf(state, "test_u_orbit"));
      near([orbit.cre, orbit.cim], DUST, 9);
      expect([orbit.zx, orbit.zy]).toEqual([0, 0]);
      near(onPlane(state, axes, B.TEST_SPEC, oneOf(state, "_d_two")), [0, 0], 5);
      expect(outcomeOf(state)).toEqual(["Убегает"]);
      const step = Number(numbersOf(state).find((t) => /^\d+$/.test(t)));
      expect(step).toBe(zeroEscapes(DUST));
      expect(step).toBeGreaterThanOrEqual(10);
      expect(step).toBeLessThanOrEqual(14);
      expect(formulasOf(state)).toEqual([flat("c=0,3")]);
      // the small figure beside it is the figure for the same c
      const small = valuesOf(state, oneOf(state, "test_u_moving"));
      near([small.cre, small.cim], DUST, 9);
    }
  });

  it("try: the choice sets c in the orbit, in the small figure and in the record, the outcome is the word of the orbit, and the step of leaving stands only where zero leaves", () => {
    expect(B.ACT_RANGE_B.try).toMatchObject({ min: 0, max: 3, start: 0 });
    expect(B.TRY_CHOICES).toEqual([[0, 0], [-1, 0], [-0.123, 0.745], [0.3, 0]]);
    const words = ["Остаётся", "Остаётся", "Остаётся", "Убегает"];
    const records = ["c=0", "c=-1", "c=-0,123+0,745\\mathrm{i}", "c=0,3"];
    for (const narrow of NARROWS) {
      B.TRY_CHOICES.forEach((c, k) => {
        const state = stateOf("try", { try: k }, narrow);
        const orbit = valuesOf(state, oneOf(state, "try_u_orbit"));
        near([orbit.cre, orbit.cim], c, 9);
        const small = valuesOf(state, oneOf(state, "try_u_moving"));
        near([small.cre, small.cim], c, 9);
        expect(outcomeOf(state), `${c}`).toEqual([words[k]]);
        expect(formulasOf(state), `${c}`).toEqual([flat(records[k])]);
        const steps = numbersOf(state).filter((t) => /^\d+$/.test(t));
        if (k === 3) {
          expect(steps).toEqual([String(zeroEscapes(DUST))]);
          expect(Number(steps[0])).toBeGreaterThanOrEqual(10);
          expect(Number(steps[0])).toBeLessThanOrEqual(14);
          expect(labelsOf(state)).toContain("Шаг ухода");
        } else {
          expect(steps, `${c}`).toEqual([]);
          expect(labelsOf(state)).not.toContain("Шаг ухода");
        }
      });
    }
  });
});

describe("walk: the figure falls to dust as c goes along the axis", () => {
  it("the slider takes c from 0 to 0,4 along the horizontal axis: the figure, the point, the orbit of zero and the record follow it, and the outcome changes between 0,25 and 0,26", () => {
    expect(B.ACT_RANGE_B.walk).toMatchObject({ min: 0, max: 0.4, start: 0 });
    for (const narrow of NARROWS) {
      const [left, right] = heroesAt("walk");
      for (const v of [0, 0.1, 0.25, 0.26, 0.4]) {
        const state = stateOf("walk", { walk: v }, narrow);
        near([valuesOf(state, oneOf(state, "walk_u_moving")).cre, valuesOf(state, oneOf(state, "walk_u_moving")).cim], [v, 0], 9);
        near([valuesOf(state, oneOf(state, "walk_u_orbit")).cre, valuesOf(state, oneOf(state, "walk_u_orbit")).cim], [v, 0], 9);
        // the point stands at c on the horizontal axis of the plane of starts
        near(onPlane(state, left, B.STARTS_WIDE, oneOf(state, "walk_d_two")), [v, 0], 4);
        expect(outcomeOf(state), `${v}`).toEqual([v >= 0.26 ? "Убегает" : "Остаётся"]);
        expect(formulasOf(state), `${v}`).toEqual([flat(`c=${String(Number(v.toFixed(2))).replace(".", ",")}`)]);
      }
      expect(right).toBeDefined();
    }
    expect(isWhole([0.25, 0])).toBe(true);
    expect(isWhole([0.26, 0])).toBe(false);
    // the orbit drawn is long enough to be seen leaving at the first value of the slider past the edge
    expect(leavesAt([0.26, 0])).toBeGreaterThan(0);
    expect(leavesAt([0.26, 0])).toBeLessThanOrEqual(60);
  });
});

describe("mark and map: the tested values of c on the plane of values", () => {
  it("mark: two planes, named, the one of starts above or beside the one of values, and the point c with the figure follow the two acts", () => {
    for (const narrow of NARROWS) {
      const [rightAxes, , leftAxes] = heroesAt("mark");
      const state = stateOf("mark", {}, narrow);
      const [a, b] = [valuesOf(state, leftAxes), valuesOf(state, rightAxes)];
      // on a phone the plane of starts stands over the plane of values, on a wide stage at its left
      if (narrow) {
        expect(a.y0).toBeGreaterThan(b.y1);
        expect(Math.abs((a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2)).toBeLessThan(1);
      } else expect(a.x1).toBeLessThan(b.x0);
      const moved = stateOf("mark", { markRe: -1, markIm: 0.5 }, narrow);
      near(onPlane(moved, rightAxes, B.MARK_SPEC, oneOf(moved, "mark_d_one")), [-1, 0.5], 4);
      const figure = valuesOf(moved, oneOf(moved, "mark_u_moving"));
      near([figure.cre, figure.cim], [-1, 0.5], 9);
      near([valuesOf(state, oneOf(state, "mark_u_moving")).cre, valuesOf(state, oneOf(state, "mark_u_moving")).cim], B.MARK_START, 9);
    }
  });

  it("mark: a mark is laid where the point has gone far enough from the last, the marks are the values of the acts, and a solid mark stands where the figure is whole and a ring where it is dust", () => {
    let values: Record<string, number> = actValues(scene);
    const walked: C[] = [[-0.1, 0.1], [-0.05, 0.1], [0.3, 0], [0.31, 0], [0.5, 0.5], [-1, 0]];
    for (const c of walked) values = B.laidAt(values, c);
    // the move of 0,05 and of 0,01 laid none
    expect(B.marksOf(values)).toEqual([[-0.1, 0.1], [0.3, 0], [0.5, 0.5], [-1, 0]]);
    expect(values.markRe).toBe(-1);
    for (const narrow of NARROWS) {
      const state = stateOf("mark", values, narrow);
      const tried = valuesOf(state, oneOf(state, "mark_u_tried"));
      expect(tried.n).toBe(4);
      const drawn = { dots: 0, rings: 0 };
      const ctx = { pen: { dot: () => (drawn.dots += 1), ring: () => (drawn.rings += 1) }, st: { at: (x: number, y: number) => [x, y], unit: 10 } };
      const item = scene.items[oneOf(state, "mark_u_tried")];
      if (item.kind === "custom") item.draw(ctx as never, tried as never);
      // -0,1 + 0,1i and -1 are whole, both far from the name of the axis; 0,3 and 0,5 + 0,5i have fallen to dust, a ring each unless the name of the axis stands over it
      expect(drawn.dots).toBe(2);
      expect(drawn.rings).toBeLessThanOrEqual(2);
    }
    // the slots are taken over when all are full: the oldest mark goes, and the order stays
    let full = actValues(scene);
    for (let k = 0; k < B.MARK_SLOTS + 3; k += 1) full = B.laidAt(full, [-2 + 0.15 * k, 0.5 * ((k % 2) - 0.5)]);
    const marks = B.marksOf(full);
    expect(marks).toHaveLength(B.MARK_SLOTS);
    expect(marks[0][0]).toBeCloseTo(-2 + 0.15 * 3, 9);
    expect(marks[B.MARK_SLOTS - 1][0]).toBeCloseTo(-2 + 0.15 * (B.MARK_SLOTS + 2), 9);
  });

  it("map: each press of the button tests 200 values more, a mark is solid exactly where zero stays, and after three presses the solid marks lie in the shape of the set", () => {
    expect(B.ACT_RANGE_B.more).toMatchObject({ min: 0, max: 5, start: 0 });
    const counts = [0, 1, 2, 3, 4, 5].map((k) => {
      const state = stateOf("map", { more: k }, false);
      return valuesOf(state, oneOf(state, "map_u_tested")).count;
    });
    expect(counts).toEqual([200, 400, 600, 800, 1000, 1200]);
    const tested = BK.testedOf(VALUES_SPEC, 800);
    expect(tested).toHaveLength(800);
    // the marks are the same at every opening of the page
    expect(tested[0].c).toEqual(testedValue(0, VALUES_SPEC));
    const field = valuesLayer(true).data();
    const cellOf = ([x, y]: C): number => {
      const [fx, fy] = [(x - field.view.x) / field.view.w + 0.5, 0.5 - (y - field.view.y) / field.view.w];
      return Math.floor(fy * field.rows) * field.cols + Math.floor(fx * field.cols);
    };
    const inside = tested.filter(({ c }) => Math.abs(c[0] - VALUES_INSET_VIEW.x) < field.view.w / 2 - 0.02 && Math.abs(c[1] - VALUES_INSET_VIEW.y) < field.view.w / 2 - 0.02);
    const agree = inside.filter(({ c, whole }) => (field.shade[cellOf(c)] < 0) === whole).length;
    expect(agree / inside.length).toBeGreaterThan(0.93);
    const solid = tested.filter(({ whole }) => whole).map(({ c }) => c);
    expect(solid.length).toBeGreaterThan(60);
    expect(Math.min(...solid.map(([x]) => x))).toBeGreaterThan(-2);
    expect(Math.max(...solid.map(([x]) => x))).toBeLessThan(0.5);
    expect(Math.max(...solid.map(([, y]) => Math.abs(y)))).toBeLessThan(1.2);
  });

  it("next: the plane of values is painted whole, in the box of the plane of the step before, and the solid part of it is where the marks of that step were solid", () => {
    for (const narrow of NARROWS) {
      const [mapAxes, nextAxes] = [heroesAt("map")[0], heroesAt("next")[0]];
      expect(mapAxes).toBe(nextAxes);
      const [a, b] = [valuesOf(stateOf("map", {}, narrow), mapAxes), valuesOf(stateOf("next", {}, narrow), nextAxes)];
      for (const key of ["x0", "y0", "x1", "y1"]) expect(a[key], key).toBeCloseTo(b[key], 9);
      const state = stateOf("next", {}, narrow);
      expect(namesOf(state, "g_raster_")).toHaveLength(1);
      expect(namesOf(state, "map_u_tested")).toHaveLength(0);
    }
  });
});

describe("dim: the dimension of the boundary of three figures, by the count of cells", () => {
  it("is about 1 for the circle, larger for the crumpled circle and larger still for the branching line, and the rows show them with the decimal sign of the page", () => {
    const dims = [CIRCLE, CRUMPLED, BRANCH].map((c) => boundaryDimension(c));
    expect(dims[0]).toBeGreaterThanOrEqual(0.95);
    expect(dims[0]).toBeLessThanOrEqual(1.05);
    expect(dims[1]).toBeGreaterThan(dims[0]);
    expect(dims[2]).toBeGreaterThan(dims[1]);
    expect(dims[2]).toBeLessThan(2);
    for (const narrow of NARROWS) {
      const state = stateOf("dim", {}, narrow);
      expect(numbersOf(state)).toEqual(dims.map((d) => d.toFixed(2).replace(".", ",")));
      expect(labelsOf(state).filter((w) => w === "Размерность границы")).toHaveLength(3);
      // the three figures are one size
      const rasters = namesOf(state, "g_raster_").map((n) => valuesOf(state, n));
      expect(rasters).toHaveLength(3);
      for (const r of rasters) expect(r.x1 - r.x0).toBeCloseTo(rasters[0].x1 - rasters[0].x0, 6);
    }
  });
});

describe("the drags of the page", () => {
  it("every dragged point is taken by a press near it and not exactly on it, set by the moves, held to its plane and to the limit of its step, and let go on release", () => {
    for (const row of ROWS) {
      for (const narrow of NARROWS) {
        const start = actValues(scene);
        const state = stateOf(row.step as (typeof CHAPTER_IDS)[number], {}, narrow);
        const heroes = heroesAt(row.step as (typeof CHAPTER_IDS)[number]);
        const [axes, dot] = [valuesOf(state, heroes[row.axes]), valuesOf(state, heroes[row.dot])];
        const radius = grabRadius(narrow);
        let values: Record<string, number> = { ...start };
        const at = { step: { id: row.step }, values, change: (next: Record<string, number>) => (values = next) };
        const pointer = pointerOf(scene, { pointOf: (x, y) => ({ x, y, narrow }), layerValues: (name) => valuesOf(state, name) });
        // a press far from the point takes nothing
        pointer.onDrag(dot.x + 3 * radius, dot.y, at);
        expect(values, `${row.step} far`).toEqual(start);
        pointer.onRelease();
        // a press within the reach takes the point and keeps its distance: the point does not jump under it
        pointer.onDrag(dot.x + 0.6 * radius, dot.y, at);
        const unit = (axes.x1 - axes.x0) / ((row.plane === "starts" ? JULIA_SPEC : B.MARK_SPEC).xMax - (row.plane === "starts" ? JULIA_SPEC : B.MARK_SPEC).xMin);
        expect(values[row.across], `${row.step} press`).toBeCloseTo(start[row.across], 2);
        // a move by a few units sets the number across by that much over the unit
        at.values = values;
        pointer.onDrag(dot.x + 0.6 * radius + 2, dot.y, at);
        expect(values[row.across], `${row.step} move`).toBeCloseTo(start[row.across] + 2 / unit, 2);
        // far outside, the point is held to its plane and to the limit
        at.values = values;
        pointer.onDrag(dot.x + 0.6 * radius + 1000, dot.y, at);
        const reach = row.limit ?? Infinity;
        expect(values[row.across], `${row.step} held`).toBeLessThanOrEqual(Math.min(RANGES[row.across].max, reach) + 1e-9);
        pointer.onRelease();
        // after the release a press far away takes nothing again
        const before = { ...values };
        pointer.onDrag(dot.x + 5 * radius, dot.y + 5 * radius, at);
        expect(values).toEqual(before);
      }
    }
  });

  it("mark: a drag lays a mark where it begins and one each time the point has gone far enough on, in the same slots a slider writes", () => {
    const state = stateOf("mark", {});
    const [rightAxes, dotName] = heroesAt("mark");
    const [axes, dot] = [valuesOf(state, rightAxes), valuesOf(state, dotName)];
    let values: Record<string, number> = actValues(scene);
    const at = { step: { id: "mark" }, values, change: (next: Record<string, number>) => (values = next) };
    const pointer = pointerOf(scene, { pointOf: (x, y) => ({ x, y, narrow: false }), layerValues: (name) => valuesOf(state, name) });
    const unit = (axes.x1 - axes.x0) / (B.MARK_SPEC.xMax - B.MARK_SPEC.xMin);
    pointer.onDrag(dot.x, dot.y, at);
    expect(values.markN).toBe(1);
    at.values = values;
    pointer.onDrag(dot.x + 0.05 * unit, dot.y, at);
    expect(values.markN).toBe(1);
    at.values = values;
    pointer.onDrag(dot.x + 0.5 * unit, dot.y, at);
    expect(values.markN).toBe(2);
    expect(B.marksOf(values)).toHaveLength(2);
    expect(B.marksOf(values)[1][0]).toBeCloseTo(B.MARK_START[0] + 0.5, 2);
  });

  it("edge: the pair is taken near either of its two starts and goes round the figure with the pointer, one angle in whole degrees", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("edge", {}, narrow);
      const heroes = heroesAt("edge");
      expect(heroes).toHaveLength(3);
      const axes = valuesOf(state, heroes[EDGE.axes]);
      const centre: [number, number] = [(axes.x0 + axes.x1) / 2, (axes.y0 + axes.y1) / 2];
      const radius = grabRadius(narrow);
      for (const k of EDGE.dots) {
        const dot = valuesOf(state, heroes[k]);
        let values: Record<string, number> = actValues(scene);
        const at = { step: { id: "edge" }, values, change: (next: Record<string, number>) => (values = next) };
        const pointer = pointerOf(scene, { pointOf: (x, y) => ({ x, y, narrow }), layerValues: (name) => valuesOf(state, name) });
        // a press within the reach of either start takes the pair, and the pointer carries it to the angle 100: the pair stands where the ray through the pointer meets the edge
        pointer.onDrag(dot.x + 0.5 * radius, dot.y, at);
        const reach = Math.hypot(dot.x + 0.5 * radius - centre[0], dot.y - centre[1]);
        at.values = values;
        // the pointer keeps the distance it had from the point, so it stands that far to the right of the place the point is carried to
        pointer.onDrag(centre[0] + reach * Math.cos((100 * Math.PI) / 180) + 0.5 * radius, centre[1] + reach * Math.sin((100 * Math.PI) / 180), at);
        expect(Number.isInteger(values.edgeAt)).toBe(true);
        expect(Math.abs(values.edgeAt - 100)).toBeLessThanOrEqual(6);
        pointer.onRelease();
        // a press far from both starts takes nothing
        const before = { ...values };
        pointer.onDrag(dot.x + 5 * radius, dot.y + 5 * radius, at);
        expect(values).toEqual(before);
      }
    }
    expect(degreesAround([0, 0], [1, 0])).toBe(0);
    expect(degreesAround([0, 0], [0, 1])).toBe(90);
    expect(degreesAround([0, 0], [-1, 0])).toBe(180);
    expect(degreesAround([0, 0], [0, -1])).toBe(270);
    expect(degreesAround([1, 1], [1.5, 0.5])).toBe(315);
  });
});
