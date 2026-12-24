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

/** The smallest shown thing covering the point (tiles), or one within `reach` of it. */
export function entityAt(entities: Entity[], x: number, y: number, shown: (e: Entity) => boolean, reach = 0): Entity | null {
  let best: Entity | null = null, score = Infinity;
  for (const e of entities) {
    if (x < e.x - reach || y < e.y - reach || x > e.x + e.w + reach || y > e.y + e.h + reach || !shown(e)) continue;
    if (e.cells && !e.cells.some((c) => Math.abs(c.x + 0.5 - x) <= 0.5 + reach && Math.abs(c.y + 0.5 - y) <= 0.5 + reach)) continue;
    const s = e.w * e.h + Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) / 100;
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
