import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the page on dimension, chapter 2 of the fractals topic: the 20 steps of the chapter, in its order.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * LANGUAGES: the languages the approved files of the page are written in, until the translations are made
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the action of the step, where it has one
 */
export const LANGUAGES = ["ru"];

export const CHAPTER_IDS = ["ask", "line", "square", "cube", "power", "check", "koch", "try", "log", "between", "sieve", "dust", "scale", "boxes", "finer", "slope", "coasts", "test", "rough", "next"] as const;

export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "check" | "try" | "scale" | "finer" | "test";

const NO_FADE: Fade = {};
// the one thing the reader can do on a step: the switch of the enlargement (check), the slider of the power D (try), a pick of a figure on the axis (scale), and the button that
// halves the cells (finer, and test on the Koch curve); each act is named like its step
const ACTS: readonly string[] = ["check", "try", "scale", "finer", "test"];

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("fractals/dimension", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: ACTS.includes(id) ? (id as Act) : null,
}));
