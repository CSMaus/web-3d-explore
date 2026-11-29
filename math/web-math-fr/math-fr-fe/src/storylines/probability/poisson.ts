import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the poisson page of the probability topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once; `own` 1 lets the
 * tape and the graph follow the reader's average number of calls. top: which line stands above the
 * picture. act: the one thing the reader can do on this step.
 */
export type Fade = {
  cut: number;
  piece: number;
  flaw: number;
  finer: number;
  limit: number;
  e: number;
  rate: number;
  next: number;
};
export type Set = { mean: number; own: number };
export type Top = "tape" | "cut" | "piece" | "flaw" | "finer" | "limit" | "e" | "rate";
export type Act = "finer" | "rate";

const NONE: Fade = { cut: 0, piece: 0, flaw: 0, finer: 0, limit: 0, e: 0, rate: 0, next: 0 };
const FIXED: Set = { mean: 3, own: 0 };
const OWN: Set = { mean: 3, own: 1 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "tape",
    say: L("Calls come at random moments, 3 a minute on average. Here are 20 minutes with 69 calls. Some minutes are crowded, and one has no call at all."),
    fade: NONE,
    set: FIXED,
    top: "tape",
    act: null,
  },
  {
    id: "cut",
    say: L("How often is a minute silent? Take one minute and cut it into 6 pieces of 10 seconds."),
    fade: { ...NONE, cut: 1 },
    set: FIXED,
    top: "cut",
    act: null,
  },
  {
    id: "piece",
    say: L("3 calls over 6 pieces: a piece gets a call 1 time in 2. Silence means 6 empty pieces in a row. That is a half multiplied 6 times: 0.016."),
    fade: { ...NONE, cut: 1, piece: 1 },
    set: FIXED,
    top: "piece",
    act: null,
  },
  {
    id: "flaw",
    say: L("The count is rough, because two calls can fall into one piece. Smaller pieces fix that. 60 pieces of a second each give 0.046."),
    fade: { ...NONE, cut: 1, piece: 1, flaw: 1 },
    set: FIXED,
    top: "flaw",
    act: null,
  },
  {
    id: "finer",
    say: L("Cut finer. With 600 pieces the chance is 0.0494, with 6000 it is 0.0497. It stops moving."),
    fade: { ...NONE, cut: 1, piece: 1, flaw: 1, finer: 1 },
    set: FIXED,
    top: "finer",
    act: "finer",
  },
  {
    id: "limit",
    say: L("It settles at 0.0498, about 1 minute in 20. That fits the tape: 1 silent minute among the 20."),
    fade: { ...NONE, cut: 1, piece: 1, flaw: 1, finer: 1, limit: 1 },
    set: FIXED,
    top: "limit",
    act: null,
  },
  {
    id: "e",
    say: L("For 1 call a minute the same cutting settles at 0.368. That is 1 divided by e, and e is about 2.718. With 3 calls a minute the division by e happens 3 times."),
    fade: { ...NONE, cut: 1, piece: 1, flaw: 1, finer: 1, limit: 1, e: 1 },
    set: FIXED,
    top: "e",
    act: null,
  },
  {
    id: "rate",
    say: L("Change the average number of calls. The busier the line, the rarer the silence."),
    fade: { ...NONE, cut: 1, piece: 1, flaw: 1, finer: 1, limit: 1, e: 1, rate: 1 },
    set: OWN,
    top: "rate",
    act: "rate",
  },
  {
    id: "next",
    say: L("Rare random events of any kind are counted this way: misprints, accidents, decaying atoms. The next page asks about the gaps between calls, and for that a probability has to become an area."),
    fade: { ...NONE, cut: 1, piece: 1, flaw: 1, finer: 1, limit: 1, e: 1, rate: 1, next: 1 },
    set: OWN,
    top: null,
    act: null,
  },
];
