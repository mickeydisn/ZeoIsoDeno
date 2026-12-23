/**
 * The motions of an animal, made by code from its bones: calm, grazing, walking, running. The same for any number of
 * legs: each one follows its own hoof, which stays still on the ground while the body goes over it.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { AnimalFile, Gait, Leg, Triple } from "./format.ts";

export const CLIPS = ["calm", "graze", "walk", "run"] as const;
export type Clip = typeof CLIPS[number];
/** Frames kept of each clip. */
export const FRAMES = 32;
/** Seconds of the clips that do not depend on the ground covered. */
export const PERIOD: Record<"calm" | "graze", number> = { calm: 5, graze: 4 };

/** Metres covered by one cycle of a way of going (the clip is played by distance: the hooves do not slide). */
export const cycleMetres = (gait: Gait) => gait.stride / gait.duty;

interface Turn {
  pitch: number;
  yaw: number;
  shift: THREE.Vector3;
}

const wave = (t: number, times = 1) => Math.sin(Math.PI * 2 * t * times);

/** Where the hoof of a leg is, from its place at rest (z forward, y up), and how much it folds. */
export function step(gait: Gait, phase: number, t: number): { z: number; y: number; flex: number } {
  const s = (((t - phase) % 1) + 1) % 1;
  if (s < gait.duty) return { z: gait.stride * (0.5 - s / gait.duty), y: 0, flex: 0 };
  const u = (s - gait.duty) / (1 - gait.duty), eased = u * u * (3 - 2 * u);
  return { z: gait.stride * (eased - 0.5), y: gait.lift * Math.sin(Math.PI * u), flex: 0.7 * Math.sin(Math.PI * u) };
}

/** How high a hopping body is at `t`: in the air while its hind legs (the first of its phases) are off the ground. */
export function hopAt(gait: Gait, t: number): number {
  if (!gait.hop) return 0;
  const s = (((t - (Object.values(gait.phase)[0] ?? 0)) % 1) + 1) % 1;
  return s < gait.duty ? 0 : gait.hop * Math.sin(Math.PI * (s - gait.duty) / (1 - gait.duty));
}

/** The turns of the body in a clip; the legs come after (they follow their hooves). */
function body(file: AnimalFile, clip: Clip, t: number): Turn[] {
  const turns: Turn[] = file.bones.map(() => ({ pitch: 0, yaw: 0, shift: new THREE.Vector3() }));
  const of = (name: string) => turns[file.bones.findIndex((b) => b.name === name)] ?? { pitch: 0, yaw: 0, shift: new THREE.Vector3() };
  const [pelvis, chest, neck, head, tail] = ["pelvis", "chest", "neck", "head", "tail"].map(of);
  if (clip === "calm") {
    chest.shift.y = 0.006 * wave(t, 2);
    neck.yaw = 0.45 * wave(t);
    head.yaw = 0.35 * wave(t);
    neck.pitch = 0.05 * wave(t, 2);
    tail.yaw = t < 0.2 ? 0.35 * wave(t, 10) : 0;
  } else if (clip === "graze") {
    const g = file.gaits.graze, bites = g.bites ?? 5, bite = Math.max(0, wave(t, bites));
    chest.pitch = g.chest;
    neck.pitch = g.neck + 0.04 * wave(t, bites);
    neck.shift.set(0, -g.drop, g.reach);
    neck.yaw = 0.18 * wave(t);
    head.pitch = g.head + (g.bite ?? 0.14) * bite;
    tail.yaw = 0.2 * wave(t, 2);
  } else if (clip === "walk") {
    const g = file.gaits.walk;
    pelvis.shift.y = g.bob * wave(t, 2);
    chest.shift.y = g.bob * wave(t + 0.125, 2) - g.bob;
    neck.pitch = 0.1 + 0.07 * wave(t, 2);
    head.pitch = -0.04 * wave(t, 2);
    tail.yaw = 0.15 * wave(t);
    neck.shift.z = (g.nod ?? 0) * wave(t, 2);
  } else {
    const g = file.gaits.run;
    pelvis.shift.y = g.bob * wave(t);
    pelvis.pitch = (g.pitch ?? 0) * wave(t + 0.25);
    neck.pitch = 0.15 - 0.9 * pelvis.pitch;
    head.pitch = -0.1;
    tail.pitch = -0.4;
    neck.shift.z = (g.nod ?? 0) * wave(t, 2);
  }
  // a hop takes the whole beast off the ground
  if (clip === "walk" || clip === "run") turns[0].shift.y += hopAt(file.gaits[clip], t);
  return turns;
}

/** Angle in the side plane, the one a turn about x adds to. */
const angle = (y: number, z: number) => Math.atan2(z, y);

/** Sets the three turns of a leg so that its hoof joint is at the asked place (two bones, then the hoof). */
function reach(file: AnimalFile, leg: Leg, turns: Turn[], parent: THREE.Matrix4, lean: number, to: { z: number; y: number; flex: number }): void {
  const [upper, lower, hoof] = leg.bones.map((i) => file.bones[i].at);
  const above = file.bones[file.bones[leg.bones[0]].parent].at;
  const hip = new THREE.Vector3(upper[0] - above[0], upper[1] - above[1], upper[2] - above[2]).applyMatrix4(parent);
  const ty = hoof[1] + to.y, tz = hoof[2] + to.z;
  const long = (a: Triple, b: Triple) => Math.hypot(b[1] - a[1], b[2] - a[2]);
  const one = long(upper, lower), two = long(lower, hoof), most = (one + two) * 0.999;
  // too far for the leg: its top, hidden in the body, comes down a little
  const low = Math.max(0, hip.y - ty - Math.sqrt(Math.max(0, most * most - (tz - hip.z) ** 2)));
  const hy = hip.y - low, far = Math.min(most, Math.max(Math.abs(one - two) + 1e-4, Math.hypot(ty - hy, tz - hip.z)));
  const line = angle(ty - hy, tz - hip.z), open = Math.acos(Math.min(1, Math.max(-1, (one * one + far * far - two * two) / (2 * one * far))));
  const side = Math.sin(line + open) * leg.bend > Math.sin(line - open) * leg.bend ? 1 : -1;
  const first = line + side * open;
  const ky = hy + Math.cos(first) * one, kz = hip.z + Math.sin(first) * one;
  const a = first - angle(lower[1] - upper[1], lower[2] - upper[2]);
  const b = angle(ty - ky, tz - kz) - angle(hoof[1] - lower[1], hoof[2] - lower[2]);
  const [top, mid, end] = leg.bones.map((i) => turns[i]);
  top.shift.set(0, -low * Math.cos(lean), low * Math.sin(lean));
  top.pitch = a - lean;
  mid.pitch = b - a;
  end.pitch = to.flex - b;
}

/** Where each bone takes the points of the mesh at the moment `t` (0..1) of a clip. */
export function pose(file: AnimalFile, clip: Clip, t: number): THREE.Matrix4[] {
  const turns = body(file, clip, t);
  const world: THREE.Matrix4[] = [];
  const lean: number[] = [];
  const local = new THREE.Matrix4(), spin = new THREE.Matrix4(), legs = new Map(file.legs.map((l) => [l.bones[0], l]));
  const gait = clip === "walk" || clip === "run" ? file.gaits[clip] : null;
  file.bones.forEach((bone, i) => {
    const above = bone.parent < 0 ? null : file.bones[bone.parent];
    const leg = legs.get(i);
    if (leg) {
      const to = gait ? step(gait, gait.phase[leg.name] ?? 0, t) : { z: 0, y: 0, flex: 0 };
      if (gait) to.y += hopAt(gait, t); // the hooves go up with the body
      reach(file, leg, turns, world[bone.parent], lean[bone.parent], to);
    }
    const turn = turns[i];
    local.makeTranslation(
      bone.at[0] - (above?.at[0] ?? 0) + turn.shift.x,
      bone.at[1] - (above?.at[1] ?? 0) + turn.shift.y,
      bone.at[2] - (above?.at[2] ?? 0) + turn.shift.z,
    );
    local.multiply(spin.makeRotationY(turn.yaw)).multiply(spin.makeRotationX(turn.pitch));
    world.push(above ? world[bone.parent].clone().multiply(local) : local.clone());
    lean.push((above ? lean[bone.parent] : 0) + turn.pitch);
  });
  return world.map((m, i) => m.multiply(local.makeTranslation(-file.bones[i].at[0], -file.bones[i].at[1], -file.bones[i].at[2])));
}

/** Every frame of every clip, three rows of four numbers a bone: the pose texture of the drawing. */
export function poseTable(file: AnimalFile): Float32Array {
  const wide = file.bones.length * 12, out = new Float32Array(wide * FRAMES * CLIPS.length);
  CLIPS.forEach((clip, c) => {
    for (let f = 0; f < FRAMES; f++) {
      pose(file, clip, f / FRAMES).forEach((m, b) => {
        const e = m.elements, at = (c * FRAMES + f) * wide + b * 12;
        out.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], at);
      });
    }
  });
  return out;
}

/** The two rows of the pose texture round a moment of a clip, and the share of the second. */
export function rows(clip: Clip, cycle: number): [number, number, number] {
  const at = (((cycle % 1) + 1) % 1) * FRAMES, a = Math.floor(at) % FRAMES, first = CLIPS.indexOf(clip) * FRAMES;
  return [first + a, first + (a + 1) % FRAMES, at - Math.floor(at)];
}
