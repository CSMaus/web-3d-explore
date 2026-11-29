import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the walks page of the probability topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once: the tosses of a
 * whole line. top: which line stands above the picture. act: the one thing the reader can do on
 * this step.
 */
export type Fade = {
  guess: number;
  many: number;
  root: number;
  lead: number;
  shares: number;
  more: number;
  next: number;
};
export type Set = { tosses: number };
export type Top = "step" | "guess" | "many" | "root" | "lead" | "shares" | "more";
export type Act = "start" | "more";

const NONE: Fade = { guess: 0, many: 0, root: 0, lead: 0, shares: 0, more: 0, next: 0 };
const WHOLE: Set = { tosses: 400 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "step",
    say: L("A fair coin is tossed. Heads adds 1 to the score, tails takes 1 away. The line shows the score toss after toss."),
    fade: NONE,
    set: WHOLE,
    top: "step",
    act: null,
  },
  {
    id: "guess",
    say: L("A fair coin favours nobody. So the line might be expected to stay near zero and cross it often."),
    fade: { ...NONE, guess: 1 },
    set: WHOLE,
    top: "guess",
    act: null,
  },
  {
    id: "many",
    say: L("Start many such lines. After 400 tosses they are spread wide: a typical distance from zero is 20."),
    fade: { ...NONE, guess: 1, many: 1 },
    set: WHOLE,
    top: "many",
    act: "start",
  },
  {
    id: "root",
    say: L("The spread grows as the square root of the number of tosses: 10 after 100 tosses, 20 after 400, 100 after 10 000. It grows without limit, only more and more slowly."),
    fade: { ...NONE, guess: 1, many: 1, root: 1 },
    set: WHOLE,
    top: "root",
    act: null,
  },
  {
    id: "lead",
    say: L("Now watch one line. It crosses zero rarely. One side takes the lead and keeps it for most of the game."),
    fade: { ...NONE, guess: 1, many: 1, root: 1, lead: 1 },
    set: WHOLE,
    top: "lead",
    act: null,
  },
  {
    id: "shares",
    say: L("Find for every line the share of time it spent above zero. Shares near a half are the rarest. Nearly always above and nearly always below are the most common."),
    fade: { ...NONE, guess: 1, many: 1, root: 1, lead: 1, shares: 1 },
    set: WHOLE,
    top: "shares",
    act: null,
  },
  {
    id: "more",
    say: L("Run new lines and watch which columns grow first."),
    fade: { ...NONE, guess: 1, many: 1, root: 1, lead: 1, shares: 1, more: 1 },
    set: WHOLE,
    top: "more",
    act: "more",
  },
  {
    id: "next",
    say: L("A fair game does not mean an even game. Long leads are normal. The next page puts two walls around this line: a goal and ruin."),
    fade: { guess: 1, many: 1, root: 1, lead: 1, shares: 1, more: 1, next: 1 },
    set: WHOLE,
    top: null,
    act: null,
  },
];
