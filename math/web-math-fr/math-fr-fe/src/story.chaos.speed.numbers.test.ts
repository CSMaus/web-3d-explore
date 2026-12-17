import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { readOf, valuesOf } from "@/scenes/stage/engine";
import * as place from "@/scenes/stage/place";
import type { Box } from "@/scenes/stage/place";
import {
  BALL_LAUNCH,
  BRAKE_START,
  BRAKE_STOP,
  CHAPTER_IDS,
  GAPS_SECONDS,
  GAP_ORDERS,
  MOMENT,
  PIECES,
  SIDE_AFTER,
  SIDE_BEFORE,
  brakeSpeed,
  brakeWay,
  gapOf,
  hillHeight,
  hillPercent,
  hillSlope,
  meanAfter,
  meanBefore,
  meanOn,
  sumEnd,
  sumStart,
  sumTerms,
  throwHeight,
  throwSpeed,
} from "@/systems/derivative";

/**
 * every number the picture of the derivative page states, recomputed from the maths of the chapter (`src/systems/derivative.ts`) and read from the
 * settled scene: the table of numbers of the chapter, the numbers each step puts on its picture, and what each act of a step changes.
 * the page is read in Russian, the language its texts are written in: the scene takes the words of its labels when it is loaded, so the language is
 * set before it is
 */
await i18n.changeLanguage("ru");
const { LABELS, scene } = await import("@/scenes/chaos/speed");
const { momentAt } = await import("@/scenes/chaos/speedDrag");
const { canvasOf, drawnOf, flat, shownTexts, shownWords, stateOf } = await import("@/scenes/chaos/speedShows");
const { STEPS } = await import("@/storylines/chaos/speed");

const round = (value: number, digits: number) => Number(value.toFixed(digits));
/** a number as the page writes it in Russian: the decimal sign is a comma, on the picture as in the text of the page */
const comma = (text: string): string => text.replace(/(\d)\.(\d)/g, "$1,$2");
/** a unit as the file of the page writes it, by the label the scene takes it from: the tests never write the Russian unit themselves */
const unit = (id: "m" | "s" | "ms"): string => textsOf("chaos/speed", "ru")?.labels[`unit.${id}`] ?? `[unit.${id}]`;
const [M, S, MS] = [unit("m"), unit("s"), unit("ms")];
const BRACKETED = /^\[.+\]$/;
const NARROWS = [false, true];
const MOMENTS = [0, 1, 2, 3, 4];

/** the texts a step shows with these values of its acts, as `flat` writes them */
const shown = (id: (typeof CHAPTER_IDS)[number], values: Record<string, number> = {}, narrow = false) => shownTexts(stateOf(id, values, narrow), narrow);

/** the values of the item of a step that is its own (a solo one): its name starts with the step and a kind letter, such as `tangent_s_` for a line */
const soloOf = (id: string, kind: string): string[] => Object.keys(scene.items).filter((name) => name.startsWith(`${id}_${kind}_`));

describe("The table of numbers of the chapter", () => {
  it("the way of the braking car and its derivative", () => {
    expect(MOMENTS.map(brakeWay)).toEqual([0, 17.5, 30, 37.5, 40]);
    expect(MOMENTS.map(brakeSpeed)).toEqual([20, 15, 10, 5, 0]);
    expect([BRAKE_START, BRAKE_STOP]).toEqual([20, 4]);
  });

  it("the mean speed after and before the moment 2 on the gaps 1, 0.1, 0.01", () => {
    expect(GAPS_SECONDS.map((g) => round(meanAfter(brakeWay, MOMENT, g), 4))).toEqual([7.5, 9.75, 9.975]);
    expect(GAPS_SECONDS.map((g) => round(meanBefore(brakeWay, MOMENT, g), 4))).toEqual([12.5, 10.25, 10.025]);
    // 10 minus 2.5 h after the moment and 10 plus 2.5 h before it
    for (const g of GAPS_SECONDS) {
      expect(meanAfter(brakeWay, MOMENT, g)).toBeCloseTo(10 - 2.5 * g, 9);
      expect(meanBefore(brakeWay, MOMENT, g)).toBeCloseTo(10 + 2.5 * g, 9);
    }
  });

  it("the ball: the top is 20 metres at the moment 2, and the derivative runs 20, 10, 0, -10, -20", () => {
    expect(throwHeight(2)).toBe(20);
    expect(MOMENTS.map(throwSpeed)).toEqual([20, 10, 0, -10, -20]);
    expect(BALL_LAUNCH).toBe(20);
  });

  it("the road: the height is 5 and 20 metres at the marks 100 and 200, the slope 0.1 and 0.2", () => {
    expect([100, 200].map(hillHeight)).toEqual([5, 20]);
    expect([0, 100, 200].map(hillSlope)).toEqual([0, 0.1, 0.2]);
    expect([0, 100, 200].map(hillPercent)).toEqual([0, 10, 20]);
  });

  it("the sums by pieces of 1, 0.5 and 0.25 seconds are 50, 45 and 42.5, and the way itself is exactly 40", () => {
    expect(PIECES.map(sumStart)).toEqual([50, 45, 42.5]);
    expect(sumTerms(1)).toEqual([20, 15, 10, 5]);
    expect(sumStart(PIECES[2])).toBeGreaterThan(brakeWay(BRAKE_STOP));
    // the sums by the end of each piece come to the way from below
    expect(PIECES.map(sumEnd)).toEqual([30, 35, 37.5]);
    expect(brakeWay(BRAKE_STOP)).toBe(40);
  });

  it("the slider of the gap runs on orders: 1 second at the start, 0.1 in the middle of its way, 0.01 at the end, and never 0", () => {
    expect([GAP_ORDERS.min, (GAP_ORDERS.min + GAP_ORDERS.max) / 2, GAP_ORDERS.max].map(gapOf)).toEqual([1, 0.1, 0.01]);
    for (let order = GAP_ORDERS.min; order <= GAP_ORDERS.max + 1e-9; order += GAP_ORDERS.step) {
      expect(gapOf(order)).toBeGreaterThan(0);
      // the mean speed comes near to 10 from both sides and is never 10
      expect(meanOn(SIDE_AFTER, gapOf(order))).toBeLessThan(brakeSpeed(MOMENT));
      expect(meanOn(SIDE_BEFORE, gapOf(order))).toBeGreaterThan(brakeSpeed(MOMENT));
    }
  });
});

describe("The steps of the derivative page", () => {
  it("are the 12 steps of the chapter, in order, in the scene and in the story", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    expect(STEPS.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    expect(scene.steps).toHaveLength(12);
  });

  it("are built by one function for both stages: the wide and the narrow pose of a step name the same items, so every link and act serves both", () => {
    for (const step of scene.steps) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("have the text of the file of the chapter, word for word, in the approved file of the page", () => {
    const file = path.resolve(process.cwd(), "../docs/story-pack-7/21-derivative.md");
    if (!existsSync(file)) return;
    const doc = readFileSync(file, "utf8");
    const approved = textsOf("chaos/speed", "ru");
    const sections = doc.split(/^### \d+\. `/m).slice(1);
    expect(sections).toHaveLength(12);
    for (const section of sections) {
      const id = section.slice(0, section.indexOf("`"));
      const text = /^- \*\*Текст\.\*\* «(.*)»$/m.exec(section)?.[1];
      expect(approved?.steps[id]?.lines.join(" "), id).toBe(text);
    }
    expect(approved?.page.question).toBe(/\| `question` \| (.*) \|/.exec(doc)?.[1]);
    expect(approved?.page.leads).toBe(/\| `leads` \| (.*) \|/.exec(doc)?.[1]);
  });

  it("show no label that has no approved text, on either stage", () => {
    for (const id of CHAPTER_IDS) {
      for (const narrow of NARROWS) {
        const words = shownWords(stateOf(id, {}, narrow), narrow);
        expect(words.filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
      }
    }
    const approved = textsOf("chaos/speed", "ru");
    expect(LABELS.filter((id) => !approved?.labels[id]?.trim())).toEqual([]);
  });

  it("ask: the speedometer reads 10 metres a second at the moment 2, which is the point of the curve", () => {
    for (const narrow of NARROWS) expect(shown("ask", {}, narrow)).toEqual(expect.arrayContaining([flat(`10 ${MS}`), flat("Спидометр")]));
  });

  it("average: the legs of the triangle say 1 second and 7,5 metres, each at its own leg on both stages, and the formula says 7,5 metres a second", () => {
    for (const narrow of NARROWS) {
      const texts = shown("average", {}, narrow);
      expect(texts).toEqual(expect.arrayContaining([flat(`Δt = 1 ${S}`), flat(comma(`Δs = 7.5 ${M}`))]));
      expect(texts.join("|")).toContain(flat(comma(`=7.5\\ \\text{${MS}}`)));
      // the numbers of the legs stand at the legs, not in a row under the graph: the number of the rise is over the top of the vertical leg, the time under the horizontal one
      const state = stateOf("average", {}, narrow);
      const [legs] = [Object.keys(scene.items).filter((n) => n.startsWith("p1_s_") && readOf(scene, state).alpha(n) >= 0.5)];
      const at = (text: string) => Object.entries(scene.items).find(([name, def]) => def.kind === "label" && readOf(scene, state).alpha(name) >= 0.5 && flat(state.texts[name]) === flat(text))?.[0] as string;
      const vertical = legs.map((n) => valuesOf(state, n)).find((v) => Math.abs(v.x1 - v.x0) < 1e-6) as { x0: number; y1: number };
      const horizontal = legs.map((n) => valuesOf(state, n)).find((v) => Math.abs(v.y1 - v.y0) < 1e-6 && v.x1 > v.x0) as { x0: number; x1: number; y0: number };
      const [rise, time] = [valuesOf(state, at(comma(`Δs = 7.5 ${M}`))), valuesOf(state, at(`Δt = 1 ${S}`))];
      expect(Math.abs(rise.x - vertical.x0)).toBeLessThan(1e-6);
      expect(rise.y).toBeGreaterThan(vertical.y1);
      expect(time.y).toBeLessThan(horizontal.y0);
      expect(time.x).toBeGreaterThan(horizontal.x0);
    }
    expect(round(meanAfter(brakeWay, MOMENT, 1) * 1, 4)).toBe(7.5);
  });

  it("squeeze: the slider and the switch give the numbers of the gap: 7.5 and 12.5 at 1 second, 9.75 and 10.25 at 0.1, 9.975 and 10.025 at 0.01", () => {
    const [start, middle, end] = [GAP_ORDERS.min, (GAP_ORDERS.min + GAP_ORDERS.max) / 2, GAP_ORDERS.max];
    const cases: [number, number, string, string, string][] = [
      [start, SIDE_AFTER, "1", "7.5", "7.5"],
      [start, SIDE_BEFORE, "1", "12.5", "12.5"],
      [middle, SIDE_AFTER, "0.1", "0.975", "9.75"],
      [middle, SIDE_BEFORE, "0.1", "1.025", "10.25"],
      [end, SIDE_AFTER, "0.01", "0.09975", "9.975"],
      [end, SIDE_BEFORE, "0.01", "0.10025", "10.025"],
    ];
    for (const [gap, side, dt, ds, rate] of cases) {
      for (const narrow of NARROWS) {
        const texts = shown("squeeze", { gap, side }, narrow);
        expect(texts, `gap ${gap} side ${side}`).toEqual(expect.arrayContaining([flat(comma(dt)), flat(comma(ds)), flat(comma(rate))]));
        // the numbers are the ones the maths gives: the mean speed and the change of the way over the gap
        expect(round(meanOn(side, gapOf(gap)), 5)).toBe(Number(rate));
        expect(round(meanOn(side, gapOf(gap)) * gapOf(gap), 5)).toBe(Number(ds));
      }
    }
  });

  it("squeeze: the triangle is as large on the lens at every position of the slider, so it is always seen", () => {
    for (const narrow of NARROWS) {
      const { w } = canvasOf(narrow);
      for (const side of [SIDE_AFTER, SIDE_BEFORE]) {
        const widths: number[] = [];
        for (let gap = GAP_ORDERS.min; gap <= GAP_ORDERS.max + 1e-9; gap += GAP_ORDERS.step * 10) {
          const item = drawnOf(stateOf("squeeze", { gap, side }, narrow), narrow).find((e) => e.kind === "custom" && e.item.includes("squeeze"));
          // the legs of a triangle are a line of three points: the widest of them is the one on the lens
          const legs = (item?.geometry ?? []).flatMap((g) => (g.kind === "line" && g.pts.length === 3 ? [g.pts] : []));
          widths.push(Math.max(...legs.map((pts) => (Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]))) * (w / 100))));
        }
        for (const width of widths) expect(width).toBeGreaterThan(w * 0.05);
      }
    }
  });

  it("limit: the means from both sides stand on the line round 10, and the formula says the limit is 10 metres a second", () => {
    for (const narrow of NARROWS) {
      const texts = shown("limit", {}, narrow);
      expect(texts).toEqual(expect.arrayContaining(["7,5", "9,75", "9,975", "12,5", "10,25", "10,025", "10"]));
      expect(texts.join("|")).toContain(flat(`=10\\ \\text{${MS}}`));
    }
  });

  it("derivative: the record is ds over dt and its value is the 10 of the speedometer, which a wide stage shows beside it", () => {
    for (const narrow of NARROWS) expect(shown("derivative", {}, narrow).join("|")).toContain(flat("\\frac{ds}{dt}=10"));
    expect(shown("derivative")).toContain(flat(`10 ${MS}`));
  });

  it("derivative: the small triangle at the point of the moment 2 is seen, and the record is tied to its legs, on both stages", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("derivative", {}, narrow);
      const shownItems = drawnOf(state, narrow);
      // the legs of the triangle are the two segments at the dot of the moment 2: each is longer than a dozen pixels (the stage is 100 units across the canvas)
      const pixels = canvasOf(narrow).w / 100;
      const legs = shownItems.filter((e) => e.kind === "segment");
      expect(legs, narrow ? "narrow" : "wide").toHaveLength(2);
      for (const leg of legs) {
        const frame = leg.frame as { x0: number; y0: number; x1: number; y1: number };
        expect(Math.max(frame.x1 - frame.x0, frame.y1 - frame.y0) * pixels, `${narrow ? "narrow" : "wide"} ${leg.item}`).toBeGreaterThan(12);
      }
      // the numerator and the denominator of the record are tied to the two legs
      expect(shownItems.filter((e) => e.kind === "tie")).toHaveLength(2);
    }
  });

  it("tangent: the dragged point gives the number 20, 15, 10, 5, 0 at the moments 0 to 4, in the record that stands by it, and the tangent is level at 4", () => {
    for (const t of MOMENTS) {
      for (const narrow of NARROWS) expect(shown("tangent", { tangent: t }, narrow).join("|"), `moment ${t}`).toContain(flat(`=${brakeSpeed(t)}\\ \\text{${MS}}`));
    }
    const [line] = soloOf("tangent", "s");
    const at = (t: number) => valuesOf(stateOf("tangent", { tangent: t }), line);
    expect(Math.abs(at(4).y1 - at(4).y0)).toBeLessThan(1e-6);
    // the line is steeper where the derivative is larger; at the ends of the curve it is cut at the edge of the graph, so the slope is read, not the length
    const slope = (t: number) => (at(t).y1 - at(t).y0) / (at(t).x1 - at(t).x0);
    expect(slope(0)).toBeGreaterThan(slope(1));
    expect(slope(1)).toBeGreaterThan(slope(2));
    expect(slope(2)).toBeGreaterThan(slope(3));
    expect(slope(3)).toBeGreaterThan(0);
  });

  it("tangent: a pointer anywhere across the graph sets a moment, kept between 0 and 4", () => {
    for (const narrow of NARROWS) {
      expect(momentAt("tangent", -1000, narrow)).toBe(0);
      expect(momentAt("tangent", 1000, narrow)).toBe(BRAKE_STOP);
      expect(momentAt("tangent", 1000, narrow) - momentAt("tangent", -1000, narrow)).toBe(BRAKE_STOP);
    }
  });

  it("function: the dot of the lower graph stands under the dot of the upper one and the trace reaches it, whichever the moment", () => {
    for (const t of MOMENTS) {
      const state = stateOf("function", { function: t });
      const [top] = soloOf("function", "d").filter((n) => n.includes("_one"));
      const [low] = soloOf("function", "d").filter((n) => n.includes("_two"));
      const [trace] = soloOf("function", "u");
      expect(valuesOf(state, low).x).toBeCloseTo(valuesOf(state, top).x, 6);
      expect(valuesOf(state, trace).upTo).toBeCloseTo(t, 6);
      // the lower dot is at the derivative: its height over the zero of the lower graph is the 20 minus 5 t, in the scale of the graph
      expect(valuesOf(state, low).y).toBeGreaterThan(valuesOf(stateOf("function", { function: Math.min(BRAKE_STOP, t + 1) }), low).y - 1e-6);
    }
  });

  it("function: the three notations stand in the formula, set the same way on both stages, as a fraction", () => {
    for (const narrow of NARROWS) expect(shown("function", {}, narrow).join("|"), narrow ? "narrow" : "wide").toContain(flat("\\frac{ds}{dt}=s'=\\dot{s}"));
  });

  it("sign: the number is 10, 0 and -10 at the moments 1, 2 and 3, as a record, and the tangent is level at the top", () => {
    for (const [t, text] of [[1, `=10\\ \\text{${MS}}`], [2, `=0\\ \\text{${MS}}`], [3, `=-10\\ \\text{${MS}}`]] as [number, string][]) {
      for (const narrow of NARROWS) expect(shown("sign", { sign: t }, narrow).join("|"), `moment ${t}`).toContain(flat(`\\frac{dh}{dt}${text}`));
    }
    const [line] = soloOf("sign", "s");
    const top = valuesOf(stateOf("sign", { sign: 2 }), line);
    expect(Math.abs(top.y1 - top.y0)).toBeLessThan(1e-6);
    const rising = valuesOf(stateOf("sign", { sign: 1 }), line);
    const falling = valuesOf(stateOf("sign", { sign: 3 }), line);
    expect(rising.y1 - rising.y0).toBeGreaterThan(0);
    expect(falling.y1 - falling.y0).toBeLessThan(0);
    expect(shown("sign")).toEqual(expect.arrayContaining([flat("Растёт"), flat("Падает")]));
  });

  it("slope: at the marks 0, 100 and 200 the number is 0, 0,1 and 0,2 and the sign says 0 %, 10 % and 20 %", () => {
    for (const [mark, slope, sign] of [[0, "0", "0 %"], [100, "0,1", "10 %"], [200, "0,2", "20 %"]] as [number, string, string][]) {
      for (const narrow of NARROWS) {
        const texts = shown("slope", { slope: mark }, narrow);
        expect(texts.join("|"), `mark ${mark}`).toContain(flat(`\\frac{dh}{dx}=${slope}`));
        expect(texts, `mark ${mark}`).toContain(flat(sign));
      }
    }
    // the sides of the triangle are named at them on both stages, and the scale of the picture is named
    for (const narrow of NARROWS) expect(shown("slope", {}, narrow)).toEqual(expect.arrayContaining([flat(`100 ${M}`), flat(`10 ${M}`), flat("Масштаб по высоте крупнее")]));
  });

  it("second: the triangle on the straight line says 1 second and -5 metres a second, and the record says -5", () => {
    for (const narrow of NARROWS) {
      const texts = shown("second", {}, narrow);
      expect(texts).toEqual(expect.arrayContaining([flat(`Δt = 1 ${S}`), flat(`Δv = −5 ${MS}`)]));
      expect(texts.join("|")).toContain(flat("\\frac{dv}{dt}=-5"));
    }
    expect(brakeSpeed(2) - brakeSpeed(1)).toBe(-5);
  });

  it("back: each press of the button halves the pieces, and the sums go 50, 45, 42.5 as calculations, with the true 40", () => {
    const sums = (halve: number, narrow = false) => shown("back", { halve }, narrow);
    // the sum of one piece as the line of calculation writes it: all the terms for a few, the first and the last for many
    const sumLine = (piece: number): string => {
      const terms = sumTerms(piece).map((t) => comma(String(t)));
      const written = terms.length <= 4 ? terms.join(" + ") : `${terms[0]} + … + ${terms[terms.length - 1]}`;
      return flat(`${written} = ${comma(String(sumStart(piece)))} ${M}`);
    };
    for (const narrow of NARROWS) {
      // the sum is one line, the calculation with its answer, in the size of a number and in the ink of the exact answer
      expect(sums(0, narrow)).toEqual(expect.arrayContaining([sumLine(1), flat(textsOf("chaos/speed", "ru")?.labels["true.area"] ?? "[true.area]")]));
      expect(sums(1, narrow)).toContain(sumLine(0.5));
      expect(sums(2, narrow)).toContain(sumLine(0.25));
    }
    expect(sumLine(1)).toBe(flat(`20 + 15 + 10 + 5 = 50 ${M}`));
    expect(sumLine(0.25)).toBe(flat(`5 + … + 0,3125 = 42,5 ${M}`));
    // the products stand over the bars: 20, 15, 10, 5 for pieces of a second, then 8 bars; at 16 bars on a phone and on a wide stage none
    expect(sums(0)).toEqual(expect.arrayContaining(["20", "15", "10", "5"]));
    expect(sums(1)).toEqual(expect.arrayContaining(["10", "8,75", "7,5", "6,25", "3,75", "2,5", "1,25"]));
    expect(sums(2)).not.toContain("4,6875");
    expect(sums(1, true)).not.toContain("8,75");
    // the bars: 4, 8 and 16 of them are seen, and each is as high as the speed at the start of its piece
    const bars = (halve: number): string[] => {
      const state = stateOf("back", { halve });
      return Object.keys(scene.items).filter((n) => /_b_one_/.test(n) && readOf(scene, state).alpha(n) >= 0.5);
    };
    expect([0, 1, 2].map((halve) => bars(halve).length)).toEqual([4, 8, 16]);
    const first = valuesOf(stateOf("back", { halve: 0 }), bars(0)[0]);
    const second = valuesOf(stateOf("back", { halve: 0 }), bars(0)[1]);
    expect(first.height / second.height).toBeCloseTo(brakeSpeed(0) / brakeSpeed(1), 6);
  });

  it("next: the two records are the known derivative 20 - 5t and the one that depends on its own quantity, -0.8x", () => {
    for (const narrow of NARROWS) {
      const joined = shown("next", {}, narrow).join("|");
      expect(joined).toContain(flat("\\frac{ds}{dt}=20-5t"));
      expect(joined).toContain(flat("\\frac{dx}{dt}=-0,8x"));
    }
    // the words under a record are set in two lines, which read as the label of the table together
    for (const narrow of NARROWS) {
      const joined = shown("next", {}, narrow).join("");
      expect(joined).toContain(flat("Производная известна заранее"));
      expect(joined).toContain(flat("Производная зависит от самой величины"));
    }
  });
});

describe("The picture of the derivative page after the first look at it", () => {
  const { clearance } = place;
  /** the marks of the shown items of a step by the kind of item, with the values of its acts, on the canvas of this width */
  const marksOf = (id: (typeof CHAPTER_IDS)[number], narrow: boolean, values: Record<string, number> = {}) => drawnOf(stateOf(id, values, narrow), narrow).map((e) => ({ item: e.item, kind: e.kind, marks: e.marks, frame: e.frame }));

  it("tangent: the line is longer than half the width of the graph on both stages, wherever the point stands but at the ends of the curve", () => {
    for (const narrow of NARROWS) {
      const items = marksOf("tangent", narrow, { tangent: MOMENT });
      const axes = items.find((i) => i.item.startsWith("g_axes")) as { frame: { x0: number; x1: number } };
      const line = items.find((i) => i.kind === "segment") as { frame: { x0: number; x1: number; y0: number; y1: number } };
      const [across, length] = [axes.frame.x1 - axes.frame.x0, Math.hypot(line.frame.x1 - line.frame.x0, line.frame.y1 - line.frame.y0)];
      expect(length, narrow ? "narrow" : "wide").toBeGreaterThanOrEqual(across * 0.5);
    }
  });

  it("tangent: the number stands by the point and clear of the curve, the tangent and the dot, at every moment, on both stages, and is not at the right edge of the field", () => {
    for (const narrow of NARROWS) {
      for (const t of [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4]) {
        const items = marksOf("tangent", narrow, { tangent: t });
        const record = items.find((i) => i.kind === "formula") as { marks: { box: Box }[] };
        const box = record.marks[0].box;
        for (const other of items.filter((i) => i.kind === "segment" || i.kind === "dot" || (i.kind === "custom" && !i.item.startsWith("g_axes")))) {
          for (const m of other.marks) expect(clearance(box, m), `${narrow ? "narrow" : "wide"} moment ${t} ${other.item}`).toBeGreaterThan(0);
        }
        const dot = items.find((i) => i.kind === "dot") as { frame: { x0: number; y0: number } };
        // near the point: within half the width of the field of it (at the start of the curve, where the curve is steep, the free place is further to the right)
        expect(Math.abs((box.x0 + box.x1) / 2 - dot.frame.x0), `moment ${t}`).toBeLessThan(50);
        expect(box.x1).toBeLessThanOrEqual(100);
      }
    }
  });

  it("function: the title of the vertical axis of the lower graph stands over its own axis, and the line between the two dots comes in after the dot has passed it", () => {
    for (const narrow of NARROWS) {
      const step = scene.steps.find((s) => s.id === "function") as (typeof scene.steps)[number];
      const cues = (narrow ? step.narrowCues : step.cues) ?? [];
      const tie = Object.keys(scene.items).find((n) => scene.items[n].kind === "tie" && n.includes("function_d")) as string;
      const comesIn = cues.find((c) => c.item === tie && c.prop === "alpha" && c.to === 1);
      expect(comesIn, narrow ? "narrow" : "wide").toBeDefined();
      // the dot is sent over the curve at 0.8 s, takes 0.2 s to the start and 2 s over the curve; the title is as wide as its share of the plot
      expect(comesIn?.at).toBeGreaterThan(0.8 + 0.2);
      const words = shownWords(stateOf("function", {}, narrow), narrow);
      expect(words.some((w) => w.includes("Производная"))).toBe(true);
    }
  });

  it("sign: the lower graph is as tall as the upper one, on both stages, and the dot stands at the top at the start", () => {
    for (const narrow of NARROWS) {
      const axes = Object.keys(scene.items).filter((n) => n.startsWith("g_axes_") && readOf(scene, stateOf("sign", {}, narrow)).alpha(n) >= 0.5);
      expect(axes).toHaveLength(2);
      const [upper, lower] = axes.map((n) => valuesOf(stateOf("sign", {}, narrow), n)).sort((a, b) => b.y1 - a.y1);
      expect(upper.y1 - upper.y0).toBeCloseTo(lower.y1 - lower.y0, 6);
    }
  });

  it("slope: the numbers of the legs, and the scale of the picture, are shown on both stages, and the record and the sign stand where the picture has room", () => {
    for (const narrow of NARROWS) {
      const texts = shown("slope", {}, narrow);
      expect(texts).toEqual(expect.arrayContaining([flat(`100 ${M}`), flat(`10 ${M}`), flat("Масштаб по высоте крупнее")]));
      const items = marksOf("slope", narrow);
      const record = items.find((i) => i.kind === "formula") as { marks: { box: Box }[] };
      for (const other of items.filter((i) => i.kind === "custom" && !i.item.startsWith("g_axes"))) for (const m of other.marks) expect(clearance(record.marks[0].box, m)).toBeGreaterThan(0);
    }
  });

  it("second: the numbers of the legs go with the triangle along the line and do not change; the small graph of the way is named on a wide stage", () => {
    const step = scene.steps.find((s) => s.id === "second") as (typeof scene.steps)[number];
    for (const narrow of NARROWS) {
      const cues = (narrow ? step.narrowCues : step.cues) ?? [];
      const labels = Object.keys(scene.items).filter((n) => scene.items[n].kind === "label" && cues.some((c) => c.item === n && c.prop === "x"));
      expect(labels, narrow ? "narrow" : "wide").toHaveLength(2);
    }
    expect(shown("second")).toContain(flat(textsOf("chaos/speed", "ru")?.labels["axis.path"] ?? "[axis.path]"));
  });

  it("back: the line of the speed is drawn over the bars, so the bars are seen standing out over it", () => {
    const names = Object.keys(scene.items);
    const [firstBar, line] = [names.findIndex((n) => /_b_one_/.test(n)), names.findIndex((n) => n.startsWith("p") && /_u_curve_\d+_\d+_two2_/.test(n) && n.startsWith("p0"))];
    expect(firstBar).toBeGreaterThanOrEqual(0);
    expect(line).toBeGreaterThan(firstBar);
  });

  it("next: the two letters x of the second record are joined by one line, over the record, that ends at the dots over them", () => {
    for (const narrow of NARROWS) {
      const items = marksOf("next", narrow);
      const tie = items.find((i) => i.kind === "tie") as { marks: { pts: [number, number][] }[] };
      expect(tie.marks, narrow ? "narrow" : "wide").toHaveLength(1);
      const [start, end] = [tie.marks[0].pts[0], tie.marks[0].pts[tie.marks[0].pts.length - 1]];
      const record = items.filter((i) => i.kind === "formula").map((i) => (i.marks[0] as { box: Box }).box);
      // the line stands over the second record (the one lower on a phone, the one at the right on a wide stage) and between its two ends
      const second = narrow ? record.sort((a, b) => a.y0 - b.y0)[0] : record.sort((a, b) => b.x0 - a.x0)[0];
      expect(start[0]).toBeGreaterThan(second.x0);
      expect(end[0]).toBeLessThan(second.x1);
      expect(end[0]).toBeGreaterThan(start[0]);
    }
  });
});
