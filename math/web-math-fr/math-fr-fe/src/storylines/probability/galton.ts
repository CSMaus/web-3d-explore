import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the galton page of the probability topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once; `own` 1 lets the
 * board follow the reader's number of rows. top: which line stands above the picture. act: the one
 * thing the reader can do on this step.
 */
export type Fade = {
  many: number;
  edge: number;
  middle: number;
  paths: number;
  match: number;
  rows: number;
  where: number;
  end: number;
};
export type Set = { rows: number; own: number };
export type Top = "one" | "many" | "edge" | "middle" | "paths" | "rows";
export type Act = "drop" | "rows";

const NONE: Fade = { many: 0, edge: 0, middle: 0, paths: 0, match: 0, rows: 0, where: 0, end: 0 };
const FIXED: Set = { rows: 12, own: 0 };
const OWN: Set = { rows: 12, own: 1 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "one",
    say: L("A ball falls onto a peg and bounces left or right with equal chance. Below is another peg, and another: 12 rows. Where one ball lands cannot be told in advance."),
    fade: NONE,
    set: FIXED,
    top: "one",
    act: null,
  },
  {
    id: "many",
    say: L("Drop many balls. Every path is different, but the pile takes a shape: high in the middle, low at the edges."),
    fade: { ...NONE, many: 1 },
    set: FIXED,
    top: "many",
    act: "drop",
  },
  {
    id: "edge",
    say: L("To reach the far left, a ball must bounce left 12 times in a row. There is only 1 such path."),
    fade: { ...NONE, many: 1, edge: 1 },
    set: FIXED,
    top: "edge",
    act: null,
  },
  {
    id: "middle",
    say: L("To reach the middle it needs 6 lefts and 6 rights in any order. There are 924 such paths."),
    fade: { ...NONE, many: 1, edge: 1, middle: 1 },
    set: FIXED,
    top: "middle",
    act: null,
  },
  {
    id: "paths",
    say: L("Every path is equally likely, like the cells of the dice grid. So the chance of a cell is its number of paths out of 4096."),
    fade: { ...NONE, many: 1, edge: 1, middle: 1, paths: 1 },
    set: FIXED,
    top: "paths",
    act: null,
  },
  {
    id: "match",
    say: L("The bars from counting paths and the pile of real balls agree."),
    fade: { ...NONE, many: 1, edge: 1, middle: 1, paths: 1, match: 1 },
    set: FIXED,
    top: null,
    act: null,
  },
  {
    id: "rows",
    say: L("Change the number of rows. More rows make the hill smoother, and it approaches one curve, the bell."),
    fade: { ...NONE, many: 1, edge: 1, middle: 1, paths: 1, match: 1, rows: 1 },
    set: OWN,
    top: "rows",
    act: "rows",
  },
  {
    id: "where",
    say: L("The same bell appears whenever many small independent pushes add up: sums of dice, errors of measurement, heights of people."),
    fade: { ...NONE, many: 1, edge: 1, middle: 1, paths: 1, match: 1, rows: 1, where: 1 },
    set: OWN,
    top: null,
    act: null,
  },
  {
    id: "next",
    say: L("One ball is chance, and a thousand balls are a law. The next page turns to events that are rare: calls that come at random moments."),
    fade: { ...NONE, many: 1, edge: 1, middle: 1, paths: 1, match: 1, rows: 1, where: 1, end: 1 },
    set: OWN,
    top: null,
    act: null,
  },
];
