import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { readOf, valuesOf } from "@/scenes/stage/engine";
import {
  CHAPTER_IDS,
  DRIP,
  DRIP_STARTS,
  FIVE_WALK,
  HALF_HOURS,
  HALF_MINUTES,
  HIGH,
  LOW,
  PALE_STARTS,
  QUARTER_WALK,
  RATE,
  REST,
  TRUE_HOUR,
  dripAt,
  dripSlope,
  guessAt,
  slopeOf,
  solutionAt,
  speedOf,
  walkOf,
} from "@/systems/equation";
import type { ChapterId } from "@/systems/equation";
import { STARTS_AXES } from "@/scenes/chaos/fieldKit";

/**
 * every number the picture of the differential equation page states, recomputed from the maths of the chapter (`src/systems/equation.ts`) and read from the
 * settled scene: the table of numbers of the chapter, the numbers each step puts on its picture, and what each act of a step changes.
 * the page is read in Russian, the language its texts are written in: the scene takes the words of its labels when it is loaded, so the language is
 * set before it is
 */
await i18n.changeLanguage("ru");
const { LABELS, QUARTERS, scene } = await import("@/scenes/chaos/field");
const { momentAt } = await import("@/scenes/chaos/fieldCurve");
const { startAt } = await import("@/scenes/chaos/fieldField");
const { canvasOf, drawnOf, flat, shownTexts, shownWords, stateOf } = await import("@/scenes/chaos/fieldShows");
const { STEPS } = await import("@/storylines/chaos/field");

const round = (value: number, digits: number) => Number(value.toFixed(digits));
const BRACKETED = /^\[.+\]$/;
const NARROWS = [false, true];

/** the texts a step shows with these values of its acts, as `flat` writes them */
const shown = (id: ChapterId, values: Record<string, number> = {}, narrow = false) => shownTexts(stateOf(id, values, narrow), narrow);

/** the names of the items of a step that are its own: they start with the step and a kind letter, such as `solution_n_` for a number */
const soloOf = (id: string, kind: string): string[] => Object.keys(scene.items).filter((name) => name.startsWith(`${id}_${kind}_`));

/** the pieces of the field of a step as it draws them: the two ends of each, in stage units, on a canvas of this width */
const piecesOf = (id: ChapterId, values: Record<string, number> = {}, narrow = false): [number, number][][] => {
  const field = drawnOf(stateOf(id, values, narrow), narrow).find((e) => e.kind === "custom" && e.item.includes("_u_strokes_"));
  return (field?.marks ?? []).flatMap((m) => ("pts" in m ? [m.pts as [number, number][]] : []));
};

/** the names of the pooled items of a kind and look that the step shows, by the look as a part of the name */
const shownOf = (id: ChapterId, kind: string, look: string, values: Record<string, number> = {}, narrow = false): string[] => {
  const state = stateOf(id, values, narrow);
  return Object.keys(scene.items).filter((name) => new RegExp(`^p\\d_${kind}_${look}_\\d+$`).test(name) && readOf(scene, state).alpha(name) >= 0.5);
};

describe("The table of numbers of the chapter", () => {
  it("the equation: the speed is 8 at 10 units and 4 at 5 units, and the slope is minus that", () => {
    expect([speedOf(HIGH), speedOf(LOW)]).toEqual([8, 4]);
    expect([slopeOf(HIGH), slopeOf(LOW)]).toEqual([-8, -4]);
    expect(RATE).toBe(0.8);
  });

  it("the count by quarters of an hour: 10, 8, 6.4, 5.12 and 4.10", () => {
    expect(QUARTER_WALK.slice(0, 4).map((v) => round(v, 9))).toEqual([10, 8, 6.4, 5.12]);
    expect(QUARTER_WALK[4].toFixed(2)).toBe("4.10");
    expect(QUARTERS).toBe(4);
  });

  it("the count by five minutes is twelve products by 1 - 0.8 / 12 and ends at 4.37", () => {
    expect(FIVE_WALK).toHaveLength(13);
    expect(FIVE_WALK[12]).toBeCloseTo(HIGH * (1 - RATE / 12) ** 12, 9);
    expect(FIVE_WALK[12].toFixed(2)).toBe("4.37");
  });

  it("the solution is the limit of the counts: 4.49 after an hour, and every shorter piece comes nearer", () => {
    expect(TRUE_HOUR.toFixed(2)).toBe("4.49");
    expect(solutionAt(HIGH, 1)).toBeCloseTo(HIGH * Math.exp(-0.8), 12);
    const ends = [4, 12, 60, 600].map((n) => walkOf(1 / n)[n]);
    for (let i = 1; i < ends.length; i += 1) expect(Math.abs(TRUE_HOUR - ends[i])).toBeLessThan(Math.abs(TRUE_HOUR - ends[i - 1]));
    expect(Math.abs(TRUE_HOUR - ends[3])).toBeLessThan(0.01);
  });

  it("the first forecast: a straight line down, 2 after an hour, 8 after a quarter, where the equation asks for the speed 6.4", () => {
    expect([guessAt(0), guessAt(0.25), guessAt(1)]).toEqual([10, 8, 2]);
    expect(round(speedOf(guessAt(0.25)), 9)).toBe(6.4);
  });

  it("the amount halves every 52 minutes, whatever it was", () => {
    expect(HALF_MINUTES).toBe(52);
    for (const start of [10, 5, 2.5, 7]) expect(solutionAt(start, HALF_HOURS)).toBeCloseTo(start / 2, 12);
  });

  it("with the drip the level is 5 units: the income 4 equals the loss 0.8 x 5, and every curve comes to it without crossing it", () => {
    expect(DRIP).toBe(4);
    expect(REST).toBe(5);
    expect(dripSlope(REST)).toBe(0);
    expect(4 - 0.8 * 5).toBe(0);
    for (let t = 0; t <= 12; t += 0.25) {
      expect(dripAt(10, t)).toBeGreaterThanOrEqual(REST);
      expect(dripAt(0, t)).toBeLessThanOrEqual(REST);
      expect(dripAt(REST, t)).toBeCloseTo(REST, 12);
    }
    expect(DRIP_STARTS).toEqual([10, 0, 5]);
    expect(dripAt(10, 12)).toBeCloseTo(REST, 3);
  });
});

describe("The steps of the differential equation page", () => {
  it("are the 12 steps of the chapter, in order, in the scene and in the story", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    expect(STEPS.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    expect(scene.steps).toHaveLength(12);
    expect(CHAPTER_IDS).not.toContain("wrong");
    expect(CHAPTER_IDS).not.toContain("term");
  });

  it("are built by one function for both stages: the wide and the narrow pose of a step name the same items, so every link and act serves both", () => {
    for (const step of scene.steps) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("have the text of the file of the chapter, word for word, in the approved file of the page", () => {
    const file = path.resolve(process.cwd(), "../docs/story-pack-7/22-equation.md");
    if (!existsSync(file)) return;
    const doc = readFileSync(file, "utf8");
    const approved = textsOf("chaos/field", "ru");
    const sections = doc.split(/^### \d+\. `/m).slice(1);
    expect(sections).toHaveLength(12);
    for (const section of sections) {
      const id = section.slice(0, section.indexOf("`"));
      const text = /^- \*\*Текст\.\*\* «(.*)»$/m.exec(section)?.[1];
      expect(approved?.steps[id]?.lines.join(" "), id).toBe(text);
    }
    for (const key of ["title", "question", "leads", "where"] as const) expect(approved?.page[key], key).toBe(new RegExp(`\\| \`${key}\` \\| (.*) \\|`).exec(doc)?.[1]);
    // the labels of the table of labels are in the file, each as the table has it
    for (const [id, text] of [...doc.matchAll(/^\| `([\w.]+)` \| (.*) \|$/gm)].map((m) => [m[1], m[2]])) {
      if (["title", "question", "leads", "where"].includes(id)) continue;
      expect(approved?.labels[id], id).toBe(text);
    }
  });

  it("show no label that has no approved text, on either stage, and use no word of the old rule", () => {
    for (const id of CHAPTER_IDS) {
      for (const narrow of NARROWS) {
        const words = shownWords(stateOf(id, {}, narrow));
        expect(words.filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
      }
    }
    const approved = textsOf("chaos/field", "ru");
    expect(LABELS.filter((id) => !approved?.labels[id]?.trim())).toEqual([]);
    // no label after the step equation uses the word rule
    expect(Object.entries(approved?.labels ?? {}).filter(([, text]) => /правил/i.test(text))).toEqual([]);
  });

  it("dose: the level is 10, the arrow of the speed is tied to it by the calculation 0.8 x 10 = 8, and the speed is written 8 units an hour", () => {
    for (const narrow of NARROWS) {
      const texts = shown("dose", {}, narrow);
      expect(texts, narrow ? "narrow" : "wide").toEqual(expect.arrayContaining([flat(`8 ${textsOf("chaos/field", "ru")?.labels["unit.perHour"] ?? "[unit.perHour]"}`), flat("10"), flat("0,8×10=8")]));
    }
    expect(speedOf(HIGH)).toBe(8);
  });

  it("equation: the equation is set as a formula, with its three parts tied to the level and the arrow, and named under it", () => {
    for (const narrow of NARROWS) {
      const texts = shown("equation", {}, narrow);
      expect(texts.join("|"), narrow ? "narrow" : "wide").toContain(flat("\\frac{dx}{dt}=-0,8\\cdot x"));
      expect(texts).toContain(flat("Дифференциальное уравнение"));
      expect(drawnOf(stateOf("equation", {}, narrow), narrow).filter((e) => e.kind === "tie"), narrow ? "narrow" : "wide").toHaveLength(3);
    }
  });

  it("equation: the vessel, its level and the arrow stay where they were on the step dose, as side items", () => {
    const [before, after] = [stateOf("dose"), stateOf("equation")];
    for (const name of ["vessel_frame", "vessel_level", "vessel_arrow"]) {
      expect(readOf(scene, before).alpha(name), name).toBeGreaterThan(0.5);
      expect(readOf(scene, after).alpha(name), name).toBeGreaterThan(0.5);
    }
    expect(valuesOf(after, "vessel_level").height).toBeCloseTo(valuesOf(before, "vessel_level").height, 9);
    expect(valuesOf(after, "vessel_level").side).toBe(1);
  });

  it("equation: the number of the speed is left out, the formula stands right of the arrow on a wide stage and over the middle of its fraction and its minus sign under it on a phone", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("equation", {}, narrow);
      expect(readOf(scene, state).alpha("vessel_speed"), narrow ? "narrow" : "wide").toBeLessThan(0.5);
      const [name] = shownOf("equation", "m", "formula", {}, narrow);
      const [f, arrow] = [valuesOf(state, name), valuesOf(state, "vessel_arrow")];
      if (narrow) {
        expect(arrow.x1).toBeGreaterThan(f.x - f.w / 2);
        expect(arrow.x1).toBeLessThan(f.x + f.w / 2);
        expect(f.y + f.h / 2).toBeLessThan(arrow.y1);
      } else {
        // right of the arrow, the clear space less than a third of the width of the field
        expect(f.x - f.w / 2 - arrow.x1).toBeGreaterThan(0);
        expect(f.x - f.w / 2 - arrow.x1).toBeLessThan(100 / 3);
      }
    }
  });

  it("naive: on a wide stage the two numbers of the point stand at it, each less than a third of the width away; the equation in the corner is set in a size of 16 pixels or more", () => {
    const state = stateOf("naive", {}, false);
    const [dot] = shownOf("naive", "d", "one").map((name) => valuesOf(state, name));
    const struck = valuesOf(state, Object.keys(scene.items).find((name) => name.includes("_u_struck_") && readOf(scene, state).alpha(name) >= 0.5) as string);
    const [asked] = shownOf("naive", "n", "twocenter1").map((name) => valuesOf(state, name));
    for (const number of [struck, asked]) expect(Math.hypot(number.x - dot.x, number.y - dot.y)).toBeLessThan(100 / 3);
    const corner = shownOf("naive", "m", "formula").map((name) => valuesOf(state, name)).filter((f) => f.scale < 1);
    expect(corner).toHaveLength(1);
    expect(corner[0].scale * 28).toBeGreaterThanOrEqual(16);
  });

  it("naive: the straight line gives 2 after an hour; at a quarter of an hour the equation asks for -6.4 and the line has -8, struck out, with 0.8 x 8 = 6.4 shown", () => {
    for (const narrow of NARROWS) {
      const texts = shown("naive", {}, narrow);
      expect(texts, narrow ? "narrow" : "wide").toEqual(expect.arrayContaining([flat("−6,4"), flat("−8"), flat("0,8×8=6,4"), flat("Уравнение требует"), flat("У прямой")]));
      // the number of the line is struck: a line through it, at its height
      const struck = drawnOf(stateOf("naive", {}, narrow), narrow).find((e) => e.kind === "custom" && e.item.includes("_u_struck_"));
      const written = (struck?.geometry ?? []).flatMap((g) => (g.kind === "text" ? [g.s] : []));
      const lines = (struck?.geometry ?? []).flatMap((g) => (g.kind === "line" ? [g.pts] : []));
      expect(written.map(flat), narrow ? "narrow" : "wide").toEqual([flat("−8")]);
      expect(lines, narrow ? "narrow" : "wide").toHaveLength(1);
      expect(lines[0][0][1], narrow ? "narrow" : "wide").toBeCloseTo(lines[0][1][1], 9);
    }
    expect(guessAt(1)).toBe(2);
  });

  it("quarters: each press of the button adds a piece with its amount and its slope: 8, 6.4, 5.12 and 4.10, with -8, -6.4, -5.1 and -4.1", () => {
    const amounts = ["8", "6,4", "5,12", "4,10"];
    const slopes = ["−8", "−6,4", "−5,1", "−4,1"];
    for (const narrow of NARROWS) {
      for (let taken = 0; taken <= QUARTERS; taken += 1) {
        const texts = shown("quarters", { quarter: taken }, narrow);
        amounts.forEach((text, k) => (k < taken ? expect(texts, `${taken} taken`).toContain(flat(text)) : expect(texts, `${taken} taken`).not.toContain(flat(text))));
        slopes.forEach((text, k) => (k < taken ? expect(texts, `${taken} taken`).toContain(flat(text)) : expect(texts, `${taken} taken`).not.toContain(flat(text))));
        expect(shownOf("quarters", "u", "piece", { quarter: taken }, narrow), `${taken} taken`).toHaveLength(taken);
      }
    }
    expect(slopeOf(QUARTER_WALK[3])).toBeCloseTo(-4.096, 9);
  });

  it("quarters: the step is entered with the first piece drawn, with its amount 8 and its slope -8, and the button adds the other three", () => {
    expect(scene.acts.quarter.start).toBe(1);
    for (const narrow of NARROWS) {
      const texts = shown("quarters", {}, narrow);
      expect(texts, narrow ? "narrow" : "wide").toEqual(expect.arrayContaining([flat("8"), flat("−8")]));
      expect(texts).not.toContain(flat("6,4"));
      expect(shownOf("quarters", "u", "piece", {}, narrow), narrow ? "narrow" : "wide").toHaveLength(1);
    }
  });

  it("finer: the ends of the hour 4.10, 4.37 and 4.49 stand one over another, apart, and the curve comes in with the button", () => {
    for (const narrow of NARROWS) {
      expect(shown("finer", { finer: 0 }, narrow), narrow ? "narrow" : "wide").toEqual(expect.arrayContaining([flat("4,10"), flat("4,37")]));
      expect(shown("finer", { finer: 0 }, narrow)).not.toContain(flat("4,49"));
      expect(shown("finer", { finer: 1 }, narrow)).toEqual(expect.arrayContaining([flat("4,10"), flat("4,37"), flat("4,49")]));
      const state = stateOf("finer", { finer: 1 }, narrow);
      // the figure of each end is an item of the colour of its line: the curve (one), the count by five minutes (two) and the count by quarters (sky)
      const figures = Object.keys(scene.items).filter((name) => /^p\d_u_fixed(one|two|sky)_\d+$/.test(name) && readOf(scene, state).alpha(name) >= 0.5);
      expect(figures.map((name) => name.replace(/^p\d_u_fixed|_\d+$/g, "")).sort(), narrow ? "narrow" : "wide").toEqual(["one", "sky", "two"]);
      const heights = figures.map((name) => valuesOf(state, name).y).sort((a, b) => a - b);
      expect(heights, narrow ? "narrow" : "wide").toHaveLength(3);
      const { h } = canvasOf(narrow);
      // the figures are an 18 pixel text apart at least
      for (let i = 1; i < heights.length; i += 1) expect(((heights[i] - heights[i - 1]) * h) / (narrow ? 100 : 45.8), narrow ? "narrow" : "wide").toBeGreaterThan(18);
    }
    expect(round(walkOf(1 / 12)[12], 2)).toBe(4.37);
  });

  it("solution: at the heights 10, 5 and 4.49 the slope of the tangent and -0.8 of the height are the same number, -8, -4 and -3.59", () => {
    for (const [moment, expected] of [[0, -8], [HALF_HOURS, -4], [1, -3.594]] as [number, number][]) {
      for (const narrow of NARROWS) {
        const state = stateOf("solution", { solution: moment }, narrow);
        const [first, second] = soloOf("solution", "n").map((name) => valuesOf(state, name).value);
        expect(first, `moment ${moment}`).toBeCloseTo(second, 6);
        expect(first, `moment ${moment}`).toBeCloseTo(expected, 2);
        expect(second).toBeCloseTo(-RATE * solutionAt(HIGH, moment), 9);
      }
    }
    expect(shown("solution", { solution: 0 })).toEqual(expect.arrayContaining([flat("−8"), flat("Наклон касательной")]));
    expect(shown("solution")).toEqual(expect.arrayContaining([flat("−4")]));
  });

  it("solution: the panel is one piece on both stages: the numbers stand over the fraction and the last letter of the equation, every record is 18 pixels or more, and the second number is named by a record", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("solution", {}, narrow);
      const formulas = shownOf("solution", "m", "formula", {}, narrow).map((name) => valuesOf(state, name));
      expect(formulas, narrow ? "narrow" : "wide").toHaveLength(2);
      for (const f of formulas) expect(f.scale * 28, narrow ? "narrow" : "wide").toBeGreaterThanOrEqual(18);
      const [equation, head] = formulas.sort((a, b) => b.w - a.w);
      const numbers = soloOf("solution", "n").map((name) => valuesOf(state, name));
      expect(numbers, narrow ? "narrow" : "wide").toHaveLength(2);
      // the two numbers and the record of the second stand over the equation and in one row of the panel, the record over its number
      for (const n of numbers) expect(n.y, narrow ? "narrow" : "wide").toBeGreaterThan(equation.y + equation.h / 2);
      expect(Math.abs(numbers[1].x - head.x), narrow ? "narrow" : "wide").toBeLessThan(1e-6);
      expect(numbers[0].x, narrow ? "narrow" : "wide").toBeLessThan(numbers[1].x);
    }
  });

  it("solution: a pointer anywhere across the graph sets a moment, kept between 0 and 2 hours", () => {
    for (const narrow of NARROWS) {
      expect(momentAt("solution", -1000, narrow)).toBe(0);
      expect(momentAt("solution", 1000, narrow)).toBe(2);
    }
  });

  it("piece: the pieces at 10 and 5 units have the slopes -8 and -4, the second half as steep, and no curve stands on the step", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("piece", {}, narrow);
      const pieces = shownOf("piece", "s", "two2", {}, narrow).map((name) => valuesOf(state, name));
      expect(pieces, narrow ? "narrow" : "wide").toHaveLength(2);
      const [high, low] = pieces.map((p) => (p.y1 - p.y0) / (p.x1 - p.x0)).sort((a, b) => a - b);
      expect(high / low, narrow ? "narrow" : "wide").toBeCloseTo(2, 6);
      expect(shown("piece", {}, narrow)).toEqual(expect.arrayContaining([flat("−8"), flat("−4")]));
      const curves = Object.keys(scene.items).filter((name) => /_u_curve_/.test(name) && readOf(scene, state).alpha(name) >= 0.5);
      expect(curves).toEqual([]);
    }
  });

  it("field: the pieces of one row are parallel, since the slope depends on the height only; a phone shows fewer, which do not touch", () => {
    const counts: number[] = [];
    for (const narrow of NARROWS) {
      const pieces = piecesOf("field", {}, narrow);
      counts.push(pieces.length);
      const rows = new Map<string, number[]>();
      for (const [from, to] of pieces) {
        const key = ((from[1] + to[1]) / 2).toFixed(3);
        rows.set(key, [...(rows.get(key) ?? []), (to[1] - from[1]) / (to[0] - from[0])]);
      }
      for (const [row, slopes] of rows) for (const slope of slopes) expect(slope, `row ${row}`).toBeCloseTo(slopes[0], 9);
      // the pieces of a row stand apart: each is shorter than the gap between the centres
      const centres = pieces.map(([from, to]) => (from[0] + to[0]) / 2).sort((a, b) => a - b);
      const length = Math.max(...pieces.map(([from, to]) => Math.hypot(to[0] - from[0], to[1] - from[1])));
      const gaps = centres.slice(1).map((x, i) => x - centres[i]).filter((gap) => gap > 1e-6);
      expect(Math.min(...gaps), narrow ? "narrow" : "wide").toBeGreaterThan(length * 0.9);
    }
    expect(counts).toEqual([120, 30]);
    expect(shown("field")).toContain(flat("Поле направлений"));
  });

  it("field: on a phone the name of the field stands inside the top right corner of the graph, not in the row of the title of the time axis", () => {
    const state = stateOf("field", {}, true);
    const axes = valuesOf(state, Object.keys(scene.items).find((name) => name.startsWith("g_axes_") && readOf(scene, state).alpha(name) >= 0.5) as string);
    const named = Object.keys(scene.items).find((name) => scene.items[name].kind === "label" && flat(state.texts[name]) === flat("Поле направлений")) as string;
    const label = valuesOf(state, named);
    expect(label.y).toBeLessThan(axes.y1);
    expect(label.y).toBeGreaterThan(axes.y0 + (axes.y1 - axes.y0) / 2);
    expect(label.x).toBeLessThanOrEqual(axes.x1);
  });

  it("starts: the start the reader picks sets the curve and its mark on the amount axis; the other starts are named at the axis where their curves begin", () => {
    for (const start of [1, 6, 10]) {
      for (const narrow of NARROWS) {
        const state = stateOf("starts", { start }, narrow);
        const own = Object.keys(scene.items).find((name) => name.includes("_u_start_") && readOf(scene, state).alpha(name) >= 0.5) as string;
        expect(valuesOf(state, own).start, `start ${start}`).toBe(start);
        // the mark stands on the axis, at the height the curve starts at
        const [dot] = soloOf("starts", "d");
        const frame = valuesOf(state, own);
        expect(valuesOf(state, dot).x).toBeCloseTo(frame.x0, 9);
        expect(valuesOf(state, dot).y).toBeCloseTo(frame.y0 + (start / 11) * (frame.y1 - frame.y0), 6);
      }
    }
    // the curves of the other starts are named at the axis: its numbers are the starts, 2, 4, 8 and 10
    expect(STARTS_AXES.yTicks).toEqual([2, 4, 8, 10]);
    expect(PALE_STARTS).toEqual([2, 4, 8, 10]);
    // the dot on the amount axis stands at the height of the start: higher for a larger start
    const dot = soloOf("starts", "d")[0];
    expect(valuesOf(stateOf("starts", { start: 9 }), dot).y).toBeGreaterThan(valuesOf(stateOf("starts", { start: 3 }), dot).y);
  });

  it("starts: a pointer height sets the start, kept inside the range of the slider and in steps of its width", () => {
    for (const narrow of NARROWS) {
      expect(startAt(-1000, narrow)).toBe(1);
      expect(startAt(1000, narrow)).toBe(10);
      expect((startAt(50, narrow) * 2) % 1).toBe(0);
    }
  });

  it("half: 10 becomes 5 and 5 becomes 2.5 in two equal spans of 52 minutes, and the time axis runs to 2 hours", () => {
    for (const narrow of NARROWS) {
      const texts = shown("half", {}, narrow);
      expect(texts.filter((t) => t === flat("52 мин")), narrow ? "narrow" : "wide").toHaveLength(2);
      expect(texts).toContain(flat("2,5"));
      const state = stateOf("half", {}, narrow);
      // the two brackets are horizontal lines of one height and one length
      const lines = shownOf("half", "s", "ink1", {}, narrow).map((name) => valuesOf(state, name));
      const spans = lines.filter((p) => Math.abs(p.y1 - p.y0) < 1e-9 && p.x1 - p.x0 > 1e-6);
      expect(spans, narrow ? "narrow" : "wide").toHaveLength(2);
      expect(spans[0].y0).toBeCloseTo(spans[1].y0, 9);
    }
    expect(HALF_MINUTES).toBe(52);
  });

  it("half: on a phone the brackets of the two spans stand a number higher over the time axis than on a wide stage, clear of the numbers of the axis", () => {
    const lift = (narrow: boolean) => {
      const state = stateOf("half", {}, narrow);
      const axes = valuesOf(state, Object.keys(scene.items).find((name) => name.startsWith("g_axes_") && readOf(scene, state).alpha(name) >= 0.5) as string);
      const [bracket] = shownOf("half", "s", "ink1", {}, narrow).map((name) => valuesOf(state, name)).filter((p) => Math.abs(p.y1 - p.y0) < 1e-9 && p.x1 - p.x0 > 1e-6);
      return bracket.y0 - axes.y0;
    };
    const unit = canvasOf(true).w / 100;
    expect(lift(true)).toBeGreaterThanOrEqual(18 / unit);
    expect(lift(false)).toBeLessThan(lift(true));
  });

  it("drip: on a phone the plot of the graph is more than a third of the height of the picture, whatever the switch", () => {
    for (const drip of [0, 1]) {
      const state = stateOf("drip", { drip }, true);
      const axes = valuesOf(state, Object.keys(scene.items).find((name) => name.startsWith("g_axes_") && readOf(scene, state).alpha(name) >= 0.5) as string);
      expect(axes.y1 - axes.y0, `drip ${drip}`).toBeGreaterThan(100 / 3);
    }
  });

  it("drip: the switch turns the field from the old equation to the one with the drip: the pieces at 5 lie flat, the level is named, and the calculation 4 - 0.8 x 5 = 0 is shown", () => {
    for (const narrow of NARROWS) {
      const on = shown("drip", { drip: 1 }, narrow);
      expect(on.join("|"), narrow ? "narrow" : "wide").toContain(flat("4−0,8×5=0"));
      expect(on.join("|")).toContain(flat("\\frac{dx}{dt}=4-0,8\\cdot x"));
      expect(on).toContain(flat("Приход равен уходу"));
      const off = shown("drip", { drip: 0 }, narrow);
      expect(off.join("|")).not.toContain(flat("4−0,8×5=0"));
      expect(off.join("|")).toContain(flat("−0,8×5=−4"));
      expect(off).not.toContain(flat("Приход равен уходу"));
      // the pieces of the row of 5 units are level with the drip and not without it
      const flatOnes = (values: Record<string, number>) => {
        const state = stateOf("drip", values, narrow);
        const level = valuesOf(state, shownOf("drip", "u", "rest", values, narrow)[0]).y0;
        return piecesOf("drip", values, narrow).filter(([from, to]) => Math.abs((from[1] + to[1]) / 2 - level) < 1e-6 && Math.abs(to[1] - from[1]) < 1e-9);
      };
      expect(flatOnes({ drip: 1 }).length, narrow ? "narrow" : "wide").toBeGreaterThan(0);
      expect(flatOnes({ drip: 0 }).length, narrow ? "narrow" : "wide").toBe(0);
      // the curves turn with the switch
      const curve = Object.keys(scene.items).find((name) => name.includes("_u_drip_0_") && readOf(scene, stateOf("drip", { drip: 1 }, narrow)).alpha(name) >= 0.5) as string;
      expect(valuesOf(stateOf("drip", { drip: 1 }, narrow), curve).mix).toBeGreaterThan(valuesOf(stateOf("drip", { drip: 0 }, narrow), curve).mix);
    }
    expect(DRIP - RATE * REST).toBe(0);
  });

  it("drip: the switch is on when the step is entered", () => {
    expect(scene.acts.drip.start).toBe(1);
  });

  it("next: the equation of one quantity stands beside the swing and two empty lines, each with its words", () => {
    for (const narrow of NARROWS) {
      const texts = shown("next", {}, narrow);
      expect(texts.join("|"), narrow ? "narrow" : "wide").toContain(flat("\\frac{dx}{dt}=-0,8\\cdot x"));
      expect(texts.join("")).toContain(flat("Одна величина, одно уравнение"));
      expect(texts).toContain(flat("Две величины"));
      const swing = drawnOf(stateOf("next", {}, narrow), narrow).filter((e) => e.kind === "custom" && e.item.includes("_u_swing_"));
      expect(swing, narrow ? "narrow" : "wide").toHaveLength(1);
    }
  });
});
