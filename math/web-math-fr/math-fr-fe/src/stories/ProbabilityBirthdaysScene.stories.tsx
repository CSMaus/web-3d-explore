import type { Meta, StoryObj } from "@storybook/react-vite";
import { Plot } from "@/components/Plot";
import { UNIT } from "@/lib/panes";
import { DEFAULTS, applyAct, build, draw } from "@/scenes/probability/birthdays";
import { STEPS } from "@/storylines/probability/birthdays";

const meta: Meta = { title: "Scenes/Probability/Birthdays" };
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

export const Guess: StoryObj = { render: () => <Scene id="guess" /> };
export const Given: StoryObj = { render: () => <Scene id="given" /> };
export const Any: StoryObj = { render: () => <Scene id="any" /> };
export const Pairs: StoryObj = { render: () => <Scene id="pairs" /> };
export const Miss: StoryObj = { render: () => <Scene id="miss" /> };
export const Half: StoryObj = { render: () => <Scene id="half" /> };
export const Room: StoryObj = { render: () => <Scene id="room" /> };
export const Size: StoryObj = { render: () => <Scene id="size" /> };
export const Next: StoryObj = { render: () => <Scene id="next" /> };
