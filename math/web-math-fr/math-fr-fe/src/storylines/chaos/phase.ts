import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the phase page of the chaos topic: the 13 steps of the chapter on the phase plane.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the one thing the reader can do on the step: a slider (friction), a press on the plane or a button (click), a switch (hares).
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "friction" | "click" | "hares";

/** the ids of the steps of the chapter, in order */
export const CHAPTER_IDS = ["two", "rule", "graphs", "point", "loop", "friction", "pieces", "click", "pumped", "furs", "hares", "nocross", "next"] as const;
export type ChapterId = (typeof CHAPTER_IDS)[number];

const NO_FADE: Fade = {};
const ACT_OF: Partial<Record<ChapterId, Act>> = { friction: "friction", click: "click", hares: "hares" };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("chaos/phase", CHAPTER_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: ACT_OF[id as ChapterId] ?? null,
}));
