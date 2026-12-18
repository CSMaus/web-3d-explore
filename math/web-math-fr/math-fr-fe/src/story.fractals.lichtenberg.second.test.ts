import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { State } from "@/scenes/stage/types";
import {
  DIMENSION_WINDOWS,
  SETTLED,
  SPOTS,
  TRAIL_BLOCK,
  TRAIL_CELLS,
  TRAIL_ETAS,
  TRAIL_SEEDS,
  TRAIL_WINDOWS,
  burnOnce,
  burnsOf,
  candidatesOf,
  fieldAround,
  growMore,
  massDimension,
  pickCandidate,
  settledPotential,
  snapshotAt,
  spotsOf,
  startTrail,
  trailAt,
  trailDimensionAt,
  trailSnapshots,
  windowOf,
  potentialAfter,
} from "@/systems/breakdown";
import { COUNTS } from "@/systems/aggregate";

/**
 * the numbers and the acts of the second half of the page on dielectric breakdown (steps 11 to 20: burn, run, why, eta, zero, one, three, same, name, next), recomputed from the maths of the
 * chapter (`src/systems/breakdown.ts`) and read from the settled scene: what each step puts on its picture, and what each act of a step changes. the page is read in Russian, the language its
 * texts are written in: the scene takes the words of its labels when it is loaded, so the language is set before it is
 */
await i18n.changeLanguage("ru");
const { scene } = await import("@/scenes/fractals/lichtenberg");
const second = await import("@/scenes/fractals/lichtenbergB");
const { ROLLS, STORY_TRACK, storyCandidates } = await import("@/scenes/fractals/lichtenbergKit");
const { CHAPTER_IDS } = await import("@/storylines/fractals/lichtenberg");
const { MAIN } = await import("@/scenes/fractals/dlaKit");
const { dimensionAt } = await import("@/scenes/fractals/dlaBKit");

const { ACT_RANGE_B, BURNS, CYCLES, ETAS, PARTS, SECOND_START, START_CELLS, burnState, burnTrack } = second;
const NARROWS = [false, true];
const SHOWN = 0.5;
const BRACKETED = /^\[.+\]$/;
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
const approved = textsOf("fractals/lichtenberg", "ru")?.labels ?? {};

const comma = (value: number, digits: number): string => value.toFixed(digits).replace(".", ",");
/** a potential as the picture writes it: two digits at the most, the zeros at the end dropped, a comma */
const written = (value: number): string => String(Number(value.toFixed(2))).replace(".", ",");
const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State => settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
const namesOf = (state: State, part: string): string[] => Object.keys(scene.items).filter((n) => n.includes(part) && shown(state, n));
const numbersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [def.format(valuesOf(state, name).value)] : []));
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name].replace(/\n/g, " ")] : []));
const formulasOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "formula" && shown(state, name) ? [state.texts[name] ?? ""] : []));
const flat = (tex: string): string => tex.replace(/[{}\s\\]/g, "");
const sorted = <T extends string | number>(xs: T[]): T[] => [...xs].sort();
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

describe("The maths of the second half of the chapter", () => {
  it("the cycle of a burn: each burn takes the cell the model picks for its roll, the first is the first press of the lottery of step 10, and a burn puts its cell after the others", () => {
    expect(BURNS).toHaveLength(CYCLES);
    expect(BURNS[0].pick).toBe(pickCandidate(storyCandidates(), ROLLS[0]));
    BURNS.forEach((b, i) => {
      expect(b.before).toEqual(i === 0 ? [...STORY_TRACK] : BURNS[i - 1].after);
      expect(b.after).toHaveLength(b.before.length + 1);
      expect(b.found[b.pick].cell).toBe(b.after[b.after.length - 1]);
      expect(burnOnce(b.before, 1, b.roll)?.chosen.cell).toBe(b.found[b.pick].cell);
      expect(b.found.reduce((a, k) => a + k.share, 0)).toBeCloseTo(1, 12);
    });
    expect(burnsOf(STORY_TRACK, ROLLS, 1, CYCLES)).toEqual(BURNS);
  });

  it("the window of each trail is the one the trail's 600 cells give, and the three places of the trail at the power 1 are the ones the search finds", () => {
    for (const eta of TRAIL_ETAS) expect(TRAIL_WINDOWS[eta], `${eta}`).toEqual(windowOf(trailAt(eta).order, TRAIL_BLOCK.cols));
    expect(spotsOf(1)).toEqual(SPOTS);
  });

  it("the three places: the live tip is among the last burnt with a field at least twice the field of the branch that has stopped, which is among the first burnt; the fork has two branches that go on", () => {
    const trail = trailAt(1);
    const burnt = new Set(trail.order);
    const final = snapshotAt(trailSnapshots(1), TRAIL_CELLS);
    expect(final).not.toBeNull();
    const field = (cell: number): number => fieldAround((final as { phi: Float64Array }).phi, burnt, cell, trail.cols);
    const when = (cell: number): number => trail.order.indexOf(cell);
    expect(when(SPOTS.grows)).toBeGreaterThanOrEqual(0.9 * TRAIL_CELLS);
    expect(when(SPOTS.stalled)).toBeLessThanOrEqual(0.6 * TRAIL_CELLS);
    expect(field(SPOTS.grows)).toBeGreaterThan(2 * field(SPOTS.stalled));
    const later = [SPOTS.fork - trail.cols, SPOTS.fork + trail.cols, SPOTS.fork - 1, SPOTS.fork + 1].filter((n) => when(n) > when(SPOTS.fork));
    expect(later.length).toBeGreaterThanOrEqual(2);
    const { window: w } = SPOTS;
    for (const cell of [SPOTS.grows, SPOTS.fork, SPOTS.stalled]) {
      const [row, col] = [Math.floor(cell / trail.cols), cell % trail.cols];
      expect(col).toBeGreaterThanOrEqual(w.col0 + 3);
      expect(col).toBeLessThan(w.col0 + w.cols - 3);
      expect(row).toBeGreaterThanOrEqual(w.row0 + 3);
      expect(row).toBeLessThan(w.row0 + w.rows - 3);
    }
  });

  it("the snapshots of a growing trail are the model's potential at every 50 cells, burnt cells at 0, with lines of equal potential round it at each of the four levels", () => {
    const list = trailSnapshots(1);
    expect(list.map((s) => s.cells)).toEqual(Array.from({ length: 12 }, (_, i) => 50 * (i + 1)));
    expect(trailSnapshots(1)).toBe(list);
    const run = startTrail(1, TRAIL_SEEDS[1]);
    growMore(run, 300);
    const at = snapshotAt(list, 300);
    expect(at?.cells).toBe(300);
    expect(Array.from(at?.phi ?? [])).toEqual(Array.from(run.st.phi));
    for (const cell of trailAt(1).order.slice(0, 300)) expect(at?.phi[cell]).toBe(0);
    expect(snapshotAt(list, 49)).toBeNull();
    expect(snapshotAt(list, 120)?.cells).toBe(100);
    for (const s of list) {
      expect(s.pieces).toHaveLength(4);
      for (const pieces of s.pieces) expect(pieces.length).toBeGreaterThan(0);
    }
  });

  it("the dimension of the trail of 600 cells is in the window of the table of numbers at each power, is worked out from the first cells as they grow, and is none under 60 cells", () => {
    for (const eta of TRAIL_ETAS) {
      expect(trailDimensionAt(eta, TRAIL_CELLS)).toBe(massDimension(trailAt(eta)));
      expect(trailDimensionAt(eta, TRAIL_CELLS)).toBeGreaterThanOrEqual(DIMENSION_WINDOWS[eta][0]);
      expect(trailDimensionAt(eta, TRAIL_CELLS)).toBeLessThanOrEqual(DIMENSION_WINDOWS[eta][1]);
      expect(trailDimensionAt(eta, 59)).toBe(0);
      expect(trailDimensionAt(eta, START_CELLS)).toBeGreaterThan(0);
    }
  });

  it("the trail at the power 1 and the cluster of chapter 5 (the same 2000 particles and seed the chapter shows) have close dimensions: both in the window of the power 1 and less than 0,15 apart", () => {
    const [trail, cluster] = [trailDimensionAt(1, TRAIL_CELLS), dimensionAt(MAIN, COUNTS.thousand)];
    for (const d of [trail, cluster]) {
      expect(d).toBeGreaterThanOrEqual(DIMENSION_WINDOWS[1][0]);
      expect(d).toBeLessThanOrEqual(DIMENSION_WINDOWS[1][1]);
    }
    expect(comma(trail, 1)).toBe("1,7");
    expect(Math.abs(trail - cluster)).toBeLessThan(0.15);
  });

  it("the three strips of the lottery are made of the same candidates: equal shares at the power 0, the share of the tip rising with the power, and over 0,8 at 3", () => {
    const track = STORY_TRACK;
    const tipShare = (eta: number): number => Math.max(...candidatesOf(track, settledPotential(track), eta).map((k) => k.share));
    candidatesOf(track, settledPotential(track), 0).forEach((k, _, all) => expect(k.share).toBeCloseTo(1 / all.length, 12));
    expect(tipShare(1)).toBeGreaterThan(tipShare(0));
    expect(tipShare(3)).toBeGreaterThan(tipShare(1));
    expect(tipShare(3)).toBeGreaterThan(0.8);
  });
});

describe("The second half of the page", () => {
  it("shows no label that has no approved text, on either stage, and every control word of the table is there", () => {
    for (const id of CHAPTER_IDS.slice(10)) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
    for (const id of ["burn.button", "run.button", "eta.choice", "run.zero", "run.one", "run.three", "draw.button", "relax.button"]) expect(approved[id]?.trim(), id).toBeTruthy();
  });

  it("burn: the four parts of the cycle come in order (the lottery, the burn, the averaging, the new candidates) and each press changes the picture", () => {
    const at = (v: number, narrow = false) => ({ state: stateOf("burn", { burn: v }, narrow), now: burnState(v) });
    for (const narrow of NARROWS) {
      for (let v = ACT_RANGE_B.burn.min; v <= ACT_RANGE_B.burn.max; v += 1) {
        const { state, now } = at(v, narrow);
        const label = `${v} ${narrow ? "narrow" : "wide"}`;
        expect(valuesOf(state, "b_block").burnt, label).toBe(now.burnt);
        expect(valuesOf(state, "b_block").rounds, label).toBe(now.rounds);
        // the ring of each candidate, the ring of the pick, the bars of the shares and the bar of the pick
        expect(namesOf(state, "b_ring_"), label).toHaveLength(now.found.length);
        expect(namesOf(state, "b_pick_"), label).toHaveLength(now.pick >= 0 ? 1 : 0);
        const bars = namesOf(state, "_b_one_");
        expect(bars, label).toHaveLength(now.found.length);
        const total = sum(bars.map((b) => valuesOf(state, b).width));
        if (now.found.length) {
          expect(sorted(bars.map((b) => Number((valuesOf(state, b).width / total).toFixed(6))))).toEqual(sorted(now.found.map((k) => Number(k.share.toFixed(6)))));
        }
        expect(namesOf(state, "_b_two_"), label).toHaveLength(now.pick >= 0 ? 1 : 0);
        if (now.pick >= 0) {
          // the ring of the pick stands on the cell the next burn burns
          expect(namesOf(state, "b_pick_")[0]).toBe(`b_pick_${now.found[now.pick].cell}`);
          expect(burnTrack(now.burnt)[burnTrack(now.burnt).length - 1]).not.toBe(now.found[now.pick].cell);
          expect(burnTrack(now.burnt + 1)[burnTrack(now.burnt + 1).length - 1]).toBe(now.found[now.pick].cell);
        }
        // every cell's number is the model's potential after the rounds of the picture, written as the picture writes it
        const phi = potentialAfter(burnTrack(now.burnt), now.rounds);
        const cells = Object.keys(scene.items).filter((n) => n.startsWith("b_cell_"));
        expect(cells).toHaveLength(30);
        for (const name of cells) expect(scene.items[name].kind === "number" && (scene.items[name] as { format: (v: number) => string }).format(valuesOf(state, name).value), `${label} ${name}`).toBe(written(phi[Number(name.slice(7))]));
      }
      // one cycle, part by part
      const parts = [0, 1, 2, 3, 4].map((v) => {
        const { state } = at(v, narrow);
        return [valuesOf(state, "b_block").burnt, valuesOf(state, "b_block").rounds, namesOf(state, "b_ring_").length, namesOf(state, "b_pick_").length];
      });
      const first = BURNS[0].found.length;
      expect(parts).toEqual([
        [0, SETTLED, first, 0],
        [0, SETTLED, first, 1],
        [1, 0, 0, 0],
        [1, SETTLED, 0, 0],
        [1, SETTLED, BURNS[1].found.length, 0],
      ]);
      // each press of the button moves something that is drawn
      for (let v = 0; v < ACT_RANGE_B.burn.max; v += 1) {
        const [a, b] = [stateOf("burn", { burn: v }, narrow), stateOf("burn", { burn: v + 1 }, narrow)];
        const moved = Object.keys(a.cells).some((key) => Math.abs(a.cells[key].v - b.cells[key].v) > 1e-9) || Object.keys(a.texts).some((key) => a.texts[key] !== b.texts[key]);
        expect(moved, `${v} ${narrow ? "narrow" : "wide"}`).toBe(true);
      }
    }
    expect(ACT_RANGE_B.burn.max).toBe(PARTS * CYCLES);
  });

  it("run: the trail grows from the first cells to 600 and the counter says how many are burnt; no number stands in a cell", () => {
    for (const narrow of NARROWS) {
      for (const count of [START_CELLS, 300, TRAIL_CELLS]) {
        const state = stateOf("run", { run: count }, narrow);
        expect(valuesOf(state, "t_run").count).toBe(count);
        expect(numbersOf(state)).toEqual([String(count)]);
        expect(labelsOf(state)).toEqual(["Прожжено"]);
      }
    }
    expect(ACT_RANGE_B.run.max).toBe(600);
  });

  it("why: three places are marked and named, the names are the three of the table and the picture is the trail of 600 cells", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("why", {}, narrow);
      expect(sorted(labelsOf(state))).toEqual(sorted(["Растёт", "Новая ветвь", "Замерла"]));
      expect(namesOf(state, "_f_two2_")).toHaveLength(3);
      expect(namesOf(state, "_s_two1.5_")).toHaveLength(3);
      expect(valuesOf(state, "t_why").count).toBe(TRAIL_CELLS);
      expect(numbersOf(state)).toEqual([]);
    }
  });

  it("eta: three strips of the same candidates at the powers 0, 1 and 3, as wide as their shares; the switch marks one of them and writes its power in the formula", () => {
    const widths = ETAS.flatMap((power) => candidatesOf(STORY_TRACK, settledPotential(STORY_TRACK), power).map((k) => Number(k.share.toFixed(6))));
    for (const narrow of NARROWS) {
      ETAS.forEach((power, i) => {
        const state = stateOf("eta", { eta: i }, narrow);
        const bars = [...namesOf(state, "_b_one_"), ...namesOf(state, "_b_two_")];
        expect(bars, `${power}`).toHaveLength(widths.length);
        // every strip is as wide as the others, so a bar's width over a third of the sum of all of them is its share
        const third = sum(bars.map((b) => valuesOf(state, b).width)) / ETAS.length;
        expect(sorted(bars.map((b) => Number((valuesOf(state, b).width / third).toFixed(6)))), `${power}`).toEqual(sorted(widths));
        const marked = namesOf(state, "_f_sky2_");
        expect(marked, `${power}`).toHaveLength(1);
        expect(flat(formulasOf(state)[0])).toContain(`eta=${power}`);
        expect(sorted(numbersOf(state))).toEqual(["0", "1", "3"]);
        // the marked strip is the strip of the power the switch stands at: the frames come in the order of the strips, from the top
        expect(marked[0].endsWith(`_${i}`)).toBe(true);
      });
    }
  });

  it("zero, one and three: the trail grows from 60 cells to 600, the dimension follows the cells burnt and ends inside its window; one has the cluster of chapter 5 beside it with its dimension", () => {
    const steps = [
      ["zero", 0],
      ["one", 1],
      ["three", 3],
    ] as const;
    for (const [id, eta] of steps) {
      for (const narrow of NARROWS) {
        for (const count of [START_CELLS, 200, TRAIL_CELLS]) {
          const state = stateOf(id, { [id]: count }, narrow);
          expect(valuesOf(state, `t_${id}`).count, `${id} ${count}`).toBe(count);
          expect(numbersOf(state)).toContain(comma(trailDimensionAt(eta, count), 2));
          expect(labelsOf(state).every((w) => w === "Размерность")).toBe(true);
        }
        const end = numbersOf(stateOf(id, { [id]: TRAIL_CELLS }, narrow));
        const d = Number(end[0].replace(",", "."));
        expect(d).toBeGreaterThanOrEqual(DIMENSION_WINDOWS[eta][0]);
        expect(d).toBeLessThanOrEqual(DIMENSION_WINDOWS[eta][1]);
      }
    }
    for (const narrow of NARROWS) {
      const state = stateOf("one", { one: TRAIL_CELLS }, narrow);
      const clusters = namesOf(state, "dla_layer_");
      expect(clusters).toHaveLength(1);
      expect(sorted(numbersOf(state))).toEqual(sorted([comma(trailDimensionAt(1, TRAIL_CELLS), 2), comma(dimensionAt(MAIN, COUNTS.thousand), 2)]));
      expect(labelsOf(state)).toEqual(["Размерность", "Размерность"]);
      // the two are close
      const [a, b] = numbersOf(state).map((t) => Number(t.replace(",", ".")));
      expect(Math.abs(a - b)).toBeLessThan(0.15);
    }
    // the three buttons, the three powers
    expect(ACT_RANGE_B.zero.max).toBe(600);
    expect(ACT_RANGE_B.one.max).toBe(600);
    expect(ACT_RANGE_B.three.max).toBe(600);
  });

  it("same: the walk and the mean are drawn as one picture, a cell with its four neighbours, the arrows going out of the cell on one and into it on the other", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("same", {}, narrow);
      expect(sorted(labelsOf(state))).toEqual(sorted(["1 из 4", "Среднее четырёх", "Одно и то же правило", "="]));
      expect(namesOf(state, "_f_sky2_")).toHaveLength(2);
      expect(namesOf(state, "_f_muted1_")).toHaveLength(8);
      const arrows = namesOf(state, "_r_ink1.5_");
      expect(arrows).toHaveLength(8);
      const centres = namesOf(state, "_f_sky2_").map((f) => {
        const v = valuesOf(state, f);
        return [(v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2, v.x1 - v.x0, v.y1 - v.y0];
      });
      const [walk, mean] = [arrows.slice(0, 4), arrows.slice(4)];
      const offset = (state2: State, name: string, end: "start" | "end", c: number[]): [number, number] => {
        const v = valuesOf(state2, name);
        return end === "start" ? [v.x0 - c[0], v.y0 - c[1]] : [v.x1 - c[0], v.y1 - c[1]];
      };
      // the cells are the same size, and each arrow of the mean is the arrow of the walk the other way
      expect(centres[0].slice(2)).toEqual(centres[1].slice(2));
      walk.forEach((a, i) => {
        const [w0, w1] = [offset(state, a, "start", centres[0]), offset(state, a, "end", centres[0])];
        const [m0, m1] = [offset(state, mean[i], "start", centres[1]), offset(state, mean[i], "end", centres[1])];
        expect(m0[0]).toBeCloseTo(w1[0], 9);
        expect(m0[1]).toBeCloseTo(w1[1], 9);
        expect(m1[0]).toBeCloseTo(w0[0], 9);
        expect(m1[1]).toBeCloseTo(w0[1], 9);
      });
    }
  });

  it("name: the model and the real pattern stand side by side at one size, the model with its dimension and the real one with the number of the table", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("name", {}, narrow);
      expect(sorted(labelsOf(state))).toEqual(sorted(["Размерность", "Настоящие узоры: около 1,7"]));
      expect(numbersOf(state)).toEqual([comma(trailDimensionAt(1, TRAIL_CELLS), 2)]);
      const [model, real] = [namesOf(state, "_u_model_"), namesOf(state, "_u_real_")];
      expect([model.length, real.length]).toEqual([1, 1]);
      const [m, r] = [valuesOf(state, model[0]), valuesOf(state, real[0])];
      expect(m.x1 - m.x0).toBeCloseTo(r.x1 - r.x0, 9);
    }
  });

  it("next: the five figures of the chapters so far are on the picture, and the plane has a point, the point it goes to and the arrow between them", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("next", {}, narrow);
      expect(sorted(labelsOf(state))).toEqual(sorted(["Построены или выросли", "Одна точка, один шаг"]));
      for (const part of ["_u_koch_", "lsys_layer_plant", "_u_bush_", "dla_layer_", "t_next"]) expect(namesOf(state, part), part).toHaveLength(1);
      expect(namesOf(state, "_d_")).toHaveLength(2);
      expect(namesOf(state, "_r_ink2_")).toHaveLength(1);
      expect(numbersOf(state)).toEqual([]);
    }
  });
});

describe("The acts of the second half", () => {
  it("every act is the act of the step named like it, in the scene, and starts where its table says, inside its range", () => {
    for (const act of Object.keys(ACT_RANGE_B)) {
      expect(scene.steps.find((s) => s.id === act)?.acts, act).toContain(act);
      const range = ACT_RANGE_B[act as keyof typeof ACT_RANGE_B];
      expect(scene.acts[act].start, act).toBe(range.start);
      expect(SECOND_START[act as keyof typeof SECOND_START], act).toBe(range.start);
      expect(range.start).toBeGreaterThanOrEqual(range.min);
      expect(range.max).toBeGreaterThan(range.min);
    }
    expect(Object.keys(SECOND_START).sort()).toEqual(Object.keys(ACT_RANGE_B).sort());
  });
});
