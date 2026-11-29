import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the doors page of the probability topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once.
 * top: which line stands above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = {
  even: number;
  first: number;
  forced: number;
  cases: number;
  play: number;
  hundred: number;
  rule: number;
  end: number;
};
export type Set = { doors: number };
export type Top = "setup" | "even" | "first" | "cases" | "play" | "hundred" | "rule";
export type Act = "play";

const NONE: Fade = { even: 0, first: 0, forced: 0, cases: 0, play: 0, hundred: 0, rule: 0, end: 0 };
const FEW: Set = { doors: 3 };
const MANY: Set = { doors: 100 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "setup",
    say: L("A prize is behind 1 of 3 doors. The player picks a door. The host knows where the prize is; he opens one of the other two doors, and it is empty. Then he offers a swap."),
    fade: NONE,
    set: FEW,
    top: "setup",
    act: null,
  },
  {
    id: "even",
    say: L("Two doors are left, so the chances look equal: 1 in 2. They are not. Swapping wins 2 times in 3."),
    fade: { ...NONE, even: 1 },
    set: FEW,
    top: "even",
    act: null,
  },
  {
    id: "first",
    say: L("At the first pick nothing is known, so the picked door has the prize 1 time in 3. The other two doors together have it 2 times in 3."),
    fade: { ...NONE, even: 1, first: 1 },
    set: FEW,
    top: "first",
    act: null,
  },
  {
    id: "forced",
    say: L("The host never opens the prize door. If the prize is behind one of his two doors, he has no choice: he must leave exactly that door closed."),
    fade: { ...NONE, even: 1, first: 1, forced: 1 },
    set: FEW,
    top: null,
    act: null,
  },
  {
    id: "cases",
    say: L("Go through the 3 equally likely cases. In 1 the first pick was right, and swapping loses. In the other 2 the host has pointed at the prize, and swapping wins."),
    fade: { ...NONE, even: 1, first: 1, forced: 1, cases: 1 },
    set: FEW,
    top: "cases",
    act: null,
  },
  {
    id: "play",
    say: L("Play many rounds, always swapping or always staying. Swapping wins about 2 rounds in 3."),
    fade: { ...NONE, even: 1, first: 1, forced: 1, cases: 1, play: 1 },
    set: FEW,
    top: "play",
    act: "play",
  },
  {
    id: "hundred",
    say: L("It is easier to believe with 100 doors. The player picks one, and the host opens 98 empty doors and leaves one closed. He walked past that single door for a reason."),
    fade: { ...NONE, even: 1, first: 1, forced: 1, cases: 1, play: 1, hundred: 1 },
    set: MANY,
    top: "hundred",
    act: null,
  },
  {
    id: "rule",
    say: L("This is the rule from the test page. The host's move is new information. The first door keeps its 1 in 3, and everything the other doors had moves to the one he left closed."),
    fade: { ...NONE, even: 1, first: 1, forced: 1, cases: 1, play: 1, hundred: 1, rule: 1 },
    set: FEW,
    top: "rule",
    act: null,
  },
  {
    id: "next",
    say: L("A door opened by someone who knows is information. A door opened at random would change nothing in favour of swapping. The next page turns to money: a game looks profitable, and the question is what it pays on average."),
    fade: { ...NONE, even: 1, first: 1, forced: 1, cases: 1, play: 1, hundred: 1, rule: 1, end: 1 },
    set: MANY,
    top: null,
    act: null,
  },
];
