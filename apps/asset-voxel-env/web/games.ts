/**
 * Which game draws each sheet of the app, and the nature Iso game 2 draws by code (trees, rocks, ground, water): listed
 * beside the models, as kinds of their own. Pure.
 */
import type { GameId } from "@iso-engine/registry/games.ts";
import type { GameUse } from "@iso-engine/registry/gameUse.ts";
import { lifeSheet } from "@iso-engine/registry/lifeSheets.ts";
import type { SheetRow } from "./types.ts";

export interface CodeSheet {
  group: string;
  label: string;
  source: string;
}
type Nature = Pick<GameUse, "plants" | "nature">;

/** The games that draw a row; a row that is off is in none. */
export const gamesOf = (use: Nature, row: Pick<SheetRow, "label" | "off">): GameId[] => row.off ? [] : use.plants[row.label] ?? [];

/** The sheets of Iso game 2 that are code and nature, by kind. */
export function codeKinds(use: Nature): { kind: string; sheets: CodeSheet[] }[] {
  const kinds = new Map<string, CodeSheet[]>();
  for (const group of use.nature) {
    const { kind, label, source } = lifeSheet(group)!;
    kinds.set(kind, [...kinds.get(kind) ?? [], { group, label, source }]);
  }
  return [...kinds].map(([kind, sheets]) => ({ kind: `${kind} (Iso game 2, code)`, sheets }));
}
