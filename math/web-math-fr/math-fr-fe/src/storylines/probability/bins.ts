import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the bins page of the probability topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once: the width of
 * the bins in minutes, the border of the shaded area, and `own`, which lets the reader's width (1)
 * or the reader's border (2) stand on a step without its control. top: which line stands above the
 * picture. act: the one thing the reader can do on this step.
 */
export type Fade = {
  exact: number;
  stretch: number;
  narrow: number;
  density: number;
  curve: number;
  area: number;
  border: number;
  next: number;
};
export type Set = { width: number; cut: number; own: number };
export type Top = "marks" | "exact" | "stretch" | "narrow" | "density" | "curve" | "area" | "border";
export type Act = "narrow" | "border";

const NONE: Fade = { exact: 0, stretch: 0, narrow: 0, density: 0, curve: 0, area: 0, border: 0, next: 0 };
const WIDE: Set = { width: 5, cut: 20, own: 0 };
const OWN_WIDTH: Set = { width: 5, cut: 20, own: 1 };
const FINE: Set = { width: 0.25, cut: 20, own: 0 };
const OWN_CUT: Set = { width: 0.25, cut: 20, own: 2 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "marks",
    say: L("10 000 people waited for a taxi, and each wait is a mark on the time axis. Short waits are many, long ones are few."),
    fade: NONE,
    set: WIDE,
    top: "marks",
    act: null,
  },
  {
    id: "exact",
    say: L("What is the chance of waiting exactly 7 minutes? No mark sits exactly on 7. For a quantity that can take any value, the chance of one exact value is zero."),
    fade: { ...NONE, exact: 1 },
    set: WIDE,
    top: "exact",
    act: null,
  },
  {
    id: "stretch",
    say: L("A question with an answer asks about a stretch: between 5 and 10 minutes. Sort the marks into bins 5 minutes wide and count them."),
    fade: { ...NONE, exact: 1, stretch: 1 },
    set: WIDE,
    top: "stretch",
    act: null,
  },
  {
    id: "narrow",
    say: L("Make the bins narrower. The bars get lower, because fewer marks fall into each."),
    fade: { ...NONE, exact: 1, stretch: 1, narrow: 1 },
    set: WIDE,
    top: "narrow",
    act: "narrow",
  },
  {
    id: "density",
    say: L("Divide each count by the width of its bin, and the height stops changing. This height is called density: how many waits fall on one minute of the axis."),
    fade: { ...NONE, exact: 1, stretch: 1, narrow: 1, density: 1 },
    set: OWN_WIDTH,
    top: "density",
    act: null,
  },
  {
    id: "curve",
    say: L("With very narrow bins the tops form a smooth curve."),
    fade: { ...NONE, exact: 1, stretch: 1, narrow: 1, density: 1, curve: 1 },
    set: FINE,
    top: "curve",
    act: null,
  },
  {
    id: "area",
    say: L("Now a chance is an area. The share of waits between 5 and 10 minutes is the area under the curve over that stretch."),
    fade: { ...NONE, exact: 1, stretch: 1, narrow: 1, density: 1, curve: 1, area: 1 },
    set: FINE,
    top: "area",
    act: null,
  },
  {
    id: "border",
    say: L("Drag the border. Longer than 20 minutes: 13 waits in 100."),
    fade: { ...NONE, exact: 1, stretch: 1, narrow: 1, density: 1, curve: 1, area: 1, border: 1 },
    set: FINE,
    top: "border",
    act: "border",
  },
  {
    id: "next",
    say: L("A curve whose area gives chances describes every continuous quantity: time, height, distance. The next page uses this curve to show something odd about waiting."),
    fade: { ...NONE, exact: 1, stretch: 1, narrow: 1, density: 1, curve: 1, area: 1, border: 1, next: 1 },
    set: OWN_CUT,
    top: null,
    act: null,
  },
];
