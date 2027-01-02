/** The few words of a level (French: what the player reads). Pure. */
import type { Rules, Why } from "@iso-engine/game/types.ts";

export const levelStars = (level: number, top: number): string => "★".repeat(level) + "☆".repeat(Math.max(0, top - level));

export function levelWhy(rules: Rules, why: Why): string {
  return (rules.texts[why.code] ?? why.code).replace(/\{(\w+)\}/g, (_, k) => String(why.vars?.[k] ?? k));
}
