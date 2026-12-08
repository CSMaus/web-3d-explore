import { clearance } from "@/scenes/stage/place";
import type { Box } from "@/scenes/stage/place";

// the most space between neighbouring parts of one group, in heights of the group's text
export const GROUP_GAP = 1.5;

/**
 * the largest space, in heights of the text, from a part of a group to its nearest neighbour among the others:
 * zero for a group of one part. a group is held together when this is at most `GROUP_GAP`
 */
export function groupGap(parts: Box[], text: number): number {
  let most = 0;
  parts.forEach((part, i) => {
    const near = Math.min(...parts.filter((_, j) => j !== i).map((other) => Math.max(0, clearance(part, { box: other }))));
    if (Number.isFinite(near)) most = Math.max(most, near / text);
  });
  return most;
}
