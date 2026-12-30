/**
 * Does the land round a place suit a kind of town (forest among trees, port by the sea...)? Read from the map
 * itself: trees, water, biomes and heights within RADIUS tiles. A kind without a rule here goes anywhere. Pure.
 */
import type { Point } from "../../../game/types.ts";

export interface KindLand {
  plantAt(x: number, y: number): { tree: boolean } | null;
  biomeName(x: number, y: number): string;
  naturalAt(x: number, y: number): number;
}

const RADIUS = 20, STEP = 2;
/** How far the nearest good place is looked for, and every how many tiles. */
const REACH = 240, GRID = 12;

interface Round {
  trees: number;
  /** Difference of level between the lowest and the highest tile. */
  range: number;
  /** Share of the tiles whose biome is one of these. */
  share(...names: string[]): number;
}

function round(land: KindLand, at: Point): Round {
  const names = new Map<string, number>();
  let n = 0, trees = 0, low = Infinity, high = -Infinity;
  for (let dy = -RADIUS; dy <= RADIUS; dy += STEP) {
    for (let dx = -RADIUS; dx <= RADIUS; dx += STEP) {
      if (dx * dx + dy * dy > RADIUS * RADIUS) continue;
      const x = at.x + dx, y = at.y + dy, biome = land.biomeName(x, y), level = land.naturalAt(x, y);
      n++;
      if (land.plantAt(x, y)?.tree) trees++;
      names.set(biome, (names.get(biome) ?? 0) + 1);
      low = Math.min(low, level), high = Math.max(high, level);
    }
  }
  return { trees: trees / n, range: high - low, share: (...list) => list.reduce((sum, name) => sum + (names.get(name) ?? 0), 0) / n };
}

/** By kind of town (ids of the rules' biomes): what the place needs, and what the player is told. */
const KINDS: Record<string, { good: (r: Round) => boolean; why: string }> = {
  forest: { good: (r) => r.trees >= 0.1 && r.share("Montagne") < 0.3, why: "Pas de forêt ici : il faut des arbres tout autour." },
  hills: { good: (r) => r.range >= 8 || r.share("Montagne", "Pied de montagne", "Alpage") >= 0.1, why: "C'est plat ici : des collines ont besoin de relief." },
  mountain: { good: (r) => r.share("Montagne", "Pied de montagne", "Alpage", "Glacier") >= 0.4, why: "Pas de montagne ici." },
  marsh: { good: (r) => r.share("Marais") >= 0.25, why: "Pas de marais ici." },
  coast: { good: (r) => r.share("Océan", "Plage") >= 0.1, why: "Pas de mer ici : un port veut la côte." },
  desert: { good: (r) => r.share("Désert de sable") >= 0.25, why: "Pas de désert ici." },
};

export const suits = (land: KindLand, at: Point, kind: string): boolean => KINDS[kind]?.good(round(land, at)) ?? true;

/**
 * Why a town of this kind is not founded at `at`, with the nearest good place; null when it may be. `open`: the
 * place is seen and far enough from the others (cheap, asked first); `stands`: a village can be built there.
 * With no good place to offer, nothing is refused: a game must not be stuck on a land without sea or desert.
 */
export function kindRefused(land: KindLand, at: Point, kind: string, open: (p: Point) => boolean, stands: (p: Point) => boolean): { why: string; at: Point } | null {
  const rule = KINDS[kind];
  if (!rule || suits(land, at, kind)) return null;
  const found: Point[] = [];
  for (let dy = -REACH; dy <= REACH; dy += GRID) {
    for (let dx = -REACH; dx <= REACH; dx += GRID) found.push({ x: Math.round(at.x) + dx, y: Math.round(at.y) + dy });
  }
  const far = (p: Point) => Math.hypot(p.x - at.x, p.y - at.y);
  const good = found.sort((a, b) => far(a) - far(b)).find((p) => open(p) && suits(land, p, kind) && stands(p));
  return good ? { why: rule.why, at: good } : null;
}
