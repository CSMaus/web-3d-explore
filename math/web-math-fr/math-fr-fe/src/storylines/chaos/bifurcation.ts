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
    id: "map",
    say: L("The last page tried four settings by hand. What happens in between? A map answers that: the setting r along the bottom, and up the side the shares the pond ends up visiting."),
    fade: NO_FADE,
    set: at(0),
    top: null,
    act: null,
  },
  {
    id: "column",
    say: L("Fix r = 2.8 and run the rule. The first years are the approach: the share is still on its way. Leave them out and mark only where it keeps landing afterwards: one dot at 0.643."),
    fade: NO_FADE,
    set: at(1),
    top: null,
    act: null,
  },
  {
    id: "sweep",
    say: L("Do the same for the next r, and the next. Each r gets its own column. For small r the dots form a single line."),
    fade: NO_FADE,
    set: at(2),
    top: null,
    act: "sweep",
  },
  {
    id: "split",
    say: L("At r = 3 the line splits in 2: the share alternates between a high year and a low year. This split is called a doubling."),
    fade: NO_FADE,
    set: at(3),
    top: null,
    act: "split",
  },
  {
    id: "again",
    say: L("At r = 3.449 each branch splits again: 4 values. At r = 3.544 there are 8. The splits come faster and faster."),
    fade: NO_FADE,
    set: at(4),
    top: null,
    act: "again",
  },
  {
    id: "feigenbaum",
    say: L("In 1975 the physicist Mitchell Feigenbaum measured these gaps on a programmable calculator. He noticed that each gap is shorter than the one before by nearly the same factor."),
    fade: NO_FADE,
    set: at(5),
    top: null,
    act: null,
  },
  {
    id: "ratio",
    say: L("The gap between splits shrinks by nearly the same factor each time: 0.449 and then 0.095, about 4.7 times less. Further on the factor settles at 4.669."),
    fade: NO_FADE,
    set: at(6),
    top: null,
    act: null,
  },
  {
    id: "chaos",
    say: L("At r = 3.57 the doublings run out: infinitely many have happened. Beyond it the dots scatter over whole bands. This is chaos."),
    fade: NO_FADE,
    set: at(7),
    top: null,
    act: "chaos",
  },
  {
    id: "window",
    say: L("Inside the chaos there are clear stripes. Near r = 3.83 the rule suddenly returns to a cycle of 3 values."),
    fade: NO_FADE,
    set: at(8),
    top: null,
    act: null,
  },
  {
    id: "other",
    say: L("He then tried a quite different rule and found the same number. Here is such a test: the point in space from two pages back, with its setting c turned slowly. The same picture appears: 1, 2, 4, 8, chaos. Its first gaps shrink about 4 times, and further on the factor approaches the same 4.669. It is called Feigenbaum's constant."),
    fade: NO_FADE,
    set: at(9),
    top: null,
    act: "other",
  },
  {
    id: "real",
    say: L("Later the same factor was measured in real experiments, one of them with a fluid heated from below. It belongs to no single formula. It belongs to the road itself."),
    fade: NO_FADE,
    set: at(10),
    top: null,
    act: null,
  },
  {
    id: "zoom",
    say: L("Zoom into one branch of the first map. The small piece repeats the whole picture: splits, chaos, windows. A shape that contains small copies of itself is called a fractal."),
    fade: NO_FADE,
    set: at(11),
    top: null,
    act: "zoom",
  },
  {
    id: "next",
    say: L("Order breaks down along one road, the same for a count of fish and for a point in space. The map of that road is a fractal, and fractals are the next topic."),
    fade: NO_FADE,
    set: at(12),
    top: null,
    act: null,
  },
];
