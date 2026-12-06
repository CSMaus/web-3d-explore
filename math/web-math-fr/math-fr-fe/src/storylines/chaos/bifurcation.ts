import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the bifurcation page of the chaos topic.
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * top: the line above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "sweep" | "split" | "again" | "chaos" | "other" | "zoom";

const NO_FADE: Fade = {};
const at = (step: number): Set => ({ step });

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "column",
    say: L("Fix r = 2.8 and run the rule. The first years are the approach: the share is still on its way. Leave them out and mark only where it keeps landing afterwards: one dot at 0.643."),
    fade: NO_FADE,
    set: at(0),
    top: null,
    act: null,
  },
  {
    id: "sweep",
    say: L("Do the same for the next r, and the next. Each r gets its own column. For small r the dots form a single line."),
    fade: NO_FADE,
    set: at(1),
    top: null,
    act: "sweep",
  },
  {
    id: "split",
    say: L("At r = 3 the line splits in 2: the share alternates between a high year and a low year. This split is called a doubling."),
    fade: NO_FADE,
    set: at(2),
    top: null,
    act: "split",
  },
  {
    id: "again",
    say: L("At r = 3.449 each branch splits again: 4 values. At r = 3.544 there are 8. The splits come faster and faster."),
    fade: NO_FADE,
    set: at(3),
    top: null,
    act: "again",
  },
  {
    id: "ratio",
    say: L("The gap between splits shrinks by nearly the same factor each time: 0.449 and then 0.095, about 4.7 times less. Further on the factor settles at 4.669."),
    fade: NO_FADE,
    set: at(4),
    top: null,
    act: null,
  },
  {
    id: "chaos",
    say: L("At r = 3.57 the doublings run out: infinitely many have happened. Beyond it the dots scatter over whole bands. This is chaos."),
    fade: NO_FADE,
    set: at(5),
    top: null,
    act: "chaos",
  },
  {
    id: "window",
    say: L("Inside the chaos there are clear stripes. Near r = 3.83 the rule suddenly returns to a cycle of 3 values."),
    fade: NO_FADE,
    set: at(6),
    top: null,
    act: null,
  },
  {
    id: "other",
    say: L("Now a different system: the point in space from two pages back, with its setting c turned slowly. The same picture appears: 1, 2, 4, 8, chaos. Its splits crowd together by the same factor, 4.669. The number is called Feigenbaum's constant."),
    fade: NO_FADE,
    set: at(7),
    top: null,
    act: "other",
  },
  {
    id: "zoom",
    say: L("Zoom into one branch of the first map. The small piece repeats the whole picture: splits, chaos, windows. A shape that contains small copies of itself is called a fractal."),
    fade: NO_FADE,
    set: at(8),
    top: null,
    act: "zoom",
  },
  {
    id: "next",
    say: L("Order breaks down along one road, the same for a count of rabbits and for a point in space. The map of that road is a fractal, and fractals are the next topic."),
    fade: NO_FADE,
    set: at(9),
    top: null,
    act: null,
  },
];
