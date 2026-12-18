import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the page on diffusion-limited aggregation, chapter 5 of the fractals topic: the 20 steps of the chapter, in its order.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * LANGUAGES: the languages the approved files of the page are written in, until the translations are made
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the control under the picture, named like the step: the button that releases the first particle (walk), the buttons that add one particle and ten (more), the button that
 * brings the cluster to 100 particles (hundred), the one that releases the 500 trial particles (screen), the one that brings it to 2000 (thousand), the slider of the radius of the
 * small circle (mass), the button that throws the dice again (reseed), the choice of the branch the frame stands on (zoom) and the button that grows both clusters (straight).
 * the acts of the scene are in `dlaActs.ts` for the first ten steps and in `dlaBActs.ts` for the last ten
 */
export const LANGUAGES = ["ru"];

export const CHAPTER_IDS = ["ask", "seed", "walker", "walk", "stick", "more", "hundred", "first", "screen", "rich", "thousand", "name", "empty", "mass", "dim", "reseed", "zoom", "real", "straight", "next"] as const;

export const ACTS = ["walk", "more", "hundred", "screen", "thousand", "mass", "reseed", "zoom", "straight"] as const;

export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = (typeof ACTS)[number];

const NO_FADE: Fade = {};
const isAct = (id: string): id is Act => (ACTS as readonly string[]).includes(id);

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("fractals/dla", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: isAct(id) ? id : null,
}));
