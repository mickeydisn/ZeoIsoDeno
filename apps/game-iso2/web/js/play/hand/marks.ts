/** The marks of the hand (what is aimed at, the building in hand, the zone, the path), as things of the draw list. Pure. */
import type { SceneDir, SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import type { Point } from "../../../../../../libs/engine/game/types.ts";
import type { BrushShown } from "./groundHand.ts";
import type { RouteShown, ZoneShown } from "../../../../../../libs/web/gameUi/play/world/scene.ts";

const GOOD = "#6cc94a", BAD = "#d8503a", WATER = "#4aa8d8", ZONE = "#f2d15a", LINK = "#ffffff", DIG = "#5b8fd0", FILL = "#b07a3c", WALL = "#5e5a55", BRIDGE = "#f0a040";

/** The tiles whose ground would move. */
export interface Earth {
  dig: Point[];
  fill: Point[];
  bridges?: Point[];
  /** The tiles that will hold a low wall. */
  walls?: Point[];
}

const pairs = (cells: Point[]): [number, number][] => cells.map((c) => [c.x, c.y]);

/** The pieces of the path are drawn already: only a tint over them. The belts are not. */
const OVER = 0.16, BELT = /belt|strap/;

const tiles = (id: string, cells: Point[], color: string, edge = false, alpha?: number): SceneThing[] =>
  cells.length ? [{ kind: "mark", id, shape: "tiles", tiles: pairs(cells), color, edge, ...(alpha === undefined ? {} : { alpha }) }] : [];

/**
 * Where the front of a building looks after `r` quarter turns: the first column of its sheet (NE) is the model as made,
 * and a footprint that is not square only makes half turns (placeable.ts).
 */
const TURNS: SceneDir[] = ["NE", "NW", "SW", "SE"];
export const turnDir = (r: number, w: number, h: number): SceneDir => TURNS[(((r % 4) + 4) % 4) & (w === h ? 3 : 2)];

/** The box of a group of tiles. */
export function boxOf(cells: Point[]): { x: number; y: number; w: number; h: number } {
  const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 };
}

/** The earth to dig, to fill, and what a bridge spans, under a path or round a building in hand. */
const earthThings = (id: string, { dig, fill, bridges, walls }: Earth): SceneThing[] =>
  [...tiles(`${id}-dig`, dig, DIG, true), ...tiles(`${id}-fill`, fill, FILL, true), ...tiles(`${id}-bridges`, bridges ?? [], BRIDGE, true), ...tiles(`${id}-walls`, walls ?? [], WALL, true)];

/** `earth`: the ground eased round the building, when the land is graded. */
export function ghostThings(label: string, cells: Point[], r: number, ok: boolean, earth?: Earth): SceneThing[] {
  if (!cells.length) return [];
  const { x, y, w, h } = boxOf(cells);
  return [...(earth ? earthThings("ghost", earth) : []), { kind: "mark", id: "ghost", shape: "ghost", label, x, y, w, h, dir: turnDir(r, w, h), ok }];
}

export function zoneThings(zone: ZoneShown | null): SceneThing[] {
  if (!zone) return [];
  return [
    // how far it reaches: its line only, the ground stays as it is
    ...(zone.area.length ? [{ kind: "mark", id: "zone-area", shape: "tiles", tiles: pairs(zone.area), color: ZONE, rim: true } as SceneThing] : []),
    ...tiles("zone-marks", zone.marks, GOOD),
    ...tiles("zone-links", zone.links.flat(), LINK, true),
  ];
}

/** Seconds the cover of a building takes to come, and to go. */
const COMES = 0.16, GOES = 0.12;
/** The cover comes and goes by so many steps: each is a picture to draw. */
const STEPS = 6;

/**
 * The white cover of the building under the mouse, the same for all: a light veil on its ground and a line round it,
 * that come and go softly. The one just left goes while the next one comes.
 */
export class Covers {
  private shown = new Map<number, { tiles: [number, number][]; stamp: number; k: number }>();

  /** `key`: the building, null: none. `stamp`: another one when its ground may have changed. The things to draw, or null: as they were. */
  update(key: number | null, stamp: number, cells: () => readonly Point[], dt: number, calm = false): SceneThing[] | null {
    let changed = false;
    const here = key === null ? undefined : this.shown.get(key);
    // one that grows under the mouse keeps its cover, over its new ground
    if (key !== null && here?.stamp !== stamp) this.shown.set(key, { tiles: pairs([...cells()]), stamp, k: here?.k ?? 0 }), changed = true;
    for (const [id, c] of this.shown) {
      const was = Math.round(c.k * STEPS);
      c.k = calm ? Number(id === key) : id === key ? Math.min(1, c.k + dt / COMES) : c.k - dt / GOES;
      if (c.k <= 0 && id !== key) this.shown.delete(id), changed = true;
      else changed ||= Math.round(c.k * STEPS) !== was;
    }
    if (!changed) return null;
    return [...this.shown].flatMap(([id, c]): SceneThing[] => {
      const fade = Math.round(c.k * STEPS) / STEPS;
      return fade > 0 ? [{ kind: "mark", id: `cover-${id}`, shape: "tiles", tiles: c.tiles, color: LINK, alpha: 0.12, edge: true, veil: true, ...(fade < 1 ? { fade } : {}) }] : [];
    });
  }
}

export function routeThings(route: RouteShown | null): SceneThing[] {
  if (!route) return [];
  const wet = new Set(route.wet.map((c) => `${c.x},${c.y}`));
  return [
    ...(route.earth ? earthThings("route", route.earth) : []),
    ...tiles("route-good", route.good.filter((c) => !wet.has(`${c.x},${c.y}`)), route.erase ? BAD : GOOD, false, route.kind && !BELT.test(route.kind) ? OVER : undefined),
    ...tiles("route-wet", route.wet, WATER),
    ...tiles("route-bad", route.bad, BAD),
    ...tiles("route-links", route.links.flat(), LINK, true),
  ];
}

export function squareThings(cells: Point[], color: number): SceneThing[] {
  return tiles("squares", cells, `#${color.toString(16).padStart(6, "0")}`);
}

/** The brush of a ground tool: up, down, painted, refused (red), and the rest of its shape, with its size. */
export function brushThings(b: BrushShown | null): SceneThing[] {
  if (!b) return [];
  return [
    ...tiles("brush-same", b.same, "#ffffff", true, 0.08),
    ...tiles("brush-up", b.up, FILL, true, 0.6),
    ...tiles("brush-down", b.down, DIG, true, 0.6),
    ...tiles("brush-paint", b.painted, b.color, true, 0.55),
    ...tiles("brush-bad", b.refused, BAD, false, 0.4),
    { kind: "mark", id: "brush-size", shape: "text", x: b.at.x, y: b.at.y, w: 1, h: 1, up: 55, text: b.label },
  ];
}
