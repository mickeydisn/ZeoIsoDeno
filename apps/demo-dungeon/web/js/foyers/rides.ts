/** The attractions of « Les Foyers »: bits of roller coaster the town already has, one for each deck of its arena, that the ride must go through: each in a U or a whole loop, with a great climb, a small one and a figure. Pure. */
import { DECKS } from "../decks/decks.ts";
import type { ActionId, DeckId } from "../decks/types.ts";
import type { Ride, Step } from "../foundry/sections.ts";
import { type Make, type Plant, type Section, spanOf } from "../foundry/types.ts";

/** By what one does with the deck: the figure at the foot of the great fall, and what brings the train to it fast enough. */
const OF: Record<ActionId, Omit<Ride, "name" | "shapes"> & { called: string; figure: readonly Make[] }> = {
  dungeon: { called: "La Vrille", sign: "🌀", color: 0x9b5de5, figure: ["twist"] },
  mission: { called: "Le Grand Saut", sign: "🦘", color: 0x3f8fe8, figure: ["jump"] },
  fire: { called: "La Boucle de feu", sign: "🚒", color: 0xe5383b, figure: ["launch", "bigloop"] },
  haul: { called: "Les Bosses", sign: "🐫", color: 0xff8a3d, figure: ["hill", "hill"] },
  feast: { called: "Le Looping", sign: "🎡", color: 0xff5fa2, figure: ["launch", "loop"] },
};
const many = (n: number): Make[] => Array(n).fill("belt");
/** Out over a small climb, up a great one, round at the top, down the great fall, through the figure and back beside where one came in. `wide`: tiles between the two sides. */
const bend = (figure: readonly Make[], wide: number): Step[] => ["belt", "lift", "drop", "belt", "lift", "lift", "R", ...many(wide), "R", "dive", ...figure, "brake", "belt"];
/** Up the great climb, the fall and the figure to the side, a small climb on the way back, then out under the top of the first one. */
const ring = (figure: readonly Make[], long: number): Step[] => ["belt", "lift", "lift", "belt", "belt", "R", "dive", ...figure, "brake", "R", "belt", "R", "lift", "drop", "brake", ...many(long + 1)];
/** The two forms, each from the widest to the narrowest. */
const formsOf = (figure: readonly Make[]): Step[][][] => [[2, 1, 0].map((wide) => bend(figure, wide)), [ring(figure, figure.reduce((n, m) => n + spanOf(m), 0))]];
/** Thrill each one gone through brings, besides what its figure gives. */
export const FUN = 0.5;
export const ridesOf = (decks: readonly DeckId[]): Ride[] => decks.map((id) => { const { called, figure, ...of } = OF[DECKS[id].game]; return { ...of, shapes: formsOf(figure), name: `${called} · ${DECKS[id].name}` }; });
/** Its name without that of its deck. */
export const shortOf = (s: Section): string => s.name.split(" · ")[0];
/** Those the track goes through. */
export const riddenOf = (p: Plant, path: readonly { fixed?: number; make: Make }[] | undefined): Set<number> => {
  const on = new Set(path?.flatMap((q) => q.fixed ?? []));
  return new Set((p.sections ?? []).flatMap((s) => on.has(s.id) ? [s.id] : []));
};
