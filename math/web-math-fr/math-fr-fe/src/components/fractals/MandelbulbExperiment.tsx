import { Label, Button, Text } from "@kit/index";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Equations } from "@/components/Equations";
import { PaletteBar } from "@/components/PaletteBar";
import { Readout } from "@/components/Readout";
import { SaveImage } from "@/components/SaveImage";
import { Slider } from "@/components/Slider";
import { PageTop, PlayColumns } from "@/components/TaskPage";
import type { System } from "@/lib/api";
import { L } from "@/lib/lang";
import { useLook } from "@/lib/store";

/**
 * the experiment under the story of the mandelbulb page: the solid in space, its power, the camera and the light. its texts are the keys of the
 * dictionaries of the site, so they stand in every language; the head and the story of the page are given to it
 */
type Head = { title: string; where: string; job: string; lead: string };

const Bulb = lazy(() => import("@/components/Bulb").then((m) => ({ default: m.Bulb })));

const START = {
  power: 8,
  inner: 9,
  zoom: 1,
  period: 42,
  pulse: 0,
  keyLight: 0.26,
  fill: 0.8,
  shine: 0,
  glow: 2.5,
  haze: 1.2,
};
const AIM = { azimuth: 0, elevation: 0.45 };
// the palette being built in the picker is kept in the browser on every change, so a reload or an
// edit of this page never loses it
const DRAFT_KEY = "mathfr_palette_draft";

export function MandelbulbExperiment({ system, head, story }: { system: System | null; head: Head; story: ReactNode }) {
  const stage = useRef<HTMLElement | null>(null);
  const [look, setLook] = useState(START);
  const [aim, setAim] = useState(AIM);
  const [turning, setTurning] = useState(true);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [grabbing, setGrabbing] = useState(false);
  const stored = useLook((s) => s.palette);
  const addPalette = useLook((s) => s.addPalette);
  const savedCount = useLook((s) => s.saved.length);
  const [own, setOwn] = useState<{ ramp: string[]; back: string } | null>(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      return raw ? (JSON.parse(raw) as { ramp: string[]; back: string }) : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    try {
      if (own) localStorage.setItem(DRAFT_KEY, JSON.stringify(own));
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
      return;
    }
  }, [own]);
  const palette = own ? { ...stored, ...own } : stored;
  const tint = (i: number, hex: string) => setOwn((p) => ({ back: (p ?? stored).back, ramp: (p ?? stored).ramp.map((c, k) => (k === i ? hex : c)) }));

  const set = <K extends keyof typeof START>(name: K) => (v: number) =>
    setLook((prev) => ({ ...prev, [name]: v }));

  return (
    <div>
      <PageTop title={head.title} where={head.where} job={head.job} lead={head.lead} story={story} />
      <PlayColumns
        input={<>
          <section data-slot="panel">
            <Label>{L("THE SOLID")}</Label>
            <div className="mt-3 space-y-2">
              <Slider label={L("Power n")} min={2} max={12} step={1} value={look.power} format={(v) => String(Math.round(v))} onChange={(v) => set("power")(Math.round(v))} />
              <Slider label={L("Steps per point")} min={3} max={18} step={1} value={look.inner} format={(v) => String(Math.round(v))} onChange={(v) => set("inner")(Math.round(v))} />
              <Slider label={L("Zoom")} min={0.6} max={3} step={0.02} value={look.zoom} format={(v) => `x${v.toFixed(2)}`} onChange={set("zoom")} />
              <Slider label={L("Length of one loop")} min={8} max={90} step={1} value={look.period} format={(v) => `${Math.round(v)} s`} onChange={(v) => set("period")(Math.round(v))} />
              <Slider label={L("Haze pulses per loop")} min={0} max={8} step={1} value={look.pulse} format={(v) => (v === 0 ? L("off") : String(Math.round(v)))} onChange={(v) => set("pulse")(Math.round(v))} />
              <PaletteBar />
              {import.meta.env.DEV ? (
                <div className="mt-2 space-y-1 border-t border-border pt-2">
                  <span data-text="label">Own palette, dark to light, then the background</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {palette.ramp.map((hex, i) => (
                      <input key={i} type="color" value={hex} aria-label={`Stop `} onChange={(e) => tint(i, e.target.value)} className="h-7 w-9 cursor-pointer rounded border border-border bg-transparent" />
                    ))}
                    <input type="color" value={palette.back} aria-label="Background" onChange={(e) => setOwn((p) => ({ ramp: (p ?? stored).ramp, back: e.target.value }))} className="ml-2 h-7 w-9 cursor-pointer rounded border border-border bg-transparent" />
                    {own ? (
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() => {
                          const n = savedCount + 1;
                          addPalette({ id: `own-${n}`, name: `Own ${n}`, back: palette.back, ink: stored.ink, roles: [palette.ramp[2], palette.ramp[3], palette.ramp[1], palette.ramp[4]], ramp: palette.ramp });
                          setOwn(null);
                        }}
                      >
                        Add palette
                      </Button>
                    ) : null}
                    {own ? <Button variant="link" type="button" onClick={() => setOwn(null)}>reset</Button> : null}
                  </div>
                  <code data-text="caption" className="block">{[...palette.ramp, palette.back].join(" ")}</code>
                </div>
              ) : null}
            </div>
            <div className="mt-4 border-t border-border pt-3">
              <Label>{L("CAMERA MOVEMENT")}</Label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {([true, false] as const).map((on) => (
                  <Button variant="outline" size="sm"
                    key={String(on)}
                    type="button"
                    onClick={() => setTurning(on)}
                    aria-pressed={turning === on}
                  >
                    {on ? L("Turns by itself") : L("Turned by hand")}
                  </Button>
                ))}
              </div>
              {turning ? (
                <Text kind="note" as="p" className="mt-2">
                  {L("The camera circles the solid around its vertical axis. In one loop it turns by the angle of one fold. All folds are alike, so the last frame matches the first and the motion repeats without a jump.")}
                </Text>
              ) : (
                <div className="mt-2 space-y-2">
                  <Slider
                    label={L("Camera angle around the axis")}
                    min={-Math.PI}
                    max={Math.PI}
                    step={0.005}
                    value={aim.azimuth}
                    format={(v) => L("{{v}} degrees", { v: ((v * 180) / Math.PI).toFixed(0) })}
                    onChange={(v) => setAim((prev) => ({ ...prev, azimuth: v }))}
                  />
                  <Slider
                    label={L("Camera angle up or down")}
                    min={-Math.PI / 2}
                    max={Math.PI / 2}
                    step={Math.PI / 360}
                    value={aim.elevation}
                    format={(v) => L("{{v}} degrees", { v: ((v * 180) / Math.PI).toFixed(0) })}
                    onChange={(v) => setAim((prev) => ({ ...prev, elevation: v }))}
                  />
                  <Text kind="note" as="p">{L("Dragging the picture turns the solid.")}</Text>
                </div>
              )}
            </div>

            <div className="mt-4 border-t border-border pt-3">
              <Label>{L("LIGHT")}</Label>
              <div className="mt-2 space-y-2">
                <Slider label={L("Main light")} min={0} max={4} step={0.02} value={look.keyLight} format={(v) => v.toFixed(2)} onChange={set("keyLight")} />
                <Slider label={L("Light from all sides")} min={0} max={2} step={0.01} value={look.fill} format={(v) => v.toFixed(2)} onChange={set("fill")} />
                <Slider label={L("Shine on the surface")} min={0} max={4} step={0.02} value={look.shine} format={(v) => v.toFixed(2)} onChange={set("shine")} />
                <Slider label={L("Light through the solid")} min={0} max={5} step={0.02} value={look.glow} format={(v) => v.toFixed(2)} onChange={set("glow")} />
                <Slider label={L("Haze around the solid")} min={0} max={3} step={0.01} value={look.haze} format={(v) => v.toFixed(2)} onChange={set("haze")} />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
              <Button variant="outline" size="sm"
                type="button"
                onClick={() => setAim(AIM)}
              >
                {L("Reset camera angles")}
              </Button>
              <Button variant="outline" size="sm"
                type="button"
                onClick={() => {
                  setLook(START);
                  setTurning(true);
                }}
              >
                {L("Reset all settings")}
              </Button>
            </div>
            <Text kind="note" as="p" className="mt-3">
              {L("The solid is made of the points of space that do not run off to infinity when the step 'raise to the power n, then add c' is repeated. The power n of the step sets the number of identical folds around the vertical axis: one fewer than the power. At power 8 there are seven folds. The flat Mandelbrot set built with the power n has n - 1 folds in the same way. On a slow device the picture gets less sharp, so the motion stays smooth.")}
            </Text>
          </section>

          <Equations system={system} />
        </>}

        output={<>
          <section
            ref={stage}
            data-slot="plot"
            className="h-[min(620px,calc(100vh-12rem))] touch-none overflow-hidden"
            style={{ cursor: turning ? "default" : grabbing ? "grabbing" : "grab" }}
            onPointerDown={(e) => {
              if (turning) return;
              drag.current = { x: e.clientX, y: e.clientY };
              setGrabbing(true);
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const from = drag.current;
              if (!from) return;
              const dx = e.clientX - from.x;
              const dy = e.clientY - from.y;
              drag.current = { x: e.clientX, y: e.clientY };
              setAim((prev) => ({
                azimuth: prev.azimuth - dx * 0.006,
                elevation: Math.min(Math.PI / 2, Math.max(-Math.PI / 2, prev.elevation + dy * 0.006)),
              }));
            }}
            onPointerUp={() => {
              drag.current = null;
              setGrabbing(false);
            }}
            onPointerCancel={() => {
              drag.current = null;
              setGrabbing(false);
            }}
          >
            <Suspense fallback={<div className="h-full w-full bg-background" />}>
              <Bulb
                className="h-full w-full"
                power={look.power}
                inner={look.inner}
                zoom={look.zoom}
                period={look.period * 1000}
                pulse={look.pulse}
                keyLight={look.keyLight}
                fill={look.fill}
                shine={look.shine}
                glow={look.glow}
                haze={look.haze}
                palette={palette}
                turning={turning}
                azimuth={aim.azimuth}
                elevation={aim.elevation}
              />
            </Suspense>
          </section>
          <SaveImage stage={stage} name="mandelbulb" />
          <Readout
            rows={[
              [L("Folds around the vertical axis"), String(look.power - 1)],
              [L("Camera turn in one loop"), L("{{v}} degrees", { v: (360 / (look.power - 1)).toFixed(1) })],
              [L("Camera movement"), turning ? L("turns by itself") : L("turned by hand")],
              [
                L("Camera angles, around and up"),
                L("{{az}} and {{el}} degrees", { az: ((aim.azimuth * 180) / Math.PI).toFixed(0), el: ((aim.elevation * 180) / Math.PI).toFixed(0) }),
              ],
              [L("Length of one loop"), turning ? `${look.period} s` : "-"],
              [
                L("Time between haze pulses"),
                look.pulse ? `${(look.period / look.pulse).toFixed(1)} s` : L("No pulses"),
              ],
              [L("Steps per point"), String(look.inner)],
              [L("Main light / light from all sides / shine"), `${look.keyLight.toFixed(2)} / ${look.fill.toFixed(2)} / ${look.shine.toFixed(2)}`],
              [L("Light through the solid / haze"), `${look.glow.toFixed(2)} / ${look.haze.toFixed(2)}`],
            ]}
          />
        </>}
      />
    </div>
  );
}
