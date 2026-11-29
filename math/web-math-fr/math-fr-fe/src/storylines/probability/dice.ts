import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the dice page of the probability topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once.
 * top: which line stands above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = {
  corner: number;
  outline: number;
  one: number;
  pair: number;
  grid: number;
  edge: number;
  count: number;
  dim: number;
  stack: number;
  chance: number;
  ghost: number;
};
export type Set = { sum: number; roll: number };
export type Top = "throws" | "faces" | "cells" | "throw" | "count" | "share" | "stack" | "chance";
export type Act = "throw" | "sum";

const NONE: Fade = { corner: 0, outline: 0, one: 0, pair: 0, grid: 0, edge: 0, count: 0, dim: 0, stack: 0, chance: 0, ghost: 0 };
const BUILT: Fade = { ...NONE, corner: 1, one: 1, pair: 1, grid: 1 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "throws",
    say: L("Two dice are thrown and the two numbers are added. After 5000 throws the sums are far from equal: 7 came up 803 times and 2 only 137 times."),
    fade: NONE,
    set: { sum: 7, roll: 0 },
    top: "throws",
    act: null,
  },
  {
    id: "one",
    say: L("Each die alone is fair. It has 6 faces and each comes up equally often, so the unevenness is not in a die."),
    fade: { ...NONE, corner: 1, one: 1 },
    set: { sum: 7, roll: 0 },
    top: "faces",
    act: null,
  },
  {
    id: "pair",
    say: L("The unevenness appears when two dice are thrown together. Each lands on its own, so any face of the first can meet any face of the second."),
    fade: { ...NONE, corner: 1, one: 1, pair: 1 },
    set: { sum: 7, roll: 0 },
    top: null,
    act: null,
  },
  {
    id: "grid",
    say: L("All these pairs fit in a grid: a row for the first die, a column for the second, their sum in the cell. There are 36 cells, and every pair is as likely as any other."),
    fade: BUILT,
    set: { sum: 7, roll: 0 },
    top: "cells",
    act: null,
  },
  {
    id: "cell",
    say: L("One throw of two dice is one random cell of this grid. Throw the dice and watch which cell lights up."),
    fade: { ...BUILT, edge: 1 },
    set: { sum: 7, roll: 0 },
    top: "throw",
    act: "throw",
  },
  {
    id: "count",
    say: L("Now count the cells of each sum. Only 1 cell gives 2: a one and a one. But 6 cells give 7: a whole diagonal."),
    fade: { ...BUILT, count: 1 },
    set: { sum: 7, roll: 0 },
    top: "count",
    act: null,
  },
  {
    id: "pick",
    say: L("Pick a sum and count its cells. The count rises by one up to 7 and then falls by one."),
    fade: { ...BUILT, count: 1, dim: 1 },
    set: { sum: 7, roll: 0 },
    top: "share",
    act: "sum",
  },
  {
    id: "stack",
    say: L("Slide the cells of each sum into a column. The columns form a hill, and it has the shape of the 5000 throws."),
    fade: { ...BUILT, corner: 0, outline: 1, stack: 1 },
    set: { sum: 7, roll: 0 },
    top: "stack",
    act: null,
  },
  {
    id: "chance",
    say: L("This is what a probability is here: the share of equally likely cases that give the result. For 7 it is 6 of 36, for 2 it is 1 of 36. That is the sixfold gap."),
    fade: { ...BUILT, corner: 0, outline: 1, stack: 1, chance: 1 },
    set: { sum: 7, roll: 0 },
    top: "chance",
    act: null,
  },
  {
    id: "next",
    say: L("So chance does not prefer 7. More pairs give it. The next page counts pairs again, and the count brings a surprise about birthdays."),
    fade: { ...BUILT, corner: 0, stack: 1, ghost: 1 },
    set: { sum: 7, roll: 0 },
    top: "share",
    act: null,
  },
];
