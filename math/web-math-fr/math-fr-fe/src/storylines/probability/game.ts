import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the game page of the probability topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once; `own` 1 lets the
 * reader's prize stand, 0 holds the prize of 10. top: which line stands above the picture. act: the
 * one thing the reader can do on this step.
 */
export type Fade = { long: number; six: number; pay: number; mean: number; short: number; drift: number; end: number };
export type Set = { own: number };
export type Top = "rules" | "long" | "six" | "pay" | "mean" | "short" | "drift" | "fair";
export type Act = "play" | "prize";

const NONE: Fade = { long: 0, six: 0, pay: 0, mean: 0, short: 0, drift: 0, end: 0 };
const FIXED: Set = { own: 0 };
const OWN: Set = { own: 1 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "rules",
    say: L("A throw of a die costs 2 coins. A six pays 10 coins, any other face pays nothing. The prize is 5 times the stake, so the game looks good."),
    fade: NONE,
    set: FIXED,
    top: "rules",
    act: null,
  },
  {
    id: "long",
    say: L("Here is one player over 1000 rounds. The score wanders up and down, but it ends 250 coins below zero."),
    fade: { ...NONE, long: 1 },
    set: FIXED,
    top: "long",
    act: null,
  },
  {
    id: "six",
    say: L("To see where the money goes, take 6 throws in which each face comes up once. That is what happens on average."),
    fade: { ...NONE, long: 1, six: 1 },
    set: FIXED,
    top: "six",
    act: null,
  },
  {
    id: "pay",
    say: L("The 6 throws cost 12 coins. The six comes once and pays 10. So 6 throws lose 2 coins."),
    fade: { ...NONE, long: 1, six: 1, pay: 1 },
    set: FIXED,
    top: "pay",
    act: null,
  },
  {
    id: "mean",
    say: L("Spread over the 6 throws, that is a third of a coin lost per throw. This number is the expected gain: what one round brings on average."),
    fade: { ...NONE, long: 1, six: 1, pay: 1, mean: 1 },
    set: FIXED,
    top: "mean",
    act: null,
  },
  {
    id: "short",
    say: L("Play 20 rounds a few times. In a short game luck is larger than a third of a coin, and some games end above zero."),
    fade: { ...NONE, long: 1, six: 1, pay: 1, mean: 1, short: 1 },
    set: FIXED,
    top: "short",
    act: "play",
  },
  {
    id: "drift",
    say: L("In a long game luck cannot keep up. The average loss grows with every round, and luck grows much more slowly. After 1000 rounds all 12 players are below zero."),
    fade: { ...NONE, long: 1, six: 1, pay: 1, mean: 1, short: 1, drift: 1 },
    set: FIXED,
    top: "drift",
    act: null,
  },
  {
    id: "fair",
    say: L("Change the prize. At 12 coins the expected gain is exactly zero, and the game is fair. Below 12 the player loses in the long run."),
    fade: { ...NONE, long: 1, six: 1, pay: 1, mean: 1, short: 1, drift: 1 },
    set: OWN,
    top: "fair",
    act: "prize",
  },
  {
    id: "next",
    say: L("One number tells how a long game ends, whatever luck does on the way. The next page finds an average that does not depend on the size of the crowd at all."),
    fade: { long: 1, six: 1, pay: 1, mean: 1, short: 1, drift: 1, end: 1 },
    set: FIXED,
    top: null,
    act: null,
  },
];
