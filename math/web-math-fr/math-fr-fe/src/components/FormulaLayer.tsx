import { memo, useLayoutEffect, useRef } from "react";
import type { JSX } from "react";
import { Tex } from "@/components/Tex";
import type { Formula } from "@/scenes/stage/connect";

/** the markup of one formula: made once for a text, and left alone while only the element is moved */
const Markup = memo(function Markup({ tex }: { tex: string }): JSX.Element {
  return <Tex tex={tex} />;
});

/**
 * the formulas of a scene of the engine, set with the formula component over the canvas: each stands at its centre,
 * at its text size and opacity, which the engine gives on every frame. the values reach each element as custom
 * properties set on the element, and the classes read them, so the markup carries no style attribute
 */
export function FormulaLayer({ items }: { items: Formula[] }): JSX.Element {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const nodes = host.current?.children;
    if (!nodes) return;
    items.forEach((f, i) => {
      const el = nodes[i] as HTMLElement | undefined;
      if (!el) return;
      el.style.setProperty("--fx", `${f.left * 100}%`);
      el.style.setProperty("--fy", `${f.top * 100}%`);
      el.style.setProperty("--fs", `${f.size}px`);
      el.style.setProperty("--fa", String(f.alpha));
      el.style.setProperty("--fc", f.colour);
    });
  }, [items]);
  return (
    <div ref={host} data-slot="formulas" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      {items.map((f) => (
        <div
          key={f.name}
          className="absolute left-(--fx) top-(--fy) w-max -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-(length:--fs) text-(color:--fc) opacity-(--fa)"
        >
          <Markup tex={f.tex} />
        </div>
      ))}
    </div>
  );
}
