/**
 * The pages of the book of the civilisation that come from the world (parts, relics, villages,
 * monuments) and the stars of the districts.
 */
import { areaSize } from "../land/fog.ts";
import type { GameState, Rules } from "../types.ts";

export interface BookEntry {
  id: string;
  kind: "part" | "relic" | "village" | "monument";
  name: string;
  text: string;
  /** Written in the book yet. */
  known: boolean;
}

export function bookOf(s: GameState, rules: Rules): BookEntry[] {
  const found = (id: string) => s.found?.[id] !== undefined;
  return [
    ...(rules.parts ?? []).map((p): BookEntry => ({ id: p.id, kind: "part", name: p.name, text: p.text, known: found(p.id) })),
    ...(rules.relics ?? []).map((r): BookEntry => ({ id: r.id, kind: "relic", name: r.name, text: r.text, known: found(r.id) })),
    ...(rules.neighbours ?? []).map((n): BookEntry => ({ id: n.id, kind: "village", name: n.name, text: n.text, known: (s.neighbours?.[n.id]?.trades ?? 0) > 0 })),
    ...rules.builds.filter((b) => b.role === "totem" || b.role === "launchpad").map((b): BookEntry => ({
      id: b.id,
      kind: "monument",
      name: b.name,
      text: "",
      known: s.placed.some((p) => p.build === b.id && p.built),
    })),
  ];
}

/**
 * Stars of each district (an area of the map with at least 4 buildings): one for living there,
 * one with homes, a reserve and work together, one with something pretty.
 */
export function districtStars(s: GameState, rules: Rules): { area: string; stars: number }[] {
  const size = areaSize(rules), areas = new Map<string, string[]>();
  for (const p of s.placed) {
    if (!p.built) continue;
    const key = `${Math.floor(p.x / size)},${Math.floor(p.y / size)}`;
    areas.set(key, [...areas.get(key) ?? [], p.build]);
  }
  return [...areas].filter(([, ids]) => ids.length >= 4).map(([area, ids]) => {
    const defs = ids.map((id) => rules.builds.find((b) => b.id === id)!).filter(Boolean);
    const has = (...roles: string[]) => defs.some((d) => roles.includes(d.role));
    const mixed = has("home", "house") && has("depot") && has("post", "workshop");
    const pretty = defs.some((d) => d.role === "decor" || d.appeal);
    return { area, stars: 1 + (mixed ? 1 : 0) + (pretty ? 1 : 0) };
  });
}
