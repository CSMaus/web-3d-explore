import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button, Text } from "@kit/index";
import { Choices } from "@/components/Choices";
import { IfsExperiment } from "@/components/fractals/IfsExperiment";
import { Slider } from "@/components/Slider";
import { StoryOf } from "@/components/StoryOf";
import { pageText, pageTitle } from "@/explain/texts";
import { api } from "@/lib/api";
import { TOPIC } from "@/lib/systems";
import { scene } from "@/scenes/fractals/ifs";
import { ACT_RANGE, MORE_FEW, MORE_MANY } from "@/scenes/fractals/ifsActs";
import { ACT_RANGE_B } from "@/scenes/fractals/ifsBActs";
import { TWEAKED } from "@/scenes/fractals/ifsBKit";
import { word } from "@/scenes/fractals/ifsText";
import { connect } from "@/scenes/stage/connect";
import { plainTo } from "@/scenes/stage/plain";
import { STEPS as STORY } from "@/storylines/fractals/ifs";
import type { Act } from "@/storylines/fractals/ifs";

export const Route = createFileRoute("/topics/fractals/play/ifs")({
  loader: () => api.system(TOPIC, "ifs"),
  component: IfsPage,
});

const PAGE = "fractals/ifs";
const adapter = connect(scene);

type Values = Record<string, number>;
type Change = (next: Values) => void;

// the words of the choices, in the order of their values: the start of the maps, the colouring of the points, the chances, the figures
const STARTS = ["start.square", "start.circle", "start.letter"];
const COLOURINGS = ["colour.last", "colour.before"];
const CHANCES = ["chance.barnsley", "chance.equal"];
const FIGURES = ["others.dragon", "others.levy", "others.tree"];

/** an angle as the page writes it: the decimal sign of the language, one digit after it at most, so never more than three figures */
const degrees = (v: number): string => `${plainTo(v, 1)}°`;
/** a number of a slider as the page writes it: two digits after the decimal sign at most */
const shown = (v: number): string => plainTo(v, 2);

/** the choice of one of the words, by the number it sets on an act */
function Pick({ words, act, values, change }: { words: string[]; act: string; values: Values; change: Change }) {
  return <Choices options={words.map((id, k) => ({ id: String(k), label: word(id) }))} value={String(Math.round(values[act]))} onPick={(id) => change({ ...values, [act]: Number(id) })} />;
}

/** a button that adds `by` to an act and stops at its most */
function Add({ act, id, by, most, values, change }: { act: string; id: string; by: number; most: number; values: Values; change: Change }) {
  return (
    <Button onClick={() => change({ ...values, [act]: Math.min(most, values[act] + by) })} disabled={values[act] >= most}>
      {word(id)}
    </Button>
  );
}

/** the control of the action of a step: a button, a slider, or a choice */
function storyAct(act: Act, values: Values, change: Change) {
  switch (act) {
    case "apply":
      return <Add act="apply" id="apply.button" by={1} most={ACT_RANGE.apply.max} values={values} change={change} />;
    case "any":
      return (
        <div className="space-y-2 pr-4">
          <Text kind="note" as="p">
            {word("start.choice")}
          </Text>
          <Pick words={STARTS} act="anyShape" values={values} change={change} />
          <Add act="any" id="apply.button" by={1} most={ACT_RANGE.any.max} values={values} change={change} />
        </div>
      );
    case "shrink":
      return <Add act="shrink" id="step.button" by={1} most={ACT_RANGE.shrink.max} values={values} change={change} />;
    case "attractor":
      return <Add act="attractor" id="apply.button" by={1} most={ACT_RANGE.attractor.max} values={values} change={change} />;
    case "game":
      return <Add act="game" id="dice.button" by={1} most={ACT_RANGE.game.max} values={values} change={change} />;
    case "play":
      return (
        <div className="flex flex-wrap gap-2 pr-4">
          <Add act="play" id="more.hundred" by={MORE_FEW} most={ACT_RANGE.play.max} values={values} change={change} />
          <Add act="play" id="more.many" by={MORE_MANY} most={ACT_RANGE.play.max} values={values} change={change} />
        </div>
      );
    case "address":
      return (
        <div className="pr-4">
          <Pick words={COLOURINGS} act="address" values={values} change={change} />
        </div>
      );
    case "general":
      return (
        <div className="space-y-2 pr-4">
          <Slider label={word("turn.slider")} min={ACT_RANGE_B.general.min} max={ACT_RANGE_B.general.max} step={ACT_RANGE_B.general.step} value={values.general} format={(v) => `${Math.round(v)}°`} onChange={(v) => change({ ...values, general: v })} />
          <Slider label={word("squeeze.slider")} min={ACT_RANGE_B.generalSqueeze.min} max={ACT_RANGE_B.generalSqueeze.max} step={ACT_RANGE_B.generalSqueeze.step} value={values.generalSqueeze} format={shown} onChange={(v) => change({ ...values, generalSqueeze: v })} />
        </div>
      );
    case "chance":
      return (
        <div className="pr-4">
          <Pick words={CHANCES} act="chance" values={values} change={change} />
        </div>
      );
    case "grow":
      // the button runs the game to its end once: the points then come in portions, a hundred a frame, and the page goes on
      return (
        <Button onClick={() => change({ ...values, grow: ACT_RANGE_B.grow.max })} disabled={values.grow > ACT_RANGE_B.grow.start}>
          {word("run.button")}
        </Button>
      );
    case "tweak":
      return (
        <div className="pr-4">
          <Slider label={word("main.slider")} min={ACT_RANGE_B.tweak.min} max={ACT_RANGE_B.tweak.max} step={ACT_RANGE_B.tweak.step} value={values.tweak} format={degrees} onChange={(v) => change({ ...values, tweak: v })} />
        </div>
      );
    case "others":
      return (
        <div className="pr-4">
          <Pick words={FIGURES} act="others" values={values} change={change} />
        </div>
      );
  }
}

/** the page of chapter 3: the story over the experiment */
function IfsPage() {
  const system = Route.useLoaderData();
  const head = { title: pageTitle(PAGE, system?.name ?? pageText(PAGE, "title")), where: pageText(PAGE, "where"), job: pageText(PAGE, "question"), lead: pageText(PAGE, "leads") };
  // a fern that was drawn coarse while its number moved is drawn in full once it has stopped: the plots are told to draw again, whether or not the clock is running
  useEffect(() => TWEAKED.onFull(() => window.dispatchEvent(new Event("retone"))), []);
  return <IfsExperiment system={system} head={head} story={<StoryOf steps={STORY} scene={adapter} act={storyAct} />} />;
}
