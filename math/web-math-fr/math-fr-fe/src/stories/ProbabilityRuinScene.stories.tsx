import type { Meta, StoryObj } from "@storybook/react-vite";
import { Plot } from "@/components/Plot";
import { UNIT } from "@/lib/panes";
import { DEFAULTS, applyAct, build, draw } from "@/scenes/probability/ruin";
import { STEPS } from "@/storylines/probability/ruin";

const meta: Meta = { title: "Scenes/Probability/Ruin" };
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

export const Walls: StoryObj = { render: () => <Scene id="walls" /> };
export const Fair: StoryObj = { render: () => <Scene id="fair" /> };
export const Hundred: StoryObj = { render: () => <Scene id="hundred" /> };
export const Tilt: StoryObj = { render: () => <Scene id="tilt" /> };
export const Push: StoryObj = { render: () => <Scene id="push" /> };
export const Result: StoryObj = { render: () => <Scene id="result" /> };
export const Bold: StoryObj = { render: () => <Scene id="bold" /> };
export const Slide: StoryObj = { render: () => <Scene id="slide" /> };
export const End: StoryObj = { render: () => <Scene id="end" /> };
