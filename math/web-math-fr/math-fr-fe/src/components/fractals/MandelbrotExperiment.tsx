import { Label, Button, Text, Heading } from "@kit/index";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { DeepView } from "@/components/DeepView";
import { Equations } from "@/components/Equations";
import { Escape, type Detail } from "@/components/Escape";
import { PaletteBar } from "@/components/PaletteBar";
import { Readout } from "@/components/Readout";
import { SaveImage } from "@/components/SaveImage";
import { Slider } from "@/components/Slider";
import { PageTop, PlayColumns } from "@/components/TaskPage";
import type { System } from "@/lib/api";
import { useDeep } from "@/lib/deep";
import { L } from "@/lib/lang";
import { useLook } from "@/lib/store";

/**
 * the experiment under the story of the mandelbrot page: the set, the view, the sharp redraw and the drawing on the server for deep views. its texts
 * are the keys of the dictionaries of the site, so they stand in every language; the head and the story of the page are given to it
 */
type Head = { title: string; where: string; job: string; lead: string };

const GPU_LIMIT = 5;
// the server render is asked for at the size of the stage, capped so the work
// budget on the other end is never the thing that refuses it.
const MAX_W = 1100;
const MAX_H = 800;

export function MandelbrotExperiment({ system, head, story }: { system: System | null; head: Head; story: ReactNode }) {
  const palette = useLook((s) => s.palette);
  const stage = useRef<HTMLElement | null>(null);
  const [zoom, setZoom] = useState(0);
  const [iters, setIters] = useState(200);
  const [shift, setShift] = useState(0);
  const [centre, setCentre] = useState<[number, number]>([-0.6, 0]);
  const [fine, setFine] = useState(0);
  const [factor, setFactor] = useState(3);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [stale, setStale] = useState(true);

  const span = 1.6 / Math.pow(2, zoom);
  const deep = Math.log10(1 / span) > GPU_LIMIT;

  const { tile, stage: shot, ask, stop } = useDeep(deep);
  const [drifted, setDrifted] = useState(false);

  const change = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setStale(true);
    setDrifted(true);
  };

  const render = () => {
    const box = stage.current?.getBoundingClientRect();
    ask({
      cx: centre[0],
      cy: centre[1],
      span,
      width: Math.min(MAX_W, Math.round(box?.width ?? 640)),
      height: Math.min(MAX_H, Math.round(box?.height ?? 640)),
      iters: Math.max(iters, 400),
      ramp: palette.ramp,
      body: palette.roles[1] ?? palette.ink,
      shift,
    });
    setDrifted(false);
  };

  // a picture of a view the reader has left is worse than no picture, so the
  // one on screen is hidden the moment the view moves rather than being left
  // to look current. leaving the deep range hides it too, since the card can
  // draw that range itself.
  const showing = deep && tile !== null && !drifted;

  return (
    <div>
      <PageTop title={head.title} where={head.where} job={head.job} lead={head.lead} story={story} />
      <PlayColumns
        input={<>
          <section data-slot="panel">
            <Label>{L("VIEW")}</Label>
            <div className="mt-3 space-y-2">
              <Slider label={L("Zoom")} min={0} max={22} step={0.05} value={zoom} format={(v) => `x${Math.pow(2, v).toExponential(1)}`} onChange={change(setZoom)} />
              <Slider label={L("Centre, across (real part of c)")} min={-2.5} max={1.5} step={0.0005} value={centre[0]} format={(v) => v.toFixed(5)} onChange={change((v: number) => setCentre([v, centre[1]]))} />
              <Slider label={L("Centre, up (imaginary part of c)")} min={-1.6} max={1.6} step={0.0005} value={centre[1]} format={(v) => v.toFixed(5)} onChange={change((v: number) => setCentre([centre[0], v]))} />
              <Slider label={L("Most steps per point")} min={40} max={900} step={20} value={iters} format={(v) => String(Math.round(v))} onChange={change((v: number) => setIters(Math.round(v)))} />
              <Slider label={L("Colour shift")} min={0} max={1} step={0.01} value={shift} format={(v) => v.toFixed(2)} onChange={change(setShift)} />
              <PaletteBar />
            </div>
            <Text kind="note" as="p" className="mt-3">
              {L("Each point of the picture is one value of c. A click moves that point to the centre of the view. The zoom slider then magnifies around it. The number on the slider is how many times larger the picture is than at the start.")}
            </Text>
          </section>

          <section data-slot="panel">
            <Label>{L("SHARPNESS")}</Label>
            <div className="mt-3 space-y-2">
              <Slider
                label={L("Extra detail, times the screen")}
                min={1}
                max={4}
                step={0.5}
                value={factor}
                format={(v) => `${v.toFixed(1)} x`}
                onChange={change(setFactor)}
              />
              <Button
                variant="outline"
                className="w-full"
                type="button"
                aria-pressed={stale}
                onClick={() => {
                  setFine((n) => n + 1);
                  setStale(false);
                }}
              >
                {stale ? L("Redraw sharper") : L("Sharp picture drawn")}
              </Button>
            </div>
            <Text kind="note" as="p" className="mt-3">
              {L("The sharp redraw computes the same view with more pixels than the screen has, then shrinks it to the size of the screen. This smooths the stair-step edges. The extra-detail slider sets how many times more pixels are computed along each side. If the device cannot handle that many, the detail is lowered until it fits.")}
            </Text>
          </section>

          {deep ? (
            <section className="rounded border border-destructive/40 p-4">
              <Heading level={2} data-tone="destructive">
                {L("DRAWING ON THE SERVER")}
              </Heading>
              <Text kind="note" as="p" className="mt-2">
                {L("Past a zoom of about a hundred thousand times, the graphics card of this device runs out of digits. Neighbouring pixels get the same number, and the picture turns into blocks. This view is deeper than that. So it is drawn on the server, which keeps more than twice as many digits for each number. The picture arrives in four passes, each four times finer than the one before.")}
              </Text>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" size="sm"
                  type="button"
                  onClick={render}
                  disabled={shot.kind === "working" || shot.kind === "opening"}
                >
                  {shot.kind === "working" || shot.kind === "opening"
                    ? L("Drawing")
                    : L("Draw on the server")}
                </Button>
                <Button variant="outline" size="sm"
                  type="button"
                  onClick={stop}
                  disabled={shot.kind === "idle"}
                >
                  {L("Stop")}
                </Button>
              </div>
              <div data-text="caption" className="mt-3">
                {shot.kind === "working" ? L("Pass {{done}} of 4 received", { done: shot.done }) : null}
                {shot.kind === "done" ? L("Finished, at full detail") : null}
                {shot.kind === "idle" ? L("Not started") : null}
                {shot.kind === "opening" ? L("Connecting to the server") : null}
                {shot.kind === "refused" || shot.kind === "busy" || shot.kind === "lost" ? (
                  <span className="text-destructive">{shot.reason}</span>
                ) : null}
              </div>
              {showing ? (
                <Text kind="note" as="p" className="mt-2">
                  {L("The connection to the server is closed as soon as the view is finished. An open connection keeps part of the server reserved, even while it computes nothing.")}
                </Text>
              ) : null}
              {drifted && tile ? (
                <Text kind="warning" as="p" className="mt-2">
                  {L("The view moved after the server drew it, so that picture is hidden. Pressing 'Draw on the server' draws the new view.")}
                </Text>
              ) : null}
            </section>
          ) : null}

          <Equations system={system} />
        </>}

        output={<>
          <section
            ref={stage}
            data-slot="plot"
            className="relative h-[min(620px,calc(100vh-12rem))] overflow-hidden"
          >
            <Escape
              kind="mandelbrot"
              cx={0}
              cy={0}
              centre={centre}
              span={span}
              iters={iters}
              radius={2}
              shift={shift}
              ramp={palette.ramp}
              body={palette.roles[1] ?? palette.ink}
              className="h-full w-full"
              onPick={(x, y) => {
                setCentre([x, y]);
                setStale(true);
              }}
              fine={fine}
              fineFactor={factor}
              fineIters={Math.round(iters * 1.6)}
              onDetail={setDetail}
            />
            {showing ? (
              <DeepView
                tile={tile}
                stage={shot}
                className="pointer-events-none absolute inset-0"
              />
            ) : null}
          </section>
          <SaveImage stage={stage} name="mandelbrot" />
          <Readout
            rows={[
              [L("Half the width of the view"), span.toExponential(3)],
              [L("Centre of the view"), `${centre[0].toFixed(8)}, ${centre[1].toFixed(8)}`],
              [L("Most steps per point"), showing && tile ? String(tile.iters) : String(iters)],
              [
                L("Pixels computed"),
                detail
                  ? L("{{w}} by {{h}}, {{mp}} million in all", { w: detail.width, h: detail.height, mp: (detail.pixels / 1e6).toFixed(1) })
                  : "-",
              ],
              [L("Detail compared with the screen"), detail ? L("{{f}} times the screen", { f: detail.factor.toFixed(1) }) : "-"],
              [L("Computed by"), showing ? L("The server, with extra digits") : L("The graphics card of this device")],
              [
                L("Last pass from the server"),
                showing && tile ? L("{{w}} by {{h}} points, each covering {{step}} by {{step}} pixels", { w: tile.width, h: tile.height, step: tile.step }) : "-",
              ],
            ]}
          />
        </>}
      />
    </div>
  );
}
