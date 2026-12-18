import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { State } from "@/scenes/stage/types";
import { applyAffine, boxDim, composeAffine, distancesUnder, pieceMaps, FERN, FERN_POINTS, FIRST_DROPPED, SIERPINSKI, TRIANGLE, sharesOf } from "@/systems/ifs";

/**
 * every number the first eleven steps of the page on iterated function systems state, recomputed from the maths of the chapter (`src/systems/ifs.ts`) and read from the
 * settled scene: the table of numbers of the chapter, and what each step puts on its picture, with what each act of a step changes. the page is read in Russian, the
 * language its texts are written in: the scene takes the words of its labels when it is loaded, so the language is set before it is
 */
await i18n.changeLanguage("ru");
const { LABELS, scene } = await import("@/scenes/fractals/ifs");
const { ACT_RANGE } = await import("@/scenes/fractals/ifsActs");
const { PER_LEVEL, POINTS_PER_UNIT, pointsOf } = await import("@/scenes/fractals/ifsKit");
const { pairAt } = await import("@/scenes/fractals/ifsA");
const parts = await import("@/scenes/fractals/ifsParts");
const { CHAPTER_IDS } = await import("@/storylines/fractals/ifs");

const comma = (value: number, digits: number): string => value.toFixed(digits).replace(".", ",");
const NARROWS = [false, true];
const SHOWN = 0.5;
const BRACKETED = /^\[.+\]$/;
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
const FIRST = CHAPTER_IDS.slice(0, 11);

const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State =>
  settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
/** the numbers a state shows, as they are written on the picture, in the order the scene names them */
const numbersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [def.format(valuesOf(state, name).value)] : []));
/** the texts of the label items a state shows */
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name]] : []));
const namesOf = (state: State, part: string): string[] => Object.keys(scene.items).filter((n) => n.includes(part) && shown(state, n));
const sorted = (xs: string[]): string[] => [...xs].sort();

describe("The table of numbers of the chapter", () => {
  it("the three maps of the triangle halve the plane and send each corner to itself, so a jump is half the way to a corner", () => {
    SIERPINSKI.forEach((m, k) => {
      expect([m.a, m.d, m.b, m.c]).toEqual([0.5, 0.5, 0, 0]);
      const [x, y] = applyAffine(m, TRIANGLE[k]);
      expect(x).toBeCloseTo(TRIANGLE[k][0], 12);
      expect(y).toBeCloseTo(TRIANGLE[k][1], 12);
    });
  });

  it("applying all three to a figure again and again gives 3, 9, 27, 81 figures", () => {
    expect([1, 2, 3, 4].map((k) => pieceMaps(SIERPINSKI, k).length)).toEqual([3, 9, 27, 81]);
  });

  it("each map brings two points to half the distance: the distances halve at each step", () => {
    for (const m of SIERPINSKI) {
      const d = distancesUnder(m, [0.1, 0.9], [0.8, 0.2], 5);
      d.slice(1).forEach((x, k) => expect(x / d[k]).toBeCloseTo(0.5, 12));
    }
  });

  it("the fern: the chances are 85 %, 7 %, 7 % and 1 %, the finished fern is 90 000 points, and the first 20 points of a game are not drawn", () => {
    expect(FERN.map((m) => Math.round(m.p * 100)).sort((a, b) => b - a)).toEqual([85, 7, 7, 1]);
    expect(FERN_POINTS).toBe(90000);
    expect(FIRST_DROPPED).toBe(20);
    expect(parts.FERN_GAME().xs.length).toBe(FERN_POINTS + FIRST_DROPPED + 1);
  });

  it("the dimension of the triangle: 1,58 from the copies, and from the cells of the points of the game between 1,50 and 1,65", () => {
    expect(comma(Math.log(3) / Math.log(2), 2)).toBe("1,58");
    const game = parts.TRI_GAME();
    const d = boxDim(game.xs.slice(21), game.ys.slice(21), game.xs.length - 21);
    expect(d).not.toBeNull();
    expect(d as number).toBeGreaterThan(1.5);
    expect(d as number).toBeLessThan(1.65);
  });

  it("the games are the same at every opening: a played game has the seed it was played with", () => {
    expect([...parts.TRI_GAME().xs.slice(0, 50)]).toEqual([...parts.TRI_GAME().xs.slice(0, 50)]);
    expect(parts.TRI_GAME().xs[0]).toBe(parts.GAME_START[0]);
    expect(parts.FAR_GAME().xs[0]).toBe(parts.FAR_START[0]);
    // the shares of the maps thrown by the game of the triangle are a third each
    sharesOf(parts.TRI_GAME(), 3).forEach((share) => expect(share).toBeCloseTo(1 / 3, 1));
  });
});

describe("The first eleven steps of the page", () => {
  it("are in the order of the chapter, and the wide and the narrow pose of each name the same items", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    for (const step of scene.steps) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("show no label that has no approved text, on either stage", () => {
    for (const id of FIRST) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
    const approved = textsOf("fractals/ifs", "ru");
    expect(LABELS.length).toBeGreaterThan(0);
    expect(LABELS.filter((id) => !approved?.labels[id]?.trim())).toEqual([]);
  });

  it("ask: the table has the six numbers and the chance of each of the four maps of the fern, written with two digits, and the fern stands drawn of 90 000 points", () => {
    const written = FERN.flatMap((_, row) => parts.COLUMN_HEADS.map((__, column) => parts.cellText(FERN[row], column)));
    for (const narrow of NARROWS) {
      const state = stateOf("ask", {}, narrow);
      expect(sorted(numbersOf(state)), narrow ? "narrow" : "wide").toEqual(sorted(written));
      const fern = namesOf(state, "fern_cloud")[0];
      expect(pointsOf(valuesOf(state, fern).h)).toBe(FERN_POINTS);
    }
    expect(written).toContain("0,85");
    expect(written).toContain("1,60");
    expect(written).toContain("−0,26");
    expect(written.filter((t) => t.endsWith(" %")).sort()).toEqual(["1 %", "7 %", "7 %", "85 %"]);
  });

  it("copies: the triangle stands with its three copies outlined and numbered 1, 2, 3", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("copies", {}, narrow);
      expect(numbersOf(state)).toEqual(["1", "2", "3"]);
      expect(namesOf(state, "_u_copy")).toHaveLength(3);
      expect(namesOf(state, "triangle")).toHaveLength(1);
    }
  });

  it("move: each map squeezes the plane with its grid to half, one after the other, with its own number and name", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("move", {}, narrow);
      const squeezed = namesOf(state, "_u_squeezed");
      expect(squeezed).toHaveLength(3);
      for (const name of squeezed) expect(valuesOf(state, name).w).toBeCloseTo(1, 9);
      expect(numbersOf(state)).toEqual(["1", "2", "3"]);
      expect(labelsOf(state)).toEqual(["Отображение 1", "Отображение 2", "Отображение 3"]);
    }
    // the pieces of the grid are squeezed with the figure: the image of the plane lies in a half-size square at each corner
    for (const m of SIERPINSKI) expect([m.a, m.d]).toEqual([0.5, 0.5]);
  });

  it("apply: each press applies all three maps to the square, and the counter says 1, 3, 9, 27, 81, 243", () => {
    const counts = [0, 1, 2, 3, 4, 5].map((k) => {
      for (const narrow of NARROWS) {
        const state = stateOf("apply", { apply: k }, narrow);
        expect(valuesOf(state, namesOf(state, "_u_figure")[0]).lv, `${k}`).toBeCloseTo(k * PER_LEVEL, 9);
      }
      return numbersOf(stateOf("apply", { apply: k }))[0];
    });
    expect(counts).toEqual(["1", "3", "9", "27", "81", "243"]);
    expect(ACT_RANGE.apply.max).toBe(5);
  });

  it("any: the chosen start is the one drawn, and after six presses the three starts cannot be told apart", () => {
    const { SQUARE, CIRCLE, LETTER, PLANE_WIN } = parts;
    // the cells of a coarse grid over the plane (a cell is about the width of two pieces of the last press) that the pieces of a start under the maps touch, after this many presses
    const SIDE = 40;
    const covered = (shape: [number, number][], level: number): boolean[] => {
      const cells = new Array<boolean>(SIDE * SIDE).fill(false);
      const [w, h] = [PLANE_WIN.x1 - PLANE_WIN.x0, PLANE_WIN.y1 - PLANE_WIN.y0];
      for (const m of pieceMaps(SIERPINSKI, level)) {
        const poly = shape.map((q) => applyAffine(m, q));
        const [xs, ys] = [poly.map((q) => q[0]), poly.map((q) => q[1])];
        const [i0, i1] = [Math.max(0, Math.floor(((Math.min(...xs) - PLANE_WIN.x0) / w) * SIDE)), Math.min(SIDE - 1, Math.floor(((Math.max(...xs) - PLANE_WIN.x0) / w) * SIDE))];
        const [j0, j1] = [Math.max(0, Math.floor(((Math.min(...ys) - PLANE_WIN.y0) / h) * SIDE)), Math.min(SIDE - 1, Math.floor(((Math.max(...ys) - PLANE_WIN.y0) / h) * SIDE))];
        for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) cells[j * SIDE + i] = true;
      }
      return cells;
    };
    const apart = (a: boolean[], b: boolean[]): number => a.filter((v, i) => v !== b[i]).length / Math.max(1, a.filter(Boolean).length);
    const [one, two] = [1, 6].map((level) => [SQUARE, CIRCLE, LETTER].map((shape) => covered(shape, level)));
    // after one press the starts are told apart, after six the rest of a start is a fraction of the figure
    expect(Math.max(apart(one[0], one[1]), apart(one[0], one[2]))).toBeGreaterThan(0.2);
    expect(Math.max(apart(two[0], two[1]), apart(two[0], two[2]), apart(two[1], two[2]))).toBeLessThan(0.08);
    // the switch of the start: the chosen one is drawn and the others are not
    for (const narrow of NARROWS) {
      [0, 1, 2].forEach((k) => {
        const state = stateOf("any", { anyShape: k, any: 3 }, narrow);
        const drawn = Object.keys(scene.items).filter((n) => n.includes("_u_start") && shown(state, n));
        expect(drawn, `${k}`).toEqual([Object.keys(scene.items).find((n) => n.includes(`_u_start${k}`))]);
      });
    }
    expect(ACT_RANGE.any.max).toBe(6);
  });

  it("shrink: the distance between two points is 1, 0,5, 0,25, 0,125 after each step of the map, written at the segment", () => {
    const lengths = distancesUnder(SIERPINSKI[2], TRIANGLE[0], TRIANGLE[1], 3);
    expect(lengths.map((l) => comma(l, 4).replace(/0+$/, "").replace(/,$/, ""))).toEqual(["1", "0,5", "0,25", "0,125"]);
    lengths.slice(1).forEach((l, k) => expect(l / lengths[k]).toBeCloseTo(0.5, 12));
    for (const narrow of NARROWS) {
      [0, 1, 2, 3].forEach((k) => {
        const state = stateOf("shrink", { shrink: k }, narrow);
        expect(numbersOf(state), `${k}`).toEqual(lengths.slice(0, k + 1).map((l) => String(l).replace(".", ",")));
      });
      expect(labelsOf(stateOf("shrink", {}, narrow))).toEqual(["Отображение 3"]);
    }
    expect(pairAt(2).length).toBeCloseTo(0.25, 12);
  });

  it("attractor: the three maps leave the figure as it is: a point of the game goes to another point of the game's figure under each map", () => {
    const game = parts.TRI_GAME();
    const taken = new Set<string>();
    const key = (x: number, y: number): string => `${Math.floor(x / 0.02)},${Math.floor(y / 0.02)}`;
    for (let i = 21; i < game.xs.length; i += 1) taken.add(key(game.xs[i], game.ys[i]));
    let near = 0;
    let total = 0;
    for (let i = 21; i < 3021; i += 1) {
      for (const m of SIERPINSKI) {
        const [x, y] = applyAffine(m, [game.xs[i], game.ys[i]]);
        total += 1;
        if ([-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => taken.has(key(x + dx * 0.02, y + dy * 0.02))))) near += 1;
      }
    }
    expect(near / total).toBeGreaterThan(0.97);
    // the pieces of the images lie on the pieces of the next level of the figure, exactly
    const deeper = new Set(pieceMaps(SIERPINSKI, 6).map((m) => JSON.stringify(m)));
    for (const m of SIERPINSKI) for (const q of pieceMaps(SIERPINSKI, 5)) expect(deeper.has(JSON.stringify(composeAffine(m, q)))).toBe(true);
    for (const narrow of NARROWS) {
      const [before, after] = [stateOf("attractor", { attractor: 0 }, narrow), stateOf("attractor", { attractor: 1 }, narrow)];
      const figure = namesOf(after, "_u_attractor")[0];
      expect([valuesOf(before, figure).w, valuesOf(after, figure).w]).toEqual([0, 1]);
      expect(labelsOf(after)).toEqual(["Аттрактор"]);
    }
  });

  it("game: each throw puts the point half way to the corner the die names, the die shows that corner's number, and the trail grows by one place", () => {
    const game = parts.TRI_GAME();
    for (let n = 1; n <= ACT_RANGE.game.max; n += 1) {
      const corner = TRIANGLE[game.who[n]];
      expect(game.xs[n]).toBeCloseTo((game.xs[n - 1] + corner[0]) / 2, 9);
      expect(game.ys[n]).toBeCloseTo((game.ys[n - 1] + corner[1]) / 2, 9);
    }
    for (const narrow of NARROWS) {
      const state = stateOf("game", { game: 7 }, narrow);
      expect(valuesOf(state, namesOf(state, "_u_throws")[0]).n).toBe(7);
      expect(valuesOf(state, namesOf(state, "_u_die")[0]).n).toBe(7);
      expect(numbersOf(state)).toEqual(["1", "2", "3"]);
    }
    // the die: a face from 1 to 3 for each throw, and no dots before the first
    const die = Object.entries(scene.items).find(([name, def]) => name.includes("_u_die") && def.kind === "custom");
    expect(die).toBeDefined();
    const faces = Array.from({ length: ACT_RANGE.game.max }, (_, k) => game.who[k + 1] + 1);
    expect(new Set(faces)).toEqual(new Set([1, 2, 3]));
  });

  it("play: the points are kept as a bitmap that grows: a frame that changes nothing draws no point again, and the counter says how many there are", () => {
    for (const narrow of NARROWS) {
      for (const points of [ACT_RANGE.play.start, 10100, ACT_RANGE.play.max]) {
        const state = stateOf("play", { play: points }, narrow);
        expect(numbersOf(state)).toEqual([String(points)]);
        expect(pointsOf(valuesOf(state, namesOf(state, "play_cloud")[0]).h)).toBe(points);
      }
    }
    expect(POINTS_PER_UNIT * 100).toBe(10000);
    // the cloud is drawn with a pen of its own: its bitmap is made once, grows with the points, and is made again only when the points fall
    const cloud = parts.PLAY_CLOUD;
    const draw = (h: number): void => {
      const ctx = { drawImage: () => {}, imageSmoothingEnabled: false };
      const st = { px: (x: number) => x, py: (y: number) => y, unit: 10 };
      cloud.item.draw({ pen: { ctx } as never, st: st as never }, { x0: 0, y0: 0, x1: 10, h, mode: 0 });
    };
    draw(1);
    expect(cloud.stats()).toEqual({ drawn: 100, made: 1 });
    draw(1);
    draw(1);
    expect(cloud.stats()).toEqual({ drawn: 100, made: 1 });
    draw(3);
    expect(cloud.stats()).toEqual({ drawn: 300, made: 1 });
    draw(2);
    expect(cloud.stats().made).toBe(2);
  });

  it("why: the first 20 jumps from a far start are drawn apart and lie outside the figure, and the points after them lie on it", () => {
    const game = parts.FAR_GAME();
    const taken = new Set<string>();
    const key = (x: number, y: number): string => `${Math.floor(x / 0.03)},${Math.floor(y / 0.03)}`;
    for (let i = 21; i < 5000; i += 1) taken.add(key(game.xs[i], game.ys[i]));
    const onFigure = (i: number): boolean => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => taken.has(key(game.xs[i] + dx * 0.03, game.ys[i] + dy * 0.03))));
    // the start and the first jumps are away from the figure, the later ones of the twenty close in on it
    expect([0, 1, 2].filter((i) => !onFigure(i))).toHaveLength(3);
    expect(Math.hypot(game.xs[1] - parts.FAR_START[0], game.ys[1] - parts.FAR_START[1])).toBeGreaterThan(0.5);
    expect([5000, 5001, 5002, 5003].every((i) => onFigure(i - 1))).toBe(true);
    for (const narrow of NARROWS) {
      const state = stateOf("why", {}, narrow);
      expect(numbersOf(state)).toEqual([String(FIRST_DROPPED)]);
      expect(namesOf(state, "_u_early")).toHaveLength(1);
      expect(pointsOf(valuesOf(state, namesOf(state, "far_cloud")[0]).h)).toBe(parts.FAR_SHOWN);
    }
  });

  it("address: the last map thrown says which copy a point is in, and the one before it says which part of that copy", () => {
    const game = parts.TRI_GAME();
    const centres = parts.COPY_CENTRES;
    const nearest = (x: number, y: number): number => centres.reduce((best, c, k) => (Math.hypot(x - c[0], y - c[1]) < Math.hypot(x - centres[best][0], y - centres[best][1]) ? k : best), 0);
    let [bigRight, partRight, total] = [0, 0, 0];
    for (let i = 22; i < 6022; i += 1) {
      total += 1;
      if (nearest(game.xs[i], game.ys[i]) === game.who[i]) bigRight += 1;
      // undo the last map: the point goes back to where the game was before the last throw, and that place is in the copy the one before it names
      const m = SIERPINSKI[game.who[i]];
      const back: [number, number] = [(game.xs[i] - m.e) / m.a, (game.ys[i] - m.f) / m.d];
      if (nearest(back[0], back[1]) === game.before[i]) partRight += 1;
    }
    expect(bigRight / total).toBeGreaterThan(0.99);
    expect(partRight / total).toBeGreaterThan(0.99);
    for (const narrow of NARROWS) {
      const state = stateOf("address", {}, narrow);
      expect(sorted(numbersOf(state))).toEqual(["1", "1", "2", "2", "3", "3"]);
      expect(pointsOf(valuesOf(state, namesOf(state, "address_cloud")[0]).h)).toBe(parts.ADDRESS_SHOWN);
      expect([0, 1].map((v) => valuesOf(stateOf("address", { address: v }, narrow), namesOf(state, "address_cloud")[0]).mode)).toEqual([0, 1]);
    }
  });
});

describe("The acts of the first eleven steps", () => {
  it("every act is the act of the step named like it, or of its second switch, and has a range with its start inside", () => {
    const own = Object.keys(ACT_RANGE).sort();
    // the acts of the second half of the chapter (steps 12 to 22) are held to the same rules in `story.fractals.ifs.second.test.ts`
    expect(Object.keys(scene.acts).filter((a) => a in ACT_RANGE).sort()).toEqual(own);
    for (const range of Object.values(ACT_RANGE)) {
      expect(range.start).toBeGreaterThanOrEqual(range.min);
      expect(range.start).toBeLessThanOrEqual(range.max);
    }
    for (const act of own.filter((a) => a !== "anyShape")) expect(scene.steps.find((s) => s.id === act)?.acts, act).toContain(act);
  });

  it("every act of a step changes what the step shows, on either stage: its last value draws something its first does not", () => {
    scene.steps.slice(0, 11).forEach((step, i) => {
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
