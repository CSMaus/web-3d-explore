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
export type Top = "desk" | "model" | "wings" | "question" | "calm" | "twin" | "digits" | "gone" | "price" | "meaning" | "butterfly" | "answer";
export type Act = "run" | "digits" | "heat" | "heatLow" | "heatMid" | "heatHigh";

const NO_FADE: Fade = {};
const at = (step: number): Set => ({ step });

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "desk",
    say: L("In 1961 the meteorologist Edward Lorenz ran a small model of the weather on a computer the size of a desk. The machine printed its numbers on a paper strip, step after step."),
    fade: NO_FADE,
    set: at(0),
    top: "desk",
    act: null,
  },
  {
    id: "coffee",
    say: L("He wanted to see one run again. To save time he typed in numbers from the middle of an old printout, started the machine and went for coffee. An hour later the new weather had nothing in common with the old."),
    fade: NO_FADE,
    set: at(1),
    top: null,
    act: null,
  },
  {
    id: "rounding",
    say: L("The cause was on the printout. The machine kept the number 0.506127 and printed 0.506. He had typed the rounded one. A difference in the fourth decimal place had changed everything."),
    fade: NO_FADE,
    set: at(2),
    top: null,
    act: null,
  },
  {
    id: "pot",
    say: L("To find out why, Lorenz cut his model down to the simplest case: a pot of water on a stove. Three numbers describe it."),
    fade: NO_FADE,
    set: at(3),
    top: null,
    act: null,
  },
  {
    id: "still",
    say: L("Over a weak flame the heat passes up through the water, and the water stays still."),
    fade: NO_FADE,
    set: at(4),
    top: null,
    act: "heatLow",
  },
  {
    id: "roll",
    say: L("Turn the flame up. Warm water at the bottom is lighter and rises. At the top it cools, grows heavier and sinks. The water goes round in a steady roll."),
    fade: NO_FADE,
    set: at(5),
    top: null,
    act: "heatMid",
  },
  {
    id: "wild",
    say: L("Turn it up further. The roll speeds up, slows, stops and starts turning the other way, in no regular order."),
    fade: NO_FADE,
    set: at(6),
    top: null,
    act: "heatHigh",
  },
  {
    id: "model",
    say: L("The three numbers are how fast the water rolls and two measures of how the heat is spread. Together they are the state of the pot, and the state is a point in space. As the water moves, the point moves."),
    fade: NO_FADE,
    set: at(7),
    top: "model",
    act: null,
  },
  {
    id: "wings",
    say: L("The path of the point has two wings. On one wing the water rolls one way, on the other wing the other way. A jump to the other wing is a reversal of the roll."),
    fade: NO_FADE,
    set: at(8),
    top: "wings",
    act: null,
  },
  {
    id: "question",
    say: L("A forecast here is one question: which way will the layer be rolling at a given time? Nothing in the rule is random, so the same start always gives the same answer."),
    fade: NO_FADE,
    set: at(9),
    top: "question",
    act: null,
  },
  {
    id: "twin",
    say: L("Now his accident, repeated on purpose. Take two identical pots. In the second the water is warmer by one hundred-millionth of a degree. No thermometer could tell them apart."),
    fade: NO_FADE,
    set: at(10),
    top: "twin",
    act: null,
  },
  {
    id: "digits",
    say: L("Light both stoves. At first the two rolls turn exactly together. But the difference between the pots grows: about 10 times with every 3 turns of the roll."),
    fade: NO_FADE,
    set: at(11),
    top: "digits",
    act: "run",
  },
  {
    id: "gone",
    say: L("After about 24 turns the difference is as large as the motion itself. One roll turns left while the other turns right. From here on the two pots have nothing in common."),
    fade: NO_FADE,
    set: at(12),
    top: "gone",
    act: null,
  },
  {
    id: "price",
    say: L("Use a thermometer 1000 times more exact. The pots stay together only about 8 turns longer. Each tenfold gain in accuracy buys the same 3 turns."),
    fade: NO_FADE,
    set: at(13),
    top: "price",
    act: "digits",
  },
  {
    id: "meaning",
    say: L("This is what chaos means in mathematics: an exact rule in which a tiny difference grows by a steady factor. It is why the weather cannot be forecast far beyond two weeks."),
    fade: NO_FADE,
    set: at(14),
    top: "meaning",
    act: null,
  },
  {
    id: "butterfly",
    say: L("In 1972 Lorenz put it as a question: does the flap of a butterfly's wings in Brazil set off a tornado in Texas? The name stuck: the butterfly effect."),
    fade: NO_FADE,
    set: at(15),
    top: "butterfly",
    act: null,
  },
  {
    id: "calm",
    say: L("Go back to the medium flame. The water settles into a steady roll, and the two pots stay together for good. Chaos needs a strong enough flame."),
    fade: NO_FADE,
    set: at(16),
    top: "calm",
    act: "heat",
  },
  {
    id: "next",
    say: L("The two wings are only the place where the point lives. Chaos is the growing difference. The next page shows how a path can pull its neighbours apart and still stay in one place."),
    fade: NO_FADE,
    set: at(17),
    top: "answer",
    act: null,
  },
];
