import { describe, expect, it } from "vitest";
import { DIGITS_RANGE, HEAT_START, scene } from "@/scenes/chaos/lorenz";
import { MODEL_END, WINGS_END } from "@/scenes/chaos/lorenzConst";
import { priceWritten } from "@/scenes/chaos/lorenzItems";
import { clearSpot, traceOf } from "@/scenes/chaos/lorenzKit";
import { word } from "@/scenes/chaos/lorenzText";
import { actValues, readOf, settle } from "@/scenes/stage/engine";
import { TEXT_SIZES, unitsOf } from "@/scenes/stage/frames";
import { decimalOf } from "@/scenes/stage/plain";
import { BETA, GAP, HEATS, MEDIUM, PAPER_FROM, PAPER_SPAN, SIGMA, STRONG, WEAK, forecastOf, forecastShown, forecastTurns, gapWritten, lossTimes, partedAt, sharedAt, startDigits, stepsUp, tenfoldShown, tenfoldTurns, turnsOf, turnsPerTime, weatherPartedAt } from "@/systems/lorenzStory";

/** every number the texts of the lorenz page state, recomputed from the page's maths and from the settled scene */
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const stateOf = (id: string, values: Record<string, number> = {}) => settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0 });
const settled = (id: string, values: Record<string, number> = {}) => readOf(scene, stateOf(id, values));
/** the texts of the formulas and of the lines of text the settled step shows */
const shownTexts = (id: string): string[] => {
  const state = stateOf(id);
  const read = readOf(scene, state);
  return Object.entries(state.texts).filter(([name]) => read.alpha(name) > 0.5).map(([, text]) => text);
};

const poseOf = (id: string, narrow: boolean): Record<string, Record<string, number | string>> => {
  const step = scene.steps[STEP[id]];
  return (narrow ? step.narrow : step.pose) as unknown as Record<string, Record<string, number | string>>;
};

describe("The fixes of the chapter in the picture", () => {
  it("pot: the three numbers of the pot are written with the letters and names of the step model, and the corner paper is gone", () => {
    const texts = shownTexts("pot");
    for (const letter of ["x", "y", "z"]) expect(texts.some((t) => t.startsWith(`${letter}: `))).toBe(true);
    expect(shownTexts("model").filter((t) => /^[xyz]: /.test(t)).sort()).toEqual(texts.filter((t) => /^[xyz]: /.test(t)).sort());
    expect(Object.keys(poseOf("pot", false))).not.toContain("paper");
  });

  it("model, wings: the path of the space is at full strength, and the axes are drawn; twin, digits, calm draw the picture in space with no axes", () => {
    for (const id of ["model", "wings"]) {
      expect(settled(id).value("space", "older")).toBe(1);
      expect(settled(id).value("space", "axes")).toBe(1);
    }
    for (const id of ["twin", "digits", "calm"]) expect(settled(id).value("space", "axes")).toBe(0);
  });

  it("model, wings: the letters of the axes and the names of the wings stand clear of the path and of each other, on both stages", () => {
    for (const id of ["model", "wings"]) {
      for (const narrow of [false, true]) {
        const pose = poseOf(id, narrow);
        const box = { x0: Number(pose.space.x0), y0: Number(pose.space.y0), x1: Number(pose.space.x1), y1: Number(pose.space.y1) };
        const hits = traceOf(box, id === "model" ? MODEL_END : WINGS_END);
        const row = unitsOf(narrow, TEXT_SIZES.label);
        const notes = Object.entries(pose).filter(([name]) => /note_(axis_|wing\.)/.test(name));
        expect(notes.length).toBe(id === "model" ? 3 : 5);
        const rects = notes.map(([name, p]) => {
          const letter = name.includes("note_axis_");
          const w = (letter ? 1 : word(name.includes("wing.right") ? "wing.right" : "wing.left").length) * (letter ? 0.7 : 0.68) * row;
          return { x0: Number(p.x) - w / 2, x1: Number(p.x) + w / 2, y0: Number(p.y) - row / 2, y1: Number(p.y) + row / 2 };
        });
        for (const r of rects) {
          expect(hits.filter(([x, y]) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1)).toEqual([]);
          expect(r.x0).toBeGreaterThanOrEqual(box.x0);
          expect(r.x1).toBeLessThanOrEqual(box.x1);
        }
        rects.forEach((a, i) => rects.slice(i + 1).forEach((b) => expect(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0).toBe(true)));
      }
    }
  });

  it("clearSpot: a place on the path moves to the nearest clear one, a clear place stays", () => {
    const frame = { x0: 0, y0: 0, x1: 40, y1: 20 };
    const size = { w: 6, h: 2 };
    expect(clearSpot([10, 10], size, frame, [[30, 15]])).toEqual([10, 10]);
    const moved = clearSpot([10, 10], size, frame, [[10, 10]]);
    expect(moved).not.toEqual([10, 10]);
    expect(Math.hypot(moved[0] - 10, moved[1] - 10)).toBeLessThan(8);
  });

  it("twin, digits, gone: a name of a pot wider than its pot is set in two lines, and the two names of the pots never meet", () => {
    for (const id of ["twin", "digits", "gone"]) {
      for (const narrow of [false, true]) {
        const pose = poseOf(id, narrow);
        const potNames = [word("pot.first"), word("pot.second")];
        const names = Object.entries(pose).filter(([, p]) => typeof p.text === "string" && potNames.includes(String(p.text).replace("\n", " ")));
        expect(names).toHaveLength(2);
        const row = unitsOf(narrow, TEXT_SIZES.label);
        const [a, b] = names.map(([, p]) => {
          const lines = String(p.text).split("\n");
          const w = Math.max(...lines.map((l) => l.length)) * 0.68 * row;
          return [Number(p.x) - w / 2, Number(p.x) + w / 2];
        });
        expect(a[1] < b[0] || b[1] < a[0]).toBe(true);
      }
    }
  });

  it("meaning, next: the graph of the growing difference has no number at its end, and digits has it", () => {
    expect(settled("meaning").value("growth", "term")).toBe(1);
    expect(settled("next").value("growth", "term")).toBe(1);
    expect(settled("digits").value("growth", "term")).toBe(0);
  });
});

describe("The numbers of the lorenz page", () => {
  it("the page has the 18 steps of the chapter, in order", () => {
    expect(scene.steps.map((s) => s.id)).toEqual(["coffee", "rounding", "pot", "still", "roll", "wild", "model", "equations", "wings", "question", "twin", "digits", "gone", "price", "meaning", "butterfly", "calm", "next"]);
  });

  it("coffee: the two weathers part after the second run starts and before the strip ends, and the strip of the step is typed in from the middle", () => {
    expect(weatherPartedAt()).toBeGreaterThan(PAPER_FROM);
    expect(weatherPartedAt()).toBeLessThan(PAPER_SPAN);
    const read = settled("coffee");
    expect(read.value("paper", "a")).toBe(PAPER_SPAN);
    expect(read.value("paper", "b")).toBe(PAPER_SPAN);
  });

  it("rounding: 0.506127 and 0.506 differ in the fourth decimal place, and the step writes both with the cut digits set apart", () => {
    expect(Math.round((0.506127 - 0.506) * 1e6)).toBe(127);
    const texts = shownTexts("rounding").join(" ");
    expect(texts).toContain("506");
    expect(texts).toContain("127");
  });

  it("still: the weak flame is below the heating that makes the water roll", () => {
    expect(WEAK).toBeLessThan(1);
    expect(MEDIUM).toBeLessThan(STRONG);
  });

  it("still, roll, wild: each heating the reader picks sets the heat and the flame of the pot", () => {
    for (const [id, act] of [["still", "heatLow"], ["roll", "heatMid"], ["wild", "heatHigh"]] as const) {
      HEATS.forEach((heat, k) => expect(settled(id, { [act]: k }).value("pot", "heat")).toBe(heat));
      expect(settled(id, { [act]: 0 }).value("pot", "fire")).toBeLessThan(settled(id, { [act]: 2 }).value("pot", "fire"));
    }
  });

  it("roll: a steady roll turns one way, and the arrow of it shows in the pot", () => {
    expect(settled("roll").value("pot", "spin")).toBe(1);
    expect(settled("still").value("pot", "spin")).toBe(0);
  });

  it("equations: three formulas in letters, the numbers of the fluid and the layer in the note", () => {
    const texts = shownTexts("equations").join(" ");
    for (const letter of ["\\sigma", "\\rho", "\\beta"]) expect(texts).toContain(letter);
    expect(texts).toContain("\\frac{dx}{dt}");
    expect(texts).toContain("\\frac{dy}{dt}");
    expect(texts).toContain("\\frac{dz}{dt}");
    // the numbers stand in the note under them and in no formula of the rule
    const rule = shownTexts("equations").filter((t) => t.includes("\\frac{d"));
    for (const formula of rule) expect(formula.replace(/\\textcolor\{[^}]*\}/g, "")).not.toMatch(/\d/);
    expect(texts).toContain(`\\sigma=${SIGMA}`);
    expect(Math.round(BETA * 3)).toBe(8);
    expect(texts).toContain("8/3");
  });

  it("twin: the two starts agree in 8 digits and the step writes the difference as 0.00000001", () => {
    expect(GAP).toBe(1e-8);
    expect(startDigits()).toBe(8);
    expect(gapWritten(STRONG, 0)).toBe("0.00000001");
    expect(shownTexts("twin").some((t) => t.replace(",", ".") === gapWritten(STRONG, 0))).toBe(true);
  });

  it("digits: the difference grows about 10 times with every 3 turns of the roll", () => {
    expect(tenfoldShown()).toBe(2.5);
    expect(tenfoldTurns()).toBe(3);
    const times = lossTimes(STRONG);
    expect(times).toHaveLength(8);
    const pace = (times[times.length - 1] - times[0]) / (times.length - 1);
    expect(pace).toBeGreaterThan(2.2);
    expect(pace).toBeLessThan(2.8);
    expect(times[times.length - 1]).toBeLessThan(forecastShown());
  });

  it("digits: lighting both stoves runs both starts, and the graph of the difference follows the time of the run", () => {
    const [before, after] = [settled("digits", { run: 0 }), settled("digits", { run: 24 })];
    expect(before.value("space", "tau")).toBe(0);
    expect(after.value("space", "tau")).toBe(24);
    expect(after.value("space", "tau2")).toBe(24);
    expect(after.value("growth", "t")).toBe(24);
    expect(before.value("growth", "t")).toBe(0);
  });

  it("gone: no digit is shared after about 24 turns, and 8 digits at 3 turns each are the 24 the step calculates", () => {
    expect(stepsUp()).toBe(9);
    expect(forecastShown()).toBe(23);
    expect(forecastTurns()).toBe(24);
    expect(startDigits() * tenfoldTurns()).toBe(forecastTurns());
    expect(sharedAt(STRONG, forecastShown() + 1)).toBe(0);
    expect(sharedAt(STRONG, 0)).toBe(8);
    expect(Number.isFinite(partedAt(STRONG))).toBe(true);
    // the sum is written with its units: 8 digits, times 3 turns each, equal to 24 turns
    const sum = shownTexts("gone").find((t) => t.includes("\\times"));
    expect(sum?.replace(/\\text\{[^}]*\}/g, "").replace(/\\ |\s/g, "")).toContain(`${startDigits()}\\times${tenfoldTurns()}=${forecastTurns()}`);
    expect(sum?.match(/\\text\{[^}]*\}/g)).toHaveLength(3);
  });

  it("price: 3 more digits buy about 8 more turns, about 3 turns for each digit", () => {
    expect(DIGITS_RANGE.max - DIGITS_RANGE.min).toBe(3);
    expect(forecastOf(DIGITS_RANGE.max) - forecastOf(DIGITS_RANGE.min)).toBeCloseTo(7.5, 1);
    expect(turnsPerTime()).toBeGreaterThan(0);
    expect(Math.round(turnsOf(DIGITS_RANGE.max) - turnsOf(DIGITS_RANGE.min))).toBe(8);
    expect(Math.round(turnsOf(DIGITS_RANGE.min + 1) - turnsOf(DIGITS_RANGE.min))).toBe(tenfoldTurns());
    expect(settled("price", { digits: DIGITS_RANGE.max }).value("scale", "sel")).toBe(DIGITS_RANGE.max);
    expect(settled("price", { digits: DIGITS_RANGE.min }).value("scale", "sel")).toBe(DIGITS_RANGE.min);
  });

  it("price: the scale writes each step and the total to one decimal, the total approximate, with the sum of the steps in front of it", () => {
    const step = turnsOf(DIGITS_RANGE.min + 1) - turnsOf(DIGITS_RANGE.min);
    const total = turnsOf(DIGITS_RANGE.max) - turnsOf(DIGITS_RANGE.min);
    expect(step * (DIGITS_RANGE.max - DIGITS_RANGE.min)).toBeCloseTo(total, 6);
    expect(Math.round(total)).toBe(8);
    expect(Math.round(step)).toBe(tenfoldTurns());
    const decimal = (v: number) => v.toFixed(1).replace(".", decimalOf());
    const { steps, sum } = priceWritten(DIGITS_RANGE.min, DIGITS_RANGE.max - DIGITS_RANGE.min);
    expect(steps).toEqual([decimal(step), decimal(step), decimal(step)]);
    expect(sum).toBe(`${steps.join(" + ")} ≈ ${decimal(total)}`);
    // one digit over the first is only one step, with no sum; none over the first writes nothing
    expect(priceWritten(DIGITS_RANGE.min, 1)).toEqual({ steps: [decimal(step)], sum: null });
    expect(priceWritten(DIGITS_RANGE.min, 0)).toEqual({ steps: [], sum: null });
  });

  it("meaning: the graph of the growing difference stands at the end of the run with the name of what it shows", () => {
    expect(forecastOf(8)).toBeCloseTo(22.5, 1);
    expect(forecastOf(11)).toBeCloseTo(30, 1);
    const read = settled("meaning");
    expect(read.value("growth", "term")).toBe(1);
    expect(read.value("growth", "heat")).toBe(STRONG);
    expect(read.value("growth", "t")).toBeGreaterThan(forecastShown());
  });

  it("calm: with medium heating the starts stay together and no digit is lost, on the same graph as the step digits", () => {
    expect(sharedAt(MEDIUM, 0)).toBe(8);
    expect(sharedAt(MEDIUM, 32)).toBeGreaterThanOrEqual(8);
    expect(lossTimes(MEDIUM)).toHaveLength(0);
    expect(HEATS[HEAT_START]).toBe(MEDIUM);
    expect(settled("calm").value("growth", "heat")).toBe(MEDIUM);
    // the heating the reader picks sets the space, the pot and the graph alike
    const strong = settled("calm", { heat: HEATS.indexOf(STRONG) });
    expect(strong.value("space", "heat")).toBe(STRONG);
    expect(strong.value("pot", "heat")).toBe(STRONG);
    expect(strong.value("growth", "heat")).toBe(STRONG);
  });
});
