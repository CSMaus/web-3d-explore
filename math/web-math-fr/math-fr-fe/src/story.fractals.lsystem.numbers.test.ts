import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { fieldSizes } from "@/scenes/stage/field";
import type { Point } from "@/scenes/stage/geometry";
import type { State } from "@/scenes/stage/types";
import { extentsOf } from "@/test/stageField";
import { LSYS_PRESETS, expand, parseRules, penAfter, turtle } from "@/systems/lsystem";
import { kochPoints } from "@/systems/similar";

/**
 * every number the first eleven steps of the page on rewriting systems state, recomputed from the maths of the chapter (`expand` and `turtle` of `src/systems/lsystem.ts`) and read
 * from the settled scene: the table of numbers of the chapter, and the numbers each step puts on its picture, with what each act of a step changes. the page is read in Russian,
 * the language its texts are written in. the steps of the second half (branch to next) are the second task's: its tests are added to this file
 */
await i18n.changeLanguage("ru");
const { LABELS, scene } = await import("@/scenes/fractals/lsystem");
const { ACT_RANGE } = await import("@/scenes/fractals/lsystemActs");
const { ALGA_RULES, ALGA_WORDS, KOCH, KOCH_WORDS, PITCH, SNOW_WORDS, SNOWFLAKE, countOf, penPicture, ruleOf, shownOf, wordsOf } = await import("@/scenes/fractals/lsystemKit");
const { CHAPTER_IDS } = await import("@/storylines/fractals/lsystem");
const { PER_LEVEL } = await import("@/scenes/fractals/similarKit");

const NARROWS = [false, true];
const SHOWN = 0.5;
const BRACKETED = /^\[.+\]$/;
const FIRST = CHAPTER_IDS.slice(0, 11);
const INDEX = Object.fromEntries(CHAPTER_IDS.map((id, i) => [id, i]));
const FIBONACCI = [1, 2, 3, 5, 8, 13];

const stateOf = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false): State =>
  settle(scene, { step: INDEX[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
const shown = (state: State, name: string): boolean => readOf(scene, state).alpha(name) >= SHOWN;
const namesOf = (state: State, part: string): string[] => Object.keys(scene.items).filter((n) => n.includes(part) && shown(state, n));
/** the numbers a state shows, as they are written on the picture, in the order the scene names them */
const numbersOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "number" && shown(state, name) ? [def.format(valuesOf(state, name).value)] : []));
/** the texts of the label items a state shows */
const labelsOf = (state: State): string[] => Object.entries(scene.items).flatMap(([name, def]) => (def.kind === "label" && shown(state, name) && state.texts[name].trim() ? [state.texts[name]] : []));
const canvasOf = (narrow: boolean) => fieldSizes()[narrow ? 0 : 1];
const drawnOf = (state: State, narrow: boolean) => {
  const { w, h } = canvasOf(narrow);
  return extentsOf(scene, state, w, h);
};
/** what an item draws on a settled state, as lines, boxes and texts, and the stage it stands on */
const geometryOf = (state: State, narrow: boolean, name: string) => {
  const drawn = drawnOf(state, narrow);
  return { st: drawn.st, geometry: drawn.items.find((e) => e.item === name)?.geometry ?? [], frame: drawn.items.find((e) => e.item === name)?.frame ?? null };
};
const textsIn = (state: State, narrow: boolean, name: string): string[] => geometryOf(state, narrow, name).geometry.flatMap((g) => (g.kind === "text" ? [g.s] : []));
const lines = (state: State, narrow: boolean, name: string): Point[][] => geometryOf(state, narrow, name).geometry.flatMap((g) => (g.kind === "line" ? [g.pts as Point[]] : []));
const boxes = (state: State, narrow: boolean, name: string) => geometryOf(state, narrow, name).geometry.flatMap((g) => (g.kind === "box" ? [g.box] : []));
const centre = (box: { x0: number; x1: number }): number => (box.x0 + box.x1) / 2;
const textBoxes = (state: State, narrow: boolean, name: string) => geometryOf(state, narrow, name).geometry.flatMap((g) => (g.kind === "text" ? [{ s: g.s, box: g.box }] : []));

describe("The table of numbers of the chapter", () => {
  it("the alga: the rules A to AB and B to A, the words A, AB, ABA, ABAAB, ABAABABA and their lengths 1, 2, 3, 5, 8, 13", () => {
    expect(ALGA_RULES).toBe("A = AB\nB = A");
    expect(ALGA_WORDS.slice(0, 5)).toEqual(["A", "AB", "ABA", "ABAAB", "ABAABABA"]);
    expect(ALGA_WORDS.map((w) => w.length)).toEqual(FIBONACCI);
    expect(wordsOf("A", ALGA_RULES, 5)).toEqual(ALGA_WORDS);
  });

  it("the Koch curve: F to F+F--F+F, the angle 60 degrees, and 1, 4, 16, 64 letters F; the signs are those of the rules field of the experiment", () => {
    expect(KOCH).toBe(LSYS_PRESETS["Koch curve"]);
    expect(ruleOf(KOCH.rules, "F")).toBe("F+F--F+F");
    expect(KOCH.angle).toBe(60);
    expect(KOCH_WORDS.map((w) => countOf(w, "F"))).toEqual([1, 4, 16, 64]);
    // the minus is the hyphen of the field, never a longer dash
    expect(KOCH_WORDS.join("")).not.toMatch(/[−–—]/);
  });

  it("the snowflake: the starting word F--F--F with the same rule and angle", () => {
    expect(SNOWFLAKE.axiom).toBe("F--F--F");
    expect(SNOWFLAKE.rules).toBe(KOCH.rules);
    expect(SNOWFLAKE.angle).toBe(60);
    expect(SNOW_WORDS[0]).toBe("F--F--F");
    expect(SNOW_WORDS.map((w) => countOf(w, "F"))).toEqual([3, 12, 48, 192]);
  });

  it("the word is rewritten all at once: a letter's replacement is made from the letters before the step, never from the ones just made", () => {
    // AB, rewritten once, is AB then A (not AB then AB)
    expect(ALGA_WORDS[2]).toBe("ABA");
    expect(ALGA_WORDS[3]).toBe("ABAAB");
  });

  it("the acts of the first half are one for each step that has an action, named like the step", () => {
    expect(Object.keys(ACT_RANGE)).toEqual(["grow", "read", "pass", "angle", "snow"]);
  });
});

describe("The first eleven steps of the page", () => {
  it("are in the order of the chapter, and the wide and the narrow pose of each name the same items", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    expect(CHAPTER_IDS).toHaveLength(21);
    for (const step of scene.steps) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("show no label that has no approved text, on either stage", () => {
    for (const id of FIRST) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
    const approved = textsOf("fractals/lsystem", "ru");
    expect(LABELS.length).toBeGreaterThan(0);
    expect(LABELS.filter((id) => !approved?.labels[id]?.trim())).toEqual([]);
  });

  it("alga: eight cells, the large ones lettered A and the small ones B, in the order of the word of the fourth pass", () => {
    const word = ALGA_WORDS[4];
    for (const narrow of NARROWS) {
      const state = stateOf("alga", {}, narrow);
      const [chain] = namesOf(state, "_u_chain_");
      const cells = boxes(state, narrow, chain);
      expect(cells, narrow ? "narrow" : "wide").toHaveLength(word.length);
      expect(textsIn(state, narrow, chain).join("")).toBe(word);
      // the large cell is wider than the small one, and A is the large one
      const sides = cells.map((b) => b.x1 - b.x0);
      [...word].forEach((letter, i) => expect(letter === "A" ? sides[i] > sides[sides.findIndex((_, j) => word[j] === "B")] * 1.5 : sides[i] < sides[word.indexOf("A")] * 0.7, `${i}`).toBe(true));
    }
  });

  it("rules: the two rules in letters, each beside its cells: A becomes A and B, B becomes A", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("rules", {}, narrow);
      expect(namesOf(state, "_u_word_rule_").flatMap((n) => textsIn(state, narrow, n).join("")), narrow ? "narrow" : "wide").toEqual(["A→AB", "B→A"]);
      const cells = namesOf(state, "_u_chain_").map((n) => textsIn(state, narrow, n).join(""));
      expect(cells.sort()).toEqual(["A", "A", "AB", "B"]);
    }
  });

  it("grow: each press rewrites the word once more, the counter says 1, 2, 3, 5, 8, 13, and a line goes from each letter to the letters it became", () => {
    expect(ACT_RANGE.grow).toMatchObject({ min: 0, max: 5, start: 1 });
    for (const narrow of NARROWS) {
      ALGA_WORDS.forEach((_, k) => {
        const state = stateOf("grow", { grow: k }, narrow);
        expect(numbersOf(state), `${k}`).toEqual([String(FIBONACCI[k])]);
        const [rows] = namesOf(state, "_u_growth_");
        const letters = textsIn(state, narrow, rows);
        expect(letters.join(""), `${k}`).toBe(ALGA_WORDS.slice(0, k + 1).join(""));
        // a cell under each letter, and a line to each letter of every row but the first
        expect(boxes(state, narrow, rows), `${k}`).toHaveLength(letters.length);
        expect(lines(state, narrow, rows), `${k}`).toHaveLength(letters.length - ALGA_WORDS[0].length);
      });
    }
  });

  it("grow: the step comes in with the words A and AB in rows, a line from A to its two letters, and the letters and cells of the size they have on the step `all`", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("grow", {}, narrow);
      expect(numbersOf(state), narrow ? "narrow" : "wide").toEqual(["2"]);
      const [rows] = namesOf(state, "_u_growth_");
      expect(textsIn(state, narrow, rows).join("")).toBe("A" + "AB");
      expect(lines(state, narrow, rows)).toHaveLength(2);
      const grown = textBoxes(state, narrow, rows);
      const [all] = namesOf(stateOf("all", {}, narrow), "_u_growth_");
      const reference = textBoxes(stateOf("all", {}, narrow), narrow, all);
      // the same size of letter as on `all`, and the largest cell is no smaller than three quarters of the cell there
      expect(grown[0].box.y1 - grown[0].box.y0, narrow ? "narrow" : "wide").toBeCloseTo(reference[0].box.y1 - reference[0].box.y0, 6);
      const cells = (names: string, target: State) => boxes(target, narrow, names).map((b) => b.x1 - b.x0);
      const [here, there] = [Math.max(...cells(rows, state)), Math.max(...cells(all, stateOf("all", {}, narrow)))];
      expect(here).toBeGreaterThanOrEqual(0.75 * there);
    }
  });

  it("all: the three letters of ABA are lit together and ABAAB stands under them as one new row", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("all", {}, narrow);
      const [rows] = namesOf(state, "_u_growth_");
      expect(textsIn(state, narrow, rows).join(""), narrow ? "narrow" : "wide").toBe("ABA" + "ABAAB");
      // the frames are lines of five points, one for each letter of the first row
      expect(lines(state, narrow, rows).filter((l) => l.length === 5)).toHaveLength(3);
      // the row of ABAAB is one value for every letter: every line of it goes to a letter of the second row
      expect(lines(state, narrow, rows).filter((l) => l.length === 2)).toHaveLength(5);
    }
  });

  it("pen: the three commands F, plus and minus with a picture each, the arrow of the pen, and the arc of a turn with its angle", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("pen", {}, narrow);
      expect(namesOf(state, "_u_word_command_").flatMap((n) => textsIn(state, narrow, n)), narrow ? "narrow" : "wide").toEqual(["F", "+", "-"]);
      expect(numbersOf(state)).toEqual(["60°", "60°"]);
      expect(namesOf(state, "_u_arc_")).toHaveLength(2);
      // the pen is an arrow before and after each command: two arrows for the line, two for each turn
      expect(namesOf(state, "_r_")).toHaveLength(6);
      expect(namesOf(state, "_s_")).toHaveLength(1);
    }
  });

  it("read: each press does one letter; the lit letter is the letter just done and the pen has drawn exactly the lines of the letters done", () => {
    const word = KOCH_WORDS[1];
    expect(ACT_RANGE.read).toMatchObject({ min: 0, max: word.length, start: 1 });
    for (const narrow of NARROWS) {
      // the step comes in with the first letter done and lit, and the arrow of the pen is twice the usual 22 pixels
      const entry = stateOf("read", {}, narrow);
      const [letters] = namesOf(entry, "_u_word_koch_read_");
      expect(lines(entry, narrow, letters).filter((l) => l.length === 5), narrow ? "narrow" : "wide").toHaveLength(1);
      const [drawing] = namesOf(entry, "_u_pen_koch_read_");
      const { st } = geometryOf(entry, narrow, drawing);
      const arrow = penPicture([word], 1, valuesOf(entry, drawing) as Record<"bx0" | "by0" | "bx1" | "by1" | "angle" | "pass" | "k" | "arrow", number>, 44 / st.unit).arrow;
      expect(arrow).not.toBeNull();
      expect(Math.hypot((arrow?.[1][0] ?? 0) - (arrow?.[0][0] ?? 0), (arrow?.[1][1] ?? 0) - (arrow?.[0][1] ?? 0)) * st.unit).toBeCloseTo(44, 6);
      // the word stands over the middle of the drawing and its arrow together: the pen at the end of the word has its arrow inside the field
      const end = penPicture([word], 1, { ...(valuesOf(entry, drawing) as Record<"bx0" | "by0" | "bx1" | "by1" | "angle" | "pass" | "k" | "arrow", number>), k: 1e9 }, 44 / st.unit);
      const tip = end.arrow?.[1][0] ?? 0;
      expect(tip).toBeLessThan(100);
      for (let k = 0; k <= word.length; k += 1) {
        const state = stateOf("read", { read: k }, narrow);
        const [letters] = namesOf(state, "_u_word_koch_read_");
        const [drawing] = namesOf(state, "_u_pen_koch_read_");
        const frames = lines(state, narrow, letters).filter((l) => l.length === 5);
        expect(frames, `${k}`).toHaveLength(k === 0 ? 0 : 1);
        if (k > 0) {
          const lit = textBoxes(state, narrow, letters)[k - 1];
          const [xs] = [frames[0].map((p) => p[0])];
          expect(centre({ x0: Math.min(...xs), x1: Math.max(...xs) }), `${k}`).toBeCloseTo(centre(lit.box), 1);
        }
        // the lines drawn are those of the letters done, and the pen faces where `penAfter` says
        const values = valuesOf(state, drawing) as Record<"bx0" | "by0" | "bx1" | "by1" | "angle" | "pass" | "k" | "arrow", number>;
        const picture = penPicture([word], 1, values, 1);
        const done = penAfter(word, KOCH.angle, k);
        expect(picture.runs.reduce((sum, run) => sum + run.length - 1, 0), `${k}`).toBe(done.segs.length);
        expect(done.segs.length).toBe(countOf(word.slice(0, k), "F"));
        expect(picture.heading, `${k}`).toBeCloseTo(done.heading, 9);
      }
    }
    // the word read in full is the broken line of four segments with a tooth in the middle, as `turtle` draws it
    expect(turtle(word, KOCH.angle, 0, () => 0)).toHaveLength(4);
  });

  it("koch: the rule of the first chapter as a drawing, the same rule in letters, and four lines from the four sides to the four letters F", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("koch", {}, narrow);
      const curves = namesOf(state, "_u_koch_rule_");
      expect(curves.map((n) => Math.round(valuesOf(state, n).lv / PER_LEVEL)).sort(), narrow ? "narrow" : "wide").toEqual([0, 1]);
      const [word] = namesOf(state, "_u_word_koch_rule_");
      const letters = textBoxes(state, narrow, word);
      expect(letters.map((t) => t.s).join("")).toBe(`F→${KOCH.rules.split("= ")[1]}`);
      // the four lines end over the four letters F that follow the arrow, in order, and start on the four sides of the broken line
      const [joins] = namesOf(state, "_u_koch_joins_");
      const ends = lines(state, narrow, joins);
      expect(ends).toHaveLength(4);
      const fs = letters.map((t, i) => ({ ...t, i })).filter((t) => t.s === "F" && t.i > 0);
      ends.forEach((line, i) => expect(Math.abs(line[1][0] - centre(fs[i].box)), `${i}`).toBeLessThan(0.5));
      const poly = curves.find((n) => valuesOf(state, n).lv > 1) as string;
      const [pv, side] = [valuesOf(state, poly), kochPoints(1)];
      const width = pv.x1 - pv.x0;
      ends.forEach((line, i) => {
        const mid: Point = [pv.x0 + ((side[i][0] + side[i + 1][0]) / 2) * width, pv.y0 + ((side[i][1] + side[i + 1][1]) / 2) * width];
        expect(Math.hypot(line[0][0] - mid[0], line[0][1] - mid[1]), `${i}`).toBeLessThan(0.5);
      });
    }
  });

  it("pass: each press rewrites the word and the picture follows; 1, 4, 16, 64 letters F; a long word has dots in its middle and stays inside the field; the picture keeps its frame", () => {
    expect(ACT_RANGE.pass).toMatchObject({ min: 0, max: 3, start: 0 });
    for (const narrow of NARROWS) {
      const frames = KOCH_WORDS.map((word, k) => {
        const state = stateOf("pass", { pass: k }, narrow);
        expect(numbersOf(state), `${k}`).toEqual([String(countOf(word, "F"))]);
        const [letters] = namesOf(state, "_u_word_koch_pass_");
        const [drawing] = namesOf(state, "_u_pen_koch_pass_");
        const { st, frame } = geometryOf(state, narrow, letters);
        const drawn = textsIn(state, narrow, letters);
        // what is shown is the whole word, or its first letters, dots, and its last ones
        const cut = drawn.indexOf("…");
        if (cut < 0) expect(drawn.join(""), `${k}`).toBe(word);
        else {
          expect(drawn.slice(0, cut).join(""), `${k}`).toBe(word.slice(0, cut));
          expect(drawn.slice(cut + 1).join(""), `${k}`).toBe(word.slice(word.length - (drawn.length - cut - 1)));
        }
        expect(frame?.x0 ?? 0, `${k}`).toBeGreaterThanOrEqual(0);
        expect(frame?.x1 ?? 0, `${k}`).toBeLessThanOrEqual(st.w);
        expect(drawn.length, `${k}`).toBeLessThanOrEqual(Math.floor(((narrow ? 92 : 94) / (PITCH * 28)) * st.unit) + 1);
        // the drawing stands in the same box on every pass: its lines never leave it
        const box = valuesOf(state, drawing);
        for (const line of lines(state, narrow, drawing)) for (const [x, y] of line) {
          expect(x, `${k}`).toBeGreaterThanOrEqual(box.bx0 - 1e-6);
          expect(x, `${k}`).toBeLessThanOrEqual(box.bx1 + 1e-6);
          expect(y, `${k}`).toBeGreaterThanOrEqual(box.by0 - 1e-6);
          expect(y, `${k}`).toBeLessThanOrEqual(box.by1 + 1e-6);
        }
        return [box.bx0, box.by0, box.bx1, box.by1];
      });
      for (const f of frames) expect(f).toEqual(frames[0]);
      // the longest word is cut by dots in its middle, the shortest is whole
      expect(textsIn(stateOf("pass", { pass: 3 }, narrow), narrow, namesOf(stateOf("pass", { pass: 3 }, narrow), "_u_word_koch_pass_")[0])).toContain("…");
      expect(textsIn(stateOf("pass", { pass: 0 }, narrow), narrow, namesOf(stateOf("pass", { pass: 0 }, narrow), "_u_word_koch_pass_")[0])).not.toContain("…");
    }
    expect(shownOf("F".repeat(40), 20, 1).letters).toHaveLength(20);
    expect(shownOf("F".repeat(40), 20, 1).letters).toContain("…");
  });

  it("scale: three drawings of passes 0, 1 and 2 of one width, the step of the pen 1, 1/3, 1/9 written under or beside each", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("scale", {}, narrow);
      const drawings = namesOf(state, "_u_pen_koch_scale_");
      expect(drawings, narrow ? "narrow" : "wide").toHaveLength(3);
      const sizes = drawings.map((n) => {
        const v = valuesOf(state, n);
        return { pass: v.pass, width: v.bx1 - v.bx0, height: v.by1 - v.by0 };
      });
      sizes.forEach((z) => expect(z.width).toBeCloseTo(sizes[0].width, 9));
      expect(sizes.map((z) => Math.round(z.pass)).sort()).toEqual([0, 1, 2]);
      // the step of the pen is a third of the one before: the first line of each drawing is a third as long
      const first = drawings
        .map((n) => ({ pass: Math.round(valuesOf(state, n).pass), line: lines(state, narrow, n)[0] }))
        .sort((a, b) => a.pass - b.pass)
        .map(({ line }) => Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]));
      expect(first[1] / first[0]).toBeCloseTo(1 / 3, 6);
      expect(first[2] / first[1]).toBeCloseTo(1 / 3, 6);
      expect(labelsOf(state).sort()).toEqual(["1", "1/3", "1/9", "Шаг пера", "Шаг пера", "Шаг пера"].sort());
    }
  });

  it("angle: the slider turns the pen from 30 to 90 degrees over a word that does not change; at 60 the curve is the Koch curve and at 90 every line goes along the grid", () => {
    expect(ACT_RANGE.angle).toMatchObject({ min: 30, max: 90, start: 60 });
    for (const narrow of NARROWS) {
      const words = [30, 45, 60, 75, 90].map((angle) => {
        const state = stateOf("angle", { angle }, narrow);
        expect(numbersOf(state), `${angle}`).toEqual([`${angle}°`]);
        const [letters] = namesOf(state, "_u_word_koch_angle_");
        const [drawing] = namesOf(state, "_u_pen_koch_angle_");
        const runs = lines(state, narrow, drawing);
        if (angle === 60) {
          // the Koch curve of the third pass: 64 lines, the first and the last on one level
          const all = runs.flat();
          expect(runs.reduce((sum, run) => sum + run.length - 1, 0)).toBe(64);
          expect(Math.abs(all[0][1] - all[all.length - 1][1])).toBeLessThan(1e-6);
        }
        if (angle === 90) {
          for (const run of runs) run.slice(1).forEach((p, i) => expect(Math.min(Math.abs(p[0] - run[i][0]), Math.abs(p[1] - run[i][1])), `${i}`).toBeLessThan(1e-6));
        }
        return { texts: textsIn(state, narrow, letters).join(""), key: runs.flat().map((p) => p.map((v) => v.toFixed(3)).join(",")).join(";") };
      });
      // the word is the same for every angle, the drawing is not
      for (const w of words) expect(w.texts).toBe(words[0].texts);
      expect(new Set(words.map((w) => w.key)).size).toBe(words.length);
    }
  });

  it("snow: the word F--F--F draws a triangle, each press rewrites it, and after three the snowflake of Koch closes: the pen is back at the start", () => {
    expect(ACT_RANGE.snow).toMatchObject({ min: 0, max: 3, start: 0 });
    for (const narrow of NARROWS) {
      SNOW_WORDS.forEach((word, k) => {
        const state = stateOf("snow", { snow: k }, narrow);
        const [letters] = namesOf(state, "_u_word_snow_");
        const [drawing] = namesOf(state, "_u_pen_snow_");
        // the word on the picture is the word of the pass, or its two ends with dots between
        const drawn = textsIn(state, narrow, letters);
        const cut = drawn.indexOf("…");
        expect(cut < 0 ? drawn.join("") : drawn.slice(0, cut).join(""), `${k}`).toBe(cut < 0 ? word : word.slice(0, cut));
        const end = penAfter(word, SNOWFLAKE.angle, word.length);
        expect(Math.hypot(end.x, end.y), `${k}`).toBeLessThan(1e-9);
        const runs = lines(state, narrow, drawing);
        const all = runs.flat();
        expect(Math.hypot(all[0][0] - all[all.length - 1][0], all[0][1] - all[all.length - 1][1]), `${k}`).toBeLessThan(1e-6);
        expect(runs.reduce((sum, run) => sum + run.length - 1, 0), `${k}`).toBe(countOf(word, "F"));
      });
    }
  });
});

// --- the last ten steps (branch to next) ---

const { ACT_RANGE_B } = await import("@/scenes/fractals/lsystemBActs");
const BI = await import("@/scenes/fractals/lsystemBItems");
const SB = await import("@/scenes/fractals/lsystemB");
const { MAIN } = await import("@/scenes/fractals/dlaKit");
const { COUNTS, reachOf } = await import("@/systems/aggregate");
const { SIERPINSKI } = await import("@/systems/ifs");

type BushValues = Record<"x" | "y" | "s0" | "rot" | "angle" | "pass" | "k" | "arrow", number>;
type TurtleValues = Record<"x0" | "y0" | "x1" | "y1" | "jitter" | "seed", number>;
const SECOND = CHAPTER_IDS.slice(11);
const bushAt = (state: State, look: string): BushValues => valuesOf(state, namesOf(state, look)[0]) as BushValues;
const pictureAt = (values: BushValues, words: readonly string[] = BI.BUSH_WORDS, shrink = 3) => BI.bushPicture(words, shrink, values, 1);
const segmentsIn = (runs: Point[][]): number => runs.reduce((sum, run) => sum + run.length - 1, 0);
/** the shape of some lines whatever their place: the points from the first one, to a few digits */
const shapeOf = (runs: Point[][]): string => {
  const [x, y] = runs[0][0];
  return runs.flat().map((p) => `${(p[0] - x).toFixed(3)},${(p[1] - y).toFixed(3)}`).join(";");
};
const ruLabels = JSON.parse(readFileSync(path.resolve(process.cwd(), "src/locales/ru/text/fractals.json"), "utf8")) as Record<string, string>;

describe("The last ten steps of the page", () => {
  it("are the second half of the chapter, in its order, the wide and the narrow pose of each name the same items, and no label has no approved text", () => {
    expect(SECOND).toEqual(["branch", "stack", "twig", "bush", "self", "bud", "chance", "curves", "same", "next"]);
    for (const step of scene.steps.slice(11)) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
    for (const id of SECOND) {
      for (const narrow of NARROWS) expect(labelsOf(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
  });

  it("the table of numbers: the bush has 1, 5, 25, 125 letters F and one more pass has 625, the angle is 25 degrees, the plant is the preset of the experiment", () => {
    expect(BI.BUSH_RULES).toBe("F = F[+F]F[-F]F");
    expect(BI.BUSH_ANGLE).toBe(25);
    expect(BI.BUSH_WORDS.map((w) => countOf(w, "F"))).toEqual([1, 5, 25, 125, 625]);
    expect(BI.TWIG).toBe("F[+F]F[-F]F");
    expect(BI.PLANT).toBe(LSYS_PRESETS.plant);
    expect(BI.PLANT.rules).toBe("X = F+[[X]-X]-F[-FX]+X\nF = FF");
    expect([BI.PLANT.angle, BI.PLANT.passes]).toEqual([25, 6]);
    expect(BI.PLANT_WORD).toBe(expand(BI.PLANT.axiom, parseRules(BI.PLANT.rules), 6, 1_000_000).word);
    // the letter X is not drawn: the pen does nothing on it
    expect(turtle("X", 25, 0, () => 0)).toHaveLength(0);
    expect(Object.keys(ACT_RANGE_B)).toEqual(["stack", "bush", "self", "jitter", "chance", "curves"]);
  });

  it("branch: the pen remembers a place at the opening bracket (a ring) and goes back to it at the closing one with no line of the drawing, the return is dashed", () => {
    const word = BI.BRANCH_WORD;
    for (const narrow of NARROWS) {
      const state = stateOf("branch", {}, narrow);
      const values = bushAt(state, "u_bush_branch");
      expect(values.k, narrow ? "narrow" : "wide").toBeCloseTo(word.length, 6);
      const at = (k: number) => pictureAt({ ...values, k }, [word], 1);
      // after "F[": one ring, at the end of the stem; after "F[+F": the twig is drawn; after "F[+F]": no ring, one return, and the pen stands where the ring was
      expect(at(2).rings).toHaveLength(1);
      expect(at(2).rings[0][0]).toBeCloseTo(at(2).standing[0], 9);
      expect(segmentsIn(at(4).runs)).toBe(2);
      const closed = at(5);
      expect(closed.rings).toHaveLength(0);
      expect(closed.returns).toHaveLength(1);
      expect(segmentsIn(closed.runs)).toBe(2);
      expect(Math.hypot(closed.returns[0][1][0] - closed.standing[0], closed.returns[0][1][1] - closed.standing[1])).toBeLessThan(1e-9);
      expect(closed.returns[0][0]).not.toEqual(closed.returns[0][1]);
      expect(segmentsIn(at(6).runs)).toBe(3);
      // what is drawn is the lines of the drawing and the dashes of the return, which are short pieces of the same line
      expect(lines(state, narrow, namesOf(state, "u_bush_branch")[0]).length).toBeGreaterThan(3);
      expect(labelsOf(state).map((t) => t.replace(/\n/g, " "))).toContain("Запомнить место и направление");
    }
  });

  it("stack: each press does one letter; the ring is there from the opening bracket to the closing one, the return is dashed, the lit letter is the one just done", () => {
    const word = BI.TWIG;
    expect(ACT_RANGE_B.stack).toMatchObject({ min: 0, max: word.length, start: 1 });
    // the step comes in with the first letter done and lit, and the arrow of the pen is twice the usual 22 pixels
    for (const narrow of NARROWS) {
      const entry = stateOf("stack", {}, narrow);
      const [letters] = namesOf(entry, "_u_word_stack_");
      expect(lines(entry, narrow, letters).filter((l) => l.length === 5), narrow ? "narrow" : "wide").toHaveLength(1);
      const values = bushAt(entry, "u_bush_stack");
      const { st } = geometryOf(entry, narrow, namesOf(entry, "u_bush_stack")[0]);
      const arrow = BI.bushPicture([word], 1, values, 44 / st.unit).arrow;
      expect(Math.hypot((arrow?.[1][0] ?? 0) - (arrow?.[0][0] ?? 0), (arrow?.[1][1] ?? 0) - (arrow?.[0][1] ?? 0)) * st.unit).toBeCloseTo(44, 6);
      // read to its end, the pen stands at the top of the stem and its arrow stays under the word: the lit frame of the word is higher than the tip of the arrow
      const end = BI.bushPicture([word], 1, { ...values, k: 1e9, arrow: 1 }, 44 / st.unit);
      const tops = textBoxes(entry, narrow, letters).map((t) => t.box.y0);
      expect(Math.max(...(end.arrow ?? [[0, 0], [0, 0]]).map((p) => p[1]))).toBeLessThan(Math.min(...tops));
    }
    for (const narrow of NARROWS) {
      for (let k = 0; k <= word.length; k += 1) {
        const state = stateOf("stack", { stack: k }, narrow);
        const values = bushAt(state, "u_bush_stack");
        const picture = pictureAt(values, [word], 1);
        const done = word.slice(0, k);
        const open = [...done].reduce((n, c) => n + (c === "[" ? 1 : c === "]" ? -1 : 0), 0);
        expect(picture.rings.length, `${k}`).toBe(open);
        expect(picture.returns.length, `${k}`).toBe(countOf(done, "]"));
        expect(segmentsIn(picture.runs), `${k}`).toBe(countOf(done, "F"));
        // the drawn lines are those of the letters done, as the pen of the experiment draws them
        expect(segmentsIn(picture.runs), `${k}`).toBe(penAfter(word, BI.BUSH_ANGLE, k).segs.length);
        const [letters] = namesOf(state, "_u_word_stack_");
        const frames = lines(state, narrow, letters).filter((l) => l.length === 5);
        expect(frames, `${k}`).toHaveLength(k === 0 ? 0 : 1);
        if (k > 0 && word[k - 1] === "]") expect(Math.hypot(picture.returns[picture.returns.length - 1][1][0] - picture.standing[0], picture.returns[picture.returns.length - 1][1][1] - picture.standing[1])).toBeLessThan(1e-9);
      }
    }
  });

  it("twig: the rule F to F[+F]F[-F]F as a segment and a stem with two twigs of the same height, with the angle of 25 degrees written on the picture", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("twig", {}, narrow);
      expect(namesOf(state, "_u_word_twig_rule_").flatMap((n) => textsIn(state, narrow, n)).join(""), narrow ? "narrow" : "wide").toBe(`F→${BI.TWIG}`);
      expect(numbersOf(state)).toEqual(["25°"]);
      const [one, rule] = [bushAt(state, "u_bush_twig_one"), bushAt(state, "u_bush_twig_rule")];
      const [left, right] = [pictureAt(one, [BI.BUSH_WORDS[0], BI.TWIG]), pictureAt(rule, [BI.BUSH_WORDS[0], BI.TWIG])];
      expect(segmentsIn(left.runs)).toBe(1);
      expect(segmentsIn(right.runs)).toBe(5);
      // the segment is as long as the stem of the drawing at its right
      const high = (runs: Point[][]) => Math.max(...runs.flat().map((p) => p[1])) - Math.min(...runs.flat().map((p) => p[1]));
      expect(right.standing[1] - rule.y).toBeCloseTo(high(left.runs), 6);
      expect(namesOf(state, "_u_arc_")).toHaveLength(1);
    }
  });

  it("bush: each press rewrites the bush once more, the counter says 5, 25, 125 (and 625 at the last press), and the bush stays in its frame", () => {
    expect(ACT_RANGE_B.bush).toMatchObject({ min: 0, max: 4, start: 0 });
    for (const narrow of NARROWS) {
      const heights: number[] = [];
      BI.BUSH_WORDS.forEach((word, k) => {
        const state = stateOf("bush", { bush: k }, narrow);
        expect(numbersOf(state), `${k}`).toEqual([String(countOf(word, "F"))]);
        const picture = pictureAt(bushAt(state, "u_bush_bush"));
        expect(segmentsIn(picture.runs), `${k}`).toBe(countOf(word, "F"));
        const ys = picture.runs.flat().map((p) => p[1]);
        heights.push(Math.max(...ys) - Math.min(...ys));
        const shownWord = textsIn(state, narrow, namesOf(state, "_u_word_bush_")[0]);
        if (k < 2) expect(shownWord.join(""), `${k}`).toBe(word);
        else expect(shownWord, `${k}`).toContain("…");
      });
      // the step of the pen is a third of what it was, so the bush is as high at every pass
      for (const h of heights) expect(h / heights[heights.length - 1]).toBeCloseTo(1, 6);
    }
  });

  it("self: the frame stands on the branch the act names; what it holds, enlarged, is the bush of the pass before, and the two stand at one scale", () => {
    expect(ACT_RANGE_B.self).toMatchObject({ min: 0, max: 4, start: 1 });
    for (const narrow of NARROWS) {
      const plan = SB.selfPlan(narrow);
      const bigPicture = pictureAt({ x: plan.fit.x, y: plan.fit.y, s0: plan.fit.s0, rot: 0, angle: BI.BUSH_ANGLE, pass: 3, k: 1e9, arrow: 0 });
      const known = new Set(bigPicture.runs.flat().map((p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`));
      for (let k = 0; k <= 4; k += 1) {
        const state = stateOf("self", { self: k }, narrow);
        const [frame] = namesOf(state, "_f_two2_");
        expect(valuesOf(state, frame), `${k}`).toMatchObject({ x0: plan.boxes[k].x0, y0: plan.boxes[k].y0, x1: plan.boxes[k].x1, y1: plan.boxes[k].y1 });
        const zoom = bushAt(state, "u_bush_self_zoom");
        const before = bushAt(state, "u_bush_self_before");
        // the enlarged branch stands stem up, whichever branch is in the frame, and has the shape and the size of the bush of the pass before, which stands beside it
        expect(zoom.rot, `${k}`).toBe(0);
        const earlier = pictureAt(before);
        expect(zoom.s0, `${k}`).toBeCloseTo(before.s0, 9);
        expect(shapeOf(pictureAt(zoom).runs), `${k}`).toBe(shapeOf(earlier.runs));
        // turned as the branch is turned in the bush, its lines are lines of the bush
        const zoomed = pictureAt({ ...zoom, rot: plan.turns[k] });
        expect(segmentsIn(zoomed.runs), `${k}`).toBe(countOf(BI.BUSH_WORDS[2], "F"));
        // and what is in the frame in the bush is the same lines: each end of the enlarged branch, brought back to the scale of the bush, is an end in the bush
        const ratio = plan.unit3 / plan.unit2;
        const part = [{ at: [0, 0] }, { at: [0, 9] }, { at: [0, 9] }, { at: [0, 18] }, { at: [0, 18] }][k].at;
        for (const p of zoomed.runs.flat()) {
          const back = [plan.fit.x + part[0] * plan.unit3 + (p[0] - zoom.x) * ratio, plan.fit.y + part[1] * plan.unit3 + (p[1] - zoom.y) * ratio];
          expect(known.has(`${back[0].toFixed(4)},${back[1].toFixed(4)}`), `${k}`).toBe(true);
        }
        expect(SB.branchAt(plan.centres[k][0], plan.centres[k][1], narrow), `${k}`).toBe(k);
        // the three pictures are named under them
        expect(labelsOf(state).map((t) => t.replace(/\n/g, " ")).sort(), `${k}`).toEqual(["Ветка крупнее", "Куст", "Куст на проход раньше"]);
      }
    }
  });

  it("bud: the two rules of the plant with the letter X in its own colour and a frame, its note, and the plant of six passes as it is in the experiment", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("bud", {}, narrow);
      const rows = namesOf(state, "_u_word_bud_").flatMap((n) => textsIn(state, narrow, n));
      expect(rows.join(""), narrow ? "narrow" : "wide").toBe(["X→F+[[X]-X]-F[-FX]+X", "F→FF"].join(""));
      expect(labelsOf(state).map((t) => t.replace(/\n/g, " "))).toEqual(["Почка: не рисуется, только переписывается"]);
      expect(namesOf(state, "lsys_layer_plant")).toHaveLength(1);
      // one frame, round the X that is rewritten
      expect(namesOf(state, "_u_word_bud_").flatMap((n) => lines(state, narrow, n).filter((l) => l.length === 5))).toHaveLength(1);
    }
    expect(BI.plantCells().reduce((sum, c) => sum + c, 0)).toBeGreaterThan(2000);
    expect(BI.PLANT_ASPECT).toBeGreaterThan(0.3);
  });

  it("chance: with no chance the three plants are the same; with some they differ; the button draws three other plants; a seed always draws the same plant", () => {
    expect(ACT_RANGE_B.jitter).toMatchObject({ min: 0, max: 0.6, start: 0.2 });
    for (const narrow of NARROWS) {
      const shapes = (values: Record<string, number>): string[] => {
        const state = stateOf("chance", values, narrow);
        const names = namesOf(state, "_u_plant_");
        expect(names).toHaveLength(3);
        return names.map((n) => shapeOf(BI.turtlePicture(BI.CHANCE_WORD, BI.PLANT.angle, 0, valuesOf(state, n) as TurtleValues, true)));
      };
      const none = shapes({ jitter: 0 });
      expect(new Set(none).size, narrow ? "narrow" : "wide").toBe(1);
      const some = shapes({ jitter: 0.3 });
      expect(new Set(some).size).toBe(3);
      expect(shapes({ jitter: 0.3 })).toEqual(some);
      const again = shapes({ jitter: 0.3, chance: 1 });
      expect(again.filter((s) => some.includes(s))).toEqual([]);
      expect(shapes({ jitter: 0.3, chance: 0 })).toEqual(some);
    }
  });

  it("curves: the choice shows one curve and its rules, and the names are those of the chips of the experiment", () => {
    expect(ACT_RANGE_B.curves).toMatchObject({ min: 0, max: 2, start: 1 });
    // the step comes in on the Sierpinski arrowhead, the curve its text names
    for (const narrow of NARROWS) {
      const [figure] = namesOf(stateOf("curves", {}, narrow), "_u_curve_");
      expect(figure, narrow ? "narrow" : "wide").toContain("_u_curve_1_");
    }
    const presets = [LSYS_PRESETS.dragon, LSYS_PRESETS["Sierpinski arrowhead"], LSYS_PRESETS["Gosper flowsnake"]];
    for (const key of ["Sierpinski arrowhead", "Gosper flowsnake", "Dragon curve"]) expect(ruLabels[key], key).toBeTruthy();
    for (const narrow of NARROWS) {
      presets.forEach((preset, v) => {
        const state = stateOf("curves", { curves: v }, narrow);
        const figures = namesOf(state, "_u_curve_");
        expect(figures, `${v}`).toHaveLength(1);
        expect(figures[0]).toContain(`_u_curve_${v}_`);
        const rows = namesOf(state, "_u_word_curve_").flatMap((n) => textsIn(state, narrow, n));
        expect(rows.join(""), `${v}`).toBe(BI.ruleRows(preset.rules).join(""));
        const runs = lines(state, narrow, figures[0]);
        expect(segmentsIn(runs), `${v}`).toBe(countOf(SB.CURVE_WORDS[v], "F") + countOf(SB.CURVE_WORDS[v], "A") + countOf(SB.CURVE_WORDS[v], "B"));
      });
    }
  });

  it("same: the two triangles of one size at one place side by side, the three maps under the first and the two rules under the second", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("same", {}, narrow);
      const [layer] = namesOf(state, "lsys_layer_game");
      const arrowhead = namesOf(state, "_u_arrowhead_")[0];
      const [box, own] = [valuesOf(state, layer), valuesOf(state, arrowhead)];
      // the same size; side by side on a wide stage (the same height), one under the other on a phone (the same place across)
      expect([own.x1 - own.x0, own.y1 - own.y0].map((v) => v.toFixed(6)), narrow ? "narrow" : "wide").toEqual([box.x1 - box.x0, box.y1 - box.y0].map((v) => v.toFixed(6)));
      expect(own.y0).toBeCloseTo(box.y0, 6);
      expect(own.x0).toBeGreaterThan(box.x1);
      expect((box.x1 - box.x0) / (box.y1 - box.y0)).toBeCloseTo(1 / BI.TRIANGLE_HEIGHT, 6);
      // the line of the pen fills the box: its ends reach every side
      const pts = lines(state, narrow, arrowhead).flat();
      expect(Math.min(...pts.map((p) => p[0]))).toBeCloseTo(own.x0, 3);
      expect(Math.max(...pts.map((p) => p[0]))).toBeCloseTo(own.x1, 3);
      // the curve of a finite pass stops a hair short of the corner of the triangle: under a hundredth of its height
      expect(Math.abs(Math.min(...pts.map((p) => p[1])) - own.y0)).toBeLessThan(0.01 * (own.y1 - own.y0));
      expect(Math.abs(Math.max(...pts.map((p) => p[1])) - own.y1)).toBeLessThan(0.01 * (own.y1 - own.y0));
      expect(namesOf(state, "_m_formula_")).toHaveLength(3);
      expect(namesOf(state, "_u_word_same_").flatMap((n) => textsIn(state, narrow, n)).join("")).toBe("A→B-A-B" + "B→A+B+A");
    }
    // the three maps are the ones of the preset: half the size, moved by 0, 1/2 and the corner at the top
    expect(SIERPINSKI.map((m) => [m.a, m.d, m.e, Number(m.f.toFixed(3))])).toEqual([[0.5, 0.5, 0, 0], [0.5, 0.5, 0.5, 0], [0.5, 0.5, 0.25, 0.433]]);
    expect(SB.ARROWHEAD_TURN % 90).toBeCloseTo(0, 9);
    expect(BI.gameCells().reduce((sum, c) => sum + c, 0)).toBeGreaterThan(5000);
  });

  it("next: the bush of this chapter, the same at every start, beside a cluster of 2000 particles drawn as the chapter on the cluster draws it, each with its note", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("next", {}, narrow);
      expect(labelsOf(state).map((t) => t.replace(/\n/g, " ")).sort(), narrow ? "narrow" : "wide").toEqual(["Каждый раз другой", "Каждый раз один и тот же"]);
      // the two pictures stand side by side at one size, each as wide as half the field on a phone
      const [bush, cluster] = [bushAt(state, "u_bush_next"), valuesOf(state, namesOf(state, "dla_layer_")[0])];
      expect(bush.x).toBeLessThan(cluster.x0);
      if (narrow) expect(cluster.x1 - cluster.x0).toBeGreaterThan(40);
      expect(segmentsIn(pictureAt(bushAt(state, "u_bush_next")).runs)).toBe(125);
      const [layer] = namesOf(state, "dla_layer_");
      expect(valuesOf(state, layer).count).toBe(COUNTS.thousand);
      const box = valuesOf(state, layer);
      expect(box.x1 - box.x0).toBeCloseTo(box.y1 - box.y0, 6);
    }
    // the cluster stays inside its window
    expect(reachOf(MAIN(), COUNTS.thousand)).toBeLessThanOrEqual(Math.floor(SB.NEXT_COLS / 2));
  });
});
