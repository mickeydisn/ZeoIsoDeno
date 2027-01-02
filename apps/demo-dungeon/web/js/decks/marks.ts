/** Where each thing of « La Grande Arène » comes from: one sign over each block, the most telling of what it does for the games of its decks. Pure. */
import { middle } from "../beasts/field.ts";
import type { Grid } from "../walk.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { DECKS } from "./decks.ts";
import { SIGNS } from "./signs.ts";
import type { ArenaGround, EffectId } from "./types.ts";

export interface Mark { x: number; y: number; z: number; id: EffectId }
/** The effects shown on the ground, the most telling first: that of the deck of the block comes before the others. */
const SHOWN: readonly EffectId[] = ["boss", "spawn", "guard", "loot", "makes", "guests", "spark", "hides", "keeps", "heals", "water"];

export function marksOf({ houses, decks }: Pick<ArenaGround, "houses" | "decks">, grid: Grid): Mark[] {
  const games = decks.map((d) => DECKS[d].game);
  return houses.flatMap((h): Mark[] => {
    const can = SHOWN.filter((id) => h.does.some((e) => e.id === id) && (!SIGNS[id].game || games.includes(SIGNS[id].game!))), own = h.deck && DECKS[h.deck].game;
    const id = can.find((id) => SIGNS[id].game === own) ?? can[0];
    if (!id) return [];
    const all = h.cells.map((c) => middle(grid, c)), x = all.reduce((s, p) => s + p.x, 0) / all.length, y = all.reduce((s, p) => s + p.y, 0) / all.length;
    return [{ x, y, z: Math.max(0, ...h.cells.map((c) => grid.level[c])) * LEVEL_Z + h.top, id }];
  });
}
