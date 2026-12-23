/** The state with the line in hand laid: the network is drawn from it, so the hand shows the very pieces to come. Pure. */
import { tileKey } from "../../../../../libs/engine/game/graph.ts";
import { improves, tileOf } from "../../../../../libs/engine/game/roads.ts";
import type { GameState } from "../../../../../libs/engine/game/types.ts";
import type { RouteShown } from "../../../../../libs/web/gameUi/play/scene.ts";

export function withRoute(s: GameState, route: RouteShown | null): GameState {
  if (!route || route.erase || !route.kind || (!route.good.length && !route.decks?.length) || route.bad.length) return s; // one bad tile: nothing would be laid
  const paths = { ...s.paths }, bridges = { ...s.bridges };
  for (const t of route.good) if (improves(s.paths[tileKey(t.x, t.y)], route.kind)) paths[tileKey(t.x, t.y)] = tileOf(route.kind);
  for (const t of route.wet) if (tileKey(t.x, t.y) in paths) bridges[tileKey(t.x, t.y)] = true;
  for (const d of route.decks ?? []) if (tileKey(d.x, d.y) in paths) bridges[tileKey(d.x, d.y)] = true;
  const decks = route.decks?.length ? { ...s.decks, ...Object.fromEntries(route.decks.map((d) => [tileKey(d.x, d.y), d.level])) } : s.decks;
  return { ...s, paths, bridges, ...(decks ? { decks } : {}) };
}
