import { storyOf } from "@/explain/texts";

/**
 * the story of the bifurcation page of the chaos topic: the 13 steps of the chapter on the bifurcations.
 * the text of a step is the approved one of its language, which `storyOf` reads from the file of the page;
 * until a step has one, its id in square brackets stands in
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * act: the one thing the reader can do on the step: turn the setting r (sweep, split, again, chaos), switch to the second system (other), or press the button that zooms (zoom).
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "sweep" | "split" | "again" | "chaos" | "other" | "zoom";

/** the ids of the steps, in the order of the chapter */
export const STEP_IDS = ["map", "column", "sweep", "split", "again", "feigenbaum", "ratio", "chaos", "window", "other", "real", "zoom", "next"] as const;


const NO_FADE: Fade = {};
const ACTS: readonly string[] = ["sweep", "split", "again", "chaos", "other", "zoom"];

export const STEPS = storyOf<Fade, Set, Top, Act>("chaos/bifurcation", STEP_IDS, (id, step) => ({
  fade: NO_FADE,
  set: { step },
  top: null,
  act: ACTS.includes(id) ? (id as Act) : null,
}));
