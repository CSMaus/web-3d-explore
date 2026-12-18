import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the page on dielectric breakdown, chapter 6 of the fractals topic: the 20 steps of the chapter, in its order.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * LANGUAGES: the languages the approved files of the page are written in, until the translations are made
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: none yet; the coders of the chapter add the actions of the steps
 */
export const LANGUAGES = ["ru"];

export const CHAPTER_IDS = ["ask", "dielectric", "grid", "potential", "average", "levels", "field", "tip", "candidates", "lottery", "burn", "run", "why", "eta", "zero", "one", "three", "same", "name", "next"] as const;

export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = never;

const NO_FADE: Fade = {};

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("fractals/lichtenberg", CHAPTER_IDS, (_id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: null,
}));
