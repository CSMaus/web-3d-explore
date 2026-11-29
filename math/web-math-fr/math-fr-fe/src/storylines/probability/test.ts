import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the test page of the probability topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once; `own` 1 lets the
 * reader's illness rate stand, 0 holds 1 ill person in 1000. top: which line stands above the
 * picture. act: the one thing the reader can do on this step.
 */
export type Fade = {
  town: number;
  ill: number;
  found: number;
  wrong: number;
  group: number;
  share: number;
  rule: number;
  common: number;
  again: number;
  end: number;
};
export type Set = { own: number };
export type Top = "hook" | "town" | "ill" | "found" | "false" | "group" | "share" | "rule" | "common" | "again";
export type Act = "common" | "again";

const NONE: Fade = { town: 0, ill: 0, found: 0, wrong: 0, group: 0, share: 0, rule: 0, common: 0, again: 0, end: 0 };
const FIXED: Set = { own: 0 };
const OWN: Set = { own: 1 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "hook",
    say: L("A test for a rare illness finds 99 of 100 ill people. On healthy people it is wrong 5 times in 100. One person's result is positive. The first thought is that this person is almost surely ill, and it is wrong."),
    fade: NONE,
    set: FIXED,
    top: "hook",
    act: null,
  },
  {
    id: "town",
    say: L("The first thought looks only at the test. It also matters how rare the illness is. A whole town shows it: 100 000 people, one dot for each."),
    fade: { ...NONE, town: 1 },
    set: FIXED,
    top: "town",
    act: null,
  },
  {
    id: "ill",
    say: L("1 person in 1000 is ill. In the whole town that is 100 people. The other 99 900 are healthy."),
    fade: { ...NONE, town: 1, ill: 1 },
    set: FIXED,
    top: "ill",
    act: null,
  },
  {
    id: "found",
    say: L("Now everyone takes the test. First the ill: of 100 it finds 99 and misses 1."),
    fade: { ...NONE, town: 1, ill: 1, found: 1 },
    set: FIXED,
    top: "found",
    act: null,
  },
  {
    id: "false",
    say: L("Then the healthy. 5 mistakes in 100 look small. But there are 99 900 healthy people, and 4995 of them get a false positive."),
    fade: { ...NONE, town: 1, ill: 1, found: 1, wrong: 1 },
    set: FIXED,
    top: "false",
    act: null,
  },
  {
    id: "group",
    say: L("Here is everyone the test called ill. 99 of them are ill and 4995 are healthy."),
    fade: { ...NONE, town: 1, ill: 1, found: 1, wrong: 1, group: 1 },
    set: FIXED,
    top: "group",
    act: null,
  },
  {
    id: "share",
    say: L("The person from the first step knows one thing: being in this group. The chance of being ill is the share of the ill in it: 99 of 5094. That is under 2 in 100."),
    fade: { ...NONE, town: 1, ill: 1, found: 1, wrong: 1, group: 1, share: 1 },
    set: FIXED,
    top: "share",
    act: null,
  },
  {
    id: "rule",
    say: L("This count is Bayes' rule: the ill with a positive result, divided by everyone with a positive result. It needs two numbers: how accurate the test is, and how common the illness was before any test."),
    fade: { ...NONE, town: 1, ill: 1, found: 1, wrong: 1, group: 1, share: 1, rule: 1 },
    set: FIXED,
    top: "rule",
    act: null,
  },
  {
    id: "common",
    say: L("Change how common the illness is. At 1 ill person in 10 the same test is right about 2 times in 3. The test did not change. What was known beforehand did."),
    fade: { ...NONE, town: 1, ill: 1, found: 1, wrong: 1, group: 1, share: 1, rule: 1, common: 1 },
    set: OWN,
    top: "common",
    act: "common",
  },
  {
    id: "again",
    say: L("The rule keeps working. Test everyone with a positive result a second time. After a second positive the chance is 28 in 100, after a third it is 88 in 100. Each new piece of information recounts the chance."),
    fade: { ...NONE, town: 1, ill: 1, found: 1, wrong: 1, group: 1, share: 1, rule: 1, common: 1, again: 1 },
    set: FIXED,
    top: "again",
    act: "again",
  },
  {
    id: "next",
    say: L("How far to trust new information depends on what was known before it. The next page solves the puzzle of three doors with the same rule: a host who opens a door is also giving information."),
    fade: { town: 1, ill: 1, found: 1, wrong: 1, group: 1, share: 1, rule: 1, common: 1, again: 1, end: 1 },
    set: FIXED,
    top: null,
    act: null,
  },
];
