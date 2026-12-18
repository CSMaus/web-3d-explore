import { Label } from "@kit/index";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Escape } from "@/components/Escape";
import { Plot } from "@/components/Plot";
import type { Pen } from "@/components/Plot";
import { Readout } from "@/components/Readout";
import { Slider } from "@/components/Slider";
import { PageTop, PlayColumns } from "@/components/TaskPage";
import { useLook } from "@/lib/store";
import { C_FATE, START_B } from "@/scenes/fractals/orbitBActs";
import { COUNT_MOST } from "@/scenes/fractals/orbitBKit";
import { word } from "@/scenes/fractals/orbitText";
import { plainTo } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { ESCAPE_RADIUS, escapeStep, orbitOf } from "@/systems/escape";
import type { C } from "@/systems/escape";

/**
 * the experiment under the story of the page on iteration on the plane: the plane of starts coloured by the number of steps each takes to leave, for the number c the reader
 * sets with two sliders; the start the reader drags over it, its orbit with as many points as the third slider says, the outcome of that orbit and the steps it takes to
 * leave. the colouring is the one of the experiments of the Julia and Mandelbrot pages (the component `Escape`, the palette of the site, the most steps `COUNT_MOST` that
 * the story counts by). every text is a label of the approved file of the page; the head and the story of the page are given to it
 */
type Head = { title: string; where: string; job: string; lead: string };

// half the shorter side of the view, in numbers: the plane from -2,2 to 2,2 about the centre, the same mapping for the colours and for the orbit over them
const SPAN = 2.2;
// the ranges of the two sliders of c: the window of the map of all the values of c, which the Julia experiment takes too
const C_RANGE = { across: { min: -2, max: 1 }, up: { min: -1.5, max: 1.5 } } as const;
const SLIDER_STEP = 0.01;
const POINTS = { min: 1, max: 60, start: 30 } as const;
// the weights of the lines and the radii of the dots over the colours, in pixels; a dark edge under each keeps them readable over every shade of the palette
const LINE = 1.5;
const EDGE = 3.5;
const DOT = 3;
const START_DOT = 5;
const GUIDE = 1;
const RIM = 1.5;

const shown = (value: number): string => plainTo(Number(value.toPrecision(3)), 2);
const held = (v: number): number => Math.max(-SPAN * 1.5, Math.min(SPAN * 1.5, v));

export function OrbitExperiment({ head, story }: { head: Head; story: ReactNode }) {
  const palette = useLook((s) => s.palette);
  const [c, setC] = useState<C>([C_FATE[0], C_FATE[1]]);
  const [start, setStart] = useState<C>([START_B.fate[0], START_B.fate[1]]);
  const [points, setPoints] = useState<number>(POINTS.start);

  const orbit = useMemo(() => orbitOf(start, c, points), [start, c, points]);
  const steps = useMemo(() => escapeStep(start[0], start[1], c[0], c[1], COUNT_MOST), [start, c]);
  const [outcome, count] = steps >= 0 ? [word("fate.escape"), String(steps)] : [word("fate.stay"), `>${COUNT_MOST}`];

  const draw = (pen: Pen) => {
    // the axes and the circle of distance 2 are the guides: a faint line, with the colour of what helps
    pen.axes(ROLE_TONES.muted(), 0);
    pen.ring(0, 0, pen.px(ESCAPE_RADIUS) - pen.px(0), ROLE_TONES.muted(), GUIDE);
    if (orbit.length > 1) {
      pen.line(orbit, "#000000", EDGE);
      pen.line(orbit, ROLE_TONES.ink(), LINE);
    }
    orbit.slice(1).forEach(([x, y]) => {
      pen.dot(x, y, DOT + RIM, "#000000");
      pen.dot(x, y, DOT, ROLE_TONES.two());
    });
    pen.dot(start[0], start[1], START_DOT + RIM, "#000000");
    pen.dot(start[0], start[1], START_DOT, ROLE_TONES.one());
  };

  return (
    <div>
      <PageTop title={head.title} where={head.where} job={head.job} lead={head.lead} story={story} />
      <PlayColumns
        input={
          <section data-slot="panel">
            <Label>{word("c.choice")}</Label>
            <div className="mt-3 space-y-2">
              <Slider label={word("axis.right")} min={C_RANGE.across.min} max={C_RANGE.across.max} step={SLIDER_STEP} value={c[0]} format={shown} onChange={(v) => setC([v, c[1]])} />
              <Slider label={word("axis.up")} min={C_RANGE.up.min} max={C_RANGE.up.max} step={SLIDER_STEP} value={c[1]} format={shown} onChange={(v) => setC([c[0], v])} />
              <Slider label={word("points.name")} min={POINTS.min} max={POINTS.max} step={1} value={points} format={(v) => String(Math.round(v))} onChange={(v) => setPoints(Math.round(v))} />
            </div>
          </section>
        }
        output={
          <>
            <section data-slot="plot" className="relative h-[min(620px,calc(100vh-12rem))] overflow-hidden">
              <Escape
                kind="julia"
                cx={c[0]}
                cy={c[1]}
                centre={[0, 0]}
                span={SPAN}
                iters={COUNT_MOST}
                radius={ESCAPE_RADIUS}
                ramp={palette.ramp}
                body={palette.roles[1] ?? palette.ink}
                className="h-full w-full"
              />
              <Plot
                className="absolute inset-0 h-full w-full"
                equal
                box={{ x0: -SPAN, x1: SPAN, y0: -SPAN, y1: SPAN }}
                deps={[orbit, start, palette]}
                draw={draw}
                onDrag={(x, y) => setStart([held(x), held(y)])}
              />
            </section>
            <Readout
              rows={[
                [word("orbit.name"), outcome],
                [word("steps.name"), count],
              ]}
            />
          </>
        }
      />
    </div>
  );
}
