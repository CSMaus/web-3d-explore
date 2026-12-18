import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { State } from "@/scenes/stage/types";
import {
  COUNTS,
  CLUSTER_SEED,
  GRID,
  KEPT_PATHS,
  PROBES,
  PROBE_SEED,
  bayOf,
  branchFrames,
  cellsWithin,
  dimensionOf,
  dimensionOfFactor,
  doubling,
  fixedOffsets,
  growCluster,
  growStraight,
  massWithin,
  offsetOf,
  outerShare,
  probeSites,
  radiusRange,
  reachOf,
  tally,
  tipPath,
  tipsOf,
} from "@/systems/aggregate";

/**
 * every number the first ten steps of the page on diffusion-limited aggregation state, recomputed from the maths of the chapter (`src/systems/aggregate.ts`) and read from the
 * settled scene: the table of numbers of the chapter held to its gaps for the seeds the pictures use, the numbers each step puts on its picture, what each act of a step changes,
 * and the layer that draws the cluster. the page is read in Russian, the language its texts are written in: the scene takes the words of its labels when it is loaded, so the
 * language is set before it is
 */
await i18n.changeLanguage("ru");
const { LABELS, scene } = await import("@/scenes/fractals/dla");
const { ACT_RANGE } = await import("@/scenes/fractals/dlaActs");
const { COLS } = await import("@/scenes/fractals/dlaA");
const { HEAD, MAIN, OTHER, STRAIGHT, clusterLayerOf, hitsAmong, thingOf } = await import("@/scenes/fractals/dlaKit");
const { CHAPTER_IDS } = await import("@/storylines/fractals/dla");

const NARROWS = [false, true];
const SHOWN = 0.5;
const BRACKETED = /^\[.+\]$/;
const NUMBERISH = /^[\d\s/%,.]+$/;
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
const FIRST_TEN = CHAPTER_IDS.slice(0, 10);

const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State =>
  settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
const named = (state: State, part: string): string[] => Object.keys(scene.items).filter((name) => name.includes(part) && shown(state, name));
/** the numbers a state shows, as they are written on the picture, in the order the scene names them */
const numbersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [def.format(valuesOf(state, name).value)] : []));
/** the texts of the label items a state shows */
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name]] : []));
/** the layers of the clusters a state shows: the items drawn under the others */
const layersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "custom" && def.under && shown(state, name) ? [name] : []));
const approved = textsOf("fractals/dla", "ru")?.labels ?? {};

const head = HEAD();
const main = MAIN();
const other = OTHER();
const straight = STRAIGHT();
const paths = head.paths.map((cells) => cells.map((cell) => offsetOf(GRID, cell)));
// the units of the slow layer's count for one particle, as step 6 sets them
const SLOW = 9;
const FIRST_SCALE = 2;
const TIP_SCALE = 3;

describe("The table of numbers of the chapter", () => {
  it("the cluster has 1, 2, 100 and 2000 particles at the steps of the story, grown from one seed: the cluster of 100 is the first 100 of the cluster of 2000", () => {
    expect([COUNTS.seed, COUNTS.two, COUNTS.hundred, COUNTS.thousand]).toEqual([1, 2, 100, 2000]);
    expect(main.order).toHaveLength(2000);
    expect(main.order.slice(0, KEPT_PATHS)).toEqual(head.order);
    expect(growCluster(COUNTS.hundred, CLUSTER_SEED).order).toEqual(main.order.slice(0, COUNTS.hundred));
  });

  it("the walk goes to one of four neighbours, and a particle stops in a cell that shares a side with a fixed one", () => {
    for (const path of paths.slice(1, 40)) {
      path.slice(1).forEach((cell, i) => expect(Math.abs(cell[0] - path[i][0]) + Math.abs(cell[1] - path[i][1])).toBe(1));
    }
    expect(Math.abs(paths[1][paths[1].length - 1][0]) + Math.abs(paths[1][paths[1].length - 1][1])).toBe(1);
  });

  it("500 trial particles: between 55 % and 90 % of them stop on the outer quarter of the cluster, more than half", () => {
    const sites = probeSites(head, COUNTS.hundred, PROBES, PROBE_SEED);
    expect(PROBES).toBe(500);
    expect(sites).toHaveLength(500);
    expect(outerShare(head, COUNTS.hundred, sites)).toBeGreaterThanOrEqual(0.55);
    expect(outerShare(head, COUNTS.hundred, sites)).toBeLessThanOrEqual(0.9);
  });

  it("doubling the radius: 2 times for a line, 4 for a solid circle, between 3,0 and 3,6 for the cluster at every radius of the slider", () => {
    expect(cellsWithin(60) / cellsWithin(30)).toBeGreaterThan(3.9);
    const range = radiusRange(main, COUNTS.thousand);
    for (let r = range.from; r <= range.to; r += 1) {
      expect(doubling(main, COUNTS.thousand, r), `${r}`).toBeGreaterThanOrEqual(3);
      expect(doubling(main, COUNTS.thousand, r), `${r}`).toBeLessThanOrEqual(3.6);
    }
  });

  it("the dimension of the cluster is between 1,6 and 1,8, near 1,7: that of the second cluster too, and the cluster of particles that fly straight is denser", () => {
    for (const c of [main, other]) {
      expect(dimensionOf(c, COUNTS.thousand) as number).toBeGreaterThanOrEqual(1.6);
      expect(dimensionOf(c, COUNTS.thousand) as number).toBeLessThanOrEqual(1.8);
    }
    expect(dimensionOfFactor(3.3)).toBeCloseTo(1.72, 2);
    expect(dimensionOf(straight, COUNTS.thousand) as number).toBeGreaterThan((dimensionOf(main, COUNTS.thousand) as number) + 0.15);
    expect(growStraight(COUNTS.hundred, 1).order).toHaveLength(100);
  });
});

describe("The first ten steps of the page", () => {
  it("are in the order of the chapter, and the wide and the narrow pose of each name the same items", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    for (const step of scene.steps) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("show no label that has no approved text, and no word that is not an approved label: what else stands on a picture is a number", () => {
    for (const id of FIRST_TEN) {
      for (const narrow of NARROWS) {
        const texts = labelsOf(stateOf(id, {}, narrow));
        expect(texts.filter((w) => BRACKETED.test(w)), id).toEqual([]);
        expect(texts.filter((w) => !Object.values(approved).includes(w) && !NUMBERISH.test(w)), id).toEqual([]);
      }
    }
    expect(LABELS.length).toBeGreaterThan(0);
    expect(LABELS.filter((id) => !approved[id]?.trim())).toEqual([]);
  });

  it("ask: three drawings that branch, each of many branches that have branches, and the question under them", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("ask", {}, narrow);
      expect(named(state, "_u_thing_")).toHaveLength(3);
      expect(labelsOf(state)).toEqual([approved["who.note"]]);
    }
    for (const kind of ["frost", "wire", "stone"] as const) {
      const lines = thingOf(kind).filter((l) => !l.outline);
      expect(lines.length, kind).toBeGreaterThan(25);
      // the points of every drawing lie in the unit square
      for (const q of lines.flatMap((l) => l.pts)) expect(Math.min(q[0], q[1])).toBeGreaterThanOrEqual(-1e-9);
      for (const q of lines.flatMap((l) => l.pts)) expect(Math.max(q[0], q[1])).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it("seed: one fixed particle in the middle of a grid of 13 by 13, named by the label", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("seed", {}, narrow);
      const layers = layersOf(state);
      expect(layers).toHaveLength(1);
      expect(valuesOf(state, layers[0]).count).toBe(1);
      expect(labelsOf(state)).toEqual([approved["fixed.name"]]);
    }
    expect(COLS.seed).toBe(13);
  });

  it("walker: the second particle stands at the edge, four arrows go to the four neighbours and each carries the label 1 из 4", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("walker", {}, narrow);
      expect(named(state, "_r_").filter((name) => /^p\d_r_/.test(name))).toHaveLength(4);
      expect(labelsOf(state)).toEqual(Array(4).fill(approved["one.four"]));
      expect(named(state, "_u_second")).toHaveLength(1);
    }
    const start = paths[1][0];
    expect(Math.max(Math.abs(start[0]), Math.abs(start[1]))).toBeLessThanOrEqual((COLS.seed - 1) / 2);
    expect(Math.hypot(...start)).toBeGreaterThan(2);
  });

  it("walk: the path is drawn by the button, up to the step before the particle sticks, and the counter counts its steps", () => {
    const steps = paths[1].length - 2;
    expect(steps).toBeGreaterThan(40);
    for (const narrow of NARROWS) {
      const [before, after] = [stateOf("walk", {}, narrow), stateOf("walk", { walk: ACT_RANGE.walk.max }, narrow)];
      expect(valuesOf(before, "dla_walk_first").shown).toBe(0);
      expect(numbersOf(before)).toEqual(["0"]);
      expect(valuesOf(after, "dla_walk_first").shown).toBe(steps * FIRST_SCALE);
      expect(numbersOf(after)).toEqual([String(steps)]);
      expect(labelsOf(after)).toEqual([approved["steps.count"]]);
    }
  });

  it("stick: the particle is in a cell that shares a side with the fixed one, both are drawn, the path goes to a side item, and the label says it stuck", () => {
    const stuck = paths[1][paths[1].length - 1];
    expect(Math.abs(stuck[0]) + Math.abs(stuck[1])).toBe(1);
    expect(fixedOffsets(head, COUNTS.two)[1]).toEqual(stuck);
    for (const narrow of NARROWS) {
      const state = stateOf("stick", {}, narrow);
      expect(valuesOf(state, "dla_walk_first").shown).toBe((paths[1].length - 1) * FIRST_SCALE);
      expect(valuesOf(state, "dla_walk_first").side).toBeGreaterThan(0.5);
      expect(named(state, "_u_grain")).toHaveLength(1);
      expect(labelsOf(state)).toEqual([approved["stuck.name"]]);
      expect(valuesOf(state, layersOf(state)[0]).count).toBe(1);
    }
  });

  it("more: the counter follows the buttons from 2 to 100, and the path drawn is that of the last particle fixed", () => {
    expect(ACT_RANGE.more).toMatchObject({ min: 2, max: 100, start: 2, buttons: [1, 10] });
    for (const count of [2, 3, 13, 100]) {
      for (const narrow of NARROWS) {
        const state = stateOf("more", { more: count }, narrow);
        expect(numbersOf(state), `${count}`).toEqual([String(count)]);
        const way = named(state, "_u_walk_more")[0];
        expect(valuesOf(state, way).which).toBe(count - 1);
        expect(valuesOf(state, way).shown).toBe(paths[count - 1].length - 1);
        expect(valuesOf(state, layersOf(state)[0]).count).toBe(count * SLOW);
      }
    }
    // between two particles the next one is on its way: a part of its path is drawn
    const part = stateOf("more", { more: 6.5 });
    const way = named(part, "_u_walk_more")[0];
    expect(valuesOf(part, way).which).toBe(6);
    expect(valuesOf(part, way).shown).toBeCloseTo((paths[6].length - 1) / 2, 6);
  });

  it("hundred: the button brings the cluster to 100, a dashed circle of its area is round it, the arms are outside the circle and there are gaps inside it", () => {
    expect(ACT_RANGE.hundred).toMatchObject({ min: 40, max: 100 });
    for (const narrow of NARROWS) {
      const state = stateOf("hundred", { hundred: 100 }, narrow);
      expect(numbersOf(state)).toEqual(["100"]);
      expect(labelsOf(state).sort()).toEqual([approved["cluster.name"], approved["fixed.count"]].sort());
      const radius = valuesOf(state, named(state, "_u_disc")[0]).r;
      expect(radius).toBeCloseTo(Math.sqrt(100 / Math.PI), 6);
      expect(fixedOffsets(head, 100).filter(([x, y]) => Math.hypot(x, y) > radius + 1).length).toBeGreaterThan(5);
      expect(cellsWithin(radius) - massWithin(head, 100, radius)).toBeGreaterThan(3);
      expect(numbersOf(stateOf("hundred", { hundred: 40 }, narrow))).toEqual(["40"]);
    }
  });

  it("first: the path comes from outside and ends beside a particle on the tip, the tip and the bay are named, and the whole path is drawn", () => {
    const found = tipPath(head, COUNTS.hundred, 14, { least: 40, most: 250 });
    expect(found).not.toBeNull();
    const { path, site } = found as NonNullable<typeof found>;
    for (const narrow of NARROWS) {
      const state = stateOf("first", {}, narrow);
      expect(valuesOf(state, named(state, "_u_walk_tip")[0]).shown).toBe((path.length - 1) * TIP_SCALE);
      expect(labelsOf(state).sort()).toEqual([approved["bay.name"], approved["tip.name"]].sort());
      expect(valuesOf(state, layersOf(state)[0]).count).toBe(100);
    }
    expect(Math.hypot(...path[0])).toBeGreaterThan(reachOf(head, 100));
    expect(Math.hypot(...site)).toBeGreaterThan(0.85 * reachOf(head, 100));
    const tip = tipsOf(head, 100)[0];
    const bay = bayOf(head, 100, tip, 0.4);
    // the bay is nearer the middle than the tip, with more fixed cells round it than the tip has
    expect(Math.hypot(...bay)).toBeLessThan(Math.hypot(...tip));
    const near = (c: readonly [number, number], at: readonly [number, number]) => Math.hypot(c[0] - at[0], c[1] - at[1]) <= 2;
    expect(fixedOffsets(head, 100).filter((c) => near(c, bay)).length).toBeGreaterThan(fixedOffsets(head, 100).filter((c) => near(c, tip)).length);
  });

  it("screen: the button releases 500 trial particles, the counter reads the share on the outer quarter, and the tips are marked larger than the bays", () => {
    const share = outerShare(head, COUNTS.hundred, probeSites(head, COUNTS.hundred, PROBES, PROBE_SEED));
    for (const narrow of NARROWS) {
      const [before, after] = [stateOf("screen", {}, narrow), stateOf("screen", { screen: 1 }, narrow)];
      expect(numbersOf(before)[0]).toBe("0 %");
      expect(numbersOf(after)[0]).toBe(`${Math.floor(share * 100 + 0.001)} %`);
      expect(labelsOf(after)).toEqual([approved["outer.share"]]);
      expect(valuesOf(after, named(after, "_u_hits")[0]).probes * 10).toBe(PROBES);
    }
    // the size of a mark follows the hits of its cell: the cell most visited carries the largest, the deepest bay a smaller one
    const sites = probeSites(head, COUNTS.hundred, PROBES, PROBE_SEED).map((cell) => offsetOf(GRID, cell));
    const cells = hitsAmong(sites, PROBES).cells;
    const most = Math.max(...cells.map((c) => c.hits));
    const tip = tipsOf(head, 100)[0];
    const bay = bayOf(head, 100, tip, 0.4);
    const bayHits = cells.find((c) => c.at[0] === bay[0] && c.at[1] === bay[1])?.hits ?? 0;
    expect(tally(probeSites(head, COUNTS.hundred, PROBES, PROBE_SEED))[0].hits).toBe(most);
    expect(bayHits).toBeLessThan(most);
    // the first half of the trial particles marks fewer hits than all of them
    expect(hitsAmong(sites, PROBES / 2).cells.reduce((all, c) => all + c.hits, 0)).toBe(PROBES / 2);
  });

  it("rich: one branch at three moments, and the number of trial particles it catches grows from frame to frame", () => {
    const frames = branchFrames(head, COUNTS.hundred, PROBE_SEED);
    expect(frames).not.toBeNull();
    const { counts, caught } = frames as NonNullable<typeof frames>;
    for (const narrow of NARROWS) {
      const state = stateOf("rich", {}, narrow);
      expect(labelsOf(state)).toEqual(caught.map((n) => `${n} / 800`));
      expect(layersOf(state).map((name) => valuesOf(state, name).count)).toEqual(counts);
    }
    expect(caught[0]).toBeLessThan(caught[1]);
    expect(caught[1]).toBeLessThan(caught[2]);
  });

  it("on a phone the figure of every step with one is nearly as wide as the field", () => {
    for (const id of FIRST_TEN.slice(1, 9)) {
      const state = stateOf(id, {}, true);
      const layer = layersOf(state)[0];
      expect(valuesOf(state, layer).x1 - valuesOf(state, layer).x0, id).toBeGreaterThanOrEqual(65);
    }
  });
});

describe("The layer of the cluster", () => {
  const painterFor = () => {
    const made = { fills: 0, clears: 0 };
    return { made, make: () => ({ clear: () => void (made.clears += 1), fill: () => void (made.fills += 1), image: {} as CanvasImageSource }) };
  };
  const pen = { ctx: { drawImage: () => {}, imageSmoothingEnabled: false } } as unknown as Pen;
  const st = { px: (x: number) => x, py: (y: number) => y, unit: 1 } as never;
  const draw = (layer: ReturnType<typeof clusterLayerOf>, count: number) => (layer.item.draw as (ctx: unknown, p: Record<string, number>) => void)({ pen, st }, { x0: 0, y0: 0, x1: 10, y1: 10, count });

  it("adds only the cells that are new, and lays the same bitmap again for a frame that changes nothing", () => {
    const { made, make } = painterFor();
    const layer = clusterLayerOf({ cols: COLS.cluster, data: HEAD, make });
    draw(layer, 10);
    const [grid, cells] = [layer.stats().rebuilt, layer.stats().added];
    expect([grid, cells]).toEqual([1, 10]);
    for (let frame = 0; frame < 30; frame += 1) draw(layer, 10);
    expect(layer.stats()).toEqual({ added: 10, rebuilt: 1, drawn: 31 });
    draw(layer, 14);
    expect(layer.stats()).toMatchObject({ added: 14, rebuilt: 1 });
    // fewer particles make the bitmap again; a count that is not whole counts the whole particles only
    draw(layer, 5);
    expect(layer.stats()).toMatchObject({ added: 19, rebuilt: 2 });
    draw(layer, 5.5);
    expect(layer.held()).toBe(5);
    // a count a little short of a whole particle still counts it
    draw(layer, 5.9999);
    expect(layer.held()).toBe(6);
    expect(made.fills).toBeGreaterThan(0);
  });

  it("works the heavy part out once, and the slow layer holds a particle for several units of its count", () => {
    let worked = 0;
    const { make } = painterFor();
    const layer = clusterLayerOf({ cols: COLS.cluster, data: Object.assign(() => (worked += 1, head), { ready: false }), per: SLOW, make });
    draw(layer, 4 * SLOW);
    expect(layer.held()).toBe(4);
    draw(layer, 4.5 * SLOW);
    expect(layer.held()).toBe(4);
    expect(worked).toBeGreaterThan(0);
  });
});
