/**
 * The growing buildings on the maps, tile by tile: the shape the generation took, its court and paths apart, and the
 * parts that work in them counted with their building. What is found is kept until the building grows.
 */
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { layoutOf, walkableOf } from "@iso-engine/generator/building/grow/layout.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { GrowCell } from "@iso-engine/game/growing/types.ts";
import { madeBy, storeShown } from "@iso-engine/game/goods/shownResources.ts";
import { growConfigs } from "../../growConfigs.ts";
import type { Placed, Point, Rules } from "@iso-engine/game/types.ts";

const configs = new Map<string, BuildingConfig>();
const asked = new Set<string>();
/** Moves when configs arrive: what was drawn without them is drawn again. */
export let shapeVersion = 0;

export function useGrowConfigs(list: readonly BuildingConfig[]): void {
  for (const c of list) configs.set(c.id, normalizeConfig(structuredClone(c)));
  shapeVersion++;
}

/** Each asked once, in a page. */
function load(id: string): void {
  if (asked.has(id) || typeof document === "undefined") return;
  asked.add(id);
  growConfigs(id)
    .then((all) => {
      const cfg = all.get(id);
      if (cfg) configs.set(id, cfg), shapeVersion++;
    })
    .catch((e) => console.warn("Shapes of the growing buildings not read:", e));
}

/** Drawn tile by tile: a growing building that has grown, or a part of one. */
export const isShaped = (p: Placed): boolean => !!p.part || !!p.grow?.grown.length;

const NONE: ReadonlySet<string> = new Set();
/** By the closing of a building, which each growth replaces. */
const kept = new WeakMap<GrowCell[], { x: number; y: number; open: ReadonlySet<string> }>();

/** The court and path tiles ("x,y" on the land) of a growing building; empty while its config is not read. */
export function openTiles(p: Placed, rules: Rules): ReadonlySet<string> {
  const g = p.grow, id = g?.grown.length ? rules.builds.find((b) => b.id === p.build)?.grows?.config : undefined;
  if (!g || !id) return NONE;
  const was = kept.get(g.closed);
  if (was && was.x === p.x && was.y === p.y) return was.open;
  const cfg = configs.get(id);
  if (!cfg) return load(id), NONE;
  const open = walkableOf(layoutOf(cfg, g.names, g.grown, g.closed).map((t) => ({ ...t, x: t.x + p.x, y: t.y + p.y })));
  kept.set(g.closed, { x: p.x, y: p.y, open });
  return open;
}

/** A colour towards white: court and paths. */
export const lighter = (hex: string): string =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.45 + 255 * 0.55).toString(16).padStart(2, "0")).join("")}`;

/** The tile of the shape nearest its middle: where its picture goes. */
export function middleTile(cells: readonly Point[]): Point {
  const mx = cells.reduce((n, c) => n + c.x, 0) / cells.length, my = cells.reduce((n, c) => n + c.y, 0) / cells.length;
  const far = (c: Point) => Math.hypot(c.x - mx, c.y - my);
  return cells.reduce((a, b) => far(b) < far(a) ? b : a);
}

/** The sides of the outline of a shape, as [x0, y0, x1, y1] in tiles. */
export function outlineOf(cells: readonly Point[]): [number, number, number, number][] {
  const has = new Set(cells.map((c) => `${c.x},${c.y}`)), out: [number, number, number, number][] = [];
  for (const { x, y } of cells) {
    if (!has.has(`${x},${y - 1}`)) out.push([x, y, x + 1, y]);
    if (!has.has(`${x + 1},${y}`)) out.push([x + 1, y, x + 1, y + 1]);
    if (!has.has(`${x},${y + 1}`)) out.push([x, y + 1, x + 1, y + 1]);
    if (!has.has(`${x - 1},${y}`)) out.push([x, y, x, y + 1]);
  }
  return out;
}

/** The resources to show, once for each building: those of its parts are its own. */
export function goodsOf(placed: readonly Placed[], rules: Rules, mode: "stores" | "recipes"): { p: Placed; items: string[] }[] {
  const shown = mode === "stores" ? storeShown : madeBy;
  const out = new Map(placed.filter((p) => !p.part).map((p) => [p.id, { p, items: shown(rules, p).slice(0, 3) }]));
  for (const q of placed) {
    const of = q.part && out.get(q.part.of);
    if (of) of.items = [...new Set([...of.items, ...shown(rules, q)])].slice(0, 3);
  }
  return [...out.values()].filter((b) => b.items.length && b.p.cells.length);
}
