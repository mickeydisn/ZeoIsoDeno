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

/** "4 morceaux sur 9 ouverts"; empty when nothing is closed. */
export const piecesLine = ({ open, shut }: GroupPieces): string => shut.length ? `${open.length} morceau${open.length > 1 ? "x" : ""} sur ${open.length + shut.length} ouvert${open.length > 1 ? "s" : ""}` : "";
