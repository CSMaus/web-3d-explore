import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the page on the three-dimensional set, chapter 10 of the fractals topic: the 20 steps of the chapter, in its order.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * LANGUAGES: the languages the approved files of the page are written in, until the translations are made
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the one thing the reader can do on the step, named like the step: the point dragged over the ball and the turn of the ball (angles, double), the power in the formula
 * (a slider), the power of the solid (a slider), the power whose folds are counted (a slider), the step along the ray (a button) and the enlargement (a button)
 */
export const LANGUAGES = ["ru"];

export const CHAPTER_IDS = ["ask", "needs", "plane", "triples", "four", "slice", "recipe", "angles", "double", "try", "power", "eight", "cut", "folds", "eye", "march", "light", "zoom", "honest", "end"] as const;

export const ACTS = ["angles", "double", "power", "eight", "folds", "march", "zoom"] as const;

export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = (typeof ACTS)[number];

const NO_FADE: Fade = {};
const isAct = (id: string): id is Act => (ACTS as readonly string[]).includes(id);

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("fractals/mandelbulb", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: isAct(id) ? id : null,
}));
