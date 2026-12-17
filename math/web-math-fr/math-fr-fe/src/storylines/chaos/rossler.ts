import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the rossler page of the chaos topic: the 13 steps of the chapter on stretching and folding.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the one thing the reader can do on the step: a button (pull), a slider (knob), or the choice of a setting c (cOne, cTwo, cChaos).
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "pull" | "knob" | "cOne" | "cTwo" | "cChaos";

/** the ids of the steps of the chapter, in order */
export const STEP_IDS = ["taffy", "raisins", "rule", "path", "stretch", "dough", "peaks", "knob", "one", "double", "chaos", "hump", "next"] as const;
export type StepId = (typeof STEP_IDS)[number];


const NO_FADE: Fade = {};
const ACT_OF: Partial<Record<StepId, Act>> = { raisins: "pull", knob: "knob", one: "cOne", double: "cTwo", chaos: "cChaos" };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("chaos/rossler", STEP_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: ACT_OF[id as StepId] ?? null,
}));
