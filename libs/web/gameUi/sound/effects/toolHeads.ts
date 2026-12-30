/**
 * What the tier of a tool sounds like: a "head" played on top of the body of the gesture (wood, stone, earth).
 * Tiers of the rules: 1 flint, 2 iron, 3 bronze, 4 steel, 5 powered. Bare hands: no head.
 */
import type { SoundName } from "./effects.ts";

/** The gestures that are struck with a tool, and the family of that tool. */
export const GESTURE_TOOLS = { chop: "axe", pick: "pickaxe", dig: "shovel" } as const;
export type ToolGesture = keyof typeof GESTURE_TOOLS;
export type ToolTiers = Partial<Record<ToolGesture, number>>;

const HEADS: readonly { name: SoundName; pitch: number }[] = [
  { name: "headFlint", pitch: 1 },
  { name: "headMetal", pitch: 1 }, // iron
  { name: "headMetal", pitch: 0.8 }, // bronze: lower, warmer
  { name: "headMetal", pitch: 1.22 }, // steel: brighter
  { name: "headPower", pitch: 1 },
];

export const toolHead = (tier: number | undefined) => HEADS[(tier ?? 0) - 1];
