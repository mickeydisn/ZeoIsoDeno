/**
 * The way that joins a quarter to the city: the dry one, or the one over the water when that costs less. Both are
 * counted in seconds at the prices of the game: the wood of the bridge and of the street (paved later, one plank path
 * a tile), gathered by hand, and one walk there and back of each person of the quarter. Laying takes no time.
 */
import { builtTiles, ringKeys } from "../built.ts";
import { courtTiles, opensOn, pathLevels } from "../courts.ts";
import { bridgeLimit, speedOf } from "../effects.ts";
import { grow, newField, newGrid } from "../field.ts";
import { bridgeCost } from "../paths.ts";
import { quarterOfPlaced } from "../quarterBonus.ts";
import type { Placed, Point } from "../types.ts";
import type { Hands } from "./hands.ts";
import type { Steps } from "./steps.ts";

type Way = { tiles: Point[]; wet: number };
/** Tiles round the camp that are the heart of the city. */
const HEART = 8;

/** Length of the walk from the camp to the quarter once `tiles` are laid. */
function walk(p: Hands, q: Placed, tiles: Point[]): number {
  const { s, world } = p, paths = { ...s.paths, ...Object.fromEntries(tiles.map((t) => [`${t.x},${t.y}`, true as const])) };
  const courts = courtTiles(s, () => pathLevels(s, world.view)), level = courts.size ? pathLevels(s, world.view) : undefined;
  const g = newGrid(paths, builtTiles(s.placed), p.rules.settings.pathKinds, world.view.water, { tiles: courts, level, opens: opensOn });
  const doors = [...ringKeys(q.cells), ...q.cells.map((c) => `${c.x},${c.y}`)].flatMap((k) => g.id.get(k) ?? []);
  if (!doors.length) return Infinity;
  const f = newField(g, { x: g.x[doors[0]], y: g.y[doors[0]] }, doors);
  while (grow(g, f));
  let least = Infinity;
  for (const [k, i] of g.id) if (s.paths[k] && f.rank[i] >= 0 && Math.hypot(g.x[i] - p.land.camp.x, g.y[i] - p.land.camp.y) <= HEART) least = Math.min(least, f.len[i]);
  return least;
}

/** What a way costs the city, in seconds of its people. */
function seconds(p: Hands, q: Placed, way: Way, plank: number): number {
  const { s, rules } = p, { settings } = rules, speed = speedOf(s, rules);
  // the quickest wood of the land, by hand
  const wood = Math.min(...rules.harvest.filter((h) => h.gives?.id === "wood").map((h) => h.hits * settings.gestureSeconds / h.gives!.n));
  const long = walk(p, q, way.tiles), over = way.wet * plank, street = (way.tiles.length - way.wet) * (settings.pathKinds.planks?.n ?? 0);
  const people = Math.max(1, s.citizens.filter((z) => [z.home, z.job].some((id) => id !== null && quarterOfPlaced(s, s.placed.find((x) => x.id === id))?.id === q.id)).length);
  return (over + street) * wood + people * 2 * long / speed;
}

/**
 * Lays the street of a quarter when it is longer than `least` tiles. Gives why nothing was laid though a street is
 * wanted, else null.
 */
export function* joinQuarter(p: Hands, q: Placed, least = 0): Steps<string | null> {
  const { s, rules } = p, dry = p.land.link(q), over = p.land.link(q, true);
  const plank = bridgeCost(s, rules) ?? rules.unlocks.find((u) => u.effects.bridge !== undefined)?.effects.bridge ?? 0;
  let way = dry;
  if (over?.wet && over.wet <= bridgeLimit(s, rules) && (!dry || seconds(p, q, over, plank) < seconds(p, q, dry, plank))) way = over;
  if (!way) return over ? `quartier ${q.id} : bras d'eau trop large pour un pont (${over.wet} cases)` : null;
  if (way.tiles.length <= least) return null;
  if (!p.startFits(q, way.tiles)) return `quartier ${q.id} : la rue prendrait la place de son départ, elle attend`;
  if (way.wet) {
    // no long way round meanwhile: the city waits for its bridge
    const round = dry ? ` au lieu de ${dry.tiles.length} cases de rue à sec` : "";
    if (bridgeCost(s, rules) === undefined) return `quartier ${q.id} : attend la recherche du pont${round}`;
    const wood = way.wet * plank;
    if (p.lacks([{ id: "wood", n: wood }]) || !(yield* p.fetch("wood", wood))) return `quartier ${q.id} : manque de bois pour son pont (${wood})${round}`;
  }
  const no = p.send({ type: "path", tiles: way.tiles, on: true }).find((e) => e.type === "refused");
  return no?.type === "refused" ? `quartier ${q.id} : rue refusée (${no.reason})` : null;
}
