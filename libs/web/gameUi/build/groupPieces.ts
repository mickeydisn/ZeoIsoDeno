/** The pieces of a growing building: which can be built now and which wait for their research. Pure. */
import { unlockOf } from "@iso-engine/game/rules/lookup.ts";
import type { GrowKind } from "@iso-engine/game/growing/types.ts";
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";

/** Said the same way everywhere a piece is closed by its research. */
export const studyText = (rules: Rules, unlock: string): string => `S'ouvre avec la recherche ${unlockOf(rules, unlock)?.name ?? unlock}`;

export interface GroupPieces {
  open: GrowKind[];
  /** Those whose research is not done: `unlock` says which. */
  shut: GrowKind[];
}

export function groupPieces(def: BuildDef, unlocks: readonly string[]): GroupPieces {
  const kinds = def.grows?.kinds ?? [], shut = kinds.filter((k) => k.unlock && !unlocks.includes(k.unlock));
  return { open: kinds.filter((k) => !shut.includes(k)), shut };
}

/** What a composed building brings, by the names of what can be built in it now; empty: nothing to name. */
export function bringsLine({ open }: GroupPieces): string {
  const names = open.filter((k) => !k.role && !k.way).map((k) => k.name);
  return names.slice(0, 3).join(", ") + (names.length > 3 ? "…" : "");
}
