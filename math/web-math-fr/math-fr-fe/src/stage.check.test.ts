import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { StoryOf } from "@/components/StoryOf";
import { PLAIN_FONT, sFrame, sLine, sText } from "@/scenes/kit";
import { connect } from "@/scenes/stage/connect";
import type { Data, Values } from "@/scenes/stage/connect";
import { narrowOn } from "@/scenes/stage/draw";
import { plate, segmentBoxes } from "@/scenes/stage/place";
import { defineScene, settle } from "@/scenes/stage/engine";
import { CAMERA_WIDE, fieldSizes } from "@/scenes/stage/field";
import type { Ctx, CustomItem, State, StepLayout } from "@/scenes/stage/types";
import table from "@/test/glyphWidths.json";
import { PLAIN_WIDTH } from "@/test/glyphs";
import { literalProblems, ruleProblems } from "@/test/pageRules";
import { tableOf, textProblems } from "@/test/pageTable";
import { SIZES, distinctProblems, filterOf, frameProblems, layoutProblems, replayProblems, runsOf, sizesOf, smoothProblems, stubPen } from "@/test/stageCheck";
import { declaredProblems, edgeProblems, extentsOf, fillProblems, inkOverlapProblems, shiftProblems } from "@/test/stageField";
import { centreProblems, fieldProblems, fitProblems, groupProblems, heroProblems, pictureProblems, seenProblems, tiedProblems, typeProblems, voidProblems, widthProblems } from "@/test/stageLook";
import { SOFT, isSoft, kindOf, shownOf, sorted } from "../scripts/story-lines.ts";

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
    const played = run.play;
    // the frame 10 is shifted by 30 on its way to the check, and the frame after it sees the shifted one as its previous
    run.play = (visit) => {
      let moved: State | null = null;
      played((state, k, prev) => {
        if (k === 10) moved = { ...state, cells: { ...state.cells, "p.x": { ...state.cells["p.x"], v: state.cells["p.x"].v + 30 } } } as State;
        visit(k === 10 ? (moved as State) : state, k, k === 11 ? moved : prev);
      });
    };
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

  it("name the file and the text of a reader-facing text written as a literal in a page that has approved texts", () => {
    const route = [
      "const adapter = connect(scene, { rules: () => 'Speed is distance over time' });",
      "const a = <Slider label=\"Start amount\" min={0} />;",
      "const b = <Button>Next quarter</Button>;",
      "const c = L(\"Answer: {{a}}\", { a: 1 });",
      "const d = { say: L(\"A cat sits.\"), id: \"dose\", tex: \"x' = -k x\", text: \"x\", set: `[${id}]` };",
    ].join("\n");
    const found = literalProblems("src/routes/page.tsx", route);
    for (const [line, words] of [[1, "Speed is distance over time"], [2, "Start amount"], [3, "Next quarter"], [4, "Answer: {{a}}"], [5, "A cat sits."]] as const) {
      expect(found.some((l) => l.startsWith(`src/routes/page.tsx line ${line}:`) && l.includes(`"${words}"`)), words).toBe(true);
    }
    expect(found).toHaveLength(5);
    expect(literalProblems("src/scenes/page.ts", "export const ids = { a: { x: 1 }, text: x, other: 'dose' };")).toEqual([]);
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

  it("measure text by the real widths of the site's font, and of the older font for a scene without a camera", () => {
    const widthIn = (ch: string) => Number(Object.entries(table.groups).find(([, chars]) => chars.includes(ch))?.[0] ?? table.fallback);
    const sum = "abcd.".split("").reduce((total, ch) => total + widthIn(ch), 0);
    expect(new Set("abcd.".split("").map(widthIn)).size).toBeGreaterThan(1);
    const pen = stubPen(400, 400);
    pen.ctx.font = `100px ${table.font}`;
    expect(pen.ctx.measureText("abcd.").width).toBeCloseTo(sum, 1);
    pen.ctx.font = `50px ${table.font}`;
    expect(pen.ctx.measureText("abcd.").width).toBeCloseTo(sum / 2, 1);
    pen.ctx.font = `100px ${PLAIN_FONT}`;
    expect(pen.ctx.measureText("abcd.").width).toBeCloseTo(5 * PLAIN_WIDTH, 1);
    expect(pen.ctx.measureText("abcd.").width).not.toBeCloseTo(sum, 1);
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
    const table = tableOf("chaos/field");
    expect(table?.rows[0].id).toBe("dose");
    expect(table?.question.ru).toContain("В крови 10 единиц");
  });
});

type Spot = "x" | "y";
type Pair = "x0" | "y0" | "x1" | "y1";
/** two axes and a diagonal over a box, declared by that box */
const axes: CustomItem<Pair> = {
  kind: "custom",
  props: ENDS,
  draw: ({ pen, st }: Ctx, p: Record<Pair, number>) => {
    sLine(pen, st, [[p.x0, p.y1], [p.x0, p.y0], [p.x1, p.y0]], "#000", 1);
    sLine(pen, st, [[p.x0, p.y0], [p.x1, p.y1]], "#000", 1);
  },
  marks: (_ctx: Ctx, p: Record<Pair, number>) => [{ box: { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 } }],
};
/** a word of a size in stage units, declared by a box this wide */
const word = (size: number, wide: number): CustomItem<Spot> => ({
  kind: "custom",
  props: ["x", "y"],
  draw: ({ pen, st }: Ctx, p: Record<Spot, number>) => sText(pen, st, "title", p.x, p.y, "#000", "left", size),
  marks: (_ctx: Ctx, p: Record<Spot, number>) => [{ box: { x0: p.x, y0: p.y - 4, x1: p.x + wide, y1: p.y + 4 } }],
});
/** a curve of twenty-one vertices, declared by the boxes of its segments or by one box */
const curve = (parts: boolean): CustomItem<Spot> => {
  const pts = Array.from({ length: 21 }, (_, k): [number, number] => [10 + 2.5 * k, 10 + 2 * k]);
  return {
    kind: "custom",
    props: ["x", "y"],
    draw: ({ pen, st }: Ctx) => sLine(pen, st, pts, "#000", 1),
    marks: () => (parts ? segmentBoxes(pts, 0.5) : [{ box: { x0: 10, y0: 10, x1: 60, y1: 50 } }]),
  };
};
const BIG = { x0: 20, y0: 3, x1: 80, y1: 72 };
const BIG_NARROW = { x0: 4, y0: 4, x1: 96, y1: 96 };

const laid = (main: Record<Pair, number>, size = 6, wide = 30, camera = false) =>
  defineScene({
    items: { main: axes, title: word(size, wide) },
    steps: [{ id: "one", layout: "solo", hero: "main", pose: { main, title: { x: 30, y: 40 } }, narrow: { main: BIG_NARROW, title: { x: 30, y: 50 } } }],
    narrow: { w: 100, h: 100 },
    ...(camera ? { camera } : {}),
  });

/** an item that sets its own font on the canvas, 10 pixels, under the least of a stage with a camera */
const small: CustomItem<Spot> = {
  kind: "custom",
  props: ["x", "y"],
  draw: ({ pen }: Ctx, p: Record<Spot, number>) => {
    pen.ctx.font = `10px ${PLAIN_FONT}`;
    pen.ctx.fillText("tiny", p.x, p.y);
  },
  marks: (_ctx: Ctx, p: Record<Spot, number>) => [{ box: { x0: p.x, y0: p.y, x1: p.x + 10, y1: p.y + 4 } }],
};
const tiny = (camera: boolean) =>
  defineScene({
    items: { small },
    steps: [{ id: "one", pose: { small: { x: 20, y: 20 } } }],
    narrow: { w: 100, h: 100 },
    ...(camera ? { camera } : {}),
  });

type Trial = { scale?: number; hero?: "f" | "p" | ""; heroes?: ("f" | "p")[]; layout?: StepLayout | ""; tied?: boolean; side?: number };
const FORMULA_ITEMS = {
  f: { kind: "formula", colour: "#000" },
  p: { kind: "frame", colour: "#000", weight: 1 },
  t: { kind: "tie", from: "f", to: "p", colour: "#000", weight: 1 },
} as const;
/** a formula over the frame it writes, tied to it: on a wide and on a narrow stage; each option spoils one thing */
const formulaed = (o: Trial = {}) => {
  const [scale, side] = [o.scale ?? 1.2, o.side ?? 0];
  const hero = o.hero ?? "f";
  const layout = o.layout ?? "source";
  const tie = o.tied === false ? {} : { t: { dy0: -12, dx1: -35 } };
  const tieNarrow = o.tied === false ? {} : { t: { dy0: -20, dx1: -40 } };
  return defineScene({
    items: FORMULA_ITEMS,
    camera: true,
    narrow: { w: 100, h: 100 },
    steps: [
      {
        id: "one",
        ...(layout ? { layout } : {}),
        ...(o.heroes ? { hero: o.heroes } : hero ? { hero } : {}),
        pose: { f: { x: 50, y: 56, w: 70, h: 24, scale, side, text: "x" }, p: { x0: 15, y0: 24, x1: 85, y1: 38 }, ...tie },
        narrow: { f: { x: 50, y: 70, w: 80, h: 40 }, p: { x0: 10, y0: 18, x1: 90, y1: 40 }, ...tieNarrow },
      },
    ],
  });
};

const looks = {
  type: typeProblems,
  fit: fitProblems,
  centre: centreProblems,
  hero: heroProblems,
  void: voidProblems,
  group: groupProblems,
  tied: tiedProblems,
  seen: seenProblems,
  width: widthProblems,
};
const starts = (found: string[], name: string) => found.some((line) => line.startsWith(`${name} one settled`));

describe("The checks of the visual language", () => {
  it("find nothing in a sound laid-out scene", () => {
    const scene = laid(BIG);
    for (const [name, check] of Object.entries(looks)) expect([name, check(scene)]).toEqual([name, []]);
  });

  it("name the step whose text is too small: under 14 pixels with a camera, under 9 and 11 without one", () => {
    expect(typeProblems(laid(BIG, 1))).toEqual([]);
    expect(starts(typeProblems(formulaed({ scale: 0.3 })), "type")).toBe(true);
    const plain = typeProblems(tiny(false));
    expect(plain.some((line) => line.startsWith("type one settled w390") && line.includes("is 10 pixels, the least is 11"))).toBe(true);
    expect(plain.some((line) => line.includes("w1200"))).toBe(false);
    const camera = typeProblems(tiny(true));
    expect(camera.some((line) => line.startsWith("type one settled w390") && line.includes("is 10 pixels, the least is 13"))).toBe(true);
    expect(camera.some((line) => line.startsWith("type one settled w1200") && line.includes("is 10 pixels, the least is 13"))).toBe(true);
    expect(typeProblems(laid(BIG, 1))).toEqual([]);
    expect(typeProblems(laid(BIG, 1, 30, true))).toEqual([]);
  });

  it("name the step whose picture is not fitted or leaves the field", () => {
    expect(starts(fitProblems(laid({ x0: 20, y0: 20, x1: 80, y1: 55 })), "fit")).toBe(true);
    expect(fitProblems(laid({ x0: -20, y0: 4, x1: 80, y1: 71 })).some((line) => line.includes("leaves the field"))).toBe(true);
  });

  it("name the step whose picture stands off the centre", () => {
    expect(starts(centreProblems(laid({ x0: 0, y0: 4, x1: 50, y1: 71 })), "centre")).toBe(true);
  });

  it("name the step whose main item is small", () => {
    expect(starts(heroProblems(laid({ x0: 30, y0: 20, x1: 60, y1: 40 })), "hero")).toBe(true);
  });

  it("name the step that has an empty rectangle inside the picture", () => {
    const apart = defineScene({
      items: { a: axes, b: axes },
      steps: [{ id: "one", pose: { a: { x0: 0, y0: 0, x1: 10, y1: 10 }, b: { x0: 90, y0: 65, x1: 100, y1: 75 } } }],
    });
    expect(starts(voidProblems(apart), "void")).toBe(true);
  });

  it("name the step whose group falls apart", () => {
    const grouped = (second: number) =>
      defineScene({
        items: { a: word(4, 20), b: word(4, 20), g: { kind: "group", members: ["a", "b"] } },
        steps: [{ id: "one", pose: { a: { x: 10, y: 10 }, b: { x: 10, y: second }, g: {} } }],
      });
    expect(groupProblems(grouped(15))).toEqual([]);
    expect(starts(groupProblems(grouped(40)), "group")).toBe(true);
  });

  it("name the step whose item declares too little", () => {
    const drawn = (item: CustomItem<Spot>) => defineScene({ items: { c: item }, steps: [{ id: "one", pose: { c: { x: 0, y: 0 } } }] });
    expect(seenProblems(drawn(curve(true)))).toEqual([]);
    expect(starts(seenProblems(drawn(curve(false))), "seen")).toBe(true);
    expect(starts(seenProblems(drawn({ ...curve(true), marks: () => [] })), "seen")).toBe(true);
  });

  it("name the step whose text is wider than its box", () => {
    expect(starts(widthProblems(laid(BIG, 6, 5)), "width")).toBe(true);
  });

  it("find nothing in a sound scene of a formula tied to the frame it writes", () => {
    const scene = formulaed();
    for (const [name, check] of Object.entries(looks)) expect([name, check(scene)]).toEqual([name, []]);
  });

  it("name the step whose formula is too small", () => {
    const found = typeProblems(formulaed({ scale: 0.3 }));
    expect(found.some((line) => line.startsWith("type one settled w1200") && line.includes("the formula f"))).toBe(true);
    expect(found.some((line) => line.startsWith("type one settled w390") && line.includes("the largest formula f"))).toBe(true);
    expect(typeProblems(formulaed({ scale: 1 }))).toEqual([]);
  });

  it("name the step whose formula of a source layout is tied to nothing, or that names no layout", () => {
    const loose = tiedProblems(formulaed({ tied: false }));
    expect(loose.some((line) => line.startsWith("tied one settled w1200") && line.includes("the formula f has no tie"))).toBe(true);
    expect(tiedProblems(formulaed({ tied: false, layout: "solo" }))).toEqual([]);
    expect(starts(tiedProblems(formulaed({ layout: "" })), "tied")).toBe(true);
  });

  it("name the step with no hero, a small hero or a secondary hero", () => {
    expect(heroProblems(formulaed({ hero: "" })).some((line) => line.startsWith("hero one settled") && line.includes("names no hero"))).toBe(true);
    expect(heroProblems(formulaed({ hero: "p" })).some((line) => line.startsWith("hero one settled") && line.includes("the hero p fills"))).toBe(true);
    expect(heroProblems(formulaed({ side: 1 })).some((line) => line.startsWith("hero one settled") && line.includes("secondary"))).toBe(true);
    expect(heroProblems(formulaed({ side: 0.5 }))).toEqual([]);
  });
});

/** two texts in one row, each in a box of its own: the second box is as wide as asked, or the item declares the first box only */
const twin = (second: number | null): CustomItem<Spot> => ({
  kind: "custom",
  props: ["x", "y"],
  draw: ({ pen, st }: Ctx, p: Record<Spot, number>) => {
    sText(pen, st, "title", p.x, p.y, "#000", "left", 6);
    sText(pen, st, "title", p.x + 40, p.y, "#000", "left", 6);
  },
  marks: (_ctx: Ctx, p: Record<Spot, number>) => [
    { box: { x0: p.x, y0: p.y - 4, x1: p.x + 30, y1: p.y + 4 } },
    ...(second === null ? [] : [{ box: { x0: p.x + 40, y0: p.y - 4, x1: p.x + 40 + second, y1: p.y + 4 } }]),
  ],
});
const twinned = (second: number | null) => defineScene({ items: { twin: twin(second) }, steps: [{ id: "one", pose: { twin: { x: 10, y: 40 } } }] });

/** two panels, one over the other, as wide as the stage lets the field be filled and no wider: 84 of 100 units across */
const spread = (camera: boolean) =>
  defineScene({
    items: { foot: panel, head: panel },
    narrow: { w: 100, h: 100 },
    ...(camera ? { camera, wide: CAMERA_WIDE } : {}),
    steps: [
      {
        id: "one",
        layout: "pair",
        hero: ["foot", "head"],
        pose: { foot: { x0: 8, y0: 3, x1: 92, y1: 9 }, head: { x0: 8, y0: 37, x1: 92, y1: 43 } },
        narrow: { foot: { x0: 1, y0: 1, x1: 99, y1: 10 }, head: { x0: 1, y0: 90, x1: 99, y1: 99 } },
      },
    ],
  });

/** a panel that reaches this high on the narrow stage, 100 units tall, and 60 on the wide */
const reach = (top: number) =>
  defineScene({
    camera: true,
    items: { panel },
    narrow: { w: 100, h: 100 },
    steps: [{ id: "one", pose: { panel: { x0: 10, y0: 5, x1: 90, y1: 60 } }, narrow: { panel: { x0: 10, y0: 5, x1: 90, y1: top } } }],
  });

/** an item that draws a number of its own, which neither a label nor a number item carries */
const dial = (shown: string): CustomItem<Spot> => ({
  kind: "custom",
  props: ["x", "y"],
  draw: ({ pen, st }: Ctx, p: Record<Spot, number>) => sText(pen, st, shown, p.x, p.y, "#000", "left"),
  marks: (_ctx: Ctx, p: Record<Spot, number>) => [{ box: { x0: p.x, y0: p.y - 4, x1: p.x + 12, y1: p.y + 4 } }],
});
const dialled = (shown: string) => defineScene({ camera: true, items: { dial: dial(shown) }, steps: [{ id: "one", pose: { dial: { x: 20, y: 30 } } }] });
const drawnTexts = (scene: ReturnType<typeof dialled>) => extentsOf(scene, settle(scene, { step: 0, values: {}, t: 0 }), 375, 281.25).items.flatMap((e) => e.geometry.flatMap((g) => (g.kind === "text" ? [g.s] : [])));

const pictureClasses = (camera: boolean) => {
  const scene = defineScene({ items: { p: dot }, ...(camera ? { camera } : {}), steps: [{ id: "one", pose: { p: { x: 20, y: 30 } } }] });
  const page = createElement(StoryOf<Record<string, number>, Record<string, number | string>, never, never, Values, Data>, { steps: [{ id: "one", say: "One dot.", fade: {}, set: { step: 0 }, top: null, act: null }], scene: connect(scene), act: () => null });
  const { container, unmount } = render(page);
  const classes = (container.querySelector('[data-slot="story-picture"]') as HTMLElement).className;
  unmount();
  return classes;
};

describe("The cures of the field of the whole width", () => {
  it("check a scene with a camera on the canvas of the whole card width, 786 by 360 at window 1200 and the whole page column, 324 by 324, at 390, and the others on the old canvases", () => {
    const sizes = sizesOf(spread(true)).map(({ win, w, h }) => [win, w, h]);
    expect(sizes).toEqual([[390, 324, 324], [1200, 786, 360]]);
    expect(sizes).toEqual(fieldSizes().map(({ win, w, h }) => [win, w, h]));
    expect(sizes[1][1] / sizes[1][2]).toBeCloseTo(131 / 60, 9);
    expect(sizesOf(spread(false))).toEqual(SIZES);
    // the field fills its width where the old canvas, 774 by 448, is wider than the scene's own stage: the same scene is green on the one and red on the other
    expect(fillProblems(spread(true)).filter((l) => l.includes("w1200"))).toEqual([]);
    expect(fillProblems(spread(false)).some((l) => l.startsWith("fill one settled w1200") && l.includes("of the width"))).toBe(true);
  });

  it("lay a scene with a camera out on the narrow stage by the shape of its canvas, the others by its width", () => {
    const camera = spread(true);
    const plain = spread(false);
    expect([narrowOn(camera, 272, 272), narrowOn(camera, 786, 360), narrowOn(camera, 700, 700)]).toEqual([true, false, true]);
    expect([narrowOn(plain, 272, 272), narrowOn(plain, 375, 281.25), narrowOn(plain, 774, 448)]).toEqual([true, true, false]);
  });

  it("name a scene with a camera that declares another wide stage, and leave the others alone", () => {
    const stage = (camera: boolean, wide?: { w: number; h: number }) =>
      defineScene({ items: { p: dot }, ...(camera ? { camera } : {}), ...(wide ? { wide } : {}), steps: [{ id: "one", pose: { p: { x: 20, y: 30 } } }] });
    expect(fieldProblems(stage(true))).toEqual([]);
    expect(fieldProblems(stage(true, CAMERA_WIDE))).toEqual([]);
    expect(fieldProblems(stage(false, { w: 130, h: 75 }))).toEqual([]);
    const found = fieldProblems(stage(true, { w: 130, h: 75 }));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("the wide stage is 130 by 75");
    expect(fieldProblems(stage(true, { w: 100, h: 75 }))).toHaveLength(1);
  });

  it("give every scene with a camera the field of the picture of the other pages over the whole width, whatever the route passes, and a scene without one only what the route asks", () => {
    expect(connect(spread(true)).camera).toBe(true);
    expect(connect(spread(false)).camera).toBe(false);
    expect(pictureClasses(true)).toContain("min-[900px]:aspect-[131/60]");
    expect(pictureClasses(true)).toContain("max-[899px]:aspect-square");
    expect(pictureClasses(false)).not.toContain("min-[900px]:aspect-[131/60]");
  });

  it("hold the classes of the story to the numbers of the field, with no column, and name the one that is changed", () => {
    const source = readFileSync(path.resolve(process.cwd(), "src/components/Story.tsx"), "utf8");
    expect(pictureProblems(source)).toEqual([]);
    const spoilt = pictureProblems(source.replace("min-[900px]:aspect-[131/60]", "min-[900px]:aspect-[16/9]"));
    expect(spoilt).toHaveLength(1);
    expect(spoilt[0]).toContain("min-[900px]:aspect-[131/60]");
    const columned = pictureProblems(source.replace('data-slot="story"', 'data-slot="story" className="min-[900px]:grid min-[900px]:grid-cols-2 min-[900px]:gap-x-6"'));
    expect(columned).toHaveLength(1);
    expect(columned[0]).toContain("the story has columns");
  });

  it("measure the narrow edge on the narrow stage: an item at 95 of 100 is inside it, one at 110 is cut off, and the wide canvas is not asked", () => {
    expect(edgeProblems(reach(95), runsOf(reach(95)))).toEqual([]);
    const cut = edgeProblems(reach(110), runsOf(reach(110)));
    expect(cut.some((l) => l.startsWith("edge one settled w390") && l.includes("panel is cut off at the top edge"))).toBe(true);
    expect(cut.some((l) => l.includes("w1200"))).toBe(false);
  });

  it("find the text an item draws by itself, and not one it does not draw", () => {
    expect(drawnTexts(dialled("80"))).toContain("80");
    expect(drawnTexts(dialled("81"))).not.toContain("80");
  });
});

// the script is run as the package runs it; its output is the answer
const SCRIPT_MS = 240000;
const script = (args: string[]) =>
  new Promise<string>((done) => {
    execFile("node", ["--experimental-strip-types", "scripts/story-check.ts", ...args], { maxBuffer: 1 << 24 }, (_error, out) => done(out));
  });

const viewed = (jump: boolean) => defineScene({ camera: true, items: { p: dot }, steps: [{ id: "one", pose: { p: { x: 20, y: 30 } } }, { id: "two", pose: { p: { x: jump ? 90 : 40, y: 50 } } }] });

describe("The cures of the checks", () => {
  it("take the hero as a list of items: the box around them all, the first of them not shown alone", () => {
    expect(heroProblems(formulaed({ heroes: ["f", "p"] }))).toEqual([]);
    expect(heroProblems(formulaed({ heroes: ["f"] }))).toEqual([]);
    expect(heroProblems(formulaed({ heroes: ["f", "p"], side: 1 }))).toEqual([]);
    expect(heroProblems(formulaed({ heroes: ["f"], side: 1 })).some((line) => line.includes("the hero f is a secondary item"))).toBe(true);
    const small = heroProblems(formulaed({ heroes: ["p"] }));
    expect(small.some((line) => line.startsWith("hero one settled") && line.includes("the hero p fills"))).toBe(true);
    expect(heroProblems(formulaed({ heroes: [] })).some((line) => line.includes("names no hero"))).toBe(true);
  });

  it("do not take the hero list for a group", () => {
    expect(groupProblems(formulaed({ heroes: ["f", "p"] }))).toEqual([]);
    const far = defineScene({
      items: { a: word(4, 20), b: word(4, 20) },
      steps: [{ id: "one", hero: ["a", "b"], pose: { a: { x: 10, y: 10 }, b: { x: 10, y: 60 } } }],
    });
    expect(groupProblems(far)).toEqual([]);
  });

  it("hold a text to the declared box that holds it, not to the first box on its left", () => {
    expect(widthProblems(twinned(30))).toEqual([]);
    const narrow = widthProblems(twinned(5));
    expect(narrow.some((line) => line.startsWith("width one settled") && line.includes("wider than its declared box"))).toBe(true);
    const bare = widthProblems(twinned(null));
    expect(bare.some((line) => line.startsWith("width one settled") && line.includes("stands in no box the item declares"))).toBe(true);
  });

  it("play a scene with a camera without a crash: smooth and replay find nothing in a sound one, and still find a jump", () => {
    expect(smoothProblems(viewed(false))).toEqual([]);
    expect(replayProblems(viewed(false))).toEqual([]);
    const spoilt = viewed(true);
    const runs = runsOf(spoilt);
    const run = runs.find((r) => r.name === "two forward") as (typeof runs)[number];
    const played = run.play;
    run.play = (visit) => {
      let moved: State | null = null;
      played((state, k, prev) => {
        if (k === 10) moved = { ...state, cells: { ...state.cells, "p.x": { ...state.cells["p.x"], v: state.cells["p.x"].v + 30 } } } as State;
        visit(k === 10 ? (moved as State) : state, k, k === 11 ? moved : prev);
      });
    };
    const found = smoothProblems(spoilt, runs);
    expect(found.length).toBeGreaterThan(0);
    expect(found[0]).toContain("two forward");
  });

  it("limit a run to the named steps: those are picked, and only the lines that name them are kept", () => {
    const all = filterOf("");
    expect([all.limited, all.picked("one"), all.keeps("layout two settled w390: x", ["one", "two"])]).toEqual([false, true, true]);
    const some = filterOf(" one, three ");
    expect([some.limited, some.names]).toEqual([true, ["one", "three"]]);
    expect([some.picked("one"), some.picked("two"), some.picked("three")]).toEqual([true, false, true]);
    const steps = ["one", "two", "three"];
    expect(some.keeps("layout one settled w390: a label covers p", steps)).toBe(true);
    expect(some.keeps("layout two settled w390: a label covers p", steps)).toBe(false);
    expect(some.keeps("steps one and two show the same picture", steps)).toBe(true);
    expect(some.keeps("texts: the question differs", steps)).toBe(true);
  });

  it("tell the seven numeric checks and `tied` of a camera scene as WARN lines and keep layout, edge and type red; an old page keeps them all red", () => {
    expect(SOFT).toEqual(["fit", "centre", "hero", "void", "group", "fill", "shift", "tied"]);
    for (const label of ["fit", "centre", "hero", "void", "group", "fill", "shift", "tied"]) {
      expect([isSoft(label, true), isSoft(label, false), kindOf(label, true), kindOf(label, false)]).toEqual([true, false, "warn", "check"]);
    }
    for (const label of ["layout", "edge", "type", "texts", "keys", "distinct", "smooth", "replay", "time", "code", "field", "seen", "width", "numbers"]) {
      expect([isSoft(label, true), kindOf(label, true)]).toEqual([false, "check"]);
    }
  });

  it("print the WARN lines after the red ones, leave them out of the red count, and pass a check that only warns", () => {
    const failed = (title: string, ...lines: string[]) => ({ title, status: "failed", failureMessages: [lines.join("\n")] });
    const results = [
      failed("warn fit: the picture is fitted", "fit one settled w390: a", "fit two settled w390: b"),
      failed("check layout: nothing covers, step one", "layout one settled w390: c"),
      failed("warn void: no empty rectangle", "void one settled w1200: d"),
      { title: "warn hero: the hero fills", status: "passed" },
      { title: "check edge: nothing is cut off, step one", status: "passed" },
    ];
    const lines = sorted(results, false);
    expect(lines.red).toEqual(["RED layout: layout one settled w390: c"]);
    expect(lines.warn).toEqual(["WARN fit: fit one settled w390: a", "WARN fit: fit two settled w390: b", "WARN void: void one settled w1200: d"]);
    expect(lines.green).toEqual(["hero", "edge"]);
    expect(shownOf(lines.red, lines.warn, 10, false)).toEqual([...lines.red, ...lines.warn]);
    const only = sorted(results.filter((r) => r.title.startsWith("warn")), false);
    expect(only.red).toEqual([]);
  });

  it("cut the red lines first and the WARN lines to what room is left, and keep every line when listing", () => {
    const red = ["RED a: 1", "RED a: 2"];
    const warn = ["WARN b: 1", "WARN b: 2", "WARN b: 3", "WARN b: 4"];
    expect(shownOf(red, warn, 5, false)).toEqual([...red, "WARN b: 1", "WARN b: 2", "WARN ... and 2 more"]);
    expect(shownOf(red, warn, 2, false)).toEqual(red);
    expect(shownOf(red, warn, 1, false)).toEqual(["RED ... and 2 more"]);
    expect(shownOf(red, warn, 1, true)).toEqual([...red, ...warn]);
    const many = sorted([{ title: "warn fit: x", status: "failed", failureMessages: [Array.from({ length: 6 }, (_, i) => `fit ${i}`).join("\n")] }], false);
    expect(many.warn).toHaveLength(5);
    expect(many.warn[4]).toBe("WARN fit: and 2 more");
  });

  it("run the script on named steps only, and two runs at once do not share a report", async () => {
    const [named, unknown] = await Promise.all([script(["chaos/field", "-s", "dose"]), script(["chaos/field", "-s", "nostep"])]);
    const ok = named.split("\n").find((line) => line.startsWith("ok:")) ?? "";
    expect(named.split("\n")[0]).toBe("story:check chaos/field");
    expect(ok).toContain("layout");
    expect(ok).not.toMatch(/smooth|replay|time/);
    expect(named).not.toContain("the page has no step");
    expect(unknown).toContain("RED steps: the page has no step nostep");
  }, SCRIPT_MS);
});
