import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the field page of the chaos topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once: the length of a
 * step in hours, the start of the curve, and the count of presses that let the point go.
 * top: which line stands above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = {
  axes: number;
  stroke: number;
  field: number;
  follow: number;
  walk: number;
  error: number;
  shorter: number;
  starts: number;
  next: number;
};
export type Set = { h: number; start: number; go: number };
export type Top = "rule" | "stroke" | "follow" | "walk" | "error" | "shorter" | "starts" | "next";
export type Act = "go" | "step" | "start";

const NONE: Fade = { axes: 0, stroke: 0, field: 0, follow: 0, walk: 0, error: 0, shorter: 0, starts: 0, next: 0 };
const HALF: Set = { h: 0.5, start: 10, go: 0 };
const QUARTER: Set = { h: 0.25, start: 10, go: 0 };
const DRAWN: Fade = { ...NONE, axes: 1, stroke: 1, field: 1 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "rule",
    say: L("Say the amount of a medicine in the blood falls at a speed of 0.8 times the amount itself, per hour. With 10 units the speed is 8 units an hour. With 5 units it is 4."),
    fade: NONE,
    set: HALF,
    top: "rule",
    act: null,
  },
  {
    id: "curve",
    say: L("The rule gives only the speed at each moment. It does not say how much is left after an hour. A rule of this kind is called a differential equation, and its answer is not a number but a whole curve."),
    fade: { ...NONE, axes: 1 },
    set: HALF,
    top: null,
    act: null,
  },
  {
    id: "stroke",
    say: L("Draw the rule as a short stroke. At 10 units it points steeply down: 8 down for each hour across. At 5 units it is half as steep."),
    fade: { ...NONE, axes: 1, stroke: 1 },
    set: HALF,
    top: "stroke",
    act: null,
  },
  {
    id: "field",
    say: L("Do this at every height and every moment. The picture fills with strokes. This is the direction field: the rule itself, drawn."),
    fade: DRAWN,
    set: HALF,
    top: null,
    act: null,
  },
  {
    id: "follow",
    say: L("A solution is a curve that follows the strokes everywhere. Let a point slide along them from 10."),
    fade: { ...DRAWN, follow: 1 },
    set: HALF,
    top: "follow",
    act: "go",
  },
  {
    id: "walk",
    say: L("A computer cannot slide. It reads the stroke where it stands, walks straight for half an hour, and reads again. From 10 it walks to 6, and then to 3.6."),
    fade: { ...DRAWN, follow: 1, walk: 1 },
    set: HALF,
    top: "walk",
    act: null,
  },
  {
    id: "error",
    say: L("The true curve passes 4.49 after one hour. The walk arrived at 3.6. The gap of 0.89 is the error of the steps."),
    fade: { ...DRAWN, follow: 1, walk: 1, error: 1 },
    set: HALF,
    top: "error",
    act: null,
  },
  {
    id: "shorter",
    say: L("Make the step shorter. With steps of a quarter of an hour the walk arrives at 4.10, and the error is 0.40. Half the step gives about half the error."),
    fade: { ...DRAWN, follow: 1, walk: 1, error: 1, shorter: 1 },
    set: QUARTER,
    top: "shorter",
    act: "step",
  },
  {
    id: "starts",
    say: L("Other starts give other curves, and they never cross: through each point runs exactly one. The whole future is fixed by the start."),
    fade: { ...DRAWN, follow: 1, walk: 1, error: 1, shorter: 1, starts: 1 },
    set: QUARTER,
    top: "starts",
    act: "start",
  },
  {
    id: "next",
    say: L("So the future can be worked out from the speed alone, step by step, with an error that the step controls. The next page asks how to make that error small without tiny steps."),
    fade: { ...DRAWN, follow: 1, walk: 1, error: 1, shorter: 1, starts: 1, next: 1 },
    set: QUARTER,
    top: "next",
    act: null,
  },
];
