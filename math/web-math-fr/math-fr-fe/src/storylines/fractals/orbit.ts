import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the page on iteration on the plane, chapter 7 of the fractals topic: the 20 steps of the chapter, in its order.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * LANGUAGES: the languages the approved files of the page are written in, until the translations are made
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the one control under the picture, named like the step: the button of the doubling of the angles (step `apart`) and the switch of the number c (step `paint`).
 * the steps whose action is a point the reader drags (line, add, polar, multiply, square, inside, outside, on, addc, fate) have no control: the page takes the drag from the
 * picture, by the step, with the acts of the scene (`orbitActs.ts` for the first ten steps, `orbitBActs.ts` for the second ten)
 */
export const LANGUAGES = ["ru"];

export const CHAPTER_IDS = ["ask", "line", "plane", "add", "polar", "multiply", "i", "square", "orbit", "inside", "outside", "on", "apart", "border", "addc", "cycle", "fate", "two", "count", "paint"] as const;

export const ACTS = ["apart", "paint"] as const;

export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = (typeof ACTS)[number];

const NO_FADE: Fade = {};
const isAct = (id: string): id is Act => (ACTS as readonly string[]).includes(id);

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("fractals/orbit", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: isAct(id) ? id : null,
}));
