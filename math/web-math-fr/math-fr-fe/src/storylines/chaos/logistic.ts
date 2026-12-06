import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the logistic page of the chaos topic.
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * top: the line above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "year" | "r" | "twin";

const NO_FADE: Fade = {};
const at = (step: number): Set => ({ step });

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "rabbits",
    say: L("A place can feed 1000 rabbits. Let x be the share of that number living there now. So x = 0.2 means 200 rabbits."),
    fade: NO_FADE,
    set: at(0),
    top: null,
    act: null,
  },
  {
    id: "rule",
    say: L("Next year's share is r times x times 1 − x. Here r is how fast rabbits multiply when there is room, and 1 − x is the room that is left. With r = 2.8 this gives 2.8 × 0.2 × 0.8 = 0.448: that is 448 rabbits."),
    fade: NO_FADE,
    set: at(1),
    top: null,
    act: null,
  },
  {
    id: "repeat",
    say: L("Feed the result back in: 0.448 gives 0.692, then 0.596, then 0.674. The numbers close in on one value, 0.643."),
    fade: NO_FADE,
    set: at(2),
    top: null,
    act: "year",
  },
  {
    id: "hump",
    say: L("Plot next year's share against this year's. It is a curve with one hump, the shape from the last page. A small share grows. A share near 1 collapses, because no room is left."),
    fade: NO_FADE,
    set: at(3),
    top: null,
    act: null,
  },
  {
    id: "mirror",
    say: L("The same steps as a drawing. From this year's x go up to the curve: that height is next year's share. Then go across to the diagonal line. On the diagonal the height equals the distance along the bottom, so next year's share becomes the new x."),
    fade: NO_FADE,
    set: at(4),
    top: null,
    act: null,
  },
  {
    id: "two",
    say: L("Set r = 3.2. The share no longer settles. It jumps between 2 values in turn: 0.513 and 0.799. A boom one year, a crash the next."),
    fade: NO_FADE,
    set: at(5),
    top: null,
    act: "r",
  },
  {
    id: "four",
    say: L("At r = 3.5 it takes 4 values in turn."),
    fade: NO_FADE,
    set: at(6),
    top: null,
    act: "r",
  },
  {
    id: "chaos",
    say: L("At r = 3.7 it never repeats. Nothing here is random, and still the sequence looks like noise."),
    fade: NO_FADE,
    set: at(7),
    top: null,
    act: "r",
  },
  {
    id: "twin",
    say: L("Start a second share 0.000001 away. The two sequences agree for about 30 years and then have nothing in common. These are the lost digits from the Lorenz page, in a rule with one multiplication."),
    fade: NO_FADE,
    set: at(8),
    top: null,
    act: "twin",
  },
  {
    id: "next",
    say: L("Settle, cycle, chaos: the setting r decides. The next page turns r slowly and draws everything that happens on one map."),
    fade: NO_FADE,
    set: at(9),
    top: null,
    act: null,
  },
];
