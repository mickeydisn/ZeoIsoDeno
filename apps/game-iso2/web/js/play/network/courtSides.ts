/**
 * Where a path of the player opens on the court of a growing building (libs/engine/game/people/courts.ts): the sides it joins,
 * with the climb or the stairs of one level apart. The rules join the same tiles (field.ts). Pure.
 */
import type { SceneGround, SceneSprite } from "../../../../../../iso-game/protocol/scene.ts";
import { courtTiles, openOf, opensOn } from "../../../../../../libs/engine/game/people/courts.ts";
import { levelsOf } from "../../../../../../libs/engine/game/growing/growing.ts";
import { endLabel } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import type { GameState } from "../../../../../../libs/engine/game/types.ts";
import { type Ground, key, SIDES } from "./geo.ts";

export type CourtLevels = ReadonlyMap<string, number>;

const NONE: CourtLevels = new Map();
let kept: { placed: GameState["placed"]; paths: GameState["paths"]; shapes: unknown[]; tiles: CourtLevels; levelled: boolean } | null = null;

/**
 * The court tiles and their level, asked for each person at each frame: made again only when a building or a path changed.
 * `land`: where the paths lie, for the joints (libs/engine/game/roads/joints.ts) that open by a height only.
 */
export function courtsOf(s: Partial<Pick<GameState, "placed" | "bridges" | "decks">> & Pick<GameState, "paths">, land?: Ground): CourtLevels {
  const { placed, paths } = s;
  if (!placed) return NONE;
  if (kept && !kept.levelled && land) kept = null;
  if (kept?.placed === placed && kept.paths === paths) return kept.tiles;
  // time makes the list anew at each step, not the tiles of a building
  const shapes = placed.flatMap((p) => p.grow?.grown.length ? [p.grow.closed, p.x, p.y] : []);
  if (kept?.paths === paths && kept.shapes.length === shapes.length && shapes.every((v, i) => v === kept!.shapes[i])) kept.placed = placed;
  else {
    const level = land && (() => (x: number, y: number) => s.decks?.[key(x, y)] ?? (s.bridges?.[key(x, y)] ? undefined : Math.round(land.level(x, y))));
    kept = { placed, paths, shapes, tiles: courtTiles({ placed, paths }, level), levelled: !!land };
  }
  return kept.tiles;
}

/** The sides of the road tile (x, y), at level `z`, that open on a court: the side and the level there. */
export function courtSides(courts: CourtLevels, x: number, y: number, z: number): { side: number; level: number }[] {
  if (!courts.size) return [];
  return SIDES.flatMap((s, side) => {
    const level = courts.get(key(x + s.dx, y + s.dy));
    return level !== undefined && opensOn(z, level) ? [{ side, level }] : [];
  });
}

/** Just before the floor of the court, which is drawn as a sprite. */
const OVER_FLOOR = -0.02;

/** A few stones or boards of a path on the first tile of a court at the same level. */
export const spills = (courts: CourtLevels, x: number, y: number, z: number, kind: string): SceneSprite[] =>
  courtSides(courts, x, y, z).filter((c) => c.level === z).map(({ side }) => {
    const s = SIDES[side], dir = SIDES[(side + 2) % 4].dir;
    return { kind: "sprite", id: `net:${x},${y}:spill${s.dir}`, x: x + s.dx, y: y + s.dy, w: 1, h: 1, label: endLabel(kind, "spill"), dir, behind: OVER_FLOOR, fades: false };
  });

/** The ground of the growing buildings that nothing solid stands on, with its level: courts, and tiles of a bush too. */
export function openGround(s: Pick<GameState, "placed">): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of s.placed) if (p.grow) for (const k of openOf(p) ?? []) out.set(k, levelsOf(p).get(k) ?? p.grow.level);
  return out;
}

/** The strips that close the grass between a path that runs straight on (`joins`) and such ground beside it. */
export function edges(open: ReadonlyMap<string, number>, x: number, y: number, z: number, kind: string, joins: number): SceneGround[] {
  if (!open.size) return [];
  return SIDES.flatMap((s, side) => {
    const [a, b] = [SIDES[(side + 1) % 4].bit, SIDES[(side + 3) % 4].bit];
    if (!(joins & a) || !(joins & b) || open.get(key(x + s.dx, y + s.dy)) !== z) return [];
    return [{ kind: "ground", id: `net:${x},${y}:edge${s.dir}`, x, y, look: "road", joins: 0, label: endLabel(kind, "edge"), dir: s.dir } as SceneGround];
  });
}
