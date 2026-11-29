import type { Meta, StoryObj } from "@storybook/react-vite";
import { Plot } from "@/components/Plot";
import { UNIT } from "@/lib/panes";
import { DEFAULTS, applyAct, build, draw } from "@/scenes/probability/bins";
import { STEPS } from "@/storylines/probability/bins";

const meta: Meta = { title: "Scenes/Probability/Bins" };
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

export const Marks: StoryObj = { render: () => <Scene id="marks" /> };
export const Exact: StoryObj = { render: () => <Scene id="exact" /> };
export const Stretch: StoryObj = { render: () => <Scene id="stretch" /> };
export const Narrow: StoryObj = { render: () => <Scene id="narrow" /> };
export const Density: StoryObj = { render: () => <Scene id="density" /> };
export const Curve: StoryObj = { render: () => <Scene id="curve" /> };
export const Area: StoryObj = { render: () => <Scene id="area" /> };
export const Border: StoryObj = { render: () => <Scene id="border" /> };
export const Next: StoryObj = { render: () => <Scene id="next" /> };
