import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";
import { CHAPTER_IDS } from "@/systems/equation";
import type { ChapterId } from "@/systems/equation";

/**
 * the story of the field page of the chaos topic: the 12 steps of the chapter on the differential equation.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the one thing the reader can do on the step: a button (a quarter of an hour more, shorter pieces), a point dragged along the curve (solution, which has a
 * slider too, for a reader with no pointer), the start of a curve (starts), or a switch (the drip).
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "quarter" | "finer" | "solution" | "start" | "drip";

const NO_FADE: Fade = {};
const ACT_OF: Partial<Record<ChapterId, Act>> = { quarters: "quarter", finer: "finer", solution: "solution", starts: "start", drip: "drip" };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("chaos/field", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: ACT_OF[id as ChapterId] ?? null,
}));
