/** What the panels ask a world: counts by type, the thing under a tile, a search. Pure. */
import { type Entity, type Layer, LAYERS, type World } from "./model.ts";

export interface TypeCount {
  layer: Layer;
  type: string;
  name: string;
  color: string;
  count: number;
  icon?: () => string;
}

export function countTypes(world: World): TypeCount[] {
  const out = new Map<string, TypeCount>();
  const add = (layer: Layer, type: string, name: string, color: string, icon?: () => string) => {
    const key = `${layer}/${type}`, seen = out.get(key);
    if (seen) seen.count++;
    else out.set(key, { layer, type, name, color, count: 1, icon });
  };
  for (const e of world.entities) add(e.layer, e.type, e.typeName, e.color, e.icon);
  for (const w of world.ways.values()) add("ways", w.type, `${w.type} tiles`, w.color);
  return [...out.values()].sort((a, b) => LAYERS.indexOf(a.layer) - LAYERS.indexOf(b.layer) || b.count - a.count || a.name.localeCompare(b.name));
}

/** Radius (px) of what marks a thing that is not a block, at this zoom (map/drawThings.ts draws it so). */
export function markRadius(layer: Layer, ppt: number): number {
  const clamp = (min: number, v: number, max: number) => Math.max(min, Math.min(max, v));
  if (layer === "citizens") return clamp(1.6, ppt * 0.26, 12);
  if (layer === "animals") return clamp(1.6, ppt * 0.3, 12);
  if (layer === "vehicles") return 8 * clamp(0.7, ppt / 10, 3);
  if (layer === "places" || layer === "notes") return 8 * clamp(0.8, ppt / 10, 1.8);
  return 10; // the player
}

/** A near miss counts, this far from a thing (px), when nothing is right under the pointer. */
const NEAR = 5;

/**
 * The shown thing under a point (tiles) at this zoom. A mark (citizen, animal, train...) wins when the pointer
 * is on it; else the building; else a plant; else whatever is just beside. Among equals, the smallest.
 */
export function entityAt(entities: Entity[], x: number, y: number, shown: (e: Entity) => boolean, ppt = 8): Entity | null {
  const reach = Math.min(2, NEAR / ppt);
  let best: Entity | null = null, score = Infinity;
  for (const e of entities) {
    const mark = e.layer !== "buildings" && e.layer !== "plants";
    const away = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y);
    const covers = (by: number) => e.cells
      ? e.cells.some((c) => Math.abs(c.x + 0.5 - x) <= 0.5 + by && Math.abs(c.y + 0.5 - y) <= 0.5 + by)
      : x >= e.x - by && y >= e.y - by && x <= e.x + e.w + by && y <= e.y + e.h + by;
    let tier: number;
    if (mark && away * ppt <= markRadius(e.layer, ppt) + 1) tier = 0;
    else if (e.layer === "buildings" && covers(0)) tier = 1;
    else if (e.layer === "plants" && covers(0)) tier = 2;
    else if (mark ? away * ppt <= markRadius(e.layer, ppt) + NEAR : covers(reach)) tier = 3;
    else continue;
    if (!shown(e)) continue;
    const s = tier * 1e9 + (mark ? 0 : e.w * e.h) + away / 100;
    if (s < score) best = e, score = s;
  }
  return best;
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Things whose name, type or id holds every word typed. */
export function search(entities: Entity[], text: string, most = 30): Entity[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out: Entity[] = [];
  for (const e of entities) {
    const hay = plain(`${e.name} ${e.typeName} ${e.type} ${e.facts.map((f) => f[1]).join(" ")}`);
    if (words.every((w) => hay.includes(w))) out.push(e);
    if (out.length >= most) break;
  }
  return out;
}
