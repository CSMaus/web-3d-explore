import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the page on iterated function systems, chapter 3 of the fractals topic: the 22 steps of the chapter, in its order.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * LANGUAGES: the languages the approved files of the page are written in, until the translations are made
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the control under the picture, named like the step: the button that applies all three maps (apply, attractor, any, which has the choice of the start with it), the button
 * of the next step of two points (shrink), the die (game), the buttons that add points (play), the switch of the colouring (address), the sliders of the turn and the squeeze of a
 * map (general), the switch of the chances (chance), the button that runs the game (grow), the slider of the turn of the main map (tweak) and the choice of the figure (others).
 * the acts of the scene are in `ifsActs.ts` for the first eleven steps and in `ifsBActs.ts` for the last eleven
 */
export const LANGUAGES = ["ru"];

export const CHAPTER_IDS = ["ask", "copies", "move", "apply", "any", "shrink", "attractor", "game", "play", "why", "address", "general", "stem", "main", "leaves", "collage", "chance", "grow", "tweak", "others", "dim", "next"] as const;

export const ACTS = ["apply", "any", "shrink", "attractor", "game", "play", "address", "general", "chance", "grow", "tweak", "others"] as const;

export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = (typeof ACTS)[number];

const NO_FADE: Fade = {};
const isAct = (id: string): id is Act => (ACTS as readonly string[]).includes(id);

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("fractals/ifs", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: isAct(id) ? id : null,
}));
