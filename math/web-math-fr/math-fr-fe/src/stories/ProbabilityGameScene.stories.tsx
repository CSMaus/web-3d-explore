import type { Meta, StoryObj } from "@storybook/react-vite";
import { Plot } from "@/components/Plot";
import { UNIT } from "@/lib/panes";
import { DEFAULTS, applyAct, build, draw } from "@/scenes/probability/game";
import { STEPS } from "@/storylines/probability/game";

const meta: Meta = { title: "Scenes/Probability/Game" };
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

export const Rules: StoryObj = { render: () => <Scene id="rules" /> };
export const Long: StoryObj = { render: () => <Scene id="long" /> };
export const Six: StoryObj = { render: () => <Scene id="six" /> };
export const Pay: StoryObj = { render: () => <Scene id="pay" /> };
export const Mean: StoryObj = { render: () => <Scene id="mean" /> };
export const Short: StoryObj = { render: () => <Scene id="short" /> };
export const Drift: StoryObj = { render: () => <Scene id="drift" /> };
export const Fair: StoryObj = { render: () => <Scene id="fair" /> };
export const Next: StoryObj = { render: () => <Scene id="next" /> };
