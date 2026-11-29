import type { Meta, StoryObj } from "@storybook/react-vite";
import { Plot } from "@/components/Plot";
import { UNIT } from "@/lib/panes";
import { DEFAULTS, applyAct, build, draw } from "@/scenes/probability/doors";
import { STEPS } from "@/storylines/probability/doors";

const meta: Meta = { title: "Scenes/Probability/Doors" };
export default meta;

const DATA = build(DEFAULTS);

function Scene({ id }: { id: string }) {
  const step = STEPS.find((s) => s.id === id) ?? STEPS[0];
  const set = applyAct(step.set);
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
export const Even: StoryObj = { render: () => <Scene id="even" /> };
export const First: StoryObj = { render: () => <Scene id="first" /> };
export const Forced: StoryObj = { render: () => <Scene id="forced" /> };
export const Cases: StoryObj = { render: () => <Scene id="cases" /> };
export const Play: StoryObj = { render: () => <Scene id="play" /> };
export const Hundred: StoryObj = { render: () => <Scene id="hundred" /> };
export const Rule: StoryObj = { render: () => <Scene id="rule" /> };
export const Next: StoryObj = { render: () => <Scene id="next" /> };
