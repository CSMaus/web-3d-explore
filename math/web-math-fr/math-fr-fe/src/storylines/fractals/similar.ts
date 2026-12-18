import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the page on self-similarity, chapter 1 of the fractals topic: the 20 steps of the chapter, in its order.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * LANGUAGES: the languages the approved files of the page are written in, until the translations are made
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the one thing the reader can do on the step, named like the step: the length of the ruler (a switch), the doubling of the sides, the two enlargements, the rule of the
 * Koch curve three times (again, grow, snow), the enlargement of a third of the curve (a button and a switch of the third, which a pointer on the picture sets too), the cutting
 * of the middles of the triangle and the throwing out of the middle thirds of the dust
 */
export const LANGUAGES = ["ru"];

export const CHAPTER_IDS = ["coast", "ruler", "never", "circle", "smooth", "rough", "segment", "hat", "again", "grow", "endless", "part", "four", "term", "snow", "sieve", "dust", "nature", "back", "next"] as const;

export const ACTS = ["ruler", "circle", "smooth", "rough", "again", "grow", "part", "snow", "sieve", "dust"] as const;

export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = (typeof ACTS)[number];

const NO_FADE: Fade = {};
const isAct = (id: string): id is Act => (ACTS as readonly string[]).includes(id);

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("fractals/similar", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: isAct(id) ? id : null,
}));
