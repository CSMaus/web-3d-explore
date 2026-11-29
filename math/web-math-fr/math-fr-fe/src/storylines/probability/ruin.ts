import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the ruin page of the probability topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once: the coins at the
 * start and at the goal. top: which line stands above the picture. act: the one thing the reader can
 * do on this step.
 */
export type Fade = {
  fair: number;
  hundred: number;
  tilt: number;
  push: number;
  result: number;
  bold: number;
  slide: number;
  end: number;
};
export type Set = { start: number; goal: number };
export type Top = "walls" | "fair" | "hundred" | "tilt" | "push" | "result" | "bold" | "slide";
export type Act = "hundred" | "result" | "slide";

const NONE: Fade = { fair: 0, hundred: 0, tilt: 0, push: 0, result: 0, bold: 0, slide: 0, end: 0 };
const GAME: Set = { start: 10, goal: 20 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "walls",
    say: L("A player has 10 coins and bets 1 coin on each toss. The game ends at 20 coins or at 0. The score is the line from the previous page, now between two walls."),
    fade: NONE,
    set: GAME,
    top: "walls",
    act: null,
  },
  {
    id: "fair",
    say: L("With a fair coin the start is halfway between the walls, and neither direction is favoured. The chance to reach 20 is 1 in 2."),
    fade: { ...NONE, fair: 1 },
    set: GAME,
    top: "fair",
    act: null,
  },
  {
    id: "hundred",
    say: L("Play 100 fair games. About half of them reach the goal."),
    fade: { ...NONE, fair: 1, hundred: 1 },
    set: GAME,
    top: "hundred",
    act: "hundred",
  },
  {
    id: "tilt",
    say: L("Now the coin is slightly unfair: the player wins 49 tosses in 100. One toss hardly differs from a fair one."),
    fade: { ...NONE, fair: 1, hundred: 1, tilt: 1 },
    set: GAME,
    top: "tilt",
    act: null,
  },
  {
    id: "push",
    say: L("But a game lasts about 100 tosses, and every toss pushes the score down by a fiftieth of a coin on average. Over the game that makes 2 coins."),
    fade: { ...NONE, fair: 1, hundred: 1, tilt: 1, push: 1 },
    set: GAME,
    top: "push",
    act: null,
  },
  {
    id: "result",
    say: L("Play 100 games with this coin. Only about 40 reach the goal."),
    fade: { ...NONE, fair: 1, hundred: 1, tilt: 1, push: 1, result: 1 },
    set: GAME,
    top: "result",
    act: "result",
  },
  {
    id: "bold",
    say: L("What if all 10 coins go on a single toss? Then the chance is 49 in 100. In an unfavourable game one bold bet beats many small ones."),
    fade: { ...NONE, fair: 1, hundred: 1, tilt: 1, push: 1, result: 1, bold: 1 },
    set: GAME,
    top: "bold",
    act: null,
  },
  {
    id: "slide",
    say: L("Change the coin. At 45 wins in 100 the goal is reached only about 12 times in 100."),
    fade: { ...NONE, fair: 1, hundred: 1, tilt: 1, push: 1, result: 1, bold: 1, slide: 1 },
    set: GAME,
    top: "slide",
    act: "slide",
  },
  {
    id: "end",
    say: L("A small tilt, repeated a hundred times, decides the game. The topic began with counting equal cases on two dice. It ends with a law that a long game cannot escape."),
    fade: { fair: 1, hundred: 1, tilt: 1, push: 1, result: 1, bold: 1, slide: 1, end: 1 },
    set: GAME,
    top: null,
    act: null,
  },
];
