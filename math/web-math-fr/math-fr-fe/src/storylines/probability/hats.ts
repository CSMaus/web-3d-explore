import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the hats page of the probability topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once.
 * top: which line stands above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = {
  shuffle: number;
  average: number;
  guest: number;
  sum: number;
  any: number;
  none: number;
  end: number;
};
export type Set = { guests: number };
export type Top = "setup" | "shuffle" | "average" | "guest" | "sum" | "any" | "none";
export type Act = "shuffle" | "guests";

const NONE: Fade = { shuffle: 0, average: 0, guest: 0, sum: 0, any: 0, none: 0, end: 0 };
const TEN: Set = { guests: 10 };
const MANY: Set = { guests: 1000 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "setup",
    say: L("10 guests leave their hats at the door. On the way out the hats are handed back at random."),
    fade: NONE,
    set: TEN,
    top: "setup",
    act: null,
  },
  {
    id: "shuffle",
    say: L("Shuffle a few times and count the guests with their own hat. Often it is 1 or none, sometimes 2 or 3."),
    fade: { ...NONE, shuffle: 1 },
    set: TEN,
    top: "shuffle",
    act: "shuffle",
  },
  {
    id: "average",
    say: L("Over many shuffles the average is 1 match. The surprise is that it stays 1 for 3 guests, for 10 and for 1000."),
    fade: { ...NONE, shuffle: 1, average: 1 },
    set: TEN,
    top: "average",
    act: null,
  },
  {
    id: "guest",
    say: L("The reason shows on one guest. With 10 hats, the right one comes 1 time in 10."),
    fade: { ...NONE, shuffle: 1, average: 1, guest: 1 },
    set: TEN,
    top: "guest",
    act: null,
  },
  {
    id: "sum",
    say: L("So each of the 10 guests brings a tenth of a match on average. 10 tenths make 1."),
    fade: { ...NONE, shuffle: 1, average: 1, guest: 1, sum: 1 },
    set: TEN,
    top: "sum",
    act: null,
  },
  {
    id: "any",
    say: L("With 1000 guests each brings a thousandth, and there are 1000 of them. The sum is 1 again. Averages can be added even though the guests depend on each other."),
    fade: { ...NONE, shuffle: 1, average: 1, guest: 1, sum: 1, any: 1 },
    set: MANY,
    top: "any",
    act: "guests",
  },
  {
    id: "none",
    say: L("A second fact hides here. The chance that nobody gets the own hat settles near 37 in 100. That is 1 divided by the number e."),
    fade: { ...NONE, shuffle: 1, average: 1, guest: 1, sum: 1, any: 1, none: 1 },
    set: MANY,
    top: "none",
    act: null,
  },
  {
    id: "next",
    say: L("An average can be found piece by piece, without knowing the whole picture. The next page adds up many small random pushes and watches what shape the sum takes."),
    fade: { ...NONE, shuffle: 1, average: 1, guest: 1, sum: 1, any: 1, none: 1, end: 1 },
    set: MANY,
    top: null,
    act: null,
  },
];
