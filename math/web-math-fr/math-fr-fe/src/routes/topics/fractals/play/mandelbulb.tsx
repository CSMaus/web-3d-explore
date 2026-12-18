import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@kit/index";
import { MandelbulbExperiment } from "@/components/fractals/MandelbulbExperiment";
import { Slider } from "@/components/Slider";
import { StoryOf } from "@/components/StoryOf";
import type { At } from "@/components/StoryOf";
import { pageText, pageTitle } from "@/explain/texts";
import { api } from "@/lib/api";
import { TOPIC } from "@/lib/systems";
import { scene } from "@/scenes/fractals/mandelbulb";
import { NAMES } from "@/scenes/fractals/mandelbulbA";
import { ACT_RANGE } from "@/scenes/fractals/mandelbulbActs";
import { ACT_RANGE_B } from "@/scenes/fractals/mandelbulbBActs";
import { ACTS_OF, move, press } from "@/scenes/fractals/mandelbulbDrag";
import type { Held } from "@/scenes/fractals/mandelbulbDrag";
import type { GlobeProps } from "@/scenes/fractals/mandelbulbSpace";
import { word } from "@/scenes/fractals/mandelbulbText";
import { connect } from "@/scenes/stage/connect";
import { STEPS as STORY } from "@/storylines/fractals/mandelbulb";
import type { Act, Fade, Top } from "@/storylines/fractals/mandelbulb";

export const Route = createFileRoute("/topics/fractals/play/mandelbulb")({
  loader: () => api.system(TOPIC, "mandelbulb"),
  component: BulbPage,
});

const PAGE = "fractals/mandelbulb";
const adapter = connect(scene);

type Values = Record<string, number>;

// how long a slider rests before the picture is made fine again, and how long the picture beside the frame waits for the page to catch its breath, in milliseconds
const REST_MS = 220;
const CATCH_UP_MS = 60;
let timer: ReturnType<typeof setTimeout> | undefined;
/** `then` is run once nothing has moved for `wait` milliseconds: each new move puts it off */
function later(wait: number, then: () => void): void {
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(then, wait);
}

const whole = (v: number): string => String(Math.round(v));
const degrees = (v: number): string => `${Math.round(v)}°`;
// the angle from the pole is a quarter turn less the latitude the point is dragged by, so it runs from 0 to 180 degrees
const QUARTER = 90;
const POLE_FROM = QUARTER - ACT_RANGE.aLat.max;
const POLE_TO = QUARTER - ACT_RANGE.aLat.min;

/** a slider of the power whose picture is coarse while it moves and fine after it rests: `fine` is the act that says which */
function powerSlider(act: "power" | "eight" | "folds", fine: "eightFine" | "foldsFine" | null, values: Values, change: (next: Values) => void) {
  const range = ACT_RANGE_B[act];
  return (
    <div className="pr-4">
      <Slider
        label={word("power.slider")}
        min={range.min}
        max={range.max}
        step={range.step}
        value={values[act]}
        format={whole}
        onChange={(v) => {
          if (fine === null) {
            change({ ...values, [act]: v });
            return;
          }
          const moving = { ...values, [act]: v, [fine]: 0 };
          change(moving);
          later(REST_MS, () => change({ ...moving, [fine]: 1 }));
        }}
      />
    </div>
  );
}

/** the control of the action of a step: a slider, or a button that goes one step on; the ball of the steps `angles` and `double` is moved on the picture itself */
function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  switch (act) {
    case "power":
      return powerSlider("power", null, values, change);
    case "eight":
      return powerSlider("eight", "eightFine", values, change);
    case "folds":
      return powerSlider("folds", "foldsFine", values, change);
    case "march":
      return (
        <Button onClick={() => change({ ...values, march: values.march + 1 })} disabled={values.march >= ACT_RANGE_B.march.max}>
          {word("march.button")}
        </Button>
      );
    case "zoom":
      return (
        <Button
          onClick={() => {
            // the count goes up at once; the picture beside the frame is made a moment later, and shows the one before until then
            const asked = { ...values, zoom: values.zoom + 1 };
            change(asked);
            later(CATCH_UP_MS, () => change({ ...asked, zoomShown: asked.zoom }));
          }}
          disabled={values.zoom >= ACT_RANGE_B.zoom.max}
        >
          {word("zoom.button")}
        </Button>
      );
    case "angles":
    case "double": {
      // the point is dragged on the picture; the two sliders are the same two angles for a reader with no pointer, the second as the angle from the pole the recipe takes
      const acts = ACTS_OF[act];
      const [lon, lat] = [ACT_RANGE[acts.lon as "aLon"], ACT_RANGE[acts.lat as "aLat"]];
      return (
        <div className="space-y-2 pr-4">
          <Slider label={word("longitude.name")} min={lon.min} max={lon.max} step={lon.step} value={values[acts.lon]} format={degrees} onChange={(v) => change({ ...values, [acts.lon]: v })} />
          <Slider label={word("latitude.name")} min={POLE_FROM} max={POLE_TO} step={lat.step} value={QUARTER - values[acts.lat]} format={degrees} onChange={(v) => change({ ...values, [acts.lat]: QUARTER - v })} />
        </div>
      );
    }
  }
}

type Where = At<Fade, Record<string, number | string>, Top, Act, Values>;

let held: Held | null = null;

/** on the steps with a ball, a pointer takes the point when it comes down near it and drags it over the ball, and anywhere else turns the ball; the canvas takes no touch for scrolling */
const storyPointer = {
  onDrag: (sx: number, sy: number, at: Where) => {
    const kind = at.step.act;
    if (kind !== "angles" && kind !== "double") return;
    const place = adapter.pointOf(sx, sy);
    const globe = adapter.layerValues(NAMES[kind === "angles" ? "angles.globe" : "image.globe"]) as unknown as Record<GlobeProps, number>;
    if (globe.x1 === undefined) return;
    const here: [number, number] = [place.x, place.y];
    held ??= press(globe, here, place.narrow);
    const next = move(held, globe, here, ACTS_OF[kind]);
    held = next.held;
    at.change({ ...at.values, ...next.set });
  },
  onRelease: () => {
    held = null;
  },
};

function BulbPage() {
  const system = Route.useLoaderData();
  const head = { title: pageTitle(PAGE, system?.name ?? pageText(PAGE, "title")), where: pageText(PAGE, "where"), job: pageText(PAGE, "question"), lead: pageText(PAGE, "leads") };
  return <MandelbulbExperiment system={system} head={head} story={<StoryOf steps={STORY} scene={adapter} act={storyAct} pointer={storyPointer} />} />;
}
