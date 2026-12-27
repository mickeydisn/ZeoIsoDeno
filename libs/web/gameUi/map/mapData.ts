/** What the map shows: the camp, towns, links, what is found or seen, and one "?" for the next part. Pure. */
import { linkBlocked } from "./linkState.ts";
import { areaSize, fogOn, homeOf, revealed } from "@iso-engine/game/fog.ts";
import { type Mark, partsAt } from "@iso-engine/game/parts.ts";
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";
import { townTransport } from "@iso-engine/game/townTransport.ts";

export interface MapData {
  home: Point;
  trains: { id: number; x: number; y: number; waits: boolean }[];
  /** Half of the side of the square drawn, in tiles. */
  half: number;
  area: number;
  /** Corner of each area seen (all of them without fog). */
  seen: Point[];
  /** Found, or in an area seen. */
  marks: Mark[];
  /** The nearest part not seen yet: only its direction is told. */
  hint: Mark | null;
  towns: { id: number; name: string; x: number; y: number; level: number }[];
  links: { id: number; from: Point; to: Point; blocked: boolean }[];
}

/** Signs by kind: a shape as well as a colour. */
export const MARK_SIGN: Record<Mark["kind"], string> = { part: "■", ruin: "▲", cave: "◆", village: "●" };
export const MARK_NAME: Record<Mark["kind"], string> = { part: "Pièce de capsule", ruin: "Ruine", cave: "Grotte", village: "Village" };

export function mapData(s: GameState, rules: Rules): MapData {
  const home = homeOf(s), area = areaSize(rules);
  const all = partsAt(s, rules);
  const dist = (p: Point) => Math.hypot(p.x - home.x, p.y - home.y);
  const marks = all.filter((m) => m.known);
  const hint = all.filter((m) => !m.known && m.kind === "part").sort((a, b) => dist(a) - dist(b))[0] ?? null;
  const towns = (s.towns ?? []).map(({ id, name, x, y, level }) => ({ id, name, x, y, level }));
  const far = [...marks, ...towns].map((p) => Math.max(Math.abs(p.x - home.x), Math.abs(p.y - home.y)));
  const half = Math.max(area * 4, ...far.map((d) => d + area));
  const seen: Point[] = [];
  const n = Math.ceil(half / area);
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x = (Math.floor(home.x / area) + i) * area, y = (Math.floor(home.y / area) + j) * area;
      if (!fogOn(rules) || revealed(s, rules, x + area / 2, y + area / 2)) seen.push({ x, y });
    }
  }
  const at = (id: number) => id === 0 ? home : towns.find((t) => t.id === id) ?? home;
  // where each train is, and whether it waits for the track
  const on = townTransport(rules);
  const trains = (on ? s.rail?.trains ?? [] : []).map((t) => {
    const [x, y] = t.tiles[Math.round(t.at)].split(",").map(Number);
    return { id: t.id, x, y, waits: t.why === "blocked" };
  });
  return { home, half, area, seen, marks, hint, towns, trains, links: (on ? s.links ?? [] : []).map((l) => ({ id: l.id, from: at(l.a), to: at(l.b), blocked: !!linkBlocked(s, rules, l) })) };
}
