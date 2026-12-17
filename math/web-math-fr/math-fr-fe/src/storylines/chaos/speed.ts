import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";
import { CHAPTER_IDS } from "@/systems/derivative";
import type { ChapterId } from "@/systems/derivative";

/**
 * the story of the speed page of the chaos topic: the 12 steps of the chapter on the derivative.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the one thing the reader can do on the step: a slider and a switch (squeeze), a button (halve), or a point dragged along a curve, which is
 * the act named like its step (tangent, function, sign, slope) and has a slider too, for a reader with no pointer.
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export const DRAG_ACTS = ["tangent", "function", "sign", "slope"] as const;
export type DragAct = (typeof DRAG_ACTS)[number];
export type Act = "squeeze" | "halve" | DragAct;

const NO_FADE: Fade = {};
const ACT_OF: Partial<Record<ChapterId, Act>> = { squeeze: "squeeze", tangent: "tangent", function: "function", sign: "sign", slope: "slope", back: "halve" };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("chaos/speed", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: ACT_OF[id as ChapterId] ?? null,
}));
