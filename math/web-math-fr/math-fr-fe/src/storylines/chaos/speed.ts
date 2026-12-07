import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the speed page of the chaos topic.
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * top: the line above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = "answer";
export type Act = "fast" | "moment" | "pieces";

const NO_FADE: Fade = {};
const at = (step: number): Set => ({ step });

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "dials",
    say: L("A car has two dials. The odometer shows how far it has gone. The speedometer shows how fast that distance is growing right now."),
    fade: NO_FADE,
    set: at(0),
    top: null,
    act: null,
  },
  {
    id: "steady",
    say: L("At a steady 20 metres a second, which is 72 kilometres an hour, the car covers 20 metres every second. The graph of distance against time is a straight line."),
    fade: NO_FADE,
    set: at(1),
    top: null,
    act: null,
  },
  {
    id: "steep",
    say: L("A faster car covers more in the same second, and its line is steeper. The steepness of the distance graph is the speed."),
    fade: NO_FADE,
    set: at(2),
    top: null,
    act: "fast",
  },
  {
    id: "brake",
    say: L("Now the car brakes: 20 metres a second, then 15, 10, 5, and it stops after 4 seconds. The graph bends, because each second adds less than the one before."),
    fade: NO_FADE,
    set: at(3),
    top: null,
    act: null,
  },
  {
    id: "moment",
    say: L("At any moment the speedometer still shows one number. On the graph it is the steepness at that very point: the short straight piece the graph would follow if the speed stayed as it is."),
    fade: NO_FADE,
    set: at(4),
    top: null,
    act: "moment",
  },
  {
    id: "term",
    say: L("This number, the speed of change at one moment, is called the derivative. The derivative of the distance is the speed."),
    fade: NO_FADE,
    set: at(5),
    top: null,
    act: null,
  },
  {
    id: "second",
    say: L("The speed changes too. Here it falls by 5 metres a second every second. How fast the speed changes is called acceleration. While braking it is negative."),
    fade: NO_FADE,
    set: at(6),
    top: null,
    act: null,
  },
  {
    id: "reverse",
    say: L("Now the reverse task. Only the speedometer is known. How far does the car go while braking? Taking 20 metres a second for all 4 seconds gives 80 metres. That is wrong: the speed was falling."),
    fade: NO_FADE,
    set: at(7),
    top: null,
    act: null,
  },
  {
    id: "pieces",
    say: L("Take the speed afresh every second: 20 + 15 + 10 + 5 = 50 metres. Every half second gives 45. The shorter the pieces, the closer to the true 40 metres."),
    fade: NO_FADE,
    set: at(8),
    top: null,
    act: "pieces",
  },
  {
    id: "next",
    say: L("Finding the path from the speed is the subject of this whole topic. On the next page the speed is not read from a dial. It depends on the quantity itself."),
    fade: NO_FADE,
    set: at(9),
    top: "answer",
    act: null,
  },
];
