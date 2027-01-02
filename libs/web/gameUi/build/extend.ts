/**
 * Placing with a little help, on the screen side: the warning "no path near", and "the same one next to it"
 * (the next building placed is linked to the one it comes from by a path, drawn by itself). The rules decide
 * (@iso-engine/game/sites/placeAdvice.ts); here only what to send and what to say.
 */
import { tileKey } from "@iso-engine/game/roads/graph.ts";
import { BRIDGE_MAX, JOIN_MAX, joinTiles, linkTiles, noPathNear, postTiles } from "@iso-engine/game/sites/placeAdvice.ts";
import { say } from "@iso-engine/game/rules.ts";
import { earthBack, type LaidLine } from "../paths/undo.ts";
import type { Action, GameState, Point, Rules, WorldView } from "@iso-engine/game/types.ts";

export interface Placing {
  state: GameState;
  dispatch(a: Action): unknown;
}

export interface Help {
  /** The building the next one is linked to (null: none). */
  from: number | null;
  /** A page that joins each new building to the paths of the village by itself. Absent: only the warning. */
  join?: boolean;
}

/**
 * After the player placed the building `id`: links it to `help.from`, joins it to the village, or warns that no
 * path is near. Gives the path it joined it with, to be undone.
 */
export function afterPlace(help: Help, session: Placing, rules: Rules, view: WorldView, id: number, tell: (text: string) => void): LaidLine | void {
  const s = session.state, p = s.placed.find((x) => x.id === id);
  if (!p) return;
  const from = s.placed.find((x) => x.id === help.from);
  help.from = null;
  const taken = from || help.join ? new Set(s.placed.flatMap((q) => q.cells.map((c) => tileKey(c.x, c.y)))) : null;
  const free = (t: Point) => !taken!.has(tileKey(t.x, t.y)) && !view.blocked?.([t]) && !view.water?.([t]).length;
  if (from) {
    const tiles = linkTiles(from.cells, p.cells, free);
    if (!tiles) return tell(say(rules, "ui_no_way"));
    session.dispatch({ type: "path", tiles, on: true });
    return;
  }
  const def = rules.builds.find((b) => b.id === p.build);
  // not before the trails are taught: it would be a second order over the first steps
  if (def && help.join && def.role !== "decor" && s.done.includes("m_path")) {
    // by dry land, else over the water: the rules ask the wood of a bridge, or refuse a wide river
    const wet = (t: Point): boolean => !taken!.has(tileKey(t.x, t.y)) && (!!view.water?.([t]).length || !view.blocked?.([t]));
    for (const [way, join] of [[free, joinTiles], [wet, joinTiles], [free, postTiles]] as const) {
      // the first building of another world: straight to the reserve of the landing
      const landing = s.planet && !Object.keys(s.paths).length ? s.placed.find((q) => rules.builds.find((b) => b.id === q.build)?.role === "depot") : undefined;
      const tiles = landing ? linkTiles(p.cells, landing.cells, way, JOIN_MAX) : join(s, rules, id, way);
      if (tiles && !tiles.length) return;
      if (!tiles || way === wet && tiles.filter((t) => view.water?.([t]).length).length > BRIDGE_MAX) continue;
      session.dispatch({ type: "path", tiles, on: true });
      const now = session.state, laid = tiles.filter((t) => now.paths[tileKey(t.x, t.y)] && !s.paths[tileKey(t.x, t.y)]);
      if (laid.length) return tell(say(rules, "ui_path_joined")), { tiles: laid, kind: "earth", earth: earthBack(s.earth, now.earth) ?? [] };
    }
    return tell(say(rules, "ui_no_path"));
  }
  if (def && s.done.includes("m_path") && noPathNear(s, def, p.cells)) tell(say(rules, "ui_no_path"));
}
