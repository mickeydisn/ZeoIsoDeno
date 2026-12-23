/**
 * The trains: each car on its two bogies (trainCurve.ts), turned to 16 headings, leaning on the ramps and lifted by
 * the rail under its bogies, with its load and the smoke of the engine; the stations, signals and line poles. Pure.
 */
import type { SceneMark, SceneSprite, SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import { along, carPlace } from "../../../../../../libs/engine/game/trainCurve.ts";
import { WAGON_CAP } from "../../../../../../libs/engine/game/trainCargo.ts";
import { CAR, holds } from "../../../../../../libs/engine/game/trains.ts";
import type { Train } from "../../../../../../libs/engine/game/trainTypes.ts";
import type { GameState, Stack } from "../../../../../../libs/engine/game/types.ts";
import { type Ground, heading16, key, SIDES, xy } from "./geo.ts";
import type { Gliders, Pose } from "./motion.ts";
import { joinsOf, type Ramp } from "./paths.ts";

/** The level of the rail `s` tiles along the way of a train. */
export function railLevel(tiles: string[], s: number, ramps: Map<string, Ramp>, land: Ground): number {
  const i = Math.max(0, Math.min(tiles.length - 1, Math.round(s))), [x, y] = xy(tiles[i]), ramp = ramps.get(tiles[i]);
  if (!ramp) return land.level(x, y);
  const [ax, ay] = xy(tiles[i > 0 ? i - 1 : i]), [bx, by] = xy(tiles[i > 0 ? i : i + 1]), up = SIDES[ramp.up];
  const u = Math.max(0, Math.min(1, s - i + 0.5)), t = (bx - ax) * up.dx + (by - ay) * up.dy > 0 ? u : 1 - u;
  return land.level(x, y) + (ramp.half + t) / 2;
}

const WOOD = /wood|plank|beam|peg|sleeper|bark/, STONE = /stone|brick|sand|gravel|lime|clay|concrete|salt|ash/;
const ORE = /ore|coal|ingot|steel|alloy|bronze|crystal|selenite|coral|soot/, LIQUID = /oil|fuel|tar|resin|water/;

/** The car that carries a stack, and the drawing of its load. */
export function wagonFor(stack: Stack | undefined): { car: string; load: string | null } {
  if (!stack?.n) return { car: "wagon", load: null };
  const level = Math.max(1, Math.min(3, Math.ceil((stack.n / WAGON_CAP) * 3)));
  if (WOOD.test(stack.id)) return { car: "wagon_log", load: `load_wagon_log_wood_${level}` };
  if (LIQUID.test(stack.id)) return { car: "wagon_tank", load: null };
  const family = ORE.test(stack.id) ? "ore" : STONE.test(stack.id) ? "stone" : "crate";
  return { car: "wagon", load: `load_wagon_${family}_${level}` };
}

/** Tiles from the middle of the engine to its chimney (trainFigures.ts). */
const CHIMNEY = 0.92;

/** The cars from the head: their drawing and their load. */
export function carsOf(t: Train): { car: string; load: string | null }[] {
  const wagons = Array.from({ length: t.wagons }, (_, i) => wagonFor(t.cargo[i]));
  const plain = (car: string) => ({ car, load: null });
  return t.electric ? [plain("electric"), ...wagons, plain("electric_rear")] : [plain("locomotive"), plain("tender"), ...wagons];
}

/** A car of a train whose head is `head` tiles along its way. */
export function carPose(t: Train, i: number, head: number, ramps: Map<string, Ramp>, land: Ground): Pose {
  const slot = t.car ?? CAR, place = carPlace(t.tiles, head, i, slot), { pivot } = place, mid = head - i * slot - slot / 2;
  const front = railLevel(t.tiles, mid + pivot, ramps, land), back = railLevel(t.tiles, mid - pivot, ramps, land);
  const { dir, half, k } = heading16(Math.sin(place.yaw), Math.cos(place.yaw)), { car, load } = carsOf(t)[i];
  // the picture leans once the car itself leans more than half the slope; straight diagonal headings only
  const lean = (front - back) / (2 * pivot), pitched = k % 4 === 2 && Math.abs(lean) > 0.25;
  const tail = pitched ? (lean > 0 ? "_up" : "_down") : half ? "_half" : "";
  return {
    x: place.x - 0.5,
    y: place.z - 0.5,
    z: (front + back) / 2,
    label: `veh_${car}${tail}`,
    dir,
    ...(load ? { over: [{ label: load + tail, dx: 0, dy: 0 }] } : {}),
    ...(car === "locomotive" && !pitched && t.speed > 0.1 ? { fps: 8 } : {}),
  };
}

export class TrainThings {
  /** By train: where the rules last put it, and when that was seen. */
  private seen = new Map<number, { at: number; since: number }>();

  constructor(private gliders: Gliders) {}

  /** The head of a train `ahead` seconds from now. */
  private head(t: Train, now: number, ahead: number): number {
    let known = this.seen.get(t.id);
    if (!known || known.at !== t.at) this.seen.set(t.id, known = { at: t.at, since: now });
    const passed = Math.min(1, (now - known.since) / 1000) + ahead;
    return Math.min(t.at + t.speed * passed, Math.max(t.at, t.tiles.length - 1));
  }

  /** `land`: the level of the line under a train (the deck on a bridge). */
  things(s: GameState, ramps: Map<string, Ramp>, land: Ground, now: number): SceneSprite[] {
    const out: SceneSprite[] = [];
    for (const t of s.rail?.trains ?? []) {
      carsOf(t).forEach((_, i) => out.push(this.gliders.sprite(`net:train:${t.id}:${i}`, now, (ahead) => carPose(t, i, this.head(t, now, ahead), ramps, land))));
      if (t.electric || t.speed < 0.2) continue;
      // the smoke rides above the chimney, at the front of the engine
      out.push(this.gliders.sprite(`net:train:${t.id}:smoke`, now, (ahead) => {
        // the chimney: ahead of the engine's middle, 3.5 persons above the rails
        const head = this.head(t, now, ahead), at = head - (t.car ?? CAR) / 2 + CHIMNEY, p = along(t.tiles, at);
        return { x: p.x - 0.5, y: p.z - 0.5, z: railLevel(t.tiles, at, ramps, land) + 8, label: "fx_smoke", dir: "NE", fps: 8 };
      }));
    }
    return out;
  }
}

export const railAlongX = (s: GameState, x: number, y: number): boolean => (joinsOf(s.paths, x, y, "rail") & 5) !== 0;

/** Stations with their names, a signal at each junction, a pole every 4th tile of electric line. */
export function lineThings(s: GameState, ramps: Map<string, Ramp>): SceneThing[] {
  const still = (id: string, label: string, x: number, y: number, dir: SceneSprite["dir"]): SceneSprite =>
    ({ kind: "sprite", id, label, x, y, w: 1, h: 1, dir, fades: false });
  const out: SceneThing[] = (s.rail?.stations ?? []).flatMap((st) => [
    still(`net:station:${st.id}`, "station", st.x, st.y, railAlongX(s, st.x, st.y) ? "NE" : "SE"),
    { kind: "mark", id: `net:station-name:${st.id}`, shape: "text", text: st.name, x: st.x, y: st.y, w: 1, h: 1, up: 112 } as SceneMark,
  ]);
  const held = new Set((s.rail?.trains ?? []).flatMap((t) => holds(t)));
  for (const [k, tile] of Object.entries(s.paths)) {
    if (tile !== "rail" && tile !== "erail") continue;
    const [x, y] = xy(k), mask = joinsOf(s.paths, x, y, "rail"), ramp = ramps.get(k);
    if (SIDES.filter((d) => mask & d.bit).length > 2) out.push(still(`net:signal:${key(x, y)}`, `rail_signal_${held.has(k) ? "red" : "green"}`, x, y, "NE"));
    else if (tile === "erail" && (mask === 5 || mask === 10) && (((x + y) % 4) + 4) % 4 === 0) {
      const label = ramp ? `pole_electric_ramp_${ramp.half ? "high" : "low"}` : "pole_electric";
      out.push(still(`net:pole:${k}`, label, x, y, ramp ? SIDES[ramp.up].dir : mask === 5 ? "NE" : "NW"));
    }
  }
  return out;
}
