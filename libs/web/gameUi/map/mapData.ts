/** What the map shows: the camp, towns, links, what is found or seen, and one "?" for the next part. Pure. */
import { linkBlocked } from "./linkState.ts";
import { areaSize, fogOn, homeOf, revealed } from "@iso-engine/game/land/fog.ts";
import { type Mark, partsAt } from "@iso-engine/game/goals/parts.ts";
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";
import { townTransport } from "@iso-engine/game/towns/townTransport.ts";

export interface MapData {
  home: Point;
  /** Half of the side of the square drawn, in tiles. */
  half: number;
  area: number;
  /** Corner of each area seen (all of them without fog). */
  seen: Point[];
  /** Found, in an area seen, or a village. */
  marks: Mark[];
  /** The villages whose route is open: outposts. */
  routes: string[];
  /** The nearest part not seen yet: only its direction is told. */
  hint: Mark | null;
  towns: { id: number; name: string; x: number; y: number; level: number }[];
  links: { id: number; from: Point; to: Point; blocked: boolean }[];
}

/** Signs by kind: a shape as well as a colour. */
export type PlaceKind = Mark["kind"] | "outpost";
export const MARK_SIGN: Record<PlaceKind, string> = { part: "■", ruin: "▲", cave: "◆", village: "●", outpost: "⬢" };
export const MARK_NAME: Record<PlaceKind, string> = { part: "Pièce de capsule", ruin: "Ruine", cave: "Grotte", village: "Village", outpost: "Avant-poste" };
/** One colour a kind, from the theme. */
export const KIND_COLOR: Record<PlaceKind | "camp" | "town", string> = { camp: "var(--ink)", town: "var(--dim)", part: "var(--day)", ruin: "var(--bad)", cave: "var(--blue)", village: "var(--gold)", outpost: "var(--ok)" };

/** `view`: another square than the one of the whole map, for a picture of one place. */
export function mapData(s: GameState, rules: Rules, view?: { home: Point; half: number }): MapData {
  const home = homeOf(s), area = areaSize(rules);
  const all = partsAt(s, rules);
  const dist = (p: Point) => Math.hypot(p.x - home.x, p.y - home.y);
  const marks = all.filter((m) => m.known);
  const hint = all.filter((m) => !m.known && m.kind === "part").sort((a, b) => dist(a) - dist(b))[0] ?? null;
  const towns = (s.towns ?? []).map(({ id, name, x, y, level }) => ({ id, name, x, y, level }));
  const far = [...marks, ...towns].map((p) => Math.max(Math.abs(p.x - home.x), Math.abs(p.y - home.y)));
  const half = Math.max(area * 4, ...far.map((d) => d + area));
  const seen: Point[] = [], middle = view?.home ?? home;
  const n = Math.ceil((view?.half ?? half) / area);
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x = (Math.floor(middle.x / area) + i) * area, y = (Math.floor(middle.y / area) + j) * area;
      if (!fogOn(rules) || revealed(s, rules, x + area / 2, y + area / 2)) seen.push({ x, y });
    }
  }
  const at = (id: number) => id === 0 ? home : towns.find((t) => t.id === id) ?? home;
  const on = townTransport(rules);
  return { home: middle, half: view?.half ?? half, area, seen, marks, routes: Object.keys(s.tradeRoads ?? {}), hint, towns, links: (on ? s.links ?? [] : []).map((l) => ({ id: l.id, from: at(l.a), to: at(l.b), blocked: !!linkBlocked(s, rules, l) })) };
}
