import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the lorenz page of the chaos topic.
 * fade: parts of the picture, 0 to 1, eased by the page: the heated layer with its roll, the space
 * of states, and the chart of the gap. set: values that switch at once: the number of the step, so
 * the scene can time the order of a step from its entry; how many times both starts were run; how
 * many tenfold steps smaller the second starting gap is; the heating, as the page's rho.
 * top: which line stands above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = {
  roll: number;
  space: number;
  chart: number;
};
export type Set = { step: number; runs: number; smaller: number; rho: number };
export type Top = "model" | "path" | "twin" | "gap" | "split" | "smaller" | "meaning";
export type Act = "run" | "smaller" | "heat";

const STRONG = 28;
const at = (step: number): Set => ({ step, runs: 0, smaller: 3, rho: STRONG });
const ALL: Fade = { roll: 1, space: 1, chart: 1 };
const EARLY: Fade = { ...ALL, chart: 0 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "model",
    say: L("In 1963 Edward Lorenz wrote 3 equations as a toy model of weather: a layer of fluid heated from below. Warm fluid rises, cools and sinks, so the layer rolls over. Three numbers describe the roll, so the state is a point in space."),
    fade: EARLY,
    set: at(0),
    top: "model",
    act: null,
  },
  {
    id: "path",
    say: L("Nothing in the rule is random. The same start always gives the same path. The path winds round one wing, then crosses to the other, in no regular order."),
    fade: EARLY,
    set: at(1),
    top: "path",
    act: null,
  },
  {
    id: "twin",
    say: L("Now a second start, different by 0.00000001. No instrument could tell the two apart."),
    fade: EARLY,
    set: at(2),
    top: "twin",
    act: null,
  },
  {
    id: "gap",
    say: L("Run both and watch the gap between them on the lower graph. It grows about 10 times every 2.5 units of time."),
    fade: ALL,
    set: at(3),
    top: "gap",
    act: "run",
  },
  {
    id: "split",
    say: L("After about 23 units of time the gap is as large as the wings themselves. The two paths now sit on different wings and have nothing to do with each other."),
    fade: ALL,
    set: at(4),
    top: "split",
    act: null,
  },
  {
    id: "smaller",
    say: L("Make the starting gap 1000 times smaller. The forecast lasts only 7.5 units longer: 3 more tenfold steps."),
    fade: ALL,
    set: at(5),
    top: "smaller",
    act: "smaller",
  },
  {
    id: "meaning",
    say: L("This is what chaos means in mathematics: a fixed rule, and still a tiny difference grows by a steady factor. Every measurement has an error, so the far future cannot be forecast."),
    fade: ALL,
    set: at(6),
    top: "meaning",
    act: null,
  },
  {
    id: "calm",
    say: L("Lower the heating. With medium heating the fluid settles into a steady roll, and the two starts stay together. Chaos needs strong enough heating."),
    fade: ALL,
    set: at(7),
    top: null,
    act: "heat",
  },
  {
    id: "next",
    say: L("The two wings are only the place where the paths live. Chaos is the growing gap. The next page takes the simplest rules that still do this and looks inside the tangle."),
    fade: ALL,
    set: at(8),
    top: null,
    act: null,
  },
];
