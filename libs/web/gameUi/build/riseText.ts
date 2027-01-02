/** What a window says of an improvement that waits for its materials (rise.ts). French: what the player reads. Pure. */
import { count } from "@iso-engine/game/goods/inventory.ts";
import { buildOf, nameOf, wordOf } from "@iso-engine/game/rules/lookup.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { levelWhy } from "./levelText.ts";

export const BRING_NOTE = "Les villageois apporteront le reste";

export interface RiseSaid {
  /** Each material: what was brought, of what is needed. */
  materials: { id: string; have: number; need: number; name: string }[];
  /** What is being made. */
  what: string;
  /** Why nothing comes, or why it is not made yet; "": carriers are at it. */
  why: string;
  /** The bag holds something that is due. */
  bag: boolean;
}

export function riseSaid(s: GameState, rules: Rules, p: Placed): RiseSaid | null {
  const rise = p.rise;
  if (!rise) return null;
  const ids = [...new Set([...rise.got, ...rise.due].map((x) => x.id))];
  const of = (list: { id: string; n: number }[], id: string) => list.find((x) => x.id === id)?.n ?? 0;
  const materials = ids.map((id) => ({ id, name: nameOf(rules, id), have: of(rise.got, id), need: of(rise.got, id) + of(rise.due, id) }));
  const what = rise.kind === "level" ? `Niveau ${rise.level}` : rise.kind === "equip" ? rise.tool ? nameOf(rules, rise.tool) : rules.settings.carriers?.[rise.level! - 1]?.name ?? "" : buildOf(rules, rise.into!)?.name ?? "";
  const stored = (id: string) => s.placed.some((q) => q.built && buildOf(rules, q.build)?.role === "depot" && of(q.store, id) > 0);
  const carried = (id: string) => s.citizens.some((z) => z.trip?.work === p.id && z.trip.item === id);
  const none = rise.due.filter((d) => !stored(d.id) && !carried(d.id));
  let why = "";
  if (rise.why) why = levelWhy(rules, rise.why);
  else if (none.length) why = `Aucune réserve n'a de ${none.map((d) => wordOf(rules, d.id)).join(", ")}.`;
  else if (rise.due.length && !s.citizens.some((z) => z.job === null)) why = "Personne n'est libre pour porter.";
  return { materials, what, why, bag: rise.due.some((d) => count(s.inventory, d.id) > 0) };
}
