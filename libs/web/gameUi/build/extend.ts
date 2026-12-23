/**
 * Placing with a little help, on the screen side: the warning "no path near", and "the same one next to it"
 * (the next building placed is linked to the one it comes from by a path, drawn by itself). The rules decide
 * (@iso-engine/game/placeAdvice.ts); here only what to send and what to say.
 */
import { tileKey } from "@iso-engine/game/graph.ts";
import { linkTiles, noPathNear } from "@iso-engine/game/placeAdvice.ts";
import { say } from "@iso-engine/game/rules.ts";
import type { Action, GameState, Point, Rules, WorldView } from "@iso-engine/game/types.ts";

export interface Placing {
  state: GameState;
  dispatch(a: Action): unknown;
}

export interface Help {
  /** The building the next one is linked to (null: none). */
  from: number | null;
}

/** After the player placed the building `id`: links it to `help.from`, or warns that no path is near. */
export function afterPlace(help: Help, session: Placing, rules: Rules, view: WorldView, id: number, tell: (text: string) => void): void {
  const s = session.state, p = s.placed.find((x) => x.id === id);
  if (!p) return;
  const from = s.placed.find((x) => x.id === help.from);
  help.from = null;
  if (from) {
    const taken = new Set(s.placed.flatMap((q) => q.cells.map((c) => tileKey(c.x, c.y))));
    const free = (t: Point) => !taken.has(tileKey(t.x, t.y)) && !view.blocked?.([t]) && !view.water?.([t]).length;
    const tiles = linkTiles(from.cells, p.cells, free);
    if (!tiles) return tell(say(rules, "ui_no_way"));
    session.dispatch({ type: "path", tiles, on: true });
    return;
  }
  const def = rules.builds.find((b) => b.id === p.build);
  // not before the trails are taught: it would be a second order over the first steps
  if (def && s.done.includes("m_path") && noPathNear(s, def, p.cells)) tell(say(rules, "ui_no_path"));
}
