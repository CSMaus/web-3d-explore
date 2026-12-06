import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the lorenz page of the chaos topic.
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * top: the line above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = "model" | "wings" | "question" | "calm" | "twin" | "digits" | "gone" | "price" | "meaning" | "answer";
export type Act = "run" | "digits" | "heat";

const NO_FADE: Fade = {};
const at = (step: number): Set => ({ step });

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "model",
    say: L("In 1963 Edward Lorenz wrote a toy model of weather: a layer of fluid heated from below. Warm fluid rises, cools and sinks, so the layer rolls over. Three numbers describe it: how fast it rolls and how the heat is spread. The state is a point in space."),
    fade: NO_FADE,
    set: at(0),
    top: "model",
    act: null,
  },
  {
    id: "wings",
    say: L("The path has two wings. On one wing the layer rolls clockwise, on the other anticlockwise. A jump to the other wing means the roll has reversed."),
    fade: NO_FADE,
    set: at(1),
    top: "wings",
    act: null,
  },
  {
    id: "question",
    say: L("A forecast here is one question: which way will the layer be rolling at a given time? Nothing in the rule is random, so the same start always gives the same answer."),
    fade: NO_FADE,
    set: at(2),
    top: "question",
    act: null,
  },
  {
    id: "twin",
    say: L("Now take a second start that differs in the eighth decimal place. The two starts agree in 8 digits. No instrument could tell them apart."),
    fade: NO_FADE,
    set: at(3),
    top: "twin",
    act: null,
  },
  {
    id: "digits",
    say: L("Run both and count the digits in which the two states still agree. About every 2.5 units of time one more digit is lost."),
    fade: NO_FADE,
    set: at(4),
    top: "digits",
    act: "run",
  },
  {
    id: "gone",
    say: L("After about 23 units of time no digit is shared. From here on the two layers roll in the same direction only by coincidence."),
    fade: NO_FADE,
    set: at(5),
    top: "gone",
    act: null,
  },
  {
    id: "price",
    say: L("Measure the start 1000 times more exactly: 3 more digits. They buy only 7.5 more units of time. Every further digit costs as much and buys as little."),
    fade: NO_FADE,
    set: at(6),
    top: "price",
    act: "digits",
  },
  {
    id: "meaning",
    say: L("This is what chaos means in mathematics: an exact rule in which a tiny difference grows by a steady factor. It is why the weather cannot be forecast far beyond two weeks."),
    fade: NO_FADE,
    set: at(7),
    top: "meaning",
    act: null,
  },
  {
    id: "calm",
    say: L("Lower the heating. With medium heating the fluid settles into a steady roll, and the two starts stay together. Chaos needs strong enough heating."),
    fade: NO_FADE,
    set: at(8),
    top: "calm",
    act: "heat",
  },
  {
    id: "next",
    say: L("The wings are only the place where the paths live. Chaos is the lost digits. The next page shows how a path can pull its neighbours apart and still stay in one place."),
    fade: NO_FADE,
    set: at(9),
    top: "answer",
    act: null,
  },
];
