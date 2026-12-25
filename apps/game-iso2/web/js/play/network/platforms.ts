/**
 * The platform of a station going on along its rail, in pictures only: 3 to 6 tiles of it where the ground beside
 * the line is free, laid towards where the train of the station stands. No rule knows of it.
 */
import { PLATFORM } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import type { SceneSprite, SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import type { GameState } from "../../../../../../libs/engine/game/types.ts";
import { xy } from "./geo.ts";
import { familyOf, joinsOf, type Land, type Ramp } from "./paths.ts";
import { railAlongX } from "./trains.ts";

/** The side of the station the tail of its train was last seen on: -1 or 1 along the rail. */
export type Tails = Map<number, number>;

const LEAST = 3, MOST = 6, STRAIGHT = [5, 10];

export function platformThings(s: GameState, ramps: Map<string, Ramp>, land: Land, tails: Tails): SceneThing[] {
  const stations = s.rail?.stations ?? [];
  if (!stations.length) return [];
  const built = new Set(s.placed.flatMap((p) => p.cells.map((c) => `${c.x},${c.y}`)));
  return stations.flatMap((st) => {
    const alongX = railAlongX(s, st.x, st.y), dx = alongX ? 1 : 0, dy = 1 - dx;
    // the platform stands on the +y side of a line along x, on the +x side of a line along y
    const free = (i: number) => {
      const x = st.x + dx * i, y = st.y + dy * i, on = `${x},${y}`, side = `${x + dy},${y + dx}`, tile = s.paths[on];
      if (tile === undefined || familyOf(tile) !== "rail" || ramps.has(on) || !STRAIGHT.includes(joinsOf(s.paths, x, y, "rail"))) return false;
      if (s.paths[side] !== undefined || built.has(side) || land.water?.(x + dy, y + dx)) return false;
      return land.level(x + dy, y + dx) === land.level(x, y) && !stations.some((o) => o !== st && o.x === x && o.y === y);
    };
    for (const t of s.rail!.trains) {
      if (!t.waiting || t.stops[t.stop]?.station !== st.id) continue;
      const back = t.tiles[Math.max(0, Math.floor(t.at) - 2)];
      if (!back) continue;
      const [x, y] = xy(back);
      tails.set(st.id, Math.sign((x - st.x) * dx + (y - st.y) * dy) || 1);
    }
    const first = tails.get(st.id) ?? -1, taken: number[] = [];
    const grow = (way: number, most: number) => {
      for (let i = 1; taken.length + 1 < most && free(way * i); i++) taken.push(way * i);
    };
    grow(first, MOST);
    grow(-first, LEAST);
    return taken.map((i): SceneSprite => ({
      kind: "sprite", id: `net:platform:${st.id}:${i}`, label: PLATFORM, x: st.x + dx * i, y: st.y + dy * i, w: 1, h: 1,
      dir: alongX ? "NE" : "SE", fades: false,
    }));
  });
}
