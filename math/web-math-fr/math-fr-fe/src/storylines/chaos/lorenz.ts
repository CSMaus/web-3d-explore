import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the lorenz page of the chaos topic: the 18 steps of the chapter on chaos.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the one thing the reader can do on the step: a heating of the pot (heatLow, heatMid, heatHigh), both pots lit (run), the digits of the
 * thermometer (digits), or the heating of the whole picture (heat).
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "run" | "digits" | "heat" | "heatLow" | "heatMid" | "heatHigh";

/** the ids of the steps of the chapter, in order */
export const CHAPTER_IDS = ["coffee", "rounding", "pot", "still", "roll", "wild", "model", "equations", "wings", "question", "twin", "digits", "gone", "price", "meaning", "butterfly", "calm", "next"] as const;
type ChapterId = (typeof CHAPTER_IDS)[number];

const NO_FADE: Fade = {};
const ACT_OF: Partial<Record<ChapterId, Act>> = { still: "heatLow", roll: "heatMid", wild: "heatHigh", digits: "run", price: "digits", calm: "heat" };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("chaos/lorenz", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: ACT_OF[id as ChapterId] ?? null,
}));
