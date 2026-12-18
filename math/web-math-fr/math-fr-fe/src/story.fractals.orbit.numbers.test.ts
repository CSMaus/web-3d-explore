import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { Point } from "@/scenes/stage/geometry";
import type { State } from "@/scenes/stage/types";
import { abs, degrees, fromDegrees, holdCircle, holdDisc, holdIn, iterate, squares } from "@/systems/complex";
import type { C } from "@/systems/complex";

/**
 * every number the first ten steps of the page on iteration on the plane state, recomputed from the maths of the chapter (`src/systems/complex.ts`) and read from the
 * settled scene: the table of numbers of the chapter, the new functions of the maths, and the numbers each step puts on its picture with what each act changes. the
 * page is read in Russian, the language its texts are written in: the scene takes the words of its labels when it is loaded, so the language is set before it is
 */
await i18n.changeLanguage("ru");
const { LABELS, scene } = await import("@/scenes/fractals/orbit");
const { ACT_RANGE, DRAGS, HOLD, INSIDE_LIMIT, LINE_DRAG, START, SUM_PLANE, UNIT_PLANE } = await import("@/scenes/fractals/orbitActs");
const { CHAPTER_IDS } = await import("@/storylines/fractals/orbit");

const NARROWS = [false, true];
const SHOWN = 0.5;
const BRACKETED = /^\[.+\]$/;
const FIRST_TEN = CHAPTER_IDS.slice(0, 10);
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
type Plane = { xMin: number; xMax: number; yMin: number; yMax: number };

const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State => settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 6, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
const names = (state: State, pattern: RegExp, kind?: string): string[] =>
  Object.keys(scene.items)
    .filter((n) => pattern.test(n) && (kind === undefined || scene.items[n].kind === kind) && shown(state, n))
    .sort((a, b) => Number(a.match(/(\d+)$/)?.[1]) - Number(b.match(/(\d+)$/)?.[1]));
/** the dots of a step in a role, in the order they were named */
const dotsOf = (state: State, id: string, tone: string): string[] => names(state, new RegExp(`^(?:${id}|p\\d)_d_${tone}_\\d+$`), "dot");
const at = (state: State, name: string): Point => [valuesOf(state, name).x, valuesOf(state, name).y];
/** the numbers a stage point stands for on the plane drawn in the state */
function numbersAt(state: State, plane: Plane, point: Point): C {
  const axes = names(state, /^g_axes_\d+$/, "custom")[0];
  const b = valuesOf(state, axes);
  return [plane.xMin + ((point[0] - b.x0) / (b.x1 - b.x0)) * (plane.xMax - plane.xMin), plane.yMin + ((point[1] - b.y0) / (b.y1 - b.y0)) * (plane.yMax - plane.yMin)];
}
const unitLength = (state: State, plane: Plane): number => {
  const b = valuesOf(state, names(state, /^g_axes_\d+$/, "custom")[0]);
  return (b.x1 - b.x0) / (plane.xMax - plane.xMin);
};
const numbersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [def.format(valuesOf(state, name).value)] : []));
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name]] : []));
/** the tex of the formulas a state shows without colours, braces and spaces, so a formula and what it is made from compare */
const flat = (tex: string): string => tex.replace(/\\textcolor\{[^}]*\}/g, "").replace(/[{}\s]/g, "");
const formulasOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(state, name) ? [flat(state.texts[name])] : []));
const close = (a: C, b: C, digits = 2): void => {
  expect(a[0]).toBeCloseTo(b[0], digits);
  expect(a[1]).toBeCloseTo(b[1], digits);
};

describe("The table of numbers of the chapter", () => {
  it("the square on a line: from 0.5 it is 0.25, 0.0625, 0.0039; from 2 it is 4, 16, 256; from 1 it stays 1", () => {
    const line = (x: number) => squares([x, 0], 4).map((z) => z[0]);
    expect(line(0.5).slice(1).map((v) => Number(v.toFixed(4)))).toEqual([0.25, 0.0625, 0.0039]);
    expect(line(2).slice(1)).toEqual([4, 16, 256]);
    expect(line(1)).toEqual([1, 1, 1, 1]);
  });

  it("the number i is at distance 1 and angle 90 degrees; its square is at distance 1 and angle 180 degrees, which is -1", () => {
    const i: C = [0, 1];
    expect([abs(i), degrees(i)]).toEqual([1, 90]);
    const [, minusOne] = squares(i, 2);
    expect(abs(minusOne)).toBeCloseTo(1, 9);
    expect(degrees(minusOne)).toBeCloseTo(180, 9);
    close(minusOne, [-1, 0], 9);
  });

  it("the point at distance 0.9 and angle 30 degrees: its squares are at 0.81 and 60, 0.66 and 120, 0.43 and 240", () => {
    const path = squares(START.square, 4).slice(1);
    expect(path.map((z) => Number(abs(z).toFixed(2)))).toEqual([0.81, 0.66, 0.43]);
    expect(path.map((z) => Math.round(degrees(z)))).toEqual([60, 120, 240]);
  });

  it("two points on the circle at 40 and 41 degrees: the difference of their angles is 1, 2, 4, 8, 16, 32", () => {
    const [a, b] = [squares(fromDegrees(1, 40), 6), squares(fromDegrees(1, 41), 6)];
    expect(a.map((z, k) => Math.round(degrees(b[k]) - degrees(z)))).toEqual([1, 2, 4, 8, 16, 32]);
  });

  it("the step with c = -1 from zero is 0, -1, 0, -1", () => {
    expect(iterate([0, 0], [-1, 0], 4).map((z) => z[0])).toEqual([0, -1, 0, -1]);
  });
});

describe("The new functions of the maths of points", () => {
  it("degrees and fromDegrees go back and forth, the angle from 0 up to 360", () => {
    for (const d of [0, 30, 90, 180, 240, 359]) expect(degrees(fromDegrees(2, d))).toBeCloseTo(d, 9);
    expect(degrees([1, -1e-17])).toBe(0);
    expect(abs(fromDegrees(0.8, 33))).toBeCloseTo(0.8, 9);
  });

  it("squares gives the start and then each square; iterate gives the orbit of z^2 + c with none left out however far it goes", () => {
    expect(squares([0.5, 0], 3)).toEqual([[0.5, 0], [0.25, 0], [0.0625, 0]]);
    const far = iterate([3, 0], [0, 0], 4);
    expect(far.map((z) => z[0])).toEqual([3, 9, 81, 6561]);
  });

  it("holdIn draws a point back along its ray into a box; holdDisc into a disc; holdCircle onto a circle", () => {
    const box = { xMin: -2, xMax: 2, yMin: -1, yMax: 1 };
    close(holdIn([4, 2], box), [2, 1], 9);
    close(holdIn([4, 1], box), [2, 0.5], 9);
    expect(holdIn([1, 0.5], box)).toEqual([1, 0.5]);
    close(holdIn([-8, 0], box), [-2, 0], 9);
    close(holdDisc([3, 4], 1), [0.6, 0.8], 9);
    expect(holdDisc([0.3, 0.4], 1)).toEqual([0.3, 0.4]);
    close(holdCircle([0.3, 0.4], 1), [0.6, 0.8], 9);
    expect(holdCircle([0, 0], 1)).toEqual([1, 0]);
  });
});

describe("The first ten steps of the page", () => {
  it("are in the order of the chapter, and the wide and the narrow pose of each name the same items", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    for (const step of scene.steps.slice(0, 10)) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("show no label that has no approved text, on either stage", () => {
    for (const id of FIRST_TEN) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
    const approved = textsOf("fractals/orbit", "ru");
    expect(LABELS.length).toBeGreaterThan(0);
    expect(LABELS.filter((id) => !approved?.labels[id]?.trim())).toEqual([]);
  });

  it("every act of the first ten steps has a range, and every act with a range is held by a step", () => {
    const held = new Set(scene.steps.slice(0, 10).flatMap((s) => s.acts ?? []));
    expect([...held].sort()).toEqual(Object.keys(ACT_RANGE).sort());
    for (const name of Object.keys(ACT_RANGE)) expect(scene.acts?.[name], name).toBeDefined();
    // each drag names two acts of the table, and the two acts of a point are held by the step the drag names
    for (const drag of DRAGS) expect(scene.steps[INDEX[drag.step]].acts, drag.step).toEqual(expect.arrayContaining([drag.across, drag.up]));
    expect(scene.steps[INDEX[LINE_DRAG.step]].acts).toContain(LINE_DRAG.act);
  });

  it("ask: three chains stand together, the line holds the numbers 0, 0,5, 1, 2 and 4, and each chain has its hops", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("ask", {}, narrow);
      expect(numbersOf(state).sort(), narrow ? "narrow" : "wide").toEqual(["0", "0,5", "1", "2", "4"]);
      // 0.5 to 0.25 to 0.0625 to 0, and 2 to 4 and off the line: five hops; 1 stays: one loop; seven dots of the chains
      expect(names(state, /_u_hop_/, "custom")).toHaveLength(5);
      expect(names(state, /_u_loop_/, "custom")).toHaveLength(1);
      expect(Object.keys(scene.items).filter((n) => /^p0_d_/.test(n) && shown(state, n))).toHaveLength(7);
    }
  });

  it("line: the chain of x, x^2, x^4 goes to zero from the positive side for the start at -0.5, and runs to the end of the line for a start beyond 1", () => {
    for (const narrow of NARROWS) {
      const run = (x: number) => {
        const state = stateOf("line", { line: x }, narrow);
        const ticks = (v: number) => at(state, Object.keys(scene.items).filter((n) => scene.items[n].kind === "number" && shown(state, n) && valuesOf(state, n).value === v)[0])[0];
        const [zero, one] = [ticks(0), ticks(1)];
        const dots = names(state, /^line_d_sky_\d+$/, "dot").map((n) => (at(state, n)[0] - zero) / (one - zero));
        return { dots, ends: [ticks(-2), ticks(2)].map((t) => (t - zero) / (one - zero)) };
      };
      const half = run(-0.5);
      expect(half.dots.slice(0, 4).map((v) => Number(v.toFixed(4)))).toEqual([-0.5, 0.25, 0.0625, 0.0039]);
      expect(half.dots[1]).toBeGreaterThan(0);
      const far = run(1.5);
      expect(far.dots[0]).toBeCloseTo(1.5, 3);
      expect(far.dots[2]).toBeCloseTo(far.ends[1], 3);
      expect(far.dots[5]).toBeCloseTo(far.ends[1], 3);
      // the start is held to the line: an act beyond its end stands at the end
      expect(run(5).dots[0]).toBeCloseTo(2, 3);
    }
  });

  it("plane: the point 3 + 2i has its two dashed lines, the numbers 3 and 2, the record 3 + 2i in the colours of its two parts, and the name of the kind of number", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("plane", {}, narrow);
      expect(numbersOf(state).filter((t) => t === "3" || t === "2"), narrow ? "narrow" : "wide").toHaveLength(2);
      expect(formulasOf(state)).toEqual(["3+2\\mathrmi"]);
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Вправо", "Вверх", "Комплексное число"]));
      const dot = dotsOf(state, "plane", "one")[0];
      close(numbersAt(state, SUM_PLANE, at(state, dot)), [3, 2], 6);
      expect(names(state, /_u_dashed_/, "custom")).toHaveLength(2);
      // the colours of the record are those of the two dashed lines
      const tex = Object.entries(scene.items).filter(([n, d]) => d.kind === "formula" && shown(state, n)).map(([n]) => state.texts[n])[0];
      expect(tex.match(/#[0-9a-f]{6}/g)).toHaveLength(2);
    }
  });

  it("add: the numbers of the record follow the two points, the sum point stands at their sum, and the carried arrow ends there", () => {
    for (const narrow of NARROWS) {
      const values = { addAx: 1.5, addAy: -0.5, addBx: 2.5, addBy: 1 };
      const state = stateOf("add", values, narrow);
      const [a, b, sum] = ["one", "sky", "two"].map((tone) => dotsOf(state, "add", tone)[0]);
      close(numbersAt(state, SUM_PLANE, at(state, a)), [1.5, -0.5], 1);
      close(numbersAt(state, SUM_PLANE, at(state, b)), [2.5, 1], 1);
      close(numbersAt(state, SUM_PLANE, at(state, sum)), [4, 0.5], 1);
      expect(formulasOf(state)).toEqual(["1,5+2,5=4", "(-0,5)\\mathrmi+1\\mathrmi=0,5\\mathrmi"]);
      const carried = names(state, /^add_r_sky1_\d+$/, "custom").map((n) => valuesOf(state, n)).find((v) => Math.abs(v.x1 - at(state, sum)[0]) < 1e-6);
      expect(carried, "the second arrow ends at the sum").toBeDefined();
      const first = valuesOf(state, names(state, /^add_r_one1_\d+$/, "custom")[0]);
      expect([carried?.x0, carried?.y0].map((v) => Number(v?.toFixed(6)))).toEqual([first.x1, first.y1].map((v) => Number(v.toFixed(6))));
    }
  });

  it("polar: the readout follows the point: distance 1.5 and angle 90 for the point (0, 1.5), and the segment and the arc go with it", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("polar", { polarX: 0, polarY: 1.5 }, narrow);
      expect(formulasOf(state)).toEqual(["1,5", "90\\text°"]);
      const dot = dotsOf(state, "polar", "one")[0];
      const seg = valuesOf(state, names(state, /^polar_s_one2_\d+$/, "segment")[0]);
      expect([seg.x1, seg.y1].map((v) => Number(v.toFixed(6)))).toEqual(at(state, dot).map((v) => Number(v.toFixed(6))));
      const arc = valuesOf(state, names(state, /^polar_u_arc_sky_\d+$/, "custom")[0]);
      expect(arc.a1).toBeCloseTo(Math.PI / 2, 6);
      expect(labelsOf(state)).toEqual(expect.arrayContaining(["Расстояние", "Угол"]));
    }
  });

  it("multiply: the distances are multiplied and the angles added, 1,5 x 1,2 = 1,8 and 30 + 50 = 80, and the product stands at distance 1.8 and angle 80", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("multiply", {}, narrow);
      expect(formulasOf(state)).toEqual(["1,5\\times1,2=1,8", "30\\text°+50\\text°=80\\text°"]);
      const product = numbersAt(state, UNIT_PLANE, at(state, dotsOf(state, "multiply", "two")[0]));
      expect(abs(product)).toBeCloseTo(1.8, 1);
      expect(degrees(product)).toBeCloseTo(80, 0);
      // the calculation follows the points: 1 x 1 at 90 and 180
      const moved = stateOf("multiply", { mulAx: 0, mulAy: 1, mulBx: -1, mulBy: 0 }, narrow);
      expect(formulasOf(moved)).toEqual(["1\\times1=1", "90\\text°+180\\text°=270\\text°"]);
    }
  });

  it("i: the turn from i to -1 is drawn by moving and ends at 180 degrees, the number -1 comes in, and the calculations stand on the picture", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("i", {}, narrow);
      const turn = valuesOf(state, names(state, /_u_turn_/, "custom")[0]);
      expect(turn.a0).toBeCloseTo(Math.PI / 2, 9);
      expect(turn.a1).toBeCloseTo(Math.PI, 9);
      // the turn is a cue that takes more than a second, so it is seen as a movement
      const cues = narrow ? scene.steps[INDEX.i].narrowCues : scene.steps[INDEX.i].cues;
      expect(cues?.some((cue) => cue.prop === "a1" && (cue.over ?? 0) >= 1)).toBe(true);
      expect(numbersOf(state)).toContain("−1");
      expect(formulasOf(state)).toEqual(["\\mathrmi\\times\\mathrmi=-1", "1\\times1=1", "90\\text°+90\\text°=180\\text°"]);
      const [i, minusOne] = [dotsOf(state, "i", "one")[0], dotsOf(state, "i", "two")[0]];
      close(numbersAt(state, UNIT_PLANE, at(state, i)), [0, 1], 6);
      close(numbersAt(state, UNIT_PLANE, at(state, minusOne)), [-1, 0], 6);
    }
  });

  it("square: the distance is squared and the angle doubled, 0,5 x 0,5 on a point at 45 degrees; a point on the unit circle has its square on it", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("square", { squareX: 0.5, squareY: 0.5 }, narrow);
      expect(formulasOf(state)).toEqual(["0,71^2=0,5", "2\\times45\\text°=90\\text°"]);
      const [p, q] = ["one", "two"].map((tone) => numbersAt(state, UNIT_PLANE, at(state, dotsOf(state, "square", tone)[0])));
      close(q, [0, 0.5], 6);
      expect(abs(p)).toBeCloseTo(Math.SQRT1_2, 6);
      // a point on the unit circle at 50 degrees: its square is on the circle, at 100
      const on = fromDegrees(1, 50);
      const circle = stateOf("square", { squareX: on[0], squareY: on[1] }, narrow);
      const result = numbersAt(circle, UNIT_PLANE, at(circle, dotsOf(circle, "square", "two")[0]));
      expect(abs(result)).toBeCloseTo(1, 6);
      expect(degrees(result)).toBeCloseTo(100, 4);
      // the circle stands as a side item
      const ring = names(circle, /_u_circle_muted_/, "custom")[0];
      expect(valuesOf(circle, ring).side).toBe(1);
      expect(valuesOf(circle, ring).r).toBeCloseTo(unitLength(circle, UNIT_PLANE), 6);
    }
  });

  it("orbit: the three points after 0,9 at 30 degrees stand at 0,81 and 60, 0,66 and 120, 0,43 and 240, and are numbered 1, 2, 3", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("orbit", {}, narrow);
      const numbers = numbersOf(state);
      expect(numbers.filter((t) => ["0,9", "0,81", "0,66", "0,43"].includes(t)).sort()).toEqual(["0,43", "0,66", "0,81", "0,9"]);
      expect(numbers.filter((t) => t.endsWith("°")).sort()).toEqual(["120°", "240°", "30°", "60°"]);
      const points = dotsOf(state, "orbit", "two").map((n) => numbersAt(state, UNIT_PLANE, at(state, n)));
      expect(points.map((z) => Number(abs(z).toFixed(2)))).toEqual([0.81, 0.66, 0.43]);
      expect(points.map((z) => Math.round(degrees(z)))).toEqual([60, 120, 240]);
      expect(names(state, /_u_step_\d+$/, "number").map((n) => valuesOf(state, n).value)).toEqual([1, 2, 3]);
      expect(labelsOf(state)).toContain("Орбита");
      expect(names(state, /^p\d_r_two1_\d+$/, "custom")).toHaveLength(3);
    }
  });

  it("inside: the start is held inside the circle, the orbit has more than eight points that are apart, and the disc and the circle are drawn", () => {
    expect(HOLD.inside([3, 4])[0] ** 2 + HOLD.inside([3, 4])[1] ** 2).toBeCloseTo(INSIDE_LIMIT ** 2, 9);
    expect(HOLD.none([3, 4])).toEqual([3, 4]);
    for (const narrow of NARROWS) {
      const state = stateOf("inside", {}, narrow);
      const unit = unitLength(state, UNIT_PLANE);
      const orbit = dotsOf(state, "inside", "two").map((n) => numbersAt(state, UNIT_PLANE, at(state, n)));
      expect(orbit).toHaveLength(12);
      expect(orbit.filter((z) => abs(z) > 0.02).length, "points of the orbit that are apart").toBeGreaterThanOrEqual(8);
      // the start of the orbit is the point drawn, inside the circle
      const start = numbersAt(state, UNIT_PLANE, at(state, dotsOf(state, "inside", "one")[0]));
      close(start, START.inside, 6);
      expect(abs(start)).toBeLessThan(1);
      // an act that sets the start outside the circle puts the drawn start at the limit, and the orbit follows it
      const outside = stateOf("inside", { insideX: 2, insideY: 0 }, narrow);
      const held = numbersAt(outside, UNIT_PLANE, at(outside, dotsOf(outside, "inside", "one")[0]));
      expect(abs(held)).toBeCloseTo(INSIDE_LIMIT, 6);
      const next = numbersAt(outside, UNIT_PLANE, at(outside, dotsOf(outside, "inside", "two")[0]));
      expect(abs(next)).toBeCloseTo(INSIDE_LIMIT ** 2, 6);
      const disc = names(state, /_u_disc_two_/, "custom")[0];
      expect(valuesOf(state, disc).r).toBeCloseTo(unit, 6);
      expect(labelsOf(state)).toContain("Остаются");
    }
  });

  it("write numbers with the decimal sign of the page and no number longer than three figures, on both stages", () => {
    for (const id of FIRST_TEN) {
      for (const narrow of NARROWS) {
        const state = stateOf(id, {}, narrow);
        for (const text of numbersOf(state)) {
          expect(text, `${id} ${text}`).not.toMatch(/\d\.\d/);
          expect(text.replace(/\D/g, "").length, `${id} ${text}`).toBeLessThanOrEqual(3);
        }
      }
    }
  });
});
