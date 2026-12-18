import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the page on Julia sets, chapter 8 of the fractals topic: the 20 steps of the chapter, in its order.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * LANGUAGES: the languages the approved files of the page are written in, until the translations are made
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the control under the picture, named like the step: the slider of the shift of c (small), the button of the enlargement (zoom, dust), the sliders of a point that is
 * dragged (mirror, inside, two, mark), the slider of the place on the boundary (edge), the choice of c (try), the slider along the axis (walk) and the button that tests more
 * values (map). the page takes a drag from the picture too, by the step, with the acts of the scene (`juliaActs.ts` for the first ten steps, `juliaBActs.ts` for the second ten)
 */
export const LANGUAGES = ["ru"];

export const CHAPTER_IDS = ["ask", "filled", "zero", "small", "zoom", "mirror", "rabbit", "inside", "edge", "two", "thin", "dust", "either", "test", "try", "walk", "mark", "map", "dim", "next"] as const;

export const ACTS = ["small", "zoom", "mirror", "inside", "edge", "two", "dust", "try", "walk", "mark", "map"] as const;

export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = (typeof ACTS)[number];

const NO_FADE: Fade = {};
const isAct = (id: string): id is Act => (ACTS as readonly string[]).includes(id);

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("fractals/julia", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: isAct(id) ? id : null,
}));
