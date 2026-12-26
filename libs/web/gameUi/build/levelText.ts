/** The few words of a level (French: what the player reads). Pure. */
import type { BuildLevel } from "@iso-engine/game/levels.ts";
import type { Rules, Why } from "@iso-engine/game/types.ts";

export const levelStars = (level: number, top: number): string => "★".repeat(level) + "☆".repeat(Math.max(0, top - level));

/** What the building will have in all at this level. */
export function gainText(l: BuildLevel): string {
  if (l.gain === "size") return `jusqu'à ${l.bonus} parties${l.beds ? `, +${l.beds} lit${l.beds > 1 ? "s" : ""}` : ""}`;
  if (l.gain === "beds") return `+${l.bonus} lit${l.bonus > 1 ? "s" : ""}`;
  return `+${Math.round(l.bonus * 100)} % ${l.gain === "speed" ? "plus vite" : "de place"}`;
}

export function levelWhy(rules: Rules, why: Why): string {
  return (rules.texts[why.code] ?? why.code).replace(/\{(\w+)\}/g, (_, k) => String(why.vars?.[k] ?? k));
}
