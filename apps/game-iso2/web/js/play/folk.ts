/**
 * What the citizens do, as seen (the 3D is the reference: apps/game-3d/web/folk.ts): the way they face
 * at work, the goods they carry, the pace of their legs, resting by a fire at night, and the chimneys
 * that smoke. Pure.
 */
import type { Citizen, GameState, Placed, Rules } from "../../../../../libs/engine/game/types.ts";
import { tradeOf } from "../../../../../libs/engine/game/trades.ts";
import { phaseOf } from "../../../../../libs/engine/game/clock.ts";
import type { SceneDir, ScenePart, SceneSprite } from "../../../../../iso-game/protocol/scene.ts";
import { dirOf } from "./walk.ts";

/** Frames of the walk and tiles covered in one turn of it: the pace that keeps the feet from sliding. */
const FRAMES = 6, STRIDE = 0.8;

export const walkFps = (tilesPerSecond: number): number => Math.max(4, Math.min(20, Math.round(FRAMES * tilesPerSecond / STRIDE)));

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

/** The goods seen on top of what a citizen holds (a small picture over the crate; their sheet has one view, NE). */
export const goodsOver = (z: Citizen): ScenePart[] | undefined => z.carry?.n ? [{ label: `good_${z.carry.id}`, dx: 0, dy: -6, dir: "NE" }] : undefined;

/** At night, one with nothing to do near a fire sits down, turned to it. */
export function byTheFire(s: GameState, rules: Rules, z: Citizen): SceneDir | undefined {
  if (working(z) || z.carry?.n || phaseOf(s.time, rules.settings, s.clockStart) !== "night") return undefined;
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
    return [{ kind: "sprite", id: `smoke-${p.id}`, label: "fx_smoke", x: at.x + 0.25, y: at.y + 0.25, w: 1, h: 1, dir: "NE", fps: 4, frame: p.id % 3, alpha: 0.75, lift: 1.6 + deep * 0.5 }];
  });
}
