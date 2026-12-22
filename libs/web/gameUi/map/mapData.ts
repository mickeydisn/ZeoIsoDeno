/** What the map shows: the camp, towns, links, marks and the areas seen, framed to fit. Pure. */
import { areaSize, fogOn, homeOf, revealed } from "@iso-engine/game/fog.ts";
import { type Mark, partsAt } from "@iso-engine/game/parts.ts";
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";

export interface MapData {
  home: Point;
  /** Half of the side of the square shown, in tiles. */
  half: number;
  area: number;
  /** Corner of each area seen (all of them without fog). */
  seen: Point[];
  marks: Mark[];
  towns: { id: number; name: string; x: number; y: number; level: number }[];
  links: { id: number; from: Point; to: Point }[];
}

/** Signs by kind: a shape as well as a colour. */
export const MARK_SIGN: Record<Mark["kind"], string> = { part: "■", ruin: "▲", cave: "◆", village: "●" };
export const MARK_NAME: Record<Mark["kind"], string> = { part: "Pièce de capsule", ruin: "Ruine", cave: "Grotte", village: "Village" };

export function mapData(s: GameState, rules: Rules): MapData {
  const home = homeOf(s), area = areaSize(rules);
  const marks = partsAt(s, rules);
  const towns = (s.towns ?? []).map(({ id, name, x, y, level }) => ({ id, name, x, y, level }));
  const far = [...marks, ...towns].map((p) => Math.max(Math.abs(p.x - home.x), Math.abs(p.y - home.y)));
  const half = Math.max(area * 4, ...far.map((d) => d + area));
  const seen: Point[] = [];
  const n = Math.ceil(half / area);
  for (let i = -n; i < n; i++) {
    for (let j = -n; j < n; j++) {
      const x = (Math.floor(home.x / area) + i) * area, y = (Math.floor(home.y / area) + j) * area;
      if (!fogOn(rules) || revealed(s, rules, x + area / 2, y + area / 2)) seen.push({ x, y });
    }
  }
  const at = (id: number) => id === 0 ? home : towns.find((t) => t.id === id) ?? home;
  return { home, half, area, seen, marks, towns, links: (s.links ?? []).map((l) => ({ id: l.id, from: at(l.a), to: at(l.b) })) };
}
