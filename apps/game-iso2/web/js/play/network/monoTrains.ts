/**
 * The monorail trains as sprites that glide: an engine at each end, freight wagons between. Each car stands on the
 * point of the line of its middle (shape.ts), turned to the nearest of 16 headings. A car under the roof of a depot is
 * not drawn. Pure.
 */
import { type MonoKit, monoSlices } from "../../../../../../libs/engine/registry/monoLabels.ts";
import { DECK_LEVELS } from "../../../../../../libs/engine/game/mono/net.ts";
import { headLimit, inShed } from "../../../../../../libs/engine/game/mono/run.ts";
import { back, CAR_SPACE, pointOn } from "../../../../../../libs/engine/game/mono/shape.ts";
import type { Mono, MonoTrain } from "../../../../../../libs/engine/game/mono/types.ts";
import { LEVEL_PX } from "../../../../../../libs/engine/iso/view.ts";
import type { SceneSprite } from "../../../../../../iso-game/protocol/scene.ts";
import { round3, SIDES } from "./geo.ts";
import { type MonoState, turned } from "./mono.ts";
import type { Gliders, Pose } from "./motion.ts";

/** A car is over the track of its tile, and under what is nearer. */
const CAR = -0.9;

/** Where the kit draws a car on its tile (ON_DIAGONAL, ON_INTO of monorailKit.ts): taken off, turned. */
export const POSES: Record<string, [number, number]> = {
  droit: [0, 0],
  diagonale: [-0.25, 0.25],
  raccord_gauche: [-0.224372, 0.188128],
  raccord_droite: [-0.224372, -0.188128],
  montee: [0, 0],
};
/** By the heading modulo a quarter: the drawing, and what to take from the heading before its quarter turns. */
const HEADINGS: [string, number][] = [["droit", 0], ["raccord_gauche", 1], ["diagonale", 2], ["raccord_droite", -1]];

export interface CarDrawing {
  kit: MonoKit;
  name: string;
  r: number;
  /** From the point of the line to the tile the drawing stands on. */
  dx: number;
  dy: number;
  /** Levels the drawing is above the deck: half a one on a climb. */
  up: number;
}

/** The drawing of car `i` (0: the front engine) of a train of `wagons` wagons, the line going `yaw` and climbing `pitch` there. */
export function carDrawing(i: number, wagons: number, yaw: number, pitch: number): CarDrawing {
  const engine = i === 0 || i === wagons + 1;
  // the rear engine looks the other way
  if (i === wagons + 1) yaw += Math.PI, pitch = -pitch;
  const k = ((Math.round(yaw / (Math.PI / 8)) % 16) + 16) % 16;
  let [pose, off] = HEADINGS[k % 4], r = ((k - off) / 4) % 4, name = "";
  if (pose === "droit" && Math.abs(pitch) > 0.1) {
    // the engine going down has its own drawing, nose to the low end; a wagon is the same both ways
    pose = "montee";
    name = pitch < 0 && engine ? "descente" : "montee";
    if (pitch < 0) r = (r + 2) % 4;
  }
  const car = engine ? "locomotive" : (i - 1) % 2 === 0 ? "conteneurs" : "conteneur";
  const [x, y] = turned(...POSES[pose], r);
  return { kit: engine ? "trains" : "conteneurs", name: `${car}_${name || pose}`, r, dx: 0 - x, dy: 0 - y, up: pose === "montee" ? 0.5 : 0 };
}

/** Car `i` of a train whose head is `head` tiles along its way: its drawing and the point of its middle. */
export function carPlace(track: Mono["track"], t: MonoTrain, i: number, head: number): { drawing: CarDrawing; x: number; y: number; z: number } {
  const p = pointOn(track, t.tiles, back(track, t.tiles, head, CAR_SPACE * (i + 0.5)));
  return { drawing: carDrawing(i, t.wagons, p.yaw, p.pitch), x: p.x, y: p.y, z: p.z };
}

/** Is car `i` seen, the head of its train at `head`? */
const seen = (mono: Mono, t: MonoTrain, i: number, head: number): boolean =>
  t.depot === undefined && t.tiles.every((k) => mono.track[k]) && !inShed(mono, t, back(mono.track, t.tiles, head, CAR_SPACE * (i + 0.5)));

/** Window px of a point of the land, `up` px at zoom 1 above its ground (the camera of the page). */
type ScreenOf = (x: number, y: number, up: number) => { sx: number; sy: number };
/** Tiles round a car where a click still takes it; levels from the line to the middle of a car. */
const REACH = 0.7, MIDDLE = 1;

/** The train whose seen car is the nearest to the window point (sx, sy), or null. */
export function trainAt(mono: Mono, level: (x: number, y: number) => number, screenOf: ScreenOf, sx: number, sy: number): number | null {
  let found: number | null = null, best = Infinity;
  for (const t of mono.trains) {
    for (let i = 0; i < t.wagons + 2; i++) {
      if (!seen(mono, t, i, t.at)) continue;
      const { x, y, z } = carPlace(mono.track, t, i, t.at), px = x + 0.5, py = y + 0.5;
      const at = screenOf(px, py, (z + MIDDLE - level(Math.floor(px), Math.floor(py))) * LEVEL_PX);
      const a = screenOf(px, py, 0), b = screenOf(px + 1, py, 0), far = Math.hypot(at.sx - sx, at.sy - sy);
      if (far < best && far <= REACH * Math.hypot(b.sx - a.sx, b.sy - a.sy)) found = t.id, best = far;
    }
  }
  return found;
}

/** Slice `n` of the drawing of a car, as a pose: `z` is the level of the ground of the drawing. */
export function carPose(track: Mono["track"], t: MonoTrain, i: number, n: number, head: number): Pose {
  const { drawing: d, x, y, z } = carPlace(track, t, i, head), slices = monoSlices(d.kit, d.name), { label, slice } = slices[n] ?? slices[0];
  return {
    x: x + d.dx,
    y: y + d.dy,
    z: z - DECK_LEVELS - d.up + DECK_LEVELS * slice,
    label,
    dir: SIDES[d.r].dir,
    // sorted by the middle of the car, not by the tile the drawing stands on
    behind: round3(CAR - d.dx - d.dy - slice / 1000),
  };
}

export class MonoTrainThings {
  /** By train: where the rules last put it, and when that was seen. */
  private seen = new Map<number, { at: number; since: number }>();

  constructor(private gliders: Gliders) {}

  /** The head of a train `ahead` seconds from now: never past what is its own. */
  private head(mono: Mono, t: MonoTrain, now: number, ahead: number): number {
    let known = this.seen.get(t.id);
    if (!known || known.at !== t.at) this.seen.set(t.id, known = { at: t.at, since: now });
    const passed = Math.min(1, (now - known.since) / 1000) + ahead;
    return Math.min(t.at + t.speed * passed, Math.max(t.at, headLimit(mono, t)));
  }

  things(s: MonoState, now: number): SceneSprite[] {
    const out: SceneSprite[] = [], mono = s.mono;
    for (const t of mono?.trains ?? []) {
      if (t.depot !== undefined || !t.tiles.every((k) => mono!.track[k])) continue;
      const head = this.head(mono!, t, now, 0);
      for (let i = 0; i < t.wagons + 2; i++) {
        if (!seen(mono!, t, i, head)) continue;
        const { drawing } = carPlace(mono!.track, t, i, head);
        monoSlices(drawing.kit, drawing.name).forEach((_, n) =>
          out.push(this.gliders.sprite(`net:mono:train:${t.id}:${i}:${n}`, now, (ahead) => carPose(mono!.track, t, i, n, this.head(mono!, t, now, ahead))))
        );
      }
    }
    return out;
  }
}
