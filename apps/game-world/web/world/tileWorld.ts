/**
 * A world of the map engine (Iso game, creation mode, server): the generated map with the saved tiles over it.
 * The engine saves tiles, not buildings: the built items that touch are shown as one structure. Pure.
 */
import { assetHref } from "./links.ts";
import { boundsOf, contentBounds, type Entity, type Way, type World } from "./model.ts";
import { itemKind, itemLabel } from "./itemKinds.ts";
import { groups } from "./structures.ts";
import { BLOCK, generator, type Ground, type Plant, type Terrain } from "./terrain.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import type { Point } from "@iso-engine/game/types.ts";
import type { DeltaData, TileDelta } from "@iso-engine/world/types.ts";

/** Sheet file of each label, for the links to the Asset Manager. */
export type Sheets = ReadonlyMap<string, string>;

const labelsOf = (d: DeltaData): string[] => (d.items ?? []).map((i) => itemLabel((i as { key?: unknown } | null)?.key)).filter(Boolean);

const rgb = (c: number[]) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

export function tileTerrain(conf: MapConf, saved: Map<string, DeltaData>): Terrain {
  const make = generator(conf), size = conf.world.chunkSize;
  const chunks = new Map<string, ReturnType<typeof make>>();
  const generated = (x: number, y: number): Plant | null => {
    const cx = Math.floor(x / size), cy = Math.floor(y / size), key = `${cx},${cy}`;
    let c = chunks.get(key);
    if (!c) chunks.set(key, c = make(cx * size, cy * size, 1, size));
    const item = c.r.item[(y - cy * size) * size + x - cx * size];
    return item < 0 ? null : { sheet: "", label: itemLabel(conf.items.items[item]?.key) };
  };
  return {
    ground(x0, y0, step): Ground {
      const { r, wet } = make(x0, y0, step), lvl = r.fields.lvl;
      const out: Ground = { rgb: new Uint8ClampedArray(BLOCK * BLOCK * 3), level: new Float32Array(BLOCK * BLOCK), water: new Uint8Array(BLOCK * BLOCK) };
      for (let j = 0, i = 0; j < BLOCK; j++) {
        for (let k = 0; k < BLOCK; k++, i++) {
          const d = saved.get(`${x0 + k * step},${y0 + j * step}`), water = !d?.color && wet(i);
          const light = d?.color || water || !j ? 1 : Math.max(0.7, Math.min(1.25, 1 + (lvl[i] - lvl[i - BLOCK]) * 0.07 / Math.sqrt(step)));
          const c = d?.color ?? (water ? [86, 132, 176] : [r.rgb[i * 3], r.rgb[i * 3 + 1], r.rgb[i * 3 + 2]]);
          out.rgb.set([c[0] * light, c[1] * light, c[2] * light], i * 3);
          out.level[i] = d?.lvl ?? lvl[i];
          out.water[i] = water ? 1 : 0;
        }
      }
      return out;
    },
    plantAt(x, y) {
      const d = saved.get(`${x},${y}`);
      if (!d?.items) return generated(x, y);
      const label = labelsOf(d).find((l) => itemKind(l).nature);
      return label ? { sheet: "", label } : null;
    },
  };
}

interface Built extends Point {
  labels: string[];
  lvl: number | undefined;
}

const tally = (list: string[]) => [...list.reduce((m, l) => m.set(l, (m.get(l) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);

function structure(tiles: Built[], n: number, fence: boolean, sheets: Sheets): Entity {
  const b = boundsOf(tiles, 0), labels = tiles.flatMap((t) => t.labels), families = tally(labels.map((l) => itemKind(l).name));
  const has = (name: string) => families.some(([f]) => f === name);
  const [type, color] = fence
    ? ["Fence line", "#a8713d"]
    : has("Roof") ? ["House (with roof)", "#e8623d"]
    : has("Corridor or tunnel") ? ["Corridors and tunnels", "#a36bd6"]
    : has("Wall") ? ["Walls", "#5f8fe8"]
    : ["Objects", "#3fc1b0"];
  return {
    id: `structure:${fence ? "f" : "b"}${n}`,
    layer: "buildings",
    type,
    typeName: type,
    name: `${type} ${n}`,
    x: b.x0,
    y: b.y0,
    w: b.x1 - b.x0,
    h: b.y1 - b.y0,
    cells: tiles.map(({ x, y }) => ({ x, y })),
    color,
    facts: [
      ["Tiles", String(tiles.length)],
      ["Size", `${b.x1 - b.x0} x ${b.y1 - b.y0}`],
      ["Made of", families.map(([f, c]) => `${f} ${c}`).join(", ")],
      ["Most used", tally(labels).slice(0, 4).map(([l, c]) => `${l} ${c}`).join(", ")],
    ],
    links: tally(labels).slice(0, 4).flatMap(([l]) => assetHref(sheets, l) ? [{ label: l, href: assetHref(sheets, l)! }] : []),
  };
}

export function tileWorld(conf: MapConf, tiles: TileDelta[], sheets: Sheets): World {
  const saved = new Map<string, DeltaData>();
  const entities: Entity[] = [], ways = new Map<string, Way>(), built: Built[] = [], fences: Built[] = [];
  for (const { x, y, data } of tiles) {
    if (!data) continue;
    saved.set(`${x},${y}`, data);
    const labels = labelsOf(data).filter((l) => !itemKind(l).nature);
    const walls = labels.filter((l) => itemKind(l).name !== "Fence");
    if (walls.length) built.push({ x, y, labels, lvl: data.lvl });
    else if (labels.length) fences.push({ x, y, labels, lvl: data.lvl });
    // the roads of the game are its frozen tiles
    if (data.isFrise && !labels.length) ways.set(`${x},${y}`, { type: "Road", color: data.color ? rgb(data.color) : "#6b6f78" });
    const box = data.itemsBox as { title?: string; content?: { text?: string } } | null | undefined;
    if (box) {
      const title = box.title?.trim().split("\n")[0].replace(/^#+\s*/, "") || "Text box";
      entities.push({ id: `note:${x},${y}`, layer: "notes", type: "Text box", typeName: "Text box", name: title, x, y, w: 1, h: 1, color: "#ffd36b", facts: [["Title", box.title ?? ""], ["Text", box.content?.text ?? ""]], links: [] });
    }
  }
  groups(built).forEach((g, i) => entities.push(structure(g, i + 1, false, sheets)));
  groups(fences).forEach((g, i) => entities.push(structure(g, i + 1, true, sheets)));
  const content = contentBounds(entities, ways);
  // a world where only the ground was changed: its saved tiles are the content
  const bounds = entities.length || ways.size ? content : boundsOf(tiles);
  return { entities, ways, terrain: tileTerrain(conf, saved), bounds };
}
