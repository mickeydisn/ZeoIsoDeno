/**
 * Moving things as straight motions: a sprite is sent once with where it will be in a moment, and sent again only
 * when that moment ends, its picture changes, or the game no longer agrees with it. Pure (the time is given).
 */
import type { SceneBeam, ScenePart, SceneSprite } from "../../../../../../iso-game/protocol/scene.ts";
import { type Ground, levelAt, round3 } from "./geo.ts";

/** A moving thing at one instant. `z`: the level its foot is at, wherever the ground is. */
export interface Pose {
  x: number;
  y: number;
  z: number;
  label: string;
  dir: SceneSprite["dir"];
  over?: ScenePart[];
  /** Sorted this many tiles farther (decks.ts). */
  behind?: number;
  /** Its own place in the order of drawing (`SceneSprite.depth`). */
  depth?: number;
  fps?: number;
  /** The lamp it carries. */
  beam?: SceneBeam;
}

/** Longest motion sent (real seconds), step of the search, how far a straight motion may stray (tiles, levels). */
const HORIZON = 0.3, STEP = 0.03, STRAY = 0.07, STRAY_Z = 0.08;

/** A motion is sent again this long before its end (ms): the page may step 15 times a second and nothing waits for it. */
const SPARE = 80;

interface Kept {
  sprite: SceneSprite;
  since: number;
  ms: number;
  from: Pose;
  to: Pose;
}

const picture = (p: Pose): string => `${p.label} ${p.dir} ${p.fps ?? ""} ${p.behind ?? ""} ${p.depth ?? ""} ${p.beam?.color ?? ""} ${p.over?.map((o) => `${o.label}${o.dx},${o.dy}`).join() ?? ""}`;
const near = (a: Pose, b: Pose): boolean => Math.hypot(a.x - b.x, a.y - b.y) < STRAY && Math.abs(a.z - b.z) < STRAY_Z;
const between = (a: Pose, b: Pose, k: number): Pose => ({ ...a, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });

/** The lamp of a motion: it turns the short way from one end to the other. */
function beamOf({ beam }: Pose, to: Pose): SceneBeam | undefined {
  if (!beam || !to.beam) return beam;
  const turn = Math.atan2(Math.sin(to.beam.yaw - beam.yaw), Math.cos(to.beam.yaw - beam.yaw));
  return Math.abs(turn) > 0.001 ? { ...beam, turn } : beam;
}

export class Gliders {
  private kept = new Map<string, Kept>();
  private speed = 1;

  constructor(private ground: () => Ground) {}

  /** The game goes `speed` times as fast as the real time, which the motions sent are in. */
  pace(speed: number): void {
    if (!speed || speed === this.speed) return;
    this.speed = speed;
    this.kept.clear();
  }

  /** The sprite of `id` now. `at(s)` is where the thing is in `s` seconds. */
  sprite(id: string, now: number, at: (seconds: number) => Pose): SceneSprite {
    const pose = at(0), old = this.kept.get(id);
    if (old && picture(old.from) === picture(pose)) {
      const k = old.ms ? (now - old.since) / old.ms : 0;
      const still = !old.sprite.move;
      if ((still || now - old.since < old.ms - Math.min(SPARE * this.speed, old.ms / 2)) && near(between(old.from, old.to, Math.max(0, Math.min(1, k))), pose)) return old.sprite;
    }
    // as far ahead as the picture stays the same and the straight line stays true
    let end = 0, to = pose;
    for (let s = STEP; s <= HORIZON * this.speed + 1e-9; s += STEP) {
      const next = at(s);
      if (picture(next) !== picture(pose) || !near(between(pose, next, 0.5), at(s / 2))) break;
      end = s, to = next;
    }
    // a picture about to change: a short motion to the very change
    if (!end) end = STEP, to = { ...at(STEP), label: pose.label, dir: pose.dir };
    const moves = Math.hypot(to.x - pose.x, to.y - pose.y) > 0.001 || Math.abs(to.z - pose.z) > 0.001;
    const ground = this.ground(), lift = (p: Pose) => round3(p.z - levelAt(ground, p.x, p.y));
    const sprite: SceneSprite = {
      kind: "sprite",
      id,
      label: pose.label,
      x: round3(pose.x),
      y: round3(pose.y),
      w: 1,
      h: 1,
      dir: pose.dir,
      ...(pose.over ? { over: pose.over } : {}),
      ...(pose.behind ? { behind: pose.behind } : {}),
      ...(pose.depth !== undefined ? { depth: pose.depth } : {}),
      ...(pose.fps ? { fps: pose.fps } : {}),
      ...(pose.beam ? { beam: beamOf(pose, to) } : {}),
      ...(lift(pose) ? { lift: lift(pose) } : {}),
      ...(moves ? { move: { x: round3(to.x), y: round3(to.y), ms: Math.round(end * 1000 / this.speed), lift: lift(to) } } : {}),
    };
    this.kept.set(id, { sprite, since: now, ms: moves ? end * 1000 : 0, from: pose, to: moves ? to : pose });
    return sprite;
  }

  /** Forgets the things that are no longer there. */
  keep(ids: Iterable<string>): void {
    const alive = new Set(ids);
    for (const id of this.kept.keys()) if (!alive.has(id)) this.kept.delete(id);
  }
}
