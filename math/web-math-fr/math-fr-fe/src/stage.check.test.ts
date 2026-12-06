import { describe, expect, it } from "vitest";
import { defineScene } from "@/scenes/stage/engine";
import type { State } from "@/scenes/stage/types";
import { ruleProblems } from "@/test/pageRules";
import { tableOf, textProblems } from "@/test/pageTable";
import { distinctProblems, frameProblems, layoutProblems, replayProblems, runsOf, smoothProblems } from "@/test/stageCheck";

/**
 * the checks of a page on a trial scene of three items and three steps: green on the sound scene, and one
 * line naming the step on each copy spoilt in one way
 */
const dot = { kind: "dot", colour: "#000" } as const;
const number = { kind: "number", colour: "#000", align: "left", format: (v: number) => String(Math.round(v)) } as const;
const tag = { kind: "label", colour: "#000", align: "left", of: "p" } as const;
const loose = { kind: "label", colour: "#000", align: "left" } as const;

const sound = defineScene({
  items: { p: dot, n: number, tag },
  steps: [
    { id: "one", pose: { p: { x: 20, y: 30 }, n: { x: 5, y: 5 }, tag: { text: "start" } } },
    { id: "two", pose: { p: { x: 80, y: 50 }, n: { x: 5, y: 5 }, tag: { text: "end", alpha: 0 } }, cues: [{ at: 0.6, item: "tag", prop: "alpha", to: 1, over: 0.3 }], acts: ["slide"] },
    { id: "three", pose: { n: { x: 5, y: 5 } } },
  ],
  acts: { slide: { start: 80, pose: (v) => ({ p: { x: v, y: 50 } }) } },
  links: [{ item: "n", prop: "value", of: (r) => r.value("p", "x") }],
});

const all = (scene: typeof sound) => {
  const runs = runsOf(scene);
  return [...distinctProblems(scene), ...layoutProblems(scene, runs), ...smoothProblems(scene, runs), ...replayProblems(scene), ...frameProblems(scene, runs)];
};

describe("The page checks", () => {
  it("find nothing in the sound scene", () => {
    expect(all(sound)).toEqual([]);
  });

  it("name the step where a label covers an item", () => {
    const spoilt = defineScene({
      items: { p: dot, n: number, tag, cover: loose },
      steps: [{ id: "one", pose: { p: { x: 20, y: 30 }, cover: { x: 20, y: 30, text: "cover" } } }, { id: "two", pose: { p: { x: 80, y: 50 } } }],
    });
    const found = layoutProblems(spoilt);
    expect(found.some((line) => line.startsWith("layout one settled w390") && line.includes('label "cover" covers p'))).toBe(true);
    expect(found.every((line) => line.includes("covers p"))).toBe(true);
  });

  it("name the step where a value jumps", () => {
    const runs = runsOf(sound);
    const run = runs.find((r) => r.name === "two forward") as (typeof runs)[number];
    const was = run.frames[10];
    run.frames[10] = { ...was, cells: { ...was.cells, "p.x": { ...was.cells["p.x"], v: was.cells["p.x"].v + 30 } } } as State;
    const found = smoothProblems(sound, runs);
    expect(found.length).toBeGreaterThan(0);
    expect(found[0]).toContain("two forward");
  });

  it("name the steps that show the same picture", () => {
    const spoilt = defineScene({
      items: { p: dot },
      steps: [{ id: "one", pose: { p: { x: 20, y: 30 } } }, { id: "same", pose: { p: { x: 20, y: 30 } } }, { id: "other", pose: { p: { x: 60, y: 30 } } }],
    });
    expect(distinctProblems(spoilt)).toEqual(["steps one and same show the same picture"]);
  });

  it("name the step whose word differs from the table", () => {
    const table = { question: { en: "Q?", ru: "В?" }, leads: { en: "L.", ru: "Л." }, where: { en: "W.", ru: "Г." }, rows: [{ id: "one", en: "A car.", ru: "Машина.", act: "Нет" }] };
    const held = { job: "Q?", steps: [{ id: "one", say: "A cat." }], scene: [{ id: "one", acts: 0 }], ru: { "Q?": "В?", "L.": "Л.", "W.": "Г.", "A car.": "Машина.", "A cat.": "Машина." } };
    expect(textProblems(table, held)).toEqual(["step one: the English text differs from the table"]);
    expect(textProblems(table, { ...held, steps: [{ id: "one", say: "A car." }] })).toEqual([]);
  });

  it("name the line of a file that breaks a rule of code", () => {
    const text = ["const SPEED = 3;", "let last = 0;", "export const a = () => setTimeout(() => 42, 0);", 'export const b = "you can — see";'].join("\n");
    const found = ruleProblems("scene.ts", text, "scene");
    expect(found.filter((l) => l.includes("line 2")).length).toBeGreaterThan(0);
    expect(found.some((l) => l.includes("line 3") && l.includes("timer"))).toBe(true);
    expect(found.some((l) => l.includes("line 3") && l.includes("tuning number 42"))).toBe(true);
    expect(found.some((l) => l.includes("line 4") && l.includes("long dash"))).toBe(true);
    expect(found.some((l) => l.includes("line 4") && l.includes("addresses"))).toBe(true);
    expect(found.some((l) => l.includes("line 1"))).toBe(false);
  });

  it("read the table of a page", () => {
    const table = tableOf("speed");
    expect(table?.rows[0].id).toBe("dials");
    expect(table?.question.ru).toContain("Машина тормозит");
  });
});
