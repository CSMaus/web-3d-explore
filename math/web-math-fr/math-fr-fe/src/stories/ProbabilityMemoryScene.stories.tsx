import type { Meta, StoryObj } from "@storybook/react-vite";
import { Plot } from "@/components/Plot";
import { UNIT } from "@/lib/panes";
import { DEFAULTS, applyAct, build, draw } from "@/scenes/probability/memory";
import { STEPS } from "@/storylines/probability/memory";

const meta: Meta = { title: "Scenes/Probability/Memory" };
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

export const Hook: StoryObj = { render: () => <Scene id="hook" /> };
export const Claim: StoryObj = { render: () => <Scene id="claim" /> };
export const All: StoryObj = { render: () => <Scene id="all" /> };
export const Take: StoryObj = { render: () => <Scene id="take" /> };
export const Shift: StoryObj = { render: () => <Scene id="shift" /> };
export const Same: StoryObj = { render: () => <Scene id="same" /> };
export const Change: StoryObj = { render: () => <Scene id="change" /> };
export const Bus: StoryObj = { render: () => <Scene id="bus" /> };
export const Next: StoryObj = { render: () => <Scene id="next" /> };
