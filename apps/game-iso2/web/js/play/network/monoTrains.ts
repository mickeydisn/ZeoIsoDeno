/**
 * The monorail trains as sprites that glide: an engine at each end, freight wagons between. Each car rests on its two
 * trucks (`carOn`, shape.ts), turned to the nearest of 32 headings. A car under the roof of a depot is
 * not drawn. Pure.
 */
import { type MonoKit, monoSlices } from "../../../../../../libs/engine/registry/monoLabels.ts";
import { DECK_LEVELS, xyOf } from "../../../../../../libs/engine/game/mono/net.ts";
import { headLimit, inShed } from "../../../../../../libs/engine/game/mono/run.ts";
import { back, CAR_SPACE, carOn } from "../../../../../../libs/engine/game/mono/shape.ts";
import type { Mono, MonoTrain } from "../../../../../../libs/engine/game/mono/types.ts";
import { turnTile } from "../../../../../../libs/engine/iso/turn.ts";
import { LEVEL_PX } from "../../../../../../libs/engine/iso/view.ts";
import type { SceneBeam, SceneSprite } from "../../../../../../iso-game/protocol/scene.ts";
import { SIDES } from "./geo.ts";
import { deckView } from "./decks.ts";
import type { MonoState } from "./mono.ts";
import type { Gliders, Pose } from "./motion.ts";

/** Half of a car, a little more: the tiles under it. */
const HALF = 0.54;
/**
 * The place of a car in the order of drawing: just over the rails of the nearest tile it covers (TRACK of mono.ts), so
 * over all those it covers, and under what stands nearer than any of them. Of two cars, the nearer one goes last.
 */
function depthOf(tiles: string[], from: number, to: number, x: number, y: number): number {
  const near = (px: number, py: number) => turnTile(deckView.turn, px, py).reduce((a, b) => a + b);
  const tile = Math.min(...tiles.slice(from, to + 1).map((k) => near(...xyOf(k))));
  const steps = Math.max(0, Math.min(3, Math.round(2 * (near(x, y) - tile))));
  return tile + 0.05 + 0.03 * steps;
}

/** Headings of the kit in a quarter turn. */
const HEADINGS = 8;
/** Slopes (radians) from which a car leans by half, and wholly. */
const SOFT = 0.08, STEEP = 0.24;

export interface CarDrawing {
  kit: MonoKit;
  name: string;
  r: number;
  /** Levels the drawing is above the deck: half a one on a climb, a quarter on a soft one. */
  up: number;
}

/** The drawing of car `i` (0: the front engine) of a train of `wagons` wagons, the line going `yaw` and climbing `pitch` there. */
export function carDrawing(i: number, wagons: number, yaw: number, pitch: number): CarDrawing {
  const engine = i === 0 || i === wagons + 1;
  // the rear engine looks the other way
  if (i === wagons + 1) yaw += Math.PI, pitch = -pitch;
  const all = 4 * HEADINGS, k = ((Math.round(yaw / (Math.PI / 2 / HEADINGS)) % all) + all) % all;
  const car = engine ? "locomotive" : (i - 1) % 2 === 0 ? "conteneurs" : "conteneur", kit = engine ? "locomotives" : car as MonoKit;
  // a climb has its drawing along the grid only
  const n = k % HEADINGS;
  if (Math.abs(pitch) > SOFT && n === 0) {
    const soft = Math.abs(pitch) < STEEP ? "_douce" : "", r = Math.round(k / HEADINGS) % 4;
    // the engine going down has its own drawing, nose to the low end; a wagon is the same both ways
    const name = pitch < 0 && engine ? "descente" : "montee";
    return { kit, name: `${car}_${name}${soft}`, r: pitch < 0 ? (r + 2) % 4 : r, up: soft ? 0.25 : 0.5 };
  }
  return { kit, name: `${car}_cap_${String(n).padStart(2, "0")}`, r: Math.floor(k / HEADINGS), up: 0 };
}

/** Car `i` of a train whose head is `head` tiles along its way: its drawing and the point of its middle. */
export function carPlace(track: Mono["track"], t: MonoTrain, i: number, head: number): { drawing: CarDrawing; x: number; y: number; z: number; depth: number; yaw: number; pitch: number } {
  const p = carOn(track, t.tiles, head, CAR_SPACE * (i + 0.5), HALF);
  return { drawing: carDrawing(i, t.wagons, p.yaw, p.pitch), x: p.x, y: p.y, z: p.z, depth: depthOf(t.tiles, p.from, p.to, p.x, p.y), yaw: p.yaw, pitch: p.pitch };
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

/** The lamps on the nose of an engine (`car`, monorail.ts): tiles before its middle, levels over the line. */
const NOSE = 0.52, LAMP_UP = 1;
const WHITE = { r: 9, spread: 0.24, color: "#ffd59a" }, RED = { r: 3.2, spread: 0.45, color: "#ff5048" };

/** The front engine lights its way, the rear one shows a red lamp behind the train. `up`: levels from the foot of the drawing to the line. */
function lampOf(i: number, wagons: number, yaw: number, pitch: number, up: number): SceneBeam | undefined {
  const front = i === 0;
  if (!front && i !== wagons + 1) return undefined;
  const lean = Math.tan(pitch) * NOSE * DECK_LEVELS;
  return { yaw: front ? yaw : yaw + Math.PI, ahead: NOSE, up: up + LAMP_UP + (front ? lean : -lean), ...(front ? WHITE : RED) };
}

/** Slice `n` of the drawing of a car, as a pose: `z` is the level of the ground of the drawing. */
export function carPose(track: Mono["track"], t: MonoTrain, i: number, n: number, head: number): Pose {
  const { drawing: d, x, y, z, depth, yaw, pitch } = carPlace(track, t, i, head), slices = monoSlices(d.kit, d.name), { label, slice } = slices[n] ?? slices[0];
  const foot = z - DECK_LEVELS - d.up + DECK_LEVELS * slice, beam = n ? undefined : lampOf(i, t.wagons, yaw, pitch, z - foot);
  return {
    x,
    y,
    z: foot,
    label,
    dir: SIDES[d.r].dir,
    depth,
    ...(beam ? { beam } : {}),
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
