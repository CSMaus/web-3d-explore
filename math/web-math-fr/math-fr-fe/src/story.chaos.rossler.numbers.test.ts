import { describe, expect, it } from "vitest";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { fieldSizes } from "@/scenes/stage/field";
import { plainTo } from "@/scenes/stage/plain";
import { extentsOf } from "@/test/stageField";
import type { Items, Scene, State } from "@/scenes/stage/types";
import { rossler } from "@/systems/flow";
import { CHAOS, CS, MOST_PULLS, PAIRS, bandAt, doughTime, foldTime, heightsCount, heightsOf, pairsOf, peaksOf, raisinGap, rowPaths, seriesOf, stateAt } from "@/systems/rosslerRun";

/**
 * every number the picture of the rossler page states, recomputed from the rule (`src/systems/rosslerRun.ts`) and read from the settled scene: the
 * numbers of the chapter, the numbers each step puts on its picture, and what each act of a step changes. the page is read in Russian, the language
 * its texts are written in: the scene takes the words of its labels when it is loaded, so the language is set before it is
 */
await i18n.changeLanguage("ru");
const { LABELS, scene } = await import("@/scenes/chaos/rossler");
const { chainLength, distinctHeights } = await import("@/scenes/chaos/rosslerParts");
const { HEIGHT_N, HUMP_SPEC, KNOB, MARKS_N, STRETCH_END, STRIP_SPEC, X_SPEC } = await import("@/scenes/chaos/rosslerKit");
const { word } = await import("@/scenes/chaos/rosslerText");
const { STEPS, STEP_IDS } = await import("@/storylines/chaos/rossler");

const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const [ONE_C, TWO_C, FOUR_C, CHAOS_C] = CS;
// a mark on a strip is a few pixels wide, 0.8 of a stage unit on the wide stage: two heights closer than that are one mark to the eye
const MARK_APART = 0.8;
// the most heights a setting that repeats may have
const MOST_REPEATING = 8;
const BOX = { x0: 0, y0: 0, x1: 10, y1: 25 };

const stateOf = (id: string, values: Record<string, number> = {}, narrow = false): State => settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
/** the shown items of a settled step whose definition is a custom one with these props */
const customOf = (state: State, props: string[]): string[] =>
  Object.entries(scene.items)
    .filter(([name, def]) => def.kind === "custom" && props.every((p) => def.props.includes(p)) && readOf(scene, state).alpha(name) > 0.5)
    .map(([name]) => name);
const strips = (state: State): string[] => customOf(state, ["c", "n"]).filter((name) => !customOf(state, ["t"]).includes(name));
const numbers = (state: State): number[] =>
  Object.entries(scene.items)
    .filter(([name, def]) => def.kind === "number" && readOf(scene, state).alpha(name) > 0.5)
    .map(([name]) => valuesOf(state, name).value);

describe("The steps and the words of the chapter", () => {
  it("the 13 steps are those of the table, in its order, in the scene and in the story", () => {
    const ids = ["taffy", "raisins", "rule", "path", "stretch", "dough", "peaks", "knob", "one", "double", "chaos", "hump", "next"];
    expect([...STEP_IDS]).toEqual(ids);
    expect(scene.steps.map((s) => s.id)).toEqual(ids);
    expect(STEPS.map((s) => s.id)).toEqual(ids);
  });

  it("every label the scene asked for has its approved text, and no text on the story shows an id in brackets", () => {
    for (const id of LABELS) expect(word(id), id).not.toMatch(/^\[.+\]$/);
    for (const step of STEPS) expect(step.say, step.id).not.toMatch(/^\[.+\]$/);
  });
});

describe("The table of numbers of the chapter", () => {
  it("the settings of c are the four the texts name", () => {
    expect(CS).toEqual([2.5, 3.5, 4.1, 5.7]);
  });

  it("the number of different heights of the peaks at the four settings: 1, 2, 4 and no repeat", () => {
    expect(heightsCount(ONE_C)).toBe(1);
    expect(heightsCount(TWO_C)).toBe(2);
    expect(heightsCount(FOUR_C)).toBe(4);
    expect(heightsCount(CHAOS_C)).toBeGreaterThan(8);
    const list = heightsOf(CHAOS_C, HEIGHT_N);
    expect(new Set(list.map((v) => v.toFixed(2))).size).toBe(list.length);
  });

  it("the equations on the picture are those of the rule: the expanded third one gives the same rate as the code", () => {
    const f = rossler(0.2, 0.2, CHAOS_C);
    // the third rule has one product of two quantities, z x, and the setting c only scales z
    for (const [x, y, z] of [[1, 1, 1], [-3, 2, 0.5], [4, -1, 7]]) {
      const [dx, dy, dz] = f([x, y, z], 0);
      expect(dx).toBeCloseTo(-y - z, 12);
      expect(dy).toBeCloseTo(x + 0.2 * y, 12);
      expect(dz).toBeCloseTo(0.2 + z * x - CHAOS_C * z, 12);
    }
  });

  it("the row is longer when the step stretch ends, folded and in the same region, than at its start; the throw stretches it most", () => {
    expect(chainLength(STRETCH_END)).toBeGreaterThan(chainLength(0));
    expect(chainLength(doughTime())).toBeGreaterThan(chainLength(0));
    // the thrown row is the longest and the row let down onto the spiral is short again: it folds onto itself
    expect(chainLength(foldTime() - 1.5)).toBeGreaterThan(2 * chainLength(0));
    expect(chainLength(foldTime())).toBeLessThan(chainLength(foldTime() - 1.5) / 2);
  });

  it("the row stays in the region of the path: its members never go farther from the path's box than a tenth of the box", () => {
    const own = seriesOf(CHAOS);
    const [lo, hi] = [0, 1, 2].map((d) => {
      const values = Array.from({ length: own.count }, (_, i) => own.xs[i * 3 + d]);
      return [Math.min(...values), Math.max(...values)];
    }).reduce<[number[], number[]]>((acc, [a, b]) => [[...acc[0], a], [...acc[1], b]], [[], []]);
    for (const t of [0, STRETCH_END, doughTime()]) {
      for (const path of rowPaths()) {
        stateAt(path, t).forEach((v, d) => {
          const room = (hi[d] - lo[d]) / 10;
          expect(v).toBeGreaterThan(lo[d] - room);
          expect(v).toBeLessThan(hi[d] + room);
        });
      }
    }
  });

  it("hump: each peak of x against the next lies on one curve with a single hump", () => {
    const pairs = pairsOf().slice().sort((a, b) => a[0] - b[0]);
    expect(pairs.length).toBe(PAIRS);
    const top = pairs.reduce((m, p, i) => (p[1] > pairs[m][1] ? i : m), 0);
    expect(top).toBeGreaterThan(0);
    expect(top).toBeLessThan(pairs.length - 1);
    const noise = 0.35;
    for (let i = 0; i < top; i += 1) expect(pairs[i + 1][1] - pairs[i][1]).toBeGreaterThan(-noise);
    for (let i = top; i + 1 < pairs.length; i += 1) expect(pairs[i + 1][1] - pairs[i][1]).toBeLessThan(noise);
    // every pair lies inside the range of the plot
    for (const [a, b] of pairs) {
      expect(a).toBeLessThanOrEqual(HUMP_SPEC.xMax);
      expect(b).toBeLessThanOrEqual(HUMP_SPEC.yMax);
    }
  });

  it("the peaks of x at every setting stand inside the range of the chart", () => {
    for (const c of CS) {
      for (const peak of peaksOf(seriesOf(c), 0)) {
        expect(peak.v).toBeLessThan(X_SPEC.yMax);
        expect(peak.v).toBeGreaterThan(X_SPEC.yMin);
      }
    }
  });
});

describe("The numbers each step puts on its picture", () => {
  it("raisins: the number is the gap of the raisins, and it grows with each pull", () => {
    const gaps = [0, 1, 2, 3].map(raisinGap);
    for (let i = 0; i + 1 < gaps.length; i += 1) expect(gaps[i + 1]).toBeGreaterThan(gaps[i]);
    for (let phase = 0; phase <= MOST_PULLS; phase += 0.25) {
      const band = bandAt(phase);
      expect(Math.max(band.main, band.tail)).toBeLessThanOrEqual(1);
      expect(Math.min(band.main, band.tail)).toBeGreaterThanOrEqual(0);
    }
    for (const pulls of [0, 1, 2, 3]) {
      const state = stateOf("raisins", { pull: pulls });
      const shown = numbers(state);
      expect(shown).toHaveLength(1);
      expect(shown[0]).toBeCloseTo(raisinGap(pulls), 9);
    }
  });

  it("peaks: the first peaks have their indices over them and their heights in the list under the same indices, in the order the path reaches them", () => {
    const state = stateOf("peaks");
    expect(numbers(state)).toEqual([1, 2, 3, 4, 5, 6]);
    const want = peaksOf(seriesOf(CHAOS), 0).slice(0, HEIGHT_N).map((k, i) => `${i + 1}: ${plainTo(k.v, 1)}`);
    expect(want).toHaveLength(HEIGHT_N);
    // the list is a table the scene draws: its cells are read from what is really drawn
    const { w, h } = fieldSizes()[fieldSizes().length - 1];
    const drawn = extentsOf(scene, state, w, h).items.flatMap((e) => (e.kind === "custom" ? e.geometry.flatMap((g) => (g.kind === "text" ? [g.s] : [])) : []));
    for (const cell of want) expect(drawn, cell).toContain(cell);
  });

  it("one, double, chaos: each strip stands at its setting and shows as many marks as there are different heights", () => {
    const values: [string, string, number[]][] = [
      ["one", "cOne", [ONE_C]],
      ["double", "cTwo", [TWO_C, FOUR_C]],
      ["chaos", "cChaos", [CHAOS_C]],
    ];
    for (const [id, , settings] of values) {
      const state = stateOf(id);
      const found = strips(state);
      expect(found, id).toHaveLength(settings.length);
      for (const c of settings) {
        const name = found.find((n) => Math.abs(valuesOf(state, n).c - c) < 1e-9);
        expect(name, `${id}: a strip at c = ${c}`).toBeTruthy();
        expect(valuesOf(state, name as string).n).toBe(MARKS_N);
        // the marks are counted on a box as tall as a plot on the wide stage, as the eye tells them apart
        const marks = distinctHeights(c, MARKS_N, STRIP_SPEC, BOX, MARK_APART);
        // at the chaotic setting no height repeats, but two of the twelve may stand too close to tell apart: still far more than the settings that repeat
        if (c === CHAOS_C) expect(marks, `${id} at c = ${c}`).toBeGreaterThan(MOST_REPEATING);
        else expect(marks, `${id} at c = ${c}`).toBe(heightsCount(c));
      }
    }
  });
});

describe("What each act changes", () => {
  it("pull: the machine runs to the pull the button counts, and no further than the most", () => {
    const phase = (pulls: number) => {
      const state = stateOf("raisins", { pull: pulls });
      const [machine] = customOf(state, ["phase", "raisins"]);
      return valuesOf(state, machine).phase;
    };
    expect([0, 1, 2, 3].map(phase)).toEqual([0, 1, 2, 3]);
    expect(phase(MOST_PULLS + 3)).toBe(MOST_PULLS);
  });

  it("knob: the slider sets the circle of the top view and the path in space, on both stages", () => {
    for (const narrow of [false, true]) {
      for (const c of [KNOB.min, 3.2, KNOB.max]) {
        const state = stateOf("knob", { knob: c }, narrow);
        const [top] = customOf(state, ["t", "c"]);
        const [space] = customOf(state, ["from", "to", "head"]);
        expect(valuesOf(state, top).c).toBeCloseTo(c, 9);
        expect(valuesOf(state, space).c).toBeCloseTo(c, 9);
      }
    }
  });

  it("the choice of a setting moves the chart of x, and on the step double also the second loop", () => {
    for (const [id, act, c] of [["one", "cOne", ONE_C], ["double", "cTwo", TWO_C], ["double", "cTwo", FOUR_C], ["chaos", "cChaos", CHAOS_C]] as [string, string, number][]) {
      const state = stateOf(id, { [act]: c });
      const [chart] = customOf(state, ["upTo", "dots"]);
      expect(valuesOf(state, chart).c, `${id} ${c}`).toBeCloseTo(c, 9);
      const [space] = customOf(state, ["from", "to", "head"]);
      expect(valuesOf(state, space).c, `${id} ${c}`).toBeCloseTo(c, 9);
      if (id === "double") expect(valuesOf(state, space).c2).toBeCloseTo(c === TWO_C ? FOUR_C : TWO_C, 9);
    }
  });
});

/** a scene is a scene of the stage, with a camera and a narrow stage */
describe("The scene", () => {
  it("has a camera and a stage for a phone", () => {
    const own = scene as Scene<Items>;
    expect(own.camera).toBe(true);
    expect(own.narrow).toBeTruthy();
  });

  it("the machine and the picture of the path stand in boxes of one size on the step dough, on both stages", () => {
    for (const narrow of [false, true]) {
      const state = stateOf("dough", {}, narrow);
      const [machine] = customOf(state, ["phase", "raisins"]);
      const [space] = customOf(state, ["from", "to", "head"]);
      const [a, b] = [valuesOf(state, machine), valuesOf(state, space)];
      expect(a.x1 - a.x0).toBeCloseTo(b.x1 - b.x0, 6);
      expect(a.y1 - a.y0).toBeCloseTo(b.y1 - b.y0, 6);
    }
  });
});
