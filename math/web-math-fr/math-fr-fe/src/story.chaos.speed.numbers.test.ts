import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { tasks } from "@/explain/chaos/speed.tasks";
import glossary from "@/explain/glossary.json";
import { scene } from "@/scenes/chaos/speed";
import { CONTROLS, drawnOf, flat, shownTexts, shownWords, showsOf, stateOf, wordIds } from "@/scenes/chaos/speedShows";
import { word } from "@/scenes/chaos/speedText";
import type { State } from "@/scenes/stage/types";
import { BRAKE_START, CALC, STEP_IDS, brakeSpeed, brakeWay, meanAfter, meanBefore, sumEnd, sumStart } from "@/systems/derivative";
import type { StepId } from "@/systems/derivative";

/** every number the picture of the derivative page states, recomputed from the maths of the chapter and from the settled scene */
const MINUS = /−/g;
const THOUSANDS = /(\d) (\d{3})/g;

/** the value of a line of a calculation such as `20 × 3600 = 72 000`: both sides worked out, with × and ÷ before + and − */
function sides(line: string): [number, number] {
  const [left, right] = line.replace(MINUS, "-").replace(THOUSANDS, "$1$2").split(" = ");
  const tokens = left.split(" ");
  const parts: (number | string)[] = tokens.map((t) => (/^-?[\d.]+$/.test(t) ? Number(t) : t));
  const fold = (ops: string[]) => {
    for (let i = 1; i < parts.length; i += 2) {
      if (!ops.includes(String(parts[i]))) continue;
      const [a, op, b] = [Number(parts[i - 1]), parts[i], Number(parts[i + 1])];
      parts.splice(i - 1, 3, op === "×" ? a * b : op === "÷" ? a / b : op === "+" ? a + b : a - b);
      i -= 2;
    }
  };
  fold(["×", "÷"]);
  fold(["+", "−", "-"]);
  return [Number(parts[0]), Number(right)];
}

// the picture of a step is read by the same functions that read it for the model: `src/scenes/chaos/speedShows.ts`
const state = stateOf;
// a point is named by a text of its line that stands centred on it, within this many stage units
const CENTRED = 0.01;

/** the points the number line declares that a text of the line names: the ring at the number the rows come to, and each point that has its number over it */
const namedPoints = (s: State): number => {
  const line = drawnOf(s, false).find((e) => e.item === "numLine");
  if (!line) return 0;
  const centres = line.geometry.flatMap((g) => (g.kind === "text" && g.s.trim() ? [(g.box.x0 + g.box.x1) / 2] : []));
  return line.marks.filter((m) => "pts" in m && m.pts.length === 1 && centres.some((x) => Math.abs(x - m.pts[0][0]) < CENTRED)).length;
};

// the ids a text of the picture stands for, by the words of the tasks: the way the scene's own registry is checked against
const IDS_OF_TEXT = new Map<string, string[]>();
for (const label of tasks.labels) IDS_OF_TEXT.set(word(label.id), [...(IDS_OF_TEXT.get(word(label.id)) ?? []), label.id]);
const BRACKETED = /^\[(.+)\]$/;
const taskIdsOf = (texts: string[]): string[] => [...new Set(texts.flatMap((t) => IDS_OF_TEXT.get(t) ?? []))].sort();
const NAMED = /\(подписи ([^)]+)\)/g;
// the values of the acts that change what a step shows: the starting values and each of these, over them
const VARIED = (id: StepId): Record<string, number>[] => [{}, ...(id === "three" ? [{ car: 1 }] : []), ...(id === "sums" ? [{ halve: 1 }, { halve: 2 }] : [])];
// the ids of the words the page code asks for: the controls and the lines of the experiment, which the route draws
const ROUTE = readFileSync(path.resolve(process.cwd(), "src/routes/topics/chaos/play/speed.tsx"), "utf8");
const routeIds = [...ROUTE.matchAll(/\bword(?:With)?\("([^"]+)"/g)].map((m) => m[1]);

describe("The numbers of the derivative page", () => {
  it("has the 28 steps of the chapter, in order, in the scene and in the tasks", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...STEP_IDS]);
    expect(tasks.steps.map((t) => t.id)).toEqual([...STEP_IDS]);
    expect(tasks.steps).toHaveLength(28);
    expect(tasks.page.map((t) => t.id)).toEqual(["title", "question", "leads", "where"]);
    expect(tasks.claims.map((c) => c.id)).toEqual(["kmh72", "whyspeed", "linestraight", "half", "not15", "average", "zerozero", "persecond", "percent", "accelunit"]);
    for (const c of tasks.claims) expect(STEP_IDS, c.id).toContain(c.step);
  });

  it("recomputes every chain line of the claims", () => {
    for (const claim of tasks.claims)
      for (const line of claim.chain) {
        const [left, right] = sides(line);
        expect(left, `${claim.id}: ${line}`).toBeCloseTo(right, 9);
      }
  });

  it("recomputes every calc line of the tasks file", () => {
    for (const task of tasks.steps) {
      expect(task.chain).toEqual([...CALC[task.id as StepId]]);
      for (const line of task.chain) {
        if (line.endsWith("?")) continue;
        const [left, right] = sides(line);
        expect(left, line).toBeCloseTo(right, 9);
      }
    }
  });

  it("puts every calc line on the picture of its step, on the wide stage and on the narrow one", () => {
    for (const id of STEP_IDS) {
      for (const narrow of [false, true]) {
        // the two lines of the step three belong to the car that speeds up
        const texts = shownTexts(state(id, id === "three" ? { car: 1 } : {}, narrow), narrow);
        for (const line of CALC[id]) expect(texts, `${id} ${narrow ? "narrow" : "wide"}: ${line}`).toContain(flat(line));
      }
    }
  });

  it("reads from the scene what each step shows: the labels by id, the controls, and every calc line, and the tasks hold a label for each", () => {
    const shows = showsOf();
    expect(Object.keys(shows)).toEqual([...STEP_IDS]);
    const taskIds = tasks.labels.map((l) => l.id);
    const problems = STEP_IDS.flatMap((id) => {
      const text = shows[id].join("\n");
      const [named, controls] = [[...text.matchAll(NAMED)].flatMap((m) => m[1].split(", ")), CONTROLS[id] ?? []];
      const labels = named.filter((w) => !controls.includes(w)).sort();
      const [scened, missing] = [taskIdsOf(VARIED(id).flatMap((values) => shownWords(state(id, values)))), named.filter((w) => !taskIds.includes(w))];
      const lacking = CALC[id].filter((line) => !flat(text).includes(flat(line)));
      return [...(scened.join() === labels.join() ? [] : [`${id}: shows ${labels.join()}, scene ${scened.join()}`]), ...missing.map((w) => `${id}: no task for ${w}`), ...lacking.map((line) => `${id}: shows lack the calc line ${line}`)];
    });
    expect(problems).toEqual([]);
    const everywhere = STEP_IDS.flatMap((id) => [false, true].flatMap((narrow) => shownWords(state(id, id === "three" ? { car: 1 } : {}, narrow), narrow)));
    expect([...new Set(everywhere)].flatMap((t) => BRACKETED.exec(t)?.[1] ?? []).filter((w) => !taskIds.includes(w))).toEqual([]);
    const asked = [...new Set([...wordIds(everywhere), ...routeIds, ...Object.values(CONTROLS).flat()])];
    expect(asked.filter((w) => !taskIds.includes(w))).toEqual([]);
    expect(taskIds.filter((w) => !asked.includes(w))).toEqual([]);
  });

  it("ties each step and label to the ids of the glossary, and every tied id is a term of it", () => {
    const terms = glossary.map((g) => g.id);
    const tied = [...tasks.steps.flatMap((t) => t.glossary ?? []), ...tasks.labels.flatMap((l) => l.glossary ?? [])];
    expect(tied.length).toBeGreaterThan(0);
    expect(tied.filter((id) => !terms.includes(id))).toEqual([]);
    for (const task of tasks.steps) expect(new Set(task.glossary).size, task.id).toBe(task.glossary?.length ?? 0);
  });

  it("dials: the odometer reaches 80 while the speedometer stands at 20", () => {
    const texts = shownTexts(state("dials"));
    expect(texts).toContain(flat(String(BRAKE_START * 4)));
    expect(texts).toContain(flat(String(BRAKE_START)));
  });

  it("cover: the counter reaches 2 seconds at 40 metres", () => {
    const texts = shownTexts(state("cover"));
    expect(texts).toContain("2");
    expect(texts).toContain("40");
  });

  it("kmh: 20 metres a second is 72 kilometres an hour on both readouts", () => {
    const texts = shownTexts(state("kmh"));
    expect(texts).toEqual(expect.arrayContaining(["20", "72"]));
  });

  it("squeeze: the slider lights the first interval that comes nearer than the distance to 10", () => {
    const lit = (eps: number) => namedPoints(state("squeeze", { eps }));
    // the ring at 10 is always on the line; each row has one point with its number while some interval is nearer than the distance
    expect(lit(1)).toBe(1 + 2);
    expect(lit(0.02)).toBe(1);
    expect(brakeSpeed(2) - meanAfter(brakeWay, 2, 0.1)).toBeCloseTo(0.25, 9);
    expect(meanBefore(brakeWay, 2, 0.1) - brakeSpeed(2)).toBeCloseTo(0.25, 9);
  });

  it("three: the switch turns the acceleration from -5 to 3 and shows the two calc lines", () => {
    const braking = shownTexts(state("three", { car: 0 }));
    const speeding = shownTexts(state("three", { car: 1 }));
    expect(braking).toContain(flat("−5"));
    expect(speeding).toContain("3");
    for (const line of CALC.three) {
      expect(braking).not.toContain(flat(line));
      expect(speeding).toContain(flat(line));
    }
  });

  it("sums: each press of the button halves the pieces, and the sums go to 45 and 35, then 42.5 and 37.5", () => {
    const sums = (halve: number) => shownTexts(state("sums", { halve }));
    expect(sums(0)).toEqual(expect.arrayContaining(["50", "30"]));
    expect(sums(1)).toEqual(expect.arrayContaining(["45", "35"]));
    expect(sums(2)).toEqual(expect.arrayContaining(["42.5", "37.5"]));
    expect([1, 0.5, 0.25].map(sumStart)).toEqual([50, 45, 42.5]);
    expect([1, 0.5, 0.25].map(sumEnd)).toEqual([30, 35, 37.5]);
    expect(sums(0)).toContain("40");
  });
});
