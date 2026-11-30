import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the solvers page of the chaos topic.
 * fade: parts of the picture, 0 to 1, eased by the page; a part that later steps build on stays at 1.
 * set: values that switch at once: the number of the step, so the scene can time the order of a
 * step from its entry; the count of presses that halve the step again; the accuracy asked for.
 * top: which line stands above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = {
  phase: number;
  euler: number;
  why: number;
  mid: number;
  four: number;
  bars: number;
  order: number;
  cost: number;
  next: number;
};
export type Set = { step: number; halve: number; aim: number };
export type Top = "euler" | "four" | "halve" | "order" | "cost";
export type Act = "halve" | "aim";

const NONE: Fade = { phase: 0, euler: 0, why: 0, mid: 0, four: 0, bars: 0, order: 0, cost: 0, next: 0 };
const AIM = 0.001;
const at = (step: number): Set => ({ step, halve: 0, aim: AIM });
const PATHS: Fade = { ...NONE, phase: 1, euler: 1, why: 1, mid: 1, four: 1 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "spring",
    say: L("A weight on a spring with no friction swings for ever and returns exactly to its start after each full swing. So the right answer is known in advance: after one turn the state must be back."),
    fade: { ...NONE, phase: 1 },
    set: at(0),
    top: null,
    act: null,
  },
  {
    id: "euler",
    say: L("Euler's method reads the direction at the start of a step and walks straight. On a circle a straight step always lands outside. With 16 steps a turn the path spirals outward."),
    fade: { ...NONE, phase: 1, euler: 1 },
    set: at(1),
    top: "euler",
    act: null,
  },
  {
    id: "why",
    say: L("The mistake is the same at every step. The direction changes during the step, and the method ignores it."),
    fade: { ...NONE, phase: 1, euler: 1, why: 1 },
    set: at(2),
    top: null,
    act: null,
  },
  {
    id: "midpoint",
    say: L("The midpoint method first takes half a step to look ahead, reads the direction there, and uses it for the whole step. Its path stays much closer to the circle."),
    fade: { ...NONE, phase: 1, euler: 1, why: 1, mid: 1 },
    set: at(3),
    top: null,
    act: null,
  },
  {
    id: "four",
    say: L("The Runge-Kutta method reads the direction at 4 places inside the step and averages them. At this scale its path cannot be told from the circle."),
    fade: PATHS,
    set: at(4),
    top: "four",
    act: null,
  },
  {
    id: "halve",
    say: L("Halve the step and watch the three errors. Euler's error halves. The midpoint error falls 4 times. The Runge-Kutta error falls 16 times."),
    fade: { ...PATHS, bars: 1 },
    set: at(5),
    top: "halve",
    act: "halve",
  },
  {
    id: "order",
    say: L("These factors are 2 to the power 1, 2 and 4. The power is called the order of the method. A higher order means each extra bit of work buys far more accuracy."),
    fade: { ...PATHS, bars: 1, order: 1 },
    set: at(6),
    top: "order",
    act: null,
  },
  {
    id: "cost",
    say: L("Runge-Kutta costs 4 readings a step and Euler costs 1. For a tight accuracy Euler still needs far more readings in total."),
    fade: { ...PATHS, bars: 1, order: 1, cost: 1 },
    set: at(7),
    top: "cost",
    act: "aim",
  },
  {
    id: "next",
    say: L("A method is judged by how fast its error falls. With a good method in hand, the next page follows two quantities at once and draws them as one moving point."),
    fade: { ...PATHS, bars: 1, order: 1, cost: 1, next: 1 },
    set: at(8),
    top: null,
    act: null,
  },
];
