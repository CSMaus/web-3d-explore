import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef } from "react";
import { Plot } from "@/components/Plot";
import { UNIT } from "@/lib/panes";
import { useStoryClock } from "@/lib/storyClock";
import { DEFAULTS, applyAct, build, draw } from "@/scenes/probability/dice";
import { STEPS } from "@/storylines/probability/dice";

const meta: Meta = { title: "Scenes/Probability/Dice" };
export default meta;

const DATA = build(DEFAULTS);

function Scene({ id }: { id: string }) {
  const host = useRef<HTMLDivElement | null>(null);
  const clock = useStoryClock(host);
  const step = STEPS.find((s) => s.id === id) ?? STEPS[0];
  const set = applyAct(step.set, DEFAULTS, step.act);
  return (
    <div ref={host} data-slot="plot" className="h-[420px] w-[720px] max-w-full overflow-hidden">
      <Plot
        className="h-full w-full"
        box={UNIT}
        deps={[step, clock.time]}
        draw={(pen) => draw(pen, DATA, step.fade, set, clock.time)}
      />
    </div>
  );
}

export const Throws: StoryObj = { render: () => <Scene id="throws" /> };
export const One: StoryObj = { render: () => <Scene id="one" /> };
export const Pair: StoryObj = { render: () => <Scene id="pair" /> };
export const Grid: StoryObj = { render: () => <Scene id="grid" /> };
export const Cell: StoryObj = { render: () => <Scene id="cell" /> };
export const Count: StoryObj = { render: () => <Scene id="count" /> };
export const Pick: StoryObj = { render: () => <Scene id="pick" /> };
export const Stack: StoryObj = { render: () => <Scene id="stack" /> };
export const Chance: StoryObj = { render: () => <Scene id="chance" /> };
export const Next: StoryObj = { render: () => <Scene id="next" /> };
