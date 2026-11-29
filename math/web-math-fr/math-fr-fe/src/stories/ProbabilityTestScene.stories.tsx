import type { Meta, StoryObj } from "@storybook/react-vite";
import { Plot } from "@/components/Plot";
import { UNIT } from "@/lib/panes";
import { DEFAULTS, applyAct, build, draw } from "@/scenes/probability/test";
import { STEPS } from "@/storylines/probability/test";

const meta: Meta = { title: "Scenes/Probability/Test" };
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

export const Hook: StoryObj = { render: () => <Scene id="hook" /> };
export const Town: StoryObj = { render: () => <Scene id="town" /> };
export const Ill: StoryObj = { render: () => <Scene id="ill" /> };
export const Found: StoryObj = { render: () => <Scene id="found" /> };
export const False: StoryObj = { render: () => <Scene id="false" /> };
export const Group: StoryObj = { render: () => <Scene id="group" /> };
export const Share: StoryObj = { render: () => <Scene id="share" /> };
export const Rule: StoryObj = { render: () => <Scene id="rule" /> };
export const Common: StoryObj = { render: () => <Scene id="common" /> };
export const Again: StoryObj = { render: () => <Scene id="again" /> };
export const Next: StoryObj = { render: () => <Scene id="next" /> };
