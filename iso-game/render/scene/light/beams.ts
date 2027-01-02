/** The lamps of what moves (the front of a train, a lantern in hand), as lights at this very instant: they go with their sprite. Pure. */
import type { SceneLight, SceneSprite } from "@iso-game/protocol/scene.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { isMoving, liftAt, type Moving, placeAt } from "@iso-game/protocol/sceneMotion.ts";

interface BeamLight extends SceneLight {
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
    const lamp = { x: x + m.s.w / 2 + dx * beam.ahead, y: y + m.s.h / 2 + dy * beam.ahead, r: beam.r, color: beam.color, moves };
    out.push(beam.spread === undefined ? { ...lamp, up: (liftAt(m, now) + beam.up) * LEVEL_PX } : {
      ...lamp, z: level(m.s, x, y) + liftAt(m, now) + beam.up, beam: { dx, dy, spread: beam.spread },
    });
  }
  return out;
}
