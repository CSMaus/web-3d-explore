import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { State } from "@/scenes/stage/types";
import { COUNTS, RADIUS_FROM, cellsWithin, dimensionOf, doubling, massWithin, radiusRange } from "@/systems/aggregate";

/**
 * the numbers and the acts of the second half of the page on diffusion-limited aggregation (steps 11 to 20), recomputed from the maths of the chapter (`src/systems/aggregate.ts`)
 * and read from the settled scene: what each step puts on its picture, and what each act of a step changes. the page is read in Russian, the language its texts are written in:
 * the scene takes the words of its labels when it is loaded, so the language is set before it is
 */
await i18n.changeLanguage("ru");
const { scene } = await import("@/scenes/fractals/dla");
const { ACT_RANGE_B, RADIUS_TO, ZOOM_FRAMES, SECOND_START } = await import("@/scenes/fractals/dlaBActs");
const kit = await import("@/scenes/fractals/dlaBKit");
const { MAIN, OTHER, STRAIGHT } = await import("@/scenes/fractals/dlaKit");
const { NEXT_COLS } = await import("@/scenes/fractals/lsystemB");
const { CHAPTER_IDS } = await import("@/storylines/fractals/dla");

const NARROWS = [false, true];
const SHOWN = 0.5;
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
const approved = textsOf("fractals/dla", "ru")?.labels ?? {};
const comma = (value: number, digits: number): string => value.toFixed(digits).replace(".", ",");

const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State =>
  settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
const named = (state: State, part: string): string[] => Object.keys(scene.items).filter((name) => name.includes(part) && shown(state, name));
const numbersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [def.format(valuesOf(state, name).value)] : []));
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name]] : []));
const formulasOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(state, name) ? [state.texts[name]] : []));
const layerName = (layer: { item: unknown }): string => Object.keys(scene.items).find((name) => scene.items[name] === layer.item) as string;
const layersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "custom" && def.under && shown(state, name) ? [name] : []));
const box = (state: State, name: string) => {
  const v = valuesOf(state, name);
  return { w: v.x1 - v.x0, h: v.y1 - v.y0, x: (v.x0 + v.x1) / 2, y: (v.y0 + v.y1) / 2 };
};

const main = MAIN();
const other = OTHER();
const straight = STRAIGHT();

describe("The numbers of the second half of the chapter", () => {
  it("the slider of the radius stays inside the cluster, and the doubling is between 3,0 and 3,6 at every radius; the dimension step states the number the doublings give", () => {
    expect(ACT_RANGE_B.mass.min).toBe(RADIUS_FROM);
    expect(RADIUS_TO).toBeLessThanOrEqual(radiusRange(main, COUNTS.thousand).to);
    for (let r = RADIUS_FROM; r <= RADIUS_TO; r += 1) {
      expect(doubling(main, COUNTS.thousand, r), `${r}`).toBeGreaterThanOrEqual(3);
      expect(doubling(main, COUNTS.thousand, r), `${r}`).toBeLessThanOrEqual(3.6);
    }
    expect(ACT_RANGE_B.mass.start).toBeGreaterThanOrEqual(RADIUS_FROM);
    expect(ACT_RANGE_B.mass.start).toBeLessThanOrEqual(RADIUS_TO);
    const { power, factor } = kit.GROWTH();
    expect(comma(factor, 1)).toBe("3,3");
    expect(comma(power, 1)).toBe("1,7");
    expect(2 ** power).toBeCloseTo(factor, 9);
  });

  it("the window of the cluster of 2000 is the one the chapter on rewriting draws it in, and holds it", () => {
    expect(kit.THOUSAND_COLS).toBe(NEXT_COLS);
    expect(Math.max(...main.order.map((cell) => Math.hypot(...[(cell % main.size) - main.half, main.half - Math.floor(cell / main.size)])))).toBeLessThanOrEqual(Math.floor(kit.THOUSAND_COLS / 2));
  });
});

describe("The actions of the twenty steps", () => {
  it("every step with an action names it like itself, the scene has exactly these acts, and each starts where its table says", async () => {
    const { ACTS, STEPS } = await import("@/storylines/fractals/dla");
    const first = await import("@/scenes/fractals/dlaActs");
    expect(STEPS.filter((step) => step.act !== null).map((step) => [step.id, step.act])).toEqual(ACTS.map((act) => [act, act]));
    expect(Object.keys(scene.acts).sort()).toEqual([...ACTS].sort());
    const tables = { ...first.ACT_RANGE, ...ACT_RANGE_B } as Record<string, { min: number; max: number; start: number }>;
    for (const act of ACTS) {
      expect(tables[act], act).toBeDefined();
      expect(scene.acts[act].start, act).toBe(tables[act].start);
      expect(tables[act].start, act).toBeGreaterThanOrEqual(tables[act].min);
      expect(tables[act].max, act).toBeGreaterThan(tables[act].min);
    }
  });
});

describe("The second half of the page", () => {
  it("shows no label that has no approved text, and every word the scene asks for is an approved label: what else stands on a picture is a number", () => {
    for (const id of CHAPTER_IDS.slice(10)) {
      for (const narrow of NARROWS) {
        // a caption of several lines is one text with line breaks: its words are those of the approved label
        const texts = labelsOf(stateOf(id, {}, narrow)).map((w) => w.replaceAll("\n", " "));
        expect(texts.filter((w) => /^\[.+\]$/.test(w)), id).toEqual([]);
        expect(texts.filter((w) => !Object.values(approved).includes(w) && !/^[\d\s/%,.R×]+$/.test(w)), id).toEqual([]);
      }
    }
  });

  it("thousand: the button brings the cluster from 100 to 2000 particles by portions, the counter follows, no path is drawn, and the cluster stays in its window", () => {
    expect(ACT_RANGE_B.thousand).toMatchObject({ min: 100, max: 2000, start: 100 });
    for (const narrow of NARROWS) {
      const [before, after] = [stateOf("thousand", {}, narrow), stateOf("thousand", { thousand: 2000 }, narrow)];
      const layer = layerName(kit.BIG);
      expect(valuesOf(before, layer).count).toBeCloseTo(100 * kit.PER, 9);
      expect(valuesOf(after, layer).count).toBeCloseTo(2000 * kit.PER, 9);
      expect(numbersOf(before)).toEqual(["100"]);
      expect(numbersOf(after)).toEqual(["2000"]);
      expect(labelsOf(after)).toEqual([approved["fixed.count"]]);
      // no path of a particle is on the picture, and the window holds the cluster whole
      expect(named(after, "walk")).toEqual([]);
      const b = box(after, layer);
      expect(b.w).toBeCloseTo(b.h, 6);
    }
    // a portion is many particles a frame: the engine moves a count at 60 units a second
    expect(60 / kit.PER / 60).toBeGreaterThanOrEqual(5);
  });

  it("name: the two parts of the name stand in two lines, the cluster stays where it is", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("name", {}, narrow);
      expect(labelsOf(state).map((text) => text.replaceAll("\n", " "))).toEqual([approved["name.first"], approved["name.second"]]);
      expect(valuesOf(state, layerName(kit.BIG)).count).toBeCloseTo(2000 * kit.PER, 9);
    }
  });

  it("empty: the circle round the first particle holds few particles and many cells, and both numbers say so", () => {
    const { particles, cells } = kit.EMPTY();
    expect(particles).toBe(massWithin(main, COUNTS.thousand, kit.EMPTY_RADIUS));
    expect(cells).toBe(cellsWithin(kit.EMPTY_RADIUS));
    expect(cells).toBeGreaterThan(5 * particles);
    for (const narrow of NARROWS) {
      const state = stateOf("empty", {}, narrow);
      expect(numbersOf(state)).toEqual([String(particles), String(cells)]);
      expect(valuesOf(state, named(state, "_u_e_ring")[0]).r).toBe(kit.EMPTY_RADIUS);
      expect(labelsOf(state).sort()).toEqual([approved["in.circle"], approved["cells.circle"], "R"].sort());
    }
  });

  it("mass: the slider sets the small circle and the large one of twice its radius, the counts and the factor follow, and the factor is between 3,0 and 3,6 at every radius", () => {
    for (const narrow of NARROWS) {
      for (let r = RADIUS_FROM; r <= RADIUS_TO; r += 1) {
        const state = stateOf("mass", { mass: r }, narrow);
        expect(valuesOf(state, named(state, "_u_m_ring_small")[0]).r).toBe(r);
        expect(valuesOf(state, named(state, "_u_m_ring_large")[0]).r).toBe(2 * r);
        const [small, large] = [massWithin(main, COUNTS.thousand, r), massWithin(main, COUNTS.thousand, 2 * r)];
        expect(numbersOf(state), `${r}`).toEqual([String(small), String(large), comma(doubling(main, COUNTS.thousand, r), 1)]);
        expect(large / small).toBeGreaterThanOrEqual(3);
        expect(large / small).toBeLessThanOrEqual(3.6);
      }
      // the comparison: a line that grows by 2 and a solid circle by 4, each with its name
      const state = stateOf("mass", {}, narrow);
      expect(labelsOf(state).sort()).toEqual([approved["in.small"], approved["in.large"], approved["times.more"], approved["line.name"], approved["disc.name"], "×2", "×4"].sort());
      expect(named(state, "_u_m_double")).toHaveLength(2);
    }
  });

  it("dim: three rows in the form of the step slope of the chapter on dimension, and the answer under them", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("dim", {}, narrow);
      const texts = formulasOf(state);
      expect(texts).toHaveLength(4);
      // the doubling is in the colour of the comparison, the power in ink, the growth in the colour of the second role
      for (const text of texts.slice(0, 3)) expect(text).toMatch(/^\\textcolor\{[^}]+\}\{2\}\^\{\\textcolor\{[^}]+\}\{[1-2D]\}\}=\\textcolor\{[^}]+\}\{[\d{,}.]+\}$/);
      expect(texts[0]).toContain("{1}");
      expect(texts[0]).toMatch(/\{2\}$/);
      expect(texts[1]).toMatch(/\{4\}$/);
      expect(texts[2]).toContain("{D}");
      expect(texts[2]).toContain("3{,}3");
      expect(texts[3]).toContain("1{,}7");
      expect(labelsOf(state).sort()).toEqual([approved["line.name"], approved["disc.name"], approved["cluster.name"], approved["readout.dim"]].sort());
    }
  });

  it("reseed: the button brings in the cluster of another seed, the one before goes small beside it, and the dimensions of both are between 1,6 and 1,8", () => {
    expect(dimensionOf(other, COUNTS.thousand) as number).toBeGreaterThanOrEqual(1.6);
    expect(dimensionOf(other, COUNTS.thousand) as number).toBeLessThanOrEqual(1.8);
    expect(other.order.slice(0, 200)).not.toEqual(main.order.slice(0, 200));
    for (const narrow of NARROWS) {
      const [before, after] = [stateOf("reseed", {}, narrow), stateOf("reseed", { reseed: 1 }, narrow)];
      const [old, fresh] = [layerName(kit.BIG), layerName(kit.OTHER_BIG)];
      expect(shown(before, fresh)).toBe(false);
      expect(shown(after, fresh)).toBe(true);
      expect(valuesOf(after, fresh).count).toBeCloseTo(2000 * kit.PER, 9);
      // the old cluster is small, the new one as big as the old one was
      expect(box(after, old).w).toBeLessThan(0.6 * box(before, old).w);
      expect(box(after, fresh).w).toBeCloseTo(box(before, old).w, 6);
      // the readouts: one before the button, two after it, each a dimension in the interval of the table
      expect(labelsOf(before)).toEqual([approved["readout.dim"]]);
      expect(labelsOf(after).sort()).toEqual([approved["readout.dim"], approved["readout.dim"], approved["past.name"]].sort());
      const read = (n: string): number => Number(n.replace(",", "."));
      expect(numbersOf(before).map(read)[0]).toBeCloseTo(dimensionOf(main, COUNTS.thousand) as number, 2);
      for (const n of numbersOf(after).map(read)) {
        expect(n).toBeGreaterThanOrEqual(1.6);
        expect(n).toBeLessThanOrEqual(1.8);
      }
    }
  });

  it("zoom: the frame stands on the branch the choice names, its enlargement is that branch drawn from the same cluster, and a press near a branch picks it", () => {
    expect(ACT_RANGE_B.zoom).toMatchObject({ min: 0, max: ZOOM_FRAMES - 1 });
    expect(SECOND_START.zoom).toBe(0);
    const at = kit.ZOOM_AT();
    expect(at).toHaveLength(ZOOM_FRAMES);
    // five different branches, each reaching far from the middle
    expect(new Set(at.map(([x, y]) => `${x},${y}`)).size).toBe(ZOOM_FRAMES);
    for (const [x, y] of at) expect(Math.hypot(x, y)).toBeGreaterThan(30);
    for (const narrow of NARROWS) {
      const plan = kit.zoomPlan(narrow);
      expect(plan.cluster.x1 - plan.cluster.x0).toBeCloseTo(plan.big.x1 - plan.big.x0, 6);
      for (let k = 0; k < ZOOM_FRAMES; k += 1) {
        const state = stateOf("zoom", { zoom: k }, narrow);
        expect(valuesOf(state, named(state, "_u_z_frame")[0]).at).toBe(kit.zoomUnits(k));
        const layers = kit.ZOOM_LAYERS.map((layer) => layerName(layer));
        layers.forEach((name, j) => expect(shown(state, name), `${k} ${j}`).toBe(j === k));
        // the window of the enlargement holds the branch: particles of the cluster, in numbers like the frame of the whole
        const held = main.order.filter((cell) => {
          const [x, y] = [(cell % main.size) - main.half - at[k][0], main.half - Math.floor(cell / main.size) - at[k][1]];
          return Math.abs(x) <= kit.ZOOM_COLS / 2 && Math.abs(y) <= kit.ZOOM_COLS / 2;
        }).length;
        expect(held, `${k}`).toBeGreaterThan(60);
        // a press on the middle of the frame of a branch picks it
        const [px, py] = kit.zoomPoint(k, narrow);
        expect(kit.zoomAt(px, py, narrow)).toBe(k);
      }
    }
  });

  it("real: the three drawings of the first step and the cluster, and under each of the three a line that names what wanders and what it sticks to", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("real", {}, narrow);
      expect(named(state, "_u_r_thing_")).toHaveLength(3);
      expect(layersOf(state)).toHaveLength(1);
      const lines = labelsOf(state).map((text) => text.replaceAll("\n", " "));
      expect(lines.sort()).toEqual([approved["real.frost"], approved["real.wire"], approved["real.stone"], approved["cluster.name"]].sort());
    }
    expect(approved["real.frost"]).toMatch(/молекулы воды.*иней/);
    expect(approved["real.wire"]).toMatch(/ионы металла.*проволок/);
    expect(approved["real.stone"]).toMatch(/ионы металла.*камн/);
  });

  it("straight: the button grows both clusters from 100 to 2000, and the cluster of particles that fly straight is the denser, by more than 0,15 of dimension", () => {
    const [walking, flying] = [dimensionOf(main, COUNTS.thousand) as number, dimensionOf(straight, COUNTS.thousand) as number];
    expect(flying).toBeGreaterThan(walking + 0.15);
    for (const narrow of NARROWS) {
      const [before, after] = [stateOf("straight", {}, narrow), stateOf("straight", { straight: 1 }, narrow)];
      const [left, right] = [layerName(kit.WALK_BIG), layerName(kit.STRAIGHT_BIG)];
      expect(valuesOf(before, left).count).toBeCloseTo(100 * kit.PER, 9);
      expect(valuesOf(before, right).count).toBeCloseTo(100 * kit.PER, 9);
      expect(valuesOf(after, left).count).toBeCloseTo(2000 * kit.PER, 9);
      expect(valuesOf(after, right).count).toBeCloseTo(2000 * kit.PER, 9);
      expect(labelsOf(after).sort()).toEqual([approved["wander.name"], approved["fly.name"], approved["readout.dim"], approved["readout.dim"]].sort());
      const [a, b] = numbersOf(after).map((n) => Number(n.replace(",", ".")));
      expect(a).toBeCloseTo(walking, 2);
      expect(b).toBeCloseTo(flying, 2);
      // the two stand at one scale and are of one size
      expect(box(after, left).w).toBeCloseTo(box(after, right).w, 6);
    }
  });

  it("next: a window on the tip of a branch with the marks of the trial particles, and a needle with the marks of its field in a window of the same kind", () => {
    expect(kit.TIP_HITS().length).toBeGreaterThan(30);
    expect(kit.NEEDLE().length).toBeGreaterThan(10);
    // the needle ends in a point at the middle of the window
    expect(kit.NEEDLE().some(([x, y]) => x === 0 && y === 0)).toBe(true);
    for (const narrow of NARROWS) {
      const state = stateOf("next", {}, narrow);
      expect(layersOf(state)).toHaveLength(2);
      expect(named(state, "_u_n_hits")).toHaveLength(1);
      expect(named(state, "_u_n_field")).toHaveLength(1);
      expect(named(state, "_u_n_arcs")).toHaveLength(1);
      expect(labelsOf(state)).toEqual([]);
      const [a, b] = layersOf(state).map((name) => box(state, name));
      expect(a.w).toBeCloseTo(b.w, 6);
      expect(a.h).toBeCloseTo(b.h, 6);
    }
  });
});
