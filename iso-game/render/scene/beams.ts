/** The beams of what moves (the lamps of a train), as lights at this very instant: they go with their sprite. Pure. */
import type { SceneLight, SceneSprite } from "@iso-game/protocol/scene.ts";
import { isMoving, liftAt, type Moving, placeAt } from "@iso-game/protocol/sceneMotion.ts";

export interface BeamLight extends SceneLight {
  /** Its sprite is on its way. */
  moves: boolean;
}

/** `level`: of the ground under a sprite. */
export function beamLights(sprites: Iterable<Moving>, now: number, level: (s: SceneSprite, x: number, y: number) => number): BeamLight[] {
  const out: BeamLight[] = [];
  for (const m of sprites) {
    const { beam, move } = m.s;
    if (!beam) continue;
    const moves = isMoving(m, now), k = !move ? 0 : moves ? Math.max(0, now - m.since) / move.ms : 1;
    const { x, y } = placeAt(m, now), yaw = beam.yaw + (beam.turn ?? 0) * k, dx = Math.cos(yaw), dy = Math.sin(yaw);
    out.push({
      x: x + m.s.w / 2 + dx * beam.ahead, y: y + m.s.h / 2 + dy * beam.ahead, z: level(m.s, x, y) + liftAt(m, now) + beam.up,
      r: beam.r, color: beam.color, beam: { dx, dy, spread: beam.spread }, moves,
    });
  }
  return out;
}
