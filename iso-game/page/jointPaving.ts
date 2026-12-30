/**
 * How a joint of a quarter (libs/engine/game/roads/joints.ts) is drawn: as the quarter's own ways. Its tiles are given the
 * paving of the courts in the place of what was planted there, and the courts beside them open their edge to it. Pure.
 */
import { tileKey } from "@iso-engine/game/roads/graph.ts";
import { spot } from "@iso-engine/game/roads/tileKeys.ts";
import { courtOf } from "@iso-engine/game/people/courts.ts";
import { isBelt } from "@iso-engine/game/roads/roads.ts";
import type { GrowCell } from "@iso-engine/game/growing/types.ts";
import type { GameState, Placed } from "@iso-engine/game/types.ts";
import { GROUND_SHAPES, groundShape, hash, SIDES } from "@iso-engine/generator/building/grow/research/researchTiles.ts";

const GROUND = /^Ground(\d)(In|Wall|Corner|Line|End|Single)([ABC])$/;

/** The names and the closing tiles to lay the quarter `p` out with, its joints `joint` paved. */
export function withJoints(p: Placed, joint: ReadonlySet<string>, paths: GameState["paths"]): { names: readonly string[]; closed: readonly GrowCell[] } {
  const g = p.grow!;
  if (!joint.size) return g;
  const names = [...g.names], closed = [...g.closed], court = courtOf(p);
  const cells = new Map([...g.grown, ...g.closed].map((c) => [tileKey(p.x + c[0], p.y + c[1]), c]));
  const pavingAt = (k: string) => {
    const c = cells.get(k);
    return c && court.has(k) ? g.names[c[2]].match(GROUND)?.[1] : undefined;
  };
  // a quarter paved over several ages: the joint takes the paving of the way it leads to
  const paving = [...joint].flatMap((k) => {
    const [x, y] = spot(k);
    return SIDES.map(([dx, dy]) => pavingAt(tileKey(x + dx, y + dy)));
  }).find(Boolean) ?? g.names.map((n) => n.match(GROUND)?.[1]).find(Boolean) ?? "1";
  const road = (k: string) => !!paths[k] && !isBelt(paths[k]);
  const lay = (x: number, y: number, open: number[], age = paving) => {
    const { shape, turn } = groundShape(open), name = `Ground${age}${shape}${"ABC"[Math.floor(3 * hash(x, y, 34))]}`;
    if (!names.includes(name)) names.push(name);
    closed.push([x - p.x, y - p.y, names.indexOf(name), turn, 0]);
  };
  const beside = new Map<string, number[]>();
  for (const k of joint) {
    const [x, y] = spot(k), open: number[] = [];
    SIDES.forEach(([dx, dy], d) => {
      const n = tileKey(x + dx, y + dy);
      if (joint.has(n) || court.has(n) || (!cells.has(n) && road(n))) open.push(d);
      if (court.has(n) && !joint.has(n)) beside.get(n)?.push((d + 2) % 4) ?? beside.set(n, [(d + 2) % 4]);
    });
    lay(x, y, open);
  }
  for (const [k, more] of beside) {
    const c = cells.get(k)!, was = g.names[c[2]].match(GROUND);
    if (!was) continue;
    const [x, y] = spot(k);
    lay(x, y, [...new Set([...GROUND_SHAPES[was[2]].map((s) => (s + c[3]) % 4), ...more])], was[1]);
  }
  return { names, closed };
}
