import type { Meta, StoryObj } from "@storybook/react-vite";
import { Plot } from "@/components/Plot";
import { UNIT } from "@/lib/panes";
import { DEFAULTS, applyAct, build, draw } from "@/scenes/probability/poisson";
import { STEPS } from "@/storylines/probability/poisson";

const meta: Meta = { title: "Scenes/Probability/Poisson" };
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

export const Tape: StoryObj = { render: () => <Scene id="tape" /> };
export const Cut: StoryObj = { render: () => <Scene id="cut" /> };
export const Piece: StoryObj = { render: () => <Scene id="piece" /> };
export const Flaw: StoryObj = { render: () => <Scene id="flaw" /> };
export const Finer: StoryObj = { render: () => <Scene id="finer" /> };
export const Limit: StoryObj = { render: () => <Scene id="limit" /> };
export const E: StoryObj = { render: () => <Scene id="e" /> };
export const Rate: StoryObj = { render: () => <Scene id="rate" /> };
export const Next: StoryObj = { render: () => <Scene id="next" /> };
