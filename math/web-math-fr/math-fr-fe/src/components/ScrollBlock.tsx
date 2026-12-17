import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { labelText, textsOf } from "@/explain/texts";
import { language } from "@/lib/lang";

/** a block that scrolls sideways: reachable by keyboard and named for a screen reader by the approved label site/scroll */
export function ScrollBlock({ children }: { children: ReactNode }) {
  // the call subscribes the block to a change of language; the name comes from the approved file
  useTranslation();
  const name = labelText(textsOf("site/scroll", language()), "scroll") ?? undefined;
  return (
    <div role="group" tabIndex={0} aria-label={name} className="overflow-x-auto rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      {children}
    </div>
  );
}
