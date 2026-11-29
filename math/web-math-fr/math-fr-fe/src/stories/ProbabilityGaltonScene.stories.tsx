import type { Meta, StoryObj } from "@storybook/react-vite";
import { Plot } from "@/components/Plot";
import { UNIT } from "@/lib/panes";
import { DEFAULTS, applyAct, build, draw } from "@/scenes/probability/galton";
import { STEPS } from "@/storylines/probability/galton";

const meta: Meta = { title: "Scenes/Probability/Galton" };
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

export const One: StoryObj = { render: () => <Scene id="one" /> };
export const Many: StoryObj = { render: () => <Scene id="many" /> };
export const Edge: StoryObj = { render: () => <Scene id="edge" /> };
export const Middle: StoryObj = { render: () => <Scene id="middle" /> };
export const Paths: StoryObj = { render: () => <Scene id="paths" /> };
export const Match: StoryObj = { render: () => <Scene id="match" /> };
export const Rows: StoryObj = { render: () => <Scene id="rows" /> };
export const Where: StoryObj = { render: () => <Scene id="where" /> };
export const Next: StoryObj = { render: () => <Scene id="next" /> };
