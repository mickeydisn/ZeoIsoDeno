/**
 * What is laid over a dungeon to be played in (dungeonScene.ts): small pieces of its age here and there, and little
 * courts of three tiles by three, each for a boost found in its middle. Nothing it adds shuts a way: a piece that stops
 * a walker has open ground all round. Pure, the same for the same (scene, seed).
 */
import { subRng } from "../../../asset/voxelEnv/params.ts";
import type { DungeonId, DungeonSize } from "../../building/grow/dungeons/dungeonGraph.ts";
import { type DungeonScene, type DungeonSceneTile, LEVEL_Z, paint, tone } from "./dungeonScene.ts";
import { DUNGEON_PALETTE, DUNGEON_STYLES } from "../kits/dungeons/dungeons.ts";
import { FORECOURTS } from "../kits/dungeons/cut/dungeonsCourts.ts";
import { DUNGEON_PROPS } from "../kits/dungeons/dungeonsProps.ts";
import type { Primitive } from "../kits/homes/homesTools.ts";

/** A weapon held for a while: each dungeon has its own two. */
export type Arm = "lance" | "staff" | "hammer" | "boomerang" | "fan" | "dagger" | "chain" | "bomb" | "frost";
export type Boost = "speed" | "damage" | "armor" | "life" | Arm;
export const BOOSTS: Record<Boost, string> = { speed: "#ffd23f", damage: "#ff7a2e", armor: "#5aa9ff", life: "#ff4d63", lance: "#3fe0bd", staff: "#c07bff", hammer: "#d9a066", boomerang: "#a6e04a", fan: "#e8eef7", dagger: "#ff5fa8", chain: "#7fd4ff", bomb: "#ff9640", frost: "#a8f0ff" };
export interface BoostSpot {
  boost: Boost;
  /** The tile of the middle of its court. */
  x: number;
  y: number;
}
/** How many courts of each boost. */
const COURTS: Record<DungeonSize, number> = { small: 1, medium: 2, large: 3 };
/** Tiles between two pieces, and the share of the free tiles with something small on the ground. */
const APART = 4, LITTER = 0.035;

const key = (x: number, y: number) => `${x},${y}`;
const square = (r: number) => Array.from({ length: (2 * r + 1) ** 2 }, (_, i): [number, number] => [i % (2 * r + 1) - r, Math.floor(i / (2 * r + 1)) - r]);
const NEAR = square(1), WIDE = square(2);

/** Adds the pieces and the courts to the tiles of the scene; where the boosts are. */
/** `stood`: the boosts of the step before of a dungeon that grows: they stay, and each piece is drawn by its place. */
export function dressDungeon(scene: DungeonScene, id: DungeonId, seed: number, size: DungeonSize, arms: readonly Arm[] = [], stood?: readonly BoostSpot[]): BoostSpot[] {
  const rng = subRng(seed, `dress ${id}`), at = new Map(scene.tiles.map((t) => [key(t.x, t.y), t])), props = DUNGEON_PROPS[id], [gate] = scene.entrances;
  const about = (t: DungeonSceneTile, cells: [number, number][]) => cells.map(([dx, dy]) => at.get(key(t.x + dx, t.y + dy)));
  const free = (t: DungeonSceneTile | undefined, level: number, off: number) => !!t && t.solid === null && Math.abs(t.level - level) <= off;
  const own = (what: string, t: DungeonSceneTile) => stood ? subRng(seed, `dress ${id} ${what} ${t.x},${t.y}`) : rng;
  const put = (t: DungeonSceneTile, prims: Primitive[], rng: () => number, turn = 0, dx = 0, dy = 0) => {
    const c = Math.cos(turn), s = Math.sin(turn), z = t.level * LEVEL_Z;
    t.faces.push(...paint(prims, rng, ([a, b, h]) => [a * c - b * s + dx, a * s + b * c + dy, h + z]));
  };
  const flat = (t: DungeonSceneTile, r: number, z: number, color: [number, number, number]) => {
    const h = t.level * LEVEL_Z + z;
    t.faces.push({ pts: [[-r, -r, h], [r, -r, h], [r, r, h], [-r, r, h]], color });
  };
  // not in the way in, nor hidden beyond the wall for a court
  const far = (t: DungeonSceneTile) => scene.entrances.every((e) => Math.hypot(e.x - t.x, e.y - t.y) > 6) && Math.hypot(gate.x - t.x, gate.y - 3 - t.y) > 5;
  const inside = within(scene), roomy = scene.tiles.filter((t) => t.solid === null && far(t));

  // the courts: far from each other, those of one boost most of all
  const spots: BoostSpot[] = [], taken: { x: number; y: number }[] = [];
  const court = roomy.filter((t) => inside.has(key(t.x, t.y)) && about(t, NEAR).every((n) => free(n, t.level, 0)) && about(t, WIDE).every((n) => free(n, t.level, 1)));
  for (let n = 0; n < COURTS[size]; n++) {
    for (const boost of ["speed", "damage", "armor", "life", ...arms] as Boost[]) {
      const kept = stood?.filter((s) => s.boost === boost)[n], place = kept && court.find((t) => t.x === kept.x && t.y === kept.y);
      let best: DungeonSceneTile | null = place ?? null, value = 6;
      if (!place) for (const t of court) {
        const least = Math.min(99, ...spots.map((s) => Math.hypot(s.x - t.x, s.y - t.y) * (s.boost === boost ? 0.6 : 1)));
        // among those about as good, any: not always the corners
        const v = Math.min(least, size === "small" ? 26 : 34) + rng() * 5;
        if (least > 6 && v > value) best = t, value = v;
      }
      if (!best) continue;
      spots.push({ boost, x: best.x, y: best.y });
      const front = FORECOURTS[id], slab = DUNGEON_PALETTE[front.slab], joint = DUNGEON_PALETTE[front.joint];
      about(best, NEAR).forEach((t, i) => {
        const [dx, dy] = NEAR[i], corner = dx !== 0 && dy !== 0;
        flat(t!, 0.5, 0.012, tone(joint, 1));
        flat(t!, 0.45, 0.02, tone(slab, i % 2 ? 1 : 0.92));
        flat(t!, dx || dy ? 0.13 : 0.36, 0.028, tone(BOOSTS[boost], 0.95));
        taken.push(t!);
        if (corner) put(t!, props.light(own("light", t!)), own("lit", t!), Math.atan2(dy, dx)), t!.solid = "house";
      });
    }
  }

  // the pieces, no two near each other
  const order = roomy.map((t) => ({ t, k: own("order", t)() })).sort((a, b) => a.k - b.k).map((o) => o.t), kinds = [props.tall, props.low, props.low, props.light, ...FORECOURTS[id].decor];
  for (const t of order) {
    if (taken.some((o) => Math.hypot(o.x - t.x, o.y - t.y) < APART) || !about(t, NEAR).every((n) => free(n, t.level, 0))) continue;
    taken.push(t);
    const rng = own("piece", t);
    put(t, kinds[Math.floor(rng() * kinds.length)](rng), rng, Math.floor(rng() * 4) * Math.PI / 2);
    t.solid = "house";
  }
  for (const t of roomy) {
    if (t.solid !== null) continue;
    const rng = own("litter", t);
    if (rng() < LITTER && !spots.some((s) => Math.hypot(s.x - t.x, s.y - t.y) < 2)) put(t, DUNGEON_STYLES[id].litter(rng), rng, 0, (rng() - 0.5) * 0.4, (rng() - 0.5) * 0.4);
  }
  return spots;
}

/** The tiles one comes to from the gates without going round outside: those the wall shuts in. */
function within({ tiles, entrances }: DungeonScene): Set<string> {
  const at = new Map(tiles.map((t) => [key(t.x, t.y), t])), gates = new Set(entrances.map((e) => key(e.x, e.y)));
  const out = new Set<string>(), queue = tiles.filter((t) => t.solid !== "fence" && !gates.has(key(t.x, t.y)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !at.has(key(t.x + dx, t.y + dy))));
  for (const t of queue) out.add(key(t.x, t.y));
  for (const t of queue) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const k = key(t.x + dx, t.y + dy), n = at.get(k);
    if (n && n.solid !== "fence" && !gates.has(k) && !out.has(k)) out.add(k), queue.push(n);
  }
  return new Set([...at.keys()].filter((k) => !out.has(k) && at.get(k)!.solid === null));
}
