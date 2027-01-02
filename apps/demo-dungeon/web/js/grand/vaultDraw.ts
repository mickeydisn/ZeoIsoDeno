/** The great vault on the ground (vault.ts), in the cubes the games lend each other: its locks in the colours of their games, the key, the lever, the slabs, the treasure. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Lent } from "../beasts/effects.ts";
import type { ActionId } from "../decks/types.ts";
import type { Contest } from "./contest.ts";
import type { Spot } from "./ground.ts";
import { SLABS, type Thing } from "./vault.ts";

const tint = (c: string) => new THREE.Color(c);
const BODY = tint("#5a4a6a"), DARK = tint("#2e2838"), GOLD = tint("#ffc83a"), PALE = tint("#fff0b0"), OFF = tint("#4a4552"), HOT = tint("#ff5a1e"), IRON = tint("#c8ccd8"), INK = tint("#20202a");
const SLAB = SLABS.map((s) => tint(s.color));
/** Along the screen, and toward the one who looks. */
const SIDE = Math.SQRT1_2, TURN = Math.PI / 4;

export function drawVault(c: Contest, own: Lent, colors: ReadonlyMap<ActionId, THREE.Color>): void {
  const v = c.vault;
  if (!v) return;
  const { solid, bright } = own, { time, hero } = c, z = c.ground(v.x, v.y);
  /** At a place, `u` to the right of the screen, `w` toward the one who looks, `h` up. */
  const put = (cubes: typeof solid, at: Spot & { z: number }, u: number, w: number, h: number, wide: number, tall: number, color: THREE.Color) => cubes.add(at.x + (u - w) * SIDE, at.y - (u + w) * SIDE, at.z + h, wide, tall, color, TURN);
  const at = { x: v.x, y: v.y, z };

  put(solid, at, 0, 0, 0.09, 1.5, 0.18, DARK), put(solid, at, 0, 0, 0.6, 1.2, 0.84, BODY);
  for (const u of [-0.56, 0.56]) for (const w of [-0.56, 0.56]) put(solid, at, u, w, 0.6, 0.2, 0.92, GOLD);
  // (open, its lid is over it and light comes out)
  put(solid, at, 0, v.open ? -0.62 : 0, v.open ? 1.55 : 1.12, 1.32, 0.2, GOLD);
  if (v.open) put(bright, at, 0, 0, 1.06, 0.95, 0.06, PALE);
  const n = v.locks.length;
  v.locks.forEach((l, i) => {
    const u = (i - (n - 1) / 2) * 0.27, color = l.done ? colors.get(l.game)! : OFF;
    put(solid, at, u, 0.62, 0.62, 0.21, 0.24, DARK), put(l.done ? bright : solid, at, u, 0.7, 0.62, 0.14, 0.16, color);
    // over it, one lamp for each lock: what is left is seen from afar
    if (!v.open) put(bright, at, (i - (n - 1) / 2) * 0.42, 0, 1.75 + 0.05 * Math.sin(time * 3 + i), l.done ? 0.26 : 0.16, l.done ? 0.26 : 0.16, l.done ? color : colors.get(l.game)!.clone().multiplyScalar(0.55));
    if (l.game === "fire" && !l.done) {
      const hot = 1 - l.share, beat = 0.85 + 0.15 * Math.sin(time * 7), glow = HOT.clone().lerp(IRON, l.share).multiplyScalar(0.6 + 0.4 * hot * beat);
      for (const u of [-0.3, 0, 0.3]) put(bright, at, u, 0.64, 0.28, 0.28, 0.16, glow);
    }
  });
  // the slabs: dull till the guests told their order, then so many dots as their rank
  if (v.slabs.length === 3 && v.locks.some((l) => l.game === "feast")) v.slabs.forEach((s, i) => {
    const on = v.told, did = i < v.step || v.open, p = { ...s, z: c.ground(s.x, s.y) }, lit = SLAB[s.color];
    solid.add(p.x, p.y, p.z + 0.03, 0.96, 0.06, INK), (on ? bright : solid).add(p.x, p.y, p.z + 0.07, 0.8, 0.05, did ? PALE : on ? lit : lit.clone().multiplyScalar(0.45));
    if (on && !did) for (let k = 0; k <= i; k++) put(bright, p, (k - i / 2) * 0.24, 0, 0.12, 0.14, 0.05, INK);
  });

  const key = (p: Spot & { z: number }) => {
    const h = 0.08 * Math.sin(time * 4);
    put(bright, p, -0.16, 0, h, 0.24, 0.24, GOLD), put(bright, p, 0.04, 0, h, 0.12, 0.1, GOLD), put(bright, p, 0.16, 0, h, 0.12, 0.1, GOLD), put(bright, p, 0.2, 0, h - 0.1, 0.09, 0.14, GOLD);
  };
  const lever = (p: Spot & { z: number }) => {
    for (let k = 0; k < 5; k++) put(solid, p, -0.32 + k * 0.16, 0, k * 0.08, 0.14, 0.14, IRON);
    put(bright, p, 0.44, 0, 0.42, 0.22, 0.22, GOLD);
  };
  // (in the arms: over the head; on the ground: a little over it)
  const shows = (t: Thing, how: (p: Spot & { z: number }) => void) => {
    if (t.held) how({ x: hero.x, y: hero.y, z: hero.z + 2.15 });
    else if (t.at) how({ ...t.at, z: c.ground(t.at.x, t.at.y) + 0.35 });
  };
  if (v.keeper) key({ x: v.keeper.x, y: v.keeper.y, z: v.keeper.z + v.keeper.lift + 1.7 });
  shows(v.key, key), shows(v.lever, lever);
  shows(v.treasure, (p) => {
    const hop = v.runs && !v.treasure.held ? Math.abs(Math.sin(time * 9)) * 0.22 : 0, q = { ...p, z: p.z + hop };
    if (v.runs) {
      // on its legs, its head before it
      put(bright, q, 0, 0, 0.12, 0.42, 0.34, GOLD), put(bright, q, 0.24, 0, 0.4, 0.26, 0.26, PALE), put(solid, q, 0.4, 0, 0.38, 0.1, 0.08, HOT);
      for (const u of [-0.12, 0.12]) put(solid, q, u, 0, -0.16, 0.09, 0.24, INK);
    } else {
      put(bright, q, 0, 0, 0.05, 0.5, 0.2, GOLD);
      for (const u of [-0.2, 0, 0.2]) put(bright, q, u, 0, 0.26, 0.14, 0.26, u ? GOLD : PALE);
    }
    for (let i = 0; i < 6; i++) {
      const a = time * 2 + i / 6 * 2 * Math.PI;
      bright.add(q.x + Math.cos(a) * 0.55, q.y + Math.sin(a) * 0.55, q.z + 0.2 + 0.15 * Math.sin(time * 5 + i), 0.07, 0.07, PALE, a);
    }
  });
}
