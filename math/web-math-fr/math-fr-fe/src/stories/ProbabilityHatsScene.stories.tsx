import type { Meta, StoryObj } from "@storybook/react-vite";
import { Plot } from "@/components/Plot";
import { UNIT } from "@/lib/panes";
import { DEFAULTS, applyAct, build, draw } from "@/scenes/probability/hats";
import { STEPS } from "@/storylines/probability/hats";

const meta: Meta = { title: "Scenes/Probability/Hats" };
export default meta;

const DATA = build(DEFAULTS);

function Scene({ id }: { id: string }) {
  const step = STEPS.find((s) => s.id === id) ?? STEPS[0];
  const set = applyAct(step.set, DEFAULTS, step.act);
  return (
    <div data-slot="plot" className="h-[420px] w-[720px] max-w-full overflow-hidden">
      <Plot
        className="h-full w-full"
        box={UNIT}
        deps={[step]}
        draw={(pen) => draw(pen, DATA, step.fade, set, 0, false)}
      />
    </div>
  );
}

export const Setup: StoryObj = { render: () => <Scene id="setup" /> };
export const Shuffle: StoryObj = { render: () => <Scene id="shuffle" /> };
export const Average: StoryObj = { render: () => <Scene id="average" /> };
export const Guest: StoryObj = { render: () => <Scene id="guest" /> };
export const Sum: StoryObj = { render: () => <Scene id="sum" /> };
export const Any: StoryObj = { render: () => <Scene id="any" /> };
export const Nobody: StoryObj = { render: () => <Scene id="none" /> };
export const Next: StoryObj = { render: () => <Scene id="next" /> };
