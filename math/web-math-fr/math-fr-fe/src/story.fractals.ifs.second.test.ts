import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import ru from "@/locales/ru/text/fractals.json";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { State } from "@/scenes/stage/types";
import { FERN, FERN_POINTS, IFS_PRESETS, SIERPINSKI, applyAffine, boxDim, sharesOf } from "@/systems/ifs";

/**
 * the numbers and the acts of the second half of the page on iterated function systems (steps 12 to 22), recomputed from the maths of the chapter (`src/systems/ifs.ts`) and read from
 * the settled scene: what each step puts on its picture, and what each act of a step changes. the page is read in Russian, the language its texts are written in
 */
await i18n.changeLanguage("ru");
const { scene } = await import("@/scenes/fractals/ifs");
const { ACT_RANGE_B, FERN_HUNDREDS, MAIN_MAP, generalMap, mainAt } = await import("@/scenes/fractals/ifsBActs");
const kit = await import("@/scenes/fractals/ifsBKit");
const { POINTS_PER_UNIT, pointsOf } = await import("@/scenes/fractals/ifsKit");
const parts = await import("@/scenes/fractals/ifsParts");
const { CHAPTER_IDS, STEPS } = await import("@/storylines/fractals/ifs");

const comma = (value: number, digits: number): string => value.toFixed(digits).replace(".", ",").replace("-", "−");
const NARROWS = [false, true];
const SHOWN = 0.5;
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));

const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State => settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
const numbersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [def.format(valuesOf(state, name).value)] : []));
const namesOf = (state: State, part: string): string[] => Object.keys(scene.items).filter((n) => n.includes(part) && shown(state, n));
const framesOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "frame" && shown(state, name) ? [name] : []));

describe("The numbers of the second half of the chapter", () => {
  it("general: the six numbers follow the sliders: the four of the shape change with the turn and the squeeze, the two of the shift stay", () => {
    for (const narrow of NARROWS) {
      const one = numbersOf(stateOf("general", { general: 0, generalSqueeze: 0 }, narrow));
      const two = numbersOf(stateOf("general", { general: 30, generalSqueeze: 0.5 }, narrow));
      const written = (turn: number, squeeze: number) => (["a", "b", "c", "d", "e", "f"] as const).map((k) => comma(generalMap(turn, squeeze)[k], 2));
      expect(one).toEqual(written(0, 0));
      expect(two).toEqual(written(30, 0.5));
      expect(one.slice(4)).toEqual(two.slice(4));
      expect(one.slice(0, 4)).not.toEqual(two.slice(0, 4));
    }
    // a turn by 0 degrees keeps the first side of the square on the horizontal axis
    expect(generalMap(0, 0).c).toBe(0);
  });

  it("stem, main, leaves: the image of the fern under each map is the fern carried by that map, and lies on the fern", () => {
    const game = parts.FERN_GAME();
    const key = (x: number, y: number): string => `${Math.floor(x / 0.05)},${Math.floor(y / 0.05)}`;
    const taken = new Set<string>();
    for (let i = 21; i < game.xs.length; i += 1) taken.add(key(game.xs[i], game.ys[i]));
    FERN.forEach((m, k) => {
      const image = kit.IMAGE_CLOUDS[k].data();
      expect([image.xs[500], image.ys[500]]).toEqual(applyAffine(m, [game.xs[500], game.ys[500]]));
      let near = 0;
      for (let i = 21; i < 4021; i += 1) near += [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => taken.has(key(image.xs[i] + dx * 0.05, image.ys[i] + dy * 0.05)))) ? 1 : 0;
      expect(near / 4000, `map ${k + 1}`).toBeGreaterThan(0.97);
    });
    // the stem: the whole leaf goes to a vertical segment at the base, 1,6 high at most
    const stem = kit.IMAGE_CLOUDS[0].data();
    expect(Math.max(...Array.from(stem.xs.slice(21, 3000)).map(Math.abs))).toBe(0);
    expect(Math.max(...Array.from(stem.ys.slice(21, 3000)))).toBeLessThan(1.7);
    // the left branch lies at the left of the stem and the right one at the right
    const mean = (xs: Float64Array): number => xs.slice(21, 6000).reduce((a, b) => a + b, 0) / 5979;
    expect(mean(kit.IMAGE_CLOUDS[2].data().xs)).toBeLessThan(0);
    expect(mean(kit.IMAGE_CLOUDS[3].data().xs)).toBeGreaterThan(0);
    // the pictures: the step shows the image of the map it names, and the frame of its row in the table
    const wanted: Record<string, string[]> = { stem: ["_u_image0"], main: ["_u_image1"], leaves: ["_u_image2", "_u_image3"] };
    for (const [id, names] of Object.entries(wanted)) {
      for (const narrow of NARROWS) {
        const state = stateOf(id as (typeof CHAPTER_IDS)[number], {}, narrow);
        for (const name of names) expect(namesOf(state, name), `${id} ${name}`).toHaveLength(1);
        // a row of the table has a frame for each of its blocks: one on a wide stage, two on a phone
        expect(framesOf(state), id).toHaveLength(names.length * (narrow ? 2 : 1));
      }
    }
    expect(mean(kit.IMAGE_CLOUDS[1].data().ys) > 0).toBe(true);
  });

  it("collage: every point of the game belongs to one of the four copies, and the four copies are the four maps, numbered 1 to 4", () => {
    const game = parts.FERN_GAME();
    expect(Math.max(...Array.from(game.who.slice(21, 5000)))).toBe(3);
    expect(sharesOf(game, 4).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(new Set(kit.PART_TONES).size).toBe(4);
    for (const narrow of NARROWS) expect(numbersOf(stateOf("collage", {}, narrow)).sort()).toEqual(["1", "2", "3", "4"]);
    expect(kit.PART_CENTRES()).toHaveLength(4);
  });

  it("chance: the chances are 85 %, 7 %, 7 % and 1 %, or a quarter each; with equal chances the stem and the lower branches hold far more of the points", () => {
    // the maps in the order of the table: the stem, the main leaf, the two branches
    expect(kit.BARNSLEY_SHARES.map((s) => Math.round(s * 100))).toEqual([1, 85, 7, 7]);
    expect(kit.EQUAL_SHARES.map((s) => Math.round(s * 100))).toEqual([25, 25, 25, 25]);
    const [barnsley, equal] = kit.CHANCE_DATA.map((data) => sharesOf(data(), 4, 21));
    barnsley.forEach((share, k) => expect(share).toBeCloseTo(FERN[k].p, 1));
    equal.forEach((share) => expect(share).toBeCloseTo(0.25, 1));
    // the stem has 1 % of the points with the chances of Barnsley and a quarter with equal ones
    expect(equal[0] / barnsley[0]).toBeGreaterThan(10);
    expect(kit.CHANCE_POINTS).toBe(20000);
    for (const narrow of NARROWS) {
      expect(numbersOf(stateOf("chance", { chance: 0 }, narrow)).filter((t) => t.endsWith(" %")).sort()).toEqual(["1 %", "7 %", "7 %", "85 %"]);
      expect(numbersOf(stateOf("chance", { chance: 1 }, narrow)).filter((t) => t.endsWith(" %"))).toEqual(["25 %", "25 %", "25 %", "25 %"]);
      expect(pointsOf(valuesOf(stateOf("chance", {}, narrow), namesOf(stateOf("chance", {}, narrow), "chance_cloud0")[0]).h)).toBe(kit.CHANCE_POINTS);
    }
  });

  it("grow: the game has 90 000 points, the counter follows the points that are drawn, and they come in as the value of the act moves", () => {
    expect(FERN_POINTS).toBe(90000);
    expect(FERN_HUNDREDS * POINTS_PER_UNIT).toBe(FERN_POINTS);
    for (const narrow of NARROWS) {
      const [none, all] = [ACT_RANGE_B.grow.min, ACT_RANGE_B.grow.max].map((v) => stateOf("grow", { grow: v }, narrow));
      expect(numbersOf(none)).toEqual(["0"]);
      expect(numbersOf(all)).toEqual(["90000"]);
      expect(pointsOf(valuesOf(all, namesOf(all, "grow_cloud")[0]).h)).toBe(FERN_POINTS);
    }
  });

  it("tweak: the four numbers of the main map follow its turn, and the fern is drawn coarse while the turn moves and in full once it has stopped", () => {
    const start = ACT_RANGE_B.tweak.start;
    expect(comma(mainAt(start).a, 2)).toBe(comma(MAIN_MAP.a, 2));
    expect(comma(mainAt(start).b, 2)).toBe(comma(MAIN_MAP.b, 2));
    expect(comma(mainAt(start).c, 2)).toBe(comma(MAIN_MAP.c, 2));
    expect(comma(mainAt(start).d, 2)).toBe(comma(MAIN_MAP.d, 2));
    for (const narrow of NARROWS) {
      const [a, b] = [start, ACT_RANGE_B.tweak.min].map((v) => numbersOf(stateOf("tweak", { tweak: v }, narrow)));
      expect(a).toContain("0,85");
      expect(a).toContain("0,04");
      expect(b).not.toEqual(a);
      // the four numbers that follow the turn stand in one frame
      expect(framesOf(stateOf("tweak", {}, narrow))).toHaveLength(1);
    }
    const clock = { now: 0 };
    const fern = kit.tweakedFern({ clock: () => clock.now });
    const ctx = { drawImage: () => {}, imageSmoothingEnabled: false };
    const pen = { ctx } as never;
    const st = { px: (x: number) => x, py: (y: number) => y, unit: 10 } as never;
    const draw = (turn: number): void => fern.item.draw({ pen, st }, { x0: 0, y0: 0, x1: 10, turn });
    draw(-3);
    clock.now = 10;
    draw(-4);
    expect(fern.stats()).toMatchObject({ coarse: 2, full: 0 });
    clock.now = 20;
    draw(-4);
    expect(fern.stats()).toMatchObject({ coarse: 2, full: 1 });
    draw(-4);
    expect(fern.stats()).toMatchObject({ coarse: 2, full: 1, drawn: 4 });
    // the fern moves with the turn: the main map turned by another angle is another map
    expect(kit.fernWith(-3)[1]).not.toEqual(kit.fernWith(-4)[1]);
  });

  it("others: the figures are the presets of the experiment, named as it names them, with two maps for the dragon and the curve of Levy", () => {
    const approved = textsOf("fractals/ifs", "ru");
    expect(kit.FIGURE_KEYS).toEqual(["Heighway dragon", "Levy C curve", "Barnsley tree"]);
    const labels = ["others.dragon", "others.levy", "others.tree"].map((id) => approved?.labels[id]);
    expect(labels).toEqual(kit.FIGURE_KEYS.map((key) => (ru as Record<string, string>)[key]));
    expect(kit.FIGURES.map((f) => f.maps.length)).toEqual([2, 2, 4]);
    kit.FIGURES.forEach((f) => expect(f.maps).toBe(IFS_PRESETS[f.key]));
    for (const narrow of NARROWS) {
      kit.FIGURES.forEach((f, k) => {
        const state = stateOf("others", { others: k }, narrow);
        expect(namesOf(state, `others_cloud`), `${f.key}`).toEqual(namesOf(state, `others_cloud${k}`));
        expect(namesOf(state, "others_image")).toHaveLength(f.maps.length);
        expect(numbersOf(state).sort()).toEqual(f.maps.map((_, i) => String(i + 1)));
      });
    }
  });

  it("dim: the triangle has 1,58 by the copies and between 1,50 and 1,65 by the cells of its points, and the fern has its own number by the cells", () => {
    expect(comma(Math.log(3) / Math.log(2), 2)).toBe("1,58");
    const [triangle, fern] = [kit.cellsDimension(parts.TRI_GAME), kit.cellsDimension(parts.FERN_GAME)];
    expect(triangle).toBeGreaterThan(1.5);
    expect(triangle).toBeLessThan(1.65);
    expect(fern).toBeGreaterThan(1);
    expect(fern).toBeLessThan(2);
    const game = parts.FERN_GAME();
    expect(fern).toBe(boxDim(game.xs.slice(21), game.ys.slice(21), game.xs.length - 21));
    for (const narrow of NARROWS) {
      const state = stateOf("dim", {}, narrow);
      expect(numbersOf(state)).toEqual([comma(triangle, 2), comma(fern, 2)]);
    }
  });

  it("next: the triangle the word draws is as large as the triangle of the three maps", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("next", {}, narrow);
      const [left, right] = [valuesOf(state, namesOf(state, "triangle")[0]), valuesOf(state, namesOf(state, "arrowhead")[0])];
      const width = (left.x1 - left.x0) / (parts.TRI_WIN.x1 - parts.TRI_WIN.x0);
      expect(right.x1 - right.x0).toBeCloseTo(width, 6);
      expect(namesOf(state, "_u_copy")).toHaveLength(SIERPINSKI.length);
    }
  });
});

describe("The acts of the second half of the chapter", () => {
  it("every act is the act of the step named like it, or of its second slider, and has a range with its start inside", () => {
    const own = Object.keys(ACT_RANGE_B).sort();
    expect(Object.keys(scene.acts).filter((a) => a in ACT_RANGE_B).sort()).toEqual(own);
    for (const range of Object.values(ACT_RANGE_B)) {
      expect(range.start).toBeGreaterThanOrEqual(range.min);
      expect(range.start).toBeLessThanOrEqual(range.max);
    }
    for (const act of own.filter((a) => a !== "generalSqueeze")) expect(scene.steps.find((s) => s.id === act)?.acts, act).toContain(act);
    expect(scene.steps.find((s) => s.id === "general")?.acts).toContain("generalSqueeze");
  });

  it("the story names the act of every step that has one, and no other", () => {
    const withActs = scene.steps.filter((s) => (s.acts ?? []).length > 0).map((s) => s.id);
    expect(STEPS.filter((s) => s.act !== null).map((s) => s.id)).toEqual(withActs);
    for (const step of STEPS) if (step.act !== null) expect(step.act).toBe(step.id);
  });

  it("every act of a step changes what the step shows, on either stage: its last value draws something its first does not", () => {
    scene.steps.slice(11).forEach((step, k) => {
      for (const act of step.acts ?? []) {
        const range = ACT_RANGE_B[act as keyof typeof ACT_RANGE_B];
        for (const narrow of NARROWS) {
          const [first, last] = [range.min, range.max].map((v) => settle(scene, { step: k + 11, values: { ...actValues(scene), [act]: v }, t: 0, narrow }));
          const moved = Object.keys(first.cells).some((key) => Math.abs(first.cells[key].v - last.cells[key].v) > 1e-9) || Object.keys(first.texts).some((key) => first.texts[key] !== last.texts[key]);
          expect(moved, `${step.id} ${act} ${narrow ? "narrow" : "wide"}`).toBe(true);
        }
      }
    });
  });
});
