/** The state with the line in hand laid: the network is drawn from it, so the hand shows the very pieces to come. Pure. */
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import { improves, tileOf } from "../../../../../../libs/engine/game/roads/roads.ts";
import type { GameState } from "../../../../../../libs/engine/game/types.ts";
import type { RouteShown } from "../../../../../../libs/web/gameUi/play/world/scene.ts";

/** The same object while the line in hand and the earth stay the same: the drawing is made again when it changes. */
const made = new WeakMap<RouteShown, { from: GameState["earth"]; earth: NonNullable<GameState["earth"]> }>();
function earthAfter(s: GameState, route: RouteShown): GameState["earth"] {
  let got = made.get(route);
  if (!got || got.from !== s.earth) made.set(route, got = { from: s.earth, earth: { ...s.earth, ...Object.fromEntries(route.levels!.map((c) => [tileKey(c.x, c.y), c.level])) } });
  return got.earth;
}

type Laid = Pick<GameState, "paths" | "bridges" | "earth" | "decks">;
/** What the last line in hand gave: asked at each frame, and a new list of paths would have the whole network looked at again. */
let last: { route: RouteShown; from: Laid; laid: Partial<Laid> } | null = null;

export function withRoute(s: GameState, route: RouteShown | null): GameState {
  if (!route || route.erase || !route.kind || (!route.good.length && !route.decks?.length) || route.bad.length) return s; // one bad tile: nothing would be laid
  if (last?.route === route && last.from.paths === s.paths && last.from.bridges === s.bridges && last.from.earth === s.earth && last.from.decks === s.decks) return { ...s, ...last.laid };
  const paths = { ...s.paths }, bridges = { ...s.bridges };
  for (const t of route.good) if (improves(s.paths[tileKey(t.x, t.y)], route.kind)) paths[tileKey(t.x, t.y)] = tileOf(route.kind);
  for (const t of route.wet) if (tileKey(t.x, t.y) in paths) bridges[tileKey(t.x, t.y)] = true;
  for (const d of route.decks ?? []) if (tileKey(d.x, d.y) in paths) bridges[tileKey(d.x, d.y)] = true;
  const decks = route.decks?.length ? { ...s.decks, ...Object.fromEntries(route.decks.map((d) => [tileKey(d.x, d.y), d.level])) } : s.decks;
  // the deck of a low bridge stands at its banks as they will be, not as they are
  const earth = route.levels?.length && Object.keys(bridges).length ? earthAfter(s, route) : s.earth;
  const laid = { paths, bridges, earth, ...(decks ? { decks } : {}) };
  last = { route, from: { paths: s.paths, bridges: s.bridges, earth: s.earth, decks: s.decks }, laid };
  return { ...s, ...laid };
}
