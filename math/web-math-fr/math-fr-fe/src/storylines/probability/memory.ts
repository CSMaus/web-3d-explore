import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the memory page of the probability topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once: the time already
 * waited, in minutes. top: which line stands above the picture. act: the one thing the reader can do
 * on this step.
 */
export type Fade = {
  claim: number;
  all: number;
  take: number;
  shift: number;
  same: number;
  bus: number;
  next: number;
};
export type Set = { waited: number };
export type Top = "hook" | "claim" | "all" | "take" | "shift" | "same" | "change" | "bus";
export type Act = "waited";

const NONE: Fade = { claim: 0, all: 0, take: 0, shift: 0, same: 0, bus: 0, next: 0 };
const TEN: Set = { waited: 10 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "hook",
    say: L("Free taxis pass at random, one every 10 minutes on average. Someone has stood there for 10 minutes already. It feels as if a taxi is due."),
    fade: NONE,
    set: TEN,
    top: "hook",
    act: null,
  },
  {
    id: "claim",
    say: L("It is not. The wait ahead is still 10 minutes on average, exactly as at the start."),
    fade: { ...NONE, claim: 1 },
    set: TEN,
    top: "claim",
    act: null,
  },
  {
    id: "all",
    say: L("Check it on 10 000 waits. Their curve is the one from the previous page: many short waits, few long ones."),
    fade: { ...NONE, claim: 1, all: 1 },
    set: TEN,
    top: "all",
    act: null,
  },
  {
    id: "take",
    say: L("Keep only the people who have waited 10 minutes and are still waiting. There are 3692 of them."),
    fade: { ...NONE, claim: 1, all: 1, take: 1 },
    set: TEN,
    top: "take",
    act: null,
  },
  {
    id: "shift",
    say: L("For them the clock starts again, so their part of the curve slides back to zero."),
    fade: { ...NONE, claim: 1, all: 1, take: 1, shift: 1 },
    set: TEN,
    top: "shift",
    act: null,
  },
  {
    id: "same",
    say: L("It is lower, because they are fewer. Stretched to full height, it lies exactly on the first curve. Their average wait ahead is 10 minutes."),
    fade: { ...NONE, claim: 1, all: 1, take: 1, shift: 1, same: 1 },
    set: TEN,
    top: "same",
    act: null,
  },
  {
    id: "change",
    say: L("Change the time already waited: 5 minutes, 20, 30. The remaining curve is always the same."),
    fade: { ...NONE, claim: 1, all: 1, take: 1, shift: 1, same: 1 },
    set: TEN,
    top: "change",
    act: "waited",
  },
  {
    id: "bus",
    say: L("A bus on a timetable behaves differently. If it comes every 20 minutes and 10 have passed, at most 10 are left. A timetable remembers the last bus. Random taxis remember nothing."),
    fade: { ...NONE, claim: 1, all: 1, take: 1, shift: 1, same: 1, bus: 1 },
    set: TEN,
    top: "bus",
    act: null,
  },
  {
    id: "next",
    say: L("Events that come at random moments have no memory. The next page follows something that does carry its past along: a running score."),
    fade: { ...NONE, claim: 1, all: 1, take: 1, shift: 1, same: 1, bus: 1, next: 1 },
    set: TEN,
    top: null,
    act: null,
  },
];
