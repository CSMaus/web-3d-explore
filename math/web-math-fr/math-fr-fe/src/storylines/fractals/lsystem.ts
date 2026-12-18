import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the page on rewriting systems, chapter 4 of the fractals topic: the 21 steps of the chapter, in its order.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * LANGUAGES: the languages the approved files of the page are written in, until the translations are made
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the one thing the reader can do on the step, named like the step: the thread of the alga grown by a button (grow), the pen made to read a letter (read, stack), the word rewritten
 * (pass, snow, bush), the angle of the turn (angle, a slider), the branch the frame stands on (self, a choice, which a pointer on the picture sets too), the chance of the angle with the
 * button that draws three other plants (chance) and the curve (curves, a choice)
 */
export const LANGUAGES = ["ru"];

export const CHAPTER_IDS = ["alga", "rules", "grow", "all", "pen", "read", "koch", "pass", "scale", "angle", "snow", "branch", "stack", "twig", "bush", "self", "bud", "chance", "curves", "same", "next"] as const;

export const ACTS = ["grow", "read", "pass", "angle", "snow", "stack", "bush", "self", "chance", "curves"] as const;

export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = (typeof ACTS)[number];

const NO_FADE: Fade = {};
const isAct = (id: string): id is Act => (ACTS as readonly string[]).includes(id);

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("fractals/lsystem", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: isAct(id) ? id : null,
}));
