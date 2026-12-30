/** One look for what a block does and for the five games: a sign, a colour and a few words, the same on the cards, on the ground and in the last game. */
import type { ActionId, DeckTier, Effect, EffectId } from "./types.ts";

export interface Sign { glyph: string; color: string; one: string; many: string; /** The only game it is of use to. */ game?: ActionId }
const sign = (glyph: string, color: string, one: string, many = one): Sign => ({ glyph, color, one, many });
export const GAME_SIGNS: Record<ActionId, { glyph: string; color: string }> = {
  dungeon: { glyph: "dungeon", color: "#b49cff" }, mission: { glyph: "mission", color: "#58d98a" }, fire: { glyph: "fire", color: "#ff8a4a" },
  haul: { glyph: "haul", color: "#6fb2ff" }, feast: { glyph: "feast", color: "#ff7fbf" },
};
const of = (game: ActionId) => GAME_SIGNS[game].color;
export const SIGNS: Record<EffectId, Sign> = {
  spawn: sign("skull", of("dungeon"), "monstre", "monstres"), boss: sign("sword", of("dungeon"), "boss"),
  guard: sign("eye", of("mission"), "garde", "gardes"), loot: sign("gem", of("mission"), "trésor", "trésors"),
  spark: sign("flame", of("fire"), "feu"), water: sign("drop", "#8fd8ff", "eau"),
  makes: sign("hammer", of("haul"), "atelier", "ateliers"), keeps: sign("box", of("haul"), "stock", "stocks"),
  guests: sign("people", of("feast"), "invité", "invités"), hides: sign("sneak", of("feast"), "cachette", "cachettes"),
  heals: sign("heart", "#ff6a5d", "soin"), helps: sign("up", "#ffc94a", "bonus"),
};
const GAME_OF: Partial<Record<EffectId, ActionId>> = { spawn: "dungeon", boss: "dungeon", guard: "mission", loot: "mission", spark: "fire", makes: "haul", keeps: "haul", guests: "feast", hides: "feast" };
for (const [id, game] of Object.entries(GAME_OF)) SIGNS[id as EffectId].game = game;
/** Which have no number: they are there or not. */
const PLAIN: readonly EffectId[] = ["boss", "water", "heals", "helps"];
const HELPS: Record<string, string> = { speed: "vitesse", strength: "force", water: "eau", time: "temps" };
export const TIER_NAMES: Record<DeckTier, string> = { shut: "Fermé", bronze: "Bronze", silver: "Argent", gold: "Or" };

/** "4 invités", "eau", "bonus vitesse". */
export function saysOf({ id, n, what }: Effect): string {
  const s = SIGNS[id];
  if (id === "helps") return `bonus ${HELPS[what ?? ""] ?? ""}`.trim();
  return PLAIN.includes(id) ? s.one : `${n} ${n > 1 ? s.many : s.one}`;
}
