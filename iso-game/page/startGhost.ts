import { tileKey } from "@iso-engine/game/roads/graph.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import type { Point } from "@iso-engine/game/types.ts";
import type { SceneThing } from "@iso-game/protocol/scene.ts";

/** The start house of a growing building as a ghost, from the first of its cells. */
export function startGhost(start: LayoutTile[], cells: Point[], ok: boolean): SceneThing[] {
  if (!cells.length) return [];
  const [{ x, y }] = cells;
  const taken = new Map([...cells, ...start.map((t) => ({ x: x + t.x, y: y + t.y }))].map((c) => [tileKey(c.x, c.y), [c.x, c.y] as [number, number]]));
  const items = [...start].sort((a, b) => b.x + b.y - (a.x + a.y)).flatMap((t) => t.items.map((i) => ({ t, i })));
  return [
    { kind: "mark", id: "ghost-tiles", shape: "tiles", tiles: [...taken.values()], color: ok ? "#7ee08a" : "#ff5a48" },
    ...items.flatMap(({ t, i }, n): SceneThing[] => {
      const m = /^(.*)_(NE|NW|SE|SW)(#.*)?$/.exec(i.key);
      return m ? [{ kind: "mark", id: `ghost-${n}`, shape: "ghost", label: m[1], dir: m[2] as "NE", x: x + t.x + i.ox, y: y + t.y + i.oy, w: 1, h: 1, up: i.up * 39, ok }] : [];
    }),
  ];
}
