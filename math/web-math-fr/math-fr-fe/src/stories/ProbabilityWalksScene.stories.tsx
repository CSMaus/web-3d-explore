import type { Meta, StoryObj } from "@storybook/react-vite";
import { Plot } from "@/components/Plot";
import { UNIT } from "@/lib/panes";
import { DEFAULTS, applyAct, build, draw } from "@/scenes/probability/walks";
import { STEPS } from "@/storylines/probability/walks";

const meta: Meta = { title: "Scenes/Probability/Walks" };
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

export const Step: StoryObj = { render: () => <Scene id="step" /> };
export const Guess: StoryObj = { render: () => <Scene id="guess" /> };
export const Many: StoryObj = { render: () => <Scene id="many" /> };
export const Root: StoryObj = { render: () => <Scene id="root" /> };
export const Lead: StoryObj = { render: () => <Scene id="lead" /> };
export const Shares: StoryObj = { render: () => <Scene id="shares" /> };
export const More: StoryObj = { render: () => <Scene id="more" /> };
export const Next: StoryObj = { render: () => <Scene id="next" /> };
