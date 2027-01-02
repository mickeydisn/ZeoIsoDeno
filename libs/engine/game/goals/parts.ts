/**
 * Parts of the capsule and relics: where they lie is a pure function of the seed; they are
 * picked up when their area is revealed and the player is near.
 */
import { createRng } from "../../core/rng.ts";
import type { Ctx } from "../ctx.ts";
import { areaSize, homeOf, revealed } from "../land/fog.ts";
import { receive } from "../goods/stock.ts";
import type { GameState, Point, Rules, Why } from "../types.ts";
import type { Spot } from "../types/world.ts";

/** A number from a text, to give each spot its own draw. */
const hash = (text: string) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

export function placeOf(s: GameState, rules: Rules, spot: Spot): Point {
  // moved out of the water at the start of the game (settle)
  return s.spots?.[spot.id] ?? drawnPlace(s, rules, spot);
}

/** Once per game: keeps in the state the places drawn under water, moved to dry ground by `dry`. */
export function settle(s: GameState, rules: Rules, dry: (at: Point) => Point): void {
  if (s.spots || s.planet) return;
  const spots: Record<string, Point> = {};
  for (const spot of [...(rules.parts ?? []), ...(rules.relics ?? []), ...(rules.neighbours ?? [])]) {
    const at = drawnPlace(s, rules, spot), to = dry(at);
    if (to.x !== at.x || to.y !== at.y) spots[spot.id] = to;
  }
  s.spots = spots;
}

function drawnPlace(s: GameState, rules: Rules, spot: Spot): Point {
  const rng = createRng(s.seed ^ hash(spot.id)), home = homeOf(s);
  const turn = rng(), far = rng();
  const angle = ((spot.angle ?? turn * 360) * Math.PI) / 180;
  const d = (spot.distance[0] + far * (spot.distance[1] - spot.distance[0])) * areaSize(rules);
  return { x: Math.round(home.x + Math.cos(angle) * d), y: Math.round(home.y + Math.sin(angle) * d) };
}

/** A mark of the map. `known`: its area is revealed (else the page only shows the direction `angle`, in degrees). */
export interface Mark {
  id: string;
  kind: "part" | "ruin" | "cave" | "village";
  name: string;
  x: number;
  y: number;
  angle: number;
  found: boolean;
  known: boolean;
  /** A village seen before its time: the age it opens at. */
  from?: number;
}

/** What the map shows now: parts and relics of the ages reached, and every village from the start of the game. */
export function partsAt(s: GameState, rules: Rules): Mark[] {
  const home = homeOf(s);
  const mark = (spot: Spot, kind: Mark["kind"], name: string, found: boolean): Mark => {
    const at = placeOf(s, rules, spot);
    const angle = Math.round((Math.atan2(at.y - home.y, at.x - home.x) * 180) / Math.PI);
    return { id: spot.id, kind, name, ...at, angle, found, known: found || revealed(s, rules, at.x, at.y) };
  };
  const reached = <T extends { age: number }>(l: T[] | undefined) => (l ?? []).filter((e) => e.age <= s.age);
  return [
    ...reached(rules.parts).map((p) => mark(p, "part", p.name, s.found?.[p.id] !== undefined)),
    ...reached(rules.relics).map((r) => mark(r, r.kind, r.name, s.found?.[r.id] !== undefined)),
    ...(s.planet ? [] : rules.neighbours ?? []).map((n): Mark => ({
      ...mark(n, "village", n.name, (s.neighbours?.[n.id]?.trades ?? 0) > 0),
      known: true,
      ...(n.age > s.age ? { from: n.age } : {}),
    })),
  ];
}

/** Is the player near enough the spot, in a revealed area? A refusal, or null. */
export function reachSpot(c: Ctx, spot: Spot): Why | null {
  const { s, rules } = c;
  const at = placeOf(s, rules, spot), reach = rules.settings.findReach ?? 8;
  if (!revealed(s, rules, at.x, at.y)) return { code: "in_fog" };
  if (s.player && Math.hypot(s.player.x - at.x, s.player.y - at.y) > reach) return { code: "far", vars: { n: reach } };
  return null;
}

export function findPart(c: Ctx, id: string): Why | null {
  const { s, rules } = c;
  const part = rules.parts?.find((p) => p.id === id);
  const spot = part ?? rules.relics?.find((r) => r.id === id);
  if (!spot || spot.age > s.age) return { code: "unknown" };
  if (s.found?.[id] !== undefined) return { code: "already_found" };
  const no = reachSpot(c, spot);
  if (no) return no;
  const goods = part ? [{ id: part.item, n: 1 }] : (spot as { gives?: { id: string; n: number }[] }).gives ?? [];
  if (!receive(c, goods)) return { code: "bag_full" };
  s.found = { ...s.found, [id]: s.time };
  c.events.push({ type: "partFound", id, ...(part ? { item: part.item } : {}) });
  return null;
}
