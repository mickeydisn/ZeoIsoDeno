/** The one button: what it does here and now, with its word and its sign. A parcel first, then a flame, then the tool of the mission when only guards are near, else a blow. Pure. */
import { JET } from "../fire/blazeRules.ts";
import { there } from "../beasts/arenaTypes.ts";
import type { Contest } from "./contest.ts";
import { cools } from "./vault.ts";

export type Does = "take" | "put" | "fix" | "water" | "throw" | "strike";
export interface Button { does: Does; word: string; sign: string }
const BUTTONS: Record<Does, Button> = {
  take: { does: "take", word: "Prendre", sign: "📦" },
  put: { does: "put", word: "Livrer", sign: "📥" },
  fix: { does: "fix", word: "Réparer", sign: "🔧" },
  water: { does: "water", word: "Arroser", sign: "💧" },
  throw: { does: "throw", word: "Lancer", sign: "🎯" },
  strike: { does: "strike", word: "Frapper", sign: "⚔️" },
};

/** Tiles: a guard one may throw the tool at; a monster nearer than this is struck first. */
const THROWS = 7.5, FOE = 5;

/** The breaker to throw before water can be put on it, if any. */
export const breakerOf = (c: Contest, o: { is: { does?: string }; lot: number }) => o.is.does === "shock" ? c.blaze.switches.find((s) => s.lot === o.lot && !s.off) : undefined;

export function buttonOf(c: Contest): Button {
  const parcel = c.awake.haul ? c.haul.can() : null;
  if (parcel) return BUTTONS[parcel.act];
  const hero = c.blaze.hero!;
  // (a flame the jet reaches from where one stands)
  if (c.awake.fire && hero.water > 0 && c.blaze.cells.some((o, i) => c.blaze.burns(i) && !breakerOf(c, o) && Math.hypot(o.x - c.hero.x, o.y - c.hero.y) < c.blaze.reach - 0.6)) return BUTTONS.water;
  if (c.awake.fire && hero.water > 0 && cools(c)) return BUTTONS.water;
  const spy = c.watch.hero!, own = c.arena.hero, d = (a: { x: number; y: number }) => Math.hypot(a.x - c.hero.x, a.y - c.hero.y);
  if (c.awake.mission && spy.cool <= 0 && own.swing === null && !own.charge && c.watch.keepers.some((k) => d(k) < THROWS * c.scale) && !c.arena.beasts.some((b) => there(b) && d(b) < FOE * c.scale)) {
    return { ...BUTTONS.throw, word: c.watch.tool.name, sign: c.watch.tool.sign };
  }
  return BUTTONS.strike;
}
