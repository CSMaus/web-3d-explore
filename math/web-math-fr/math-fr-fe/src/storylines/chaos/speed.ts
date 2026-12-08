import type { StoryStep } from "@/lib/storyline";
import { STEP_IDS } from "@/systems/derivative";
import type { StepId } from "@/systems/derivative";

/**
 * the story of the speed page of the chaos topic: the 28 steps of the chapter on the derivative.
 * the text of a step is the approved one of its language, which the page reads through the loader of the texts;
 * until a step has one, its id in square brackets stands in
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the one thing the reader can do on the step: a slider, a switch or a button.
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "eps" | "car" | "halve";

const NO_FADE: Fade = {};
const ACT_OF: Partial<Record<StepId, Act>> = { squeeze: "eps", three: "car", sums: "halve" };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = STEP_IDS.map((id, step) => ({
  id,
  say: `[${id}]`,
  fade: NO_FADE,
  set: { step },
  top: null,
  act: ACT_OF[id] ?? null,
}));
