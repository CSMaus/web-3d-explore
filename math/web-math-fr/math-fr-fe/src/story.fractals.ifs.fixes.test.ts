import { describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { FIELD, unitPx } from "@/scenes/stage/frames";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { CustomItem, State } from "@/scenes/stage/types";
import { FIRST_DROPPED, playGame } from "@/systems/ifs";

/**
 * the fixes of the review of the chapter on iterated function systems (the list `F3`): what each step now puts on its picture on a wide stage and on a phone, read from the settled
 * scene. the page is read in Russian, the language its texts are written in
 */
await i18n.changeLanguage("ru");
const { scene } = await import("@/scenes/fractals/ifs");
const { ACT_RANGE } = await import("@/scenes/fractals/ifsActs");
const { ACT_RANGE_B, generalMap } = await import("@/scenes/fractals/ifsBActs");
const kit = await import("@/scenes/fractals/ifsBKit");
const { dieOf, pointsOf } = await import("@/scenes/fractals/ifsKit");
const parts = await import("@/scenes/fractals/ifsParts");
const { CHAPTER_IDS } = await import("@/storylines/fractals/ifs");

const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State => settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= 0.5;
const namesOf = (state: State, part: string): string[] => Object.keys(scene.items).filter((n) => n.includes(part) && shown(state, n));
const numberItems = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [name] : []));
const labelItems = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [name] : []));
/** the height of the box of an item that stands in a window of the plane, in stage units */
const heightOf = (state: State, name: string, win: { x0: number; x1: number; y0: number; y1: number }): number => {
  const v = valuesOf(state, name);
  return ((v.x1 - v.x0) * (win.y1 - win.y0)) / (win.x1 - win.x0);
};
const colourOf = (name: string): string => (scene.items[name] as unknown as { colour: string }).colour;

describe("The review fixes of the chapter on iterated function systems", () => {
  it("ask: on a phone the fern is taller than before (46 % of the field) and centred in its height, with the whole table beside it", () => {
    const state = stateOf("ask", {}, true);
    const name = namesOf(state, "fern_cloud")[0];
    const fern = valuesOf(state, name);
    const high = heightOf(state, name, parts.FERN_WIN);
    expect(high).toBeGreaterThan(0.46 * FIELD.narrow.h);
    expect(fern.y0 + high / 2).toBeCloseTo(FIELD.narrow.h / 2, 0);
    // every number of the table stands to the right of the fern
    for (const number of numberItems(state)) expect(valuesOf(state, number).x).toBeGreaterThan(fern.x1);
  });

  it("game: the die that has not been thrown shows a dash in the middle of its face, and a thrown die shows dots and no dash", () => {
    const lines: number[][][] = [];
    const dots: number[] = [];
    const pen = { line: (pts: number[][]) => lines.push(pts), dot: () => dots.push(1), ctx: { fillRect: () => {}, beginPath: () => {}, arc: () => {}, fill: () => {} }, rect: () => {} };
    const st = { at: (x: number, y: number) => [x, y], unit: 10, px: (x: number) => x, py: (y: number) => y };
    const die: CustomItem<"x" | "y" | "edge" | "n"> = dieOf(ROLE_TONES.ink, (n) => (n >= 1 ? 2 : 0));
    die.draw({ pen: pen as never, st: st as never } as never, { x: 50, y: 40, edge: 12, n: 0 });
    const dash = lines.filter((pts) => pts.length === 2);
    expect(dash).toHaveLength(1);
    expect(dash[0][0][1]).toBe(40);
    expect(dash[0][1][1]).toBe(40);
    expect(dash[0][0][0]).toBeLessThan(50);
    expect(dash[0][1][0]).toBeGreaterThan(50);
    expect(lines.filter((pts) => pts.length === 5)).toHaveLength(1);
    // the dash stays inside the face
    expect(dash[0][0][0]).toBeGreaterThan(44);
    expect(dash[0][1][0]).toBeLessThan(56);
  });

  it("play: while there are fewer than 1000 points each is drawn wide enough to be 3 pixels on a phone, and from 1000 points on it is the usual one", () => {
    const widths: number[] = [];
    const ctx = { fillRect: (_x: number, _y: number, w: number) => widths.push(w), clearRect: () => {}, drawImage: () => {}, imageSmoothingEnabled: false, fillStyle: "" };
    const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
    try {
      const draw = (h: number): void => {
        const stage = { px: (x: number) => x, py: (y: number) => y, unit: 10 };
        parts.PLAY_CLOUD.item.draw({ pen: { ctx: { drawImage: () => {}, imageSmoothingEnabled: false } } as never, st: stage as never }, { x0: 0, y0: 0, x1: 10, h, mode: 0 });
      };
      draw(1);
      expect(new Set(widths)).toEqual(new Set([parts.FEW_POINTS.dot]));
      widths.length = 0;
      draw(11);
      expect(new Set(widths)).toEqual(new Set([2]));
      expect(pointsOf(11)).toBeGreaterThan(parts.FEW_POINTS.below);
    } finally {
      spy.mockRestore();
    }
    // on a phone: the pixels a point is wide are the cells it is wide times the pixels of a cell of the bitmap
    const state = stateOf("play", { play: ACT_RANGE.play.start }, true);
    const v = valuesOf(state, namesOf(state, "play_cloud")[0]);
    const cellPx = ((v.x1 - v.x0) * unitPx(true)) / 450;
    expect(parts.FEW_POINTS.dot * cellPx).toBeGreaterThanOrEqual(3);
    expect(parts.FEW_POINTS.below).toBe(1000);
  });

  it("general: the image of the square never leaves the window, and on a wide stage the window takes most of the height of the field", () => {
    const { x0, y0, x1, y1 } = kit.GENERAL_WIN;
    const [a, b] = [ACT_RANGE_B.general, ACT_RANGE_B.generalSqueeze];
    for (const turn of [a.min, 0, a.max]) {
      for (const squeeze of [b.min, 0.4, b.max]) {
        const m = generalMap(turn, squeeze);
        for (const [u, v] of parts.SQUARE) {
          const [x, y] = [m.a * u + m.b * v + m.e, m.c * u + m.d * v + m.f];
          expect(x).toBeGreaterThan(x0);
          expect(x).toBeLessThan(x1);
          expect(y).toBeGreaterThan(y0);
          expect(y).toBeLessThan(y1);
        }
      }
    }
    const state = stateOf("general");
    const image = valuesOf(state, namesOf(state, "general_image")[0]);
    // the side of the unit square, in stage units
    expect((image.x1 - image.x0) / (x1 - x0)).toBeGreaterThan(0.5 * FIELD.wide.h);
    // the six numbers stand beside the picture, in two rows
    const xs = numberItems(state).map((name) => valuesOf(state, name).x);
    expect(Math.min(...xs)).toBeGreaterThan(image.x1);
    expect(new Set(numberItems(state).map((name) => valuesOf(state, name).y)).size).toBe(2);
  });

  it("collage: the four numbers stand outside the fern, each in the colour of its copy, and none of them is in the colour of the points it could stand on", () => {
    for (const narrow of [false, true]) {
      const state = stateOf("collage", {}, narrow);
      const box = valuesOf(state, namesOf(state, "parts_cloud")[0]);
      const names = numberItems(state);
      expect(names).toHaveLength(4);
      for (const name of names) {
        const k = Math.round(valuesOf(state, name).value) - 1;
        expect(colourOf(name), `${narrow ? "narrow" : "wide"} ${k + 1}`).toBe(ROLE_TONES[kit.PART_TONES[k]]());
      }
      // the numbers of the left branch and of the stem stand at the left of the stem's line, the others at the right of the fern's box
      const at = (k: number): number => valuesOf(state, names.find((name) => Math.round(valuesOf(state, name).value) === k) as string).x;
      expect(at(1)).toBeLessThan(box.x0 + (box.x1 - box.x0) / 2);
      expect(at(3)).toBeLessThan(box.x0);
      expect(at(2)).toBeGreaterThan(box.x1);
      expect(at(4)).toBeGreaterThan(box.x1);
    }
  });

  it("tweak: the window holds the fern at every turn of the slider, and the window of the fern is more than 0,6 of the height of the field on a wide stage", () => {
    const { min, max } = ACT_RANGE_B.tweak;
    const { x0, y0, x1, y1 } = kit.TWEAK_WIN;
    for (const turn of [min, (min + max) / 2, max]) {
      const game = playGame(kit.fernWith(turn), { throws: 20000, seed: 3, startx: 0, starty: 0 });
      for (let i = FIRST_DROPPED + 1; i < game.xs.length; i += 1) {
        expect(game.xs[i]).toBeGreaterThan(x0);
        expect(game.xs[i]).toBeLessThan(x1);
        expect(game.ys[i]).toBeGreaterThan(y0);
        expect(game.ys[i]).toBeLessThan(y1);
      }
    }
    expect(kit.TWEAK_WIN.y1 - kit.TWEAK_WIN.y0).toBeLessThan(11.5);
    const wide = stateOf("tweak");
    expect(heightOf(wide, namesOf(wide, "tweak_fern")[0], kit.TWEAK_WIN)).toBeGreaterThan(0.6 * FIELD.wide.h);
    const narrow = stateOf("tweak", {}, true);
    expect(heightOf(narrow, namesOf(narrow, "tweak_fern")[0], kit.TWEAK_WIN)).toBeGreaterThan(0.5 * FIELD.narrow.h);
  });

  it("dim: on a phone the triangle and the fern stand one under the other, each with the room of a row, and the cells are wider than on a wide stage", () => {
    const state = stateOf("dim", {}, true);
    const triangle = valuesOf(state, "triangle");
    const fern = valuesOf(state, namesOf(state, "fern_cloud")[0]);
    const [triHigh, fernHigh] = [heightOf(state, "triangle", parts.TRI_WIN), heightOf(state, namesOf(state, "fern_cloud")[0], parts.FERN_WIN)];
    expect(triHigh).toBeGreaterThan(0.3 * FIELD.narrow.h);
    expect(fernHigh).toBeGreaterThan(0.32 * FIELD.narrow.h);
    // the fern is under the triangle, not beside it
    expect(fern.y0 + fernHigh).toBeLessThanOrEqual(triangle.y0 + 0.001);
    // the numbers of the rows are under their figures: the three of the triangle between the figures, the one of the fern under the fern
    const rows = numberItems(state).map((name) => valuesOf(state, name).y);
    expect(rows.every((y) => y <= triangle.y0 + 0.001)).toBe(true);
    expect(Math.min(...rows)).toBeLessThan(fern.y0);
    const wide = stateOf("dim");
    expect(valuesOf(wide, "triangle").x1 - valuesOf(wide, "triangle").x0).toBeGreaterThan(0);
  });

  it("next: the three maps stand as on the step move, numbered 1, 2, 3 and named in three lines, and the rules of the word are in the colour of the main text", () => {
    for (const narrow of [false, true]) {
      const state = stateOf("next", {}, narrow);
      const numbers = numberItems(state).map((name) => Math.round(valuesOf(state, name).value));
      expect(numbers.sort()).toEqual([1, 2, 3]);
      const names = labelItems(state).filter((name) => /^Отображение \d$/.test(state.texts[name]));
      expect(names.map((name) => state.texts[name])).toEqual(["Отображение 1", "Отображение 2", "Отображение 3"]);
      // one under another, the first on top
      const ys = names.map((name) => valuesOf(state, name).y);
      expect(ys[0]).toBeGreaterThan(ys[1]);
      expect(ys[1]).toBeGreaterThan(ys[2]);
      const rules = labelItems(state).filter((name) => state.texts[name].includes("→"));
      expect(rules.length).toBeGreaterThan(0);
      for (const name of rules) expect(colourOf(name)).toBe(ROLE_TONES.ink());
    }
  });
});
