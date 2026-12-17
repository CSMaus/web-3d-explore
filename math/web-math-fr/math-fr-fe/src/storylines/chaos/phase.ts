import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the phase page of the chaos topic.
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * top: the line above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "friction" | "click" | "hares";

const NO_FADE: Fade = {};
const at = (step: number): Set => ({ step });

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "two",
    say: L("To know what a swing does next, its position is not enough. At the lowest place it may be at rest or flying through. Two numbers are needed: where it is and how fast it moves. Together they are called the state."),
    fade: NO_FADE,
    set: at(0),
    top: null,
    act: null,
  },
  {
    id: "chain",
    say: L("Gravity pulls the swing back, and the pull sets its acceleration. The acceleration changes the speed. The speed changes the position. It is the chain from the first page, and the rule now ties two quantities together."),
    fade: NO_FADE,
    set: at(1),
    top: null,
    act: null,
  },
  {
    id: "graphs",
    say: L("Follow one swing on two graphs against time: position above, speed below. Where the position is farthest out, the speed is zero. Where the swing passes the bottom, the speed is greatest."),
    fade: NO_FADE,
    set: at(2),
    top: null,
    act: null,
  },
  {
    id: "point",
    say: L("Now put the position along the bottom and the speed up the side. The two graphs fold into one moving point. Time has no axis here: time is the motion of the point."),
    fade: NO_FADE,
    set: at(3),
    top: null,
    act: null,
  },
  {
    id: "loop",
    say: L("Without friction the swing repeats for ever, and the point goes round a closed loop. One trip round is one full swing."),
    fade: NO_FADE,
    set: at(4),
    top: null,
    act: null,
  },
  {
    id: "friction",
    say: L("Add friction. Each swing is smaller than the last, and the point spirals inward to the centre: the swing at rest."),
    fade: NO_FADE,
    set: at(5),
    top: null,
    act: "friction",
  },
  {
    id: "pieces",
    say: L("Every place on this plane has its short piece, as on the last page: where a state there is heading. The picture is called the phase plane."),
    fade: NO_FADE,
    set: at(6),
    top: null,
    act: null,
  },
  {
    id: "click",
    say: L("Click anywhere to place a start and watch where it goes. With friction every start ends at the same point."),
    fade: NO_FADE,
    set: at(7),
    top: null,
    act: "click",
  },
  {
    id: "pumped",
    say: L("A child who pumps a swing with the legs makes small swings larger, and air drag makes large swings smaller. From any start the motion settles on the same loop. A clock pendulum does this too."),
    fade: NO_FADE,
    set: at(8),
    top: null,
    act: null,
  },
  {
    id: "furs",
    say: L("For about 90 years the Hudson's Bay Company in Canada recorded how many hare and lynx furs trappers brought in. Both counts rise and fall in waves about 10 years long, and the lynx wave comes a little after the hare wave."),
    fade: NO_FADE,
    set: at(9),
    top: null,
    act: null,
  },
  {
    id: "hares",
    say: L("The reason is a rule of the same kind as for the swing. More hares feed more lynxes. More lynxes eat the hares. Fewer hares starve the lynxes, and the hares return. Put hares along the bottom and lynxes up the side: the two counts circle a loop."),
    fade: NO_FADE,
    set: at(10),
    top: null,
    act: "hares",
  },
  {
    id: "next",
    say: L("On a plane a state can only come to rest or circle a loop, because two paths never cross. A place that draws nearby states in is called an attractor. The next page asks how a computer follows such rules without drifting off."),
    fade: NO_FADE,
    set: at(11),
    top: null,
    act: null,
  },
];
