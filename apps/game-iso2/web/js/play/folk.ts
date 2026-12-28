/**
 * What the citizens do, as seen: the way they face
 * at work, the goods they carry, the pace of their legs, resting by a fire at night, and the chimneys
 * that smoke. Pure.
 */
import { onBreak } from "../../../../../libs/engine/game/dailyLife.ts";
import { fxLabel, goodLabel } from "../../../../../libs/engine/registry/drawnLabels.ts";
import type { Citizen, GameState, Placed, Rules } from "../../../../../libs/engine/game/types.ts";
import { tradeOf } from "../../../../../libs/engine/game/trades.ts";
import { phaseOf } from "../../../../../libs/engine/game/clock.ts";
import type { SceneDir, ScenePart, SceneSprite } from "../../../../../iso-game/protocol/scene.ts";
import { dirOf } from "./walk.ts";
import { goodsAt, WALK } from "./cast.ts";

/** The legs go at the pace of the ground covered. */

export const walkFps = (tilesPerSecond: number): number => Math.max(4, Math.min(WALK.most, Math.round(WALK.frames * tilesPerSecond / WALK.stride)));

export const working = (z: Citizen): boolean => z.phase === "build" || z.phase === "work" || ((z.phase === "gather" || z.phase === "cut") && !z.why);

const middle = (p: Placed) => ({
  x: p.cells.reduce((n, c) => n + c.x, 0) / p.cells.length,
  y: p.cells.reduce((n, c) => n + c.y, 0) / p.cells.length,
});

/** Toward what a citizen works on: the plant it cuts, else its building. Undefined: it keeps its way. */
export function facing(s: GameState, z: Citizen): SceneDir | undefined {
  const at = z.phase === "cut" ? z.target : undefined;
  const id = z.phase === "build" ? z.at ?? z.job : z.job, job = at ? undefined : s.placed.find((p) => p.id === id);
  const to = at ?? (job?.cells.length ? middle(job) : undefined);
  if (!to || Math.hypot(to.x - z.x, to.y - z.y) < 0.2) return undefined;
  return dirOf(to.x - z.x, to.y - z.y);
}

/** What one holds, as seen: its load, or on a break its meal (the load waits). */
export const held = (z: Citizen): string | undefined => onBreak(z) ? z.day?.food : z.carry?.n ? z.carry.id : undefined;

/** The goods seen on top of what a citizen holds (a small picture over the crate; their sheet has one view, NE). `seen`: the way they face on the screen. */
export function goodsOver(z: Citizen, seen: SceneDir = "S"): ScenePart[] | undefined {
  const id = held(z), at = goodsAt(seen);
  return id && at ? [{ label: goodLabel(id), dx: at[0], dy: at[1], dir: "NE" }] : undefined;
}

/** In bed, at home: nobody sees it. */
export const abed = (z: Citizen): boolean => z.phase === "sleep" && z.day?.at === z.home && z.homeless === undefined;

/** Eating, resting, or asleep at its post: it sits (one who drinks or chats stands), turned to what it came for. */
export function resting(z: Citizen): { gesture: "sit" | "stand"; dir?: SceneDir } | undefined {
  if (z.phase === "sleep") return { gesture: "sit" };
  if (z.phase !== "seat") return undefined;
  const at = z.day?.seat;
  if (!at) return { gesture: "stand" }; // it eats beside the food
  return { gesture: at.use === "drink" || at.use === "chat" ? "stand" : "sit", ...(Math.hypot(at.x - z.x, at.y - z.y) > 0.2 ? { dir: dirOf(at.x - z.x, at.y - z.y) } : {}) };
}

/** At night, one with nothing to do near a fire sits down, turned to it. */
export function byTheFire(s: GameState, rules: Rules, z: Citizen): SceneDir | undefined {
  if (working(z) || onBreak(z) || z.carry?.n || phaseOf(s.time, rules.settings, s.clockStart) !== "night") return undefined;
  for (const p of s.placed) {
    const light = p.built && p.cells.length ? rules.builds.find((b) => b.id === p.build)?.light : undefined;
    if (!light) continue;
    const at = middle(p), far = Math.hypot(at.x - z.x, at.y - z.y);
    if (far <= Math.min(3, light.radius) && far > 0.3) return dirOf(at.x - z.x, at.y - z.y);
  }
}

/** Smoke over the kitchens and forges while someone works there, and over the homes at night. */
export function smokeThings(s: GameState, rules: Rules): SceneSprite[] {
  const night = phaseOf(s.time, rules.settings, s.clockStart) === "night";
  return s.placed.flatMap((p): SceneSprite[] => {
    const def = p.built && p.cells.length ? rules.builds.find((b) => b.id === p.build) : undefined;
    if (!def) return [];
    const trade = tradeOf(def, rules.settings.foods);
    const burns = def.houses ? night : (trade === "cook" || trade === "smith") && s.citizens.some((z) => z.job === p.id && working(z));
    if (!burns) return [];
    const at = middle(p), xs = p.cells.map((c) => c.x), deep = Math.max(...xs) - Math.min(...xs) + 1;
    // from the back half of the roof, above it
    return [{ kind: "sprite", id: `smoke-${p.id}`, label: fxLabel("smoke"), x: at.x + 0.25, y: at.y + 0.25, w: 1, h: 1, dir: "NE", fps: 4, frame: p.id % 3, alpha: 0.75, lift: 1.6 + deep * 0.5 }];
  });
}

/** The building of each tile, found once for a list of buildings (the state makes a new one when it changes). */
const footprints = new WeakMap<Placed[], Map<string, Placed>>();
function builtOn(placed: Placed[]): Map<string, Placed> {
  let found = footprints.get(placed);
  if (!found) footprints.set(placed, found = new Map([...placed].sort((a, b) => Number(!!a.part) - Number(!!b.part)).flatMap((p) => p.built ? p.cells.map((c): [string, Placed] => [`${c.x},${c.y}`, p]) : [])));
  return found;
}

/** The growing buildings of a list, and the tiles of one (its cells are replaced when they change, never changed in place). */
const quarters = new WeakMap<Placed[], Placed[]>(), tiles = new WeakMap<Placed["cells"], Set<string>>();
function quarterOn(placed: Placed[], key: string): Placed | undefined {
  let all = quarters.get(placed);
  if (!all) quarters.set(placed, all = placed.filter((p) => !p.part && p.grow?.grown.length));
  return all.find((p) => {
    let own = tiles.get(p.cells);
    if (!own) tiles.set(p.cells, own = new Set(p.cells.map((c) => `${c.x},${c.y}`)));
    return own.has(key);
  });
}

/** The nearest free cell at most NEAR tiles away: only those around are looked at, a quarter has a thousand. */
const NEAR = 3;
function freeNear(walk: ReadonlySet<string>, at: { x: number; y: number }): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null, far = NEAR + 1e-9;
  for (let x = Math.ceil(at.x - NEAR); x <= at.x + NEAR; x++) {
    for (let y = Math.ceil(at.y - NEAR); y <= at.y + NEAR; y++) {
      const d = Math.hypot(x - at.x, y - at.y);
      if (d < far && walk.has(`${x},${y}`)) best = { x, y }, far = d;
    }
  }
  return best;
}

/**
 * Where a citizen is drawn: on a building's ground its picture would hide them, so they stand before one of
 * its two front sides, each at their own place.
 */
export function standAt(s: GameState, z: Citizen, walkable?: (p: Placed) => ReadonlySet<string> | null): { x: number; y: number } {
  // in a growing building: on its paths and courts where they are; built over, on the nearest one
  const at = { x: Math.round(z.x), y: Math.round(z.y) }, key = `${at.x},${at.y}`;
  const of = walkable && quarterOn(s.placed, key);
  const walk = of ? walkable(of) : null;
  if (walk) {
    if (walk.has(key)) return { x: z.x, y: z.y };
    const free = freeNear(walk, z);
    if (free) return free;
  }
  let p = builtOn(s.placed).get(`${Math.round(z.x)},${Math.round(z.y)}`);
  // on a growing building its people stand by their part; its open yards hide nobody
  const job = p && (p.part || p.grow?.grown.length) ? s.placed.find((q) => q.id === z.job && q.part) : undefined;
  if (job && (job.part!.of === (p!.part?.of ?? p!.id))) p = job;
  if (!p || p.grow?.grown.length) return { x: z.x, y: z.y };
  const xs = p.cells.map((c) => c.x), ys = p.cells.map((c) => c.y), x = Math.min(...xs), y = Math.min(...ys);
  const along = (z.id * 0.618) % 1;
  return z.id % 2 ? { x: x + along * (Math.max(...xs) - x), y: y - 0.55 } : { x: x - 0.55, y: y + along * (Math.max(...ys) - y) };
}
