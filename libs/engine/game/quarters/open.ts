/** The composed building that does the work of a building on its own, when the player can have it now. Pure. */
import { growRoom } from "../growing/room.ts";
import type { GrowKind } from "../growing/types.ts";
import { partsFor } from "../rulesAnalysis/quarters.ts";
import { sizeOf } from "../sites/levels.ts";
import { roomContext } from "./room.ts";
import { availableBuilds } from "../state.ts";
import type { BuildDef, GameState, Placed, Rules } from "../types.ts";

export interface InQuarter {
  quarter: BuildDef;
  kind: GrowKind;
  /** The one standing that takes this part; absent: none, the building itself is to be put down. */
  placed?: Placed;
}

/** `build` is the building on its own: "woodpile" for a reserve, "relay", a house. Null: keep it on its own. */
export function inQuarter(s: GameState, rules: Rules, build: string): InQuarter | null {
  // the study buildings keep their things for themselves: not a reserve of the village
  const parts = partsFor(rules, build).filter((p) => !p.quarter.archive && (!p.kind.unlock || s.unlocks.includes(p.kind.unlock)))
    .sort((a, b) => b.quarter.age - a.quarter.age);
  for (const p of parts) {
    const placed = s.placed.find((q) => q.build === p.quarter.id && q.built
      && growRoom(p.quarter.grows!, q.grow?.done ?? [], [], s.unlocks, sizeOf(p.quarter, q), roomContext(s, rules, q)).kinds.some((k) => k.id === p.kind.id && k.can));
    if (placed) return { ...p, placed };
  }
  const open = availableBuilds(s, rules);
  const next = parts.find((p) => !s.placed.some((q) => q.build === p.quarter.id) && open.some((b) => b.id === p.quarter.id));
  return next ?? null;
}

/** « Ajoute « Réserve » dans « Dépôt » », or the quarter to put down first. */
export const quarterSays = (q: InQuarter): string => q.placed ? `ajoute « ${q.kind.name} » dans « ${q.quarter.name} »` : `pose « ${q.quarter.name} »`;
