/** Tiles that touch (8 ways) make one group. Pure. */
import type { Point } from "@iso-engine/game/types.ts";

export function groups<T extends Point>(tiles: T[]): T[][] {
  const left = new Map(tiles.map((t) => [`${t.x},${t.y}`, t]));
  const out: T[][] = [];
  for (const [key, first] of left) {
    left.delete(key);
    const group = [first];
    for (let i = 0; i < group.length; i++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const k = `${group[i].x + dx},${group[i].y + dy}`, near = left.get(k);
          if (near) left.delete(k), group.push(near);
        }
      }
    }
    out.push(group);
  }
  return out;
}
