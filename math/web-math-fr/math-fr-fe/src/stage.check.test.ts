import { describe, expect, it } from "vitest";
import { sFrame, sLine, sText } from "@/scenes/kit";
import { plate } from "@/scenes/stage/place";
import { defineScene } from "@/scenes/stage/engine";
import type { Ctx, CustomItem, State } from "@/scenes/stage/types";
import { ruleProblems } from "@/test/pageRules";
import { tableOf, textProblems } from "@/test/pageTable";
import { distinctProblems, frameProblems, layoutProblems, replayProblems, runsOf, smoothProblems, stubPen } from "@/test/stageCheck";
import { declaredProblems, edgeProblems, fillProblems, inkOverlapProblems, shiftProblems } from "@/test/stageField";

/**
 * the checks of a page on a trial scene of three items and three steps: green on the sound scene, and one
 * line naming the step on each copy spoilt in one way
 */
const dot = { kind: "dot", colour: "#000" } as const;
const number = { kind: "number", colour: "#000", align: "left", format: (v: number) => String(Math.round(v)) } as const;
const tag = { kind: "label", colour: "#000", align: "left", of: "p" } as const;
const loose = { kind: "label", colour: "#000", align: "left" } as const;
const right = { kind: "label", colour: "#000", align: "right" } as const;

type Ends = "x0" | "y0" | "x1" | "y1";
const ENDS: readonly Ends[] = ["x0", "y0", "x1", "y1"];
/** a box that draws its outline and declares it */
const panel: CustomItem<Ends> = {
  kind: "custom",
  props: ENDS,
  draw: ({ pen, st }: Ctx, p: Record<Ends, number>) => sFrame(pen, st, p.x0, p.y0, p.x1, p.y1, "#000"),
  marks: (_ctx: Ctx, p: Record<Ends, number>) => [{ box: { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 } }],
};
/** an item that draws a text and an outline and declares neither */
const note: CustomItem<Ends> = {
  kind: "custom",
  props: ENDS,
  draw: ({ pen, st }: Ctx, p: Record<Ends, number>) => {
    sFrame(pen, st, p.x0, p.y0, p.x1, p.y1, "#000");
    sText(pen, st, "hello", p.x0, p.y0, "#000");
  },
};

/** an item that sets two texts on each other, a text on its own line, and a text on a plate of the ground over a line, which is allowed */
const crowd: CustomItem<Ends> = {
  kind: "custom",
  props: ENDS,
  draw: ({ pen, st }: Ctx, p: Record<Ends, number>) => {
    sText(pen, st, "eight", p.x0, p.y0, "#000", "left");
    sText(pen, st, "times", p.x0 + 2, p.y0, "#000", "left");
    sText(pen, st, "struck", p.x0, p.y1, "#000", "left");
    sFrame(pen, st, p.x0 - 1, p.y1, p.x0 + 30, p.y1, "#000");
    sLine(pen, st, [[p.x0, p.y1 + 20], [p.x0 + 30, p.y1 + 20]], "#000", 1);
    plate(pen, st, "plated", p.x0, p.y1 + 20, "left");
  },
  marks: () => [],
};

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

  it("allow an item to come and go inside one step by cues", () => {
    const comes = defineScene({
      items: { p: dot, g: dot },
      steps: [
        { id: "one", pose: { p: { x: 20, y: 30 } } },
        { id: "two", pose: { p: { x: 20, y: 30 }, g: { x: 60, y: 30, alpha: 0 } }, cues: [{ at: 1, item: "g", prop: "alpha", to: 1 }, { at: 3, item: "g", prop: "alpha", to: 0 }] },
      ],
    });
    expect(replayProblems(comes)).toEqual([]);
    expect(smoothProblems(comes)).toEqual([]);
  });

  it("measure text by the real widths of the site's font", () => {
    const pen = stubPen(400, 400);
    pen.ctx.font = "100px ui-monospace, monospace";
    expect(pen.ctx.measureText("abcd").width).toBeCloseTo(4 * 60.205, 1);
    pen.ctx.font = "50px ui-monospace, monospace";
    expect(pen.ctx.measureText("abcd").width).toBeCloseTo(2 * 60.205, 1);
  });

  it("name the step where an item is cut off, where the field is not full, and where an item moves aside for nothing", () => {
    const spoilt = defineScene({
      items: { panel, other: panel },
      steps: [
        { id: "full", pose: { panel: { x0: 2, y0: 2, x1: 98, y1: 10 }, other: { x0: 2, y0: 65, x1: 98, y1: 73 } } },
        { id: "cut", pose: { panel: { x0: 5, y0: 5, x1: 120, y1: 70 } } },
        { id: "small", pose: { panel: { x0: 40, y0: 30, x1: 60, y1: 45 } } },
      ],
    });
    expect(edgeProblems(spoilt, runsOf(spoilt)).some((l) => l.startsWith("edge cut settled w1200") && l.includes("panel is cut off at the right edge"))).toBe(true);
    expect(edgeProblems(spoilt, runsOf(spoilt)).some((l) => l.includes("full settled"))).toBe(false);
    const fill = fillProblems(spoilt);
    expect(fill.some((l) => l.startsWith("fill small settled w1200"))).toBe(true);
    expect(fill.some((l) => l.includes("full settled w1200"))).toBe(false);
    expect(fill.some((l) => l.includes("no narrow stage"))).toBe(true);
  });

  it("measure the canvas the page really gives, so a label that fits a larger canvas is seen cut off", () => {
    const phone = defineScene({
      items: { tag: right },
      narrow: { w: 100, h: 100 },
      steps: [{ id: "one", pose: { tag: { x: 20, y: 50, text: "Distance, m" } } }],
    });
    const edge = edgeProblems(phone, runsOf(phone));
    expect(edge.some((l) => l.startsWith("edge one settled w390") && l.includes('label "Distance, m" is cut off at the left edge'))).toBe(true);
    expect(edge.some((l) => l.includes("w1200"))).toBe(false);
    expect(layoutProblems(phone).some((l) => l.startsWith("layout one settled w390") && l.includes('label "Distance, m" leaves the stage'))).toBe(true);
  });

  it("count the fill against the whole canvas, which a wide screen shows wider than the stage", () => {
    const stage = defineScene({
      items: { panel, other: panel },
      steps: [
        { id: "stage", pose: { panel: { x0: 5, y0: 1, x1: 95, y1: 10 }, other: { x0: 5, y0: 65, x1: 95, y1: 74 } } },
        { id: "canvas", pose: { panel: { x0: 1, y0: 1, x1: 99, y1: 10 }, other: { x0: 1, y0: 65, x1: 99, y1: 74 } } },
      ],
    });
    const fill = fillProblems(stage);
    expect(fill.some((l) => l.startsWith("fill stage settled w1200") && l.includes("of the width"))).toBe(true);
    expect(fill.some((l) => l.includes("canvas settled w1200"))).toBe(false);
  });

  it("leave out of the fill what shows nothing: an enclosing frame, a faint item, a blank text, a box of the ground", () => {
    const foot = { x0: 1, y0: 1, x1: 99, y1: 10 };
    const head = { x0: 1, y0: 65, x1: 99, y1: 74 };
    const empty = defineScene({
      items: { panel, ghost: panel, p: dot, word: loose },
      steps: [
        { id: "enclosed", pose: { panel: { x0: 1, y0: 1, x1: 99, y1: 74 }, p: { x: 50, y: 37 } } },
        { id: "faint", pose: { panel: foot, ghost: { ...head, alpha: 0.05 } } },
        { id: "blank", pose: { panel: foot, word: { x: 1, y: 70, text: "   " } } },
        { id: "seen", pose: { panel: foot, ghost: { ...head, alpha: 0.5 } } },
      ],
    });
    const fill = fillProblems(empty).filter((l) => l.includes("w1200"));
    for (const id of ["enclosed", "faint", "blank"]) expect(fill.some((l) => l.startsWith(`fill ${id} settled`)), id).toBe(true);
    expect(fill.some((l) => l.startsWith("fill seen settled"))).toBe(false);
  });

  it("name the step where an item moves aside and nothing takes its place", () => {
    const aside = defineScene({
      items: { panel, other: panel },
      steps: [
        { id: "left", pose: { panel: { x0: 5, y0: 5, x1: 45, y1: 70 } } },
        { id: "gone", pose: { panel: { x0: 5, y0: 5, x1: 45, y1: 70 }, other: { x0: 55, y0: 5, x1: 95, y1: 70 } } },
        { id: "moved", pose: { panel: { x0: 5, y0: 5, x1: 45, y1: 70 }, other: { x0: 55, y0: 5, x1: 95, y1: 70 } } },
      ],
    });
    expect(shiftProblems(aside)).toEqual([]);
    const taken = defineScene({
      items: { panel, other: panel },
      steps: [
        { id: "centre", pose: { panel: { x0: 20, y0: 5, x1: 80, y1: 70 } } },
        { id: "aside", pose: { panel: { x0: 2, y0: 5, x1: 40, y1: 70 }, other: { x0: 55, y0: 5, x1: 98, y1: 70 } } },
        { id: "alone", pose: { panel: { x0: 2, y0: 5, x1: 40, y1: 70 } } },
      ],
    });
    const found = shiftProblems(taken);
    expect(found.some((l) => l.includes("aside to alone") || l.includes("alone to aside"))).toBe(false);
    expect(found.some((l) => l.includes("centre to aside"))).toBe(false);
    const empty = defineScene({
      items: { panel },
      steps: [{ id: "centre", pose: { panel: { x0: 30, y0: 5, x1: 70, y1: 70 } } }, { id: "aside", pose: { panel: { x0: 2, y0: 5, x1: 42, y1: 70 } } }],
    });
    expect(shiftProblems(empty).some((l) => l.includes("centre to aside w1200") && l.includes("panel moves aside"))).toBe(true);
  });

  it("name the item that draws text and lines it does not declare", () => {
    const bare = defineScene({
      items: { note, panel },
      steps: [{ id: "one", pose: { note: { x0: 10, y0: 10, x1: 20, y1: 20 }, panel: { x0: 5, y0: 5, x1: 95, y1: 70 } } }],
    });
    const found = declaredProblems(bare);
    expect(found.some((l) => l.includes("one settled w1200") && l.includes('note draws the text "hello"'))).toBe(true);
    expect(found.some((l) => l.includes("note draws a line or a shape"))).toBe(true);
    expect(found.some((l) => l.includes("panel"))).toBe(false);
  });

  it("name the texts of one item that lie on each other or on its own line, and leave a plated text alone", () => {
    const set = defineScene({
      items: { crowd },
      steps: [{ id: "one", pose: { crowd: { x0: 10, y0: 10, x1: 20, y1: 30 } } }],
    });
    const found = inkOverlapProblems(set).filter((l) => l.includes("w1200"));
    expect(found.some((l) => l.includes('the text "eight" of crowd covers the text "times" of crowd'))).toBe(true);
    expect(found.some((l) => l.includes('the text "struck" of crowd lies on a line'))).toBe(true);
    expect(found.some((l) => l.includes('"plated"'))).toBe(false);
  });

  it("read the table of a page", () => {
    const table = tableOf("speed");
    expect(table?.rows[0].id).toBe("dials");
    expect(table?.question.ru).toContain("Машина тормозит");
  });
});
