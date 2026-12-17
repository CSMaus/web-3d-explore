import { useId, useState } from "react";
import type { JSX } from "react";
import { Button, Text } from "@kit/index";
import type { Explanation } from "@/explain/texts";

type Props = {
  items: Explanation[];
};

/**
 * the explanation buttons under the text of a step: one button for each approved explanation, its label
 * from the approved file. the button opens the explanation below it; `say` lines read as text, `calc` lines
 * stand apart, each on its own line with a rule beside it. nothing is drawn when there is no explanation
 */
export function Explain({ items }: Props): JSX.Element | null {
  const [open, setOpen] = useState<string | null>(null);
  const base = useId();
  if (!items.length) return null;
  const shown = items.find((item) => item.id === open) ?? null;

  return (
    <div data-slot="story-explain" className="mt-2">
      <div className="flex flex-wrap items-center gap-2">
        {items.map((item) => (
          <Button
            key={item.id}
            id={`${base}-${item.id}`}
            variant="outline"
            size="sm"
            aria-expanded={shown?.id === item.id}
            aria-controls={`${base}-panel`}
            onClick={() => setOpen(shown?.id === item.id ? null : item.id)}
            className="h-auto min-h-8 whitespace-normal text-left"
          >
            {item.label}
          </Button>
        ))}
      </div>
      {shown ? (
        <div id={`${base}-panel`} role="region" aria-labelledby={`${base}-${shown.id}`} data-slot="story-explain-text" className="mt-2 space-y-1">
          {shown.lines.map((line, i) =>
            line.kind === "calc" ? (
              <Text key={i} kind="note" as="p" data-line="calc" className="border-l-2 border-border py-1 pl-3 font-mono">
                {line.text}
              </Text>
            ) : (
              <Text key={i} kind="intro" as="p" data-line="say">
                {line.text}
              </Text>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
