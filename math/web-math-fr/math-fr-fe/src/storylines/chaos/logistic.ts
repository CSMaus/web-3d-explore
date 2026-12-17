import { storyOf } from "@/explain/texts";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the logistic page of the chaos topic: the 12 steps of the chapter on the logistic map.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the one thing the reader can do on the step: a button (year), a slider of the setting r (rTwo, rFour, rChaos, one on each of its steps), or a button (twin).
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "year" | "rTwo" | "rFour" | "rChaos" | "twin";


export const IDS = ["may", "fish", "rule", "repeat", "hump", "mirror", "two", "four", "chaos", "nature", "twin", "next"] as const;

const NO_FADE: Fade = {};
const ACT_OF: Partial<Record<(typeof IDS)[number], Act>> = { repeat: "year", two: "rTwo", four: "rFour", chaos: "rChaos", twin: "twin" };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = storyOf<Fade, Set, Top, Act>("chaos/logistic", IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: ACT_OF[id as (typeof IDS)[number]] ?? null,
}));
