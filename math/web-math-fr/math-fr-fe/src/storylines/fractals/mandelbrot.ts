import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the page on the Mandelbrot set, chapter 9 of the fractals topic: the 21 steps of the chapter, in its order.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * LANGUAGES: the languages the approved files of the page are written in, until the translations are made
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the control under the picture, named like the step: the button that checks every point (scan), the sliders of a point that is dragged inside a part (heart, disc), the choice of the
 * bud (buds) and of the bud whose spokes are counted (spokes), the slider of the point led along the axis (doubling), the buttons of the two enlargements (copy, deep) and the sliders of the point
 * c over the plane (julia). the page takes a drag or a press from the picture too, by the step, with the acts of the scene (`mandelbrotActs.ts` for the first ten steps, `mandelbrotBActs.ts`
 * for the second half)
 */
export const LANGUAGES = ["ru"];

export const CHAPTER_IDS = ["ask", "stays", "leaves", "colour", "scan", "set", "heart", "disc", "buds", "spokes", "axis", "doubling", "ratio", "pond", "window", "copy", "deep", "julia", "whole", "dim", "next"] as const;

export const ACTS = ["scan", "heart", "disc", "buds", "spokes", "doubling", "copy", "deep", "julia"] as const;

export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = (typeof ACTS)[number];

const NO_FADE: Fade = {};
const isAct = (id: string): id is Act => (ACTS as readonly string[]).includes(id);

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("fractals/mandelbrot", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: isAct(id) ? id : null,
}));
