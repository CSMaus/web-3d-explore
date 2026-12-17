import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the rossler page of the chaos topic.
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * top: the line above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "pull" | "knob" | "cOne" | "cTwo" | "cChaos";

const NO_FADE: Fade = {};
const at = (step: number): Set => ({ step });

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "taffy",
    say: L("After Lorenz a question remained: what is the simplest rule that does the same? In 1976 Otto Rossler looked for it. His hint was a machine at a fair that pulls taffy: it stretches the mass and folds it over, again and again."),
    fade: NO_FADE,
    set: at(0),
    top: null,
    act: null,
  },
  {
    id: "raisins",
    say: L("Put two raisins side by side into the mass. After a few pulls they are far apart. Yet the mass never leaves the machine. Things move apart without going anywhere."),
    fade: NO_FADE,
    set: at(1),
    top: null,
    act: "pull",
  },
  {
    id: "path",
    say: L("His rule does to a point in space what the machine does to taffy. Most of the time the point circles outward in a flat spiral: that is the stretching. When it gets far out, it is thrown upward and dropped back near the middle: that is the folding."),
    fade: NO_FADE,
    set: at(2),
    top: null,
    act: null,
  },
  {
    id: "stretch",
    say: L("Follow a short row of neighbouring starts. Along the spiral the row is stretched. On the way back it is folded onto itself."),
    fade: NO_FADE,
    set: at(3),
    top: null,
    act: null,
  },
  {
    id: "dough",
    say: L("Stretch and fold, again and again. Neighbours are pulled apart, like the raisins, and yet the point never leaves a small region. This is the mechanism of chaos."),
    fade: NO_FADE,
    set: at(4),
    top: null,
    act: null,
  },
  {
    id: "peaks",
    say: L("Mark the height of every upward throw. The path in space becomes a plain list of numbers: peak after peak."),
    fade: NO_FADE,
    set: at(5),
    top: null,
    act: null,
  },
  {
    id: "knob",
    say: L("The rule has one setting, called c. It decides how far out the point may go before it is thrown up. A small c gives short, tame circuits."),
    fade: NO_FADE,
    set: at(6),
    top: null,
    act: "knob",
  },
  {
    id: "one",
    say: L("With the setting c = 2.5 every peak has the same height. The path closes after 1 loop."),
    fade: NO_FADE,
    set: at(7),
    top: null,
    act: "cOne",
  },
  {
    id: "double",
    say: L("At c = 3.5 the peaks alternate between 2 heights. At c = 4.1 they take 4 heights in turn."),
    fade: NO_FADE,
    set: at(8),
    top: null,
    act: "cTwo",
  },
  {
    id: "chaos",
    say: L("At c = 5.7 no height ever repeats."),
    fade: NO_FADE,
    set: at(9),
    top: null,
    act: "cChaos",
  },
  {
    id: "hump",
    say: L("Now plot each peak against the one before it. All the points fall on one curve with a single hump. So the height of one peak fixes the next. The motion in space obeys a rule for one number."),
    fade: NO_FADE,
    set: at(10),
    top: null,
    act: null,
  },
  {
    id: "next",
    say: L("A curve with one hump, applied again and again. The next page takes the simplest such rule and studies it alone."),
    fade: NO_FADE,
    set: at(11),
    top: null,
    act: null,
  },
];
