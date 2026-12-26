/**
 * The voxel cast of Iso game 2: the Voxel Rigger's figures and presets, turned
 * into the faces of the life sheets (libs/engine/asset/isoLife): the astronaut is
 * the player, one animal a trade the citizens. Facing +x, feet on the ground,
 * P high (scale.ts). Headless: no DOM, no camera of its own.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { P } from "../../engine/asset/isoLife/scale.ts";
import { PERSON_CELL, type Trade, TRADES } from "../../engine/asset/isoLife/people.ts";
import type { Anim, Cell } from "../../engine/asset/isoLife/sheet.ts";
import { box, type Poly, PX_TILE } from "../../engine/asset/isoLife/solid.ts";
import { buildCharacter } from "./buildCharacter.ts";
import { ROLE_COLORS } from "./constants.ts";
import { FR, loadRaw } from "./pose.ts";
import { buildPresets } from "./presets.ts";
import { createSpecies, SPECIES } from "./species.ts";
import type { Pose } from "./types.ts";

export const CAST_CELL: Cell = PERSON_CELL;
/** The player: the rigger's default astronaut. */
export const PLAYER = "Human";
/** One animal a trade: the trade is read from the animal. */
export const TRADE_ANIMAL: Record<Trade, string> = {
  builder: "Bear", miner: "Badger", carrier: "Deer", farmer: "Rabbit", cook: "Raccoon", smith: "Wolf", scholar: "Fox", fisher: "Otter", none: "Mouse",
};

type Tool = "axe" | "pick" | "hammer" | "hoe" | "ladle" | "rod" | "scroll";
export interface Gesture {
  /** A preset of the rigger (presets.ts), or "Sit" (below). */
  preset: string;
  /** Frames taken from it (default 4). */
  frames?: number;
  tool?: Tool;
  /** A crate in both arms; `held`: the arms stay forward whatever the preset does. */
  crate?: boolean;
  held?: boolean;
  /** The preset keeps its bounce; else the feet are set on the ground in each frame. */
  bounce?: boolean;
}

/** The rigger has no sitting preset. */
const SIT = "dy:0 hpL:-92,0,-10 knL:40 hpR:-92,0,10 knR:40 shL:-38,0,-6 elL:-30 shR:-38,0,6 elR:-30 chest:-3 head:3";

// gesture -> preset, all of it here
export const PLAYER_GESTURES: Record<string, Gesture> = {
  stand: { preset: "Idle", frames: 1 },
  walk: { preset: "Run", bounce: true },
  gather: { preset: "Pickup" },
  chop: { preset: "Attack horizontal", tool: "axe" },
  mine: { preset: "Mine", tool: "pick" },
  build: { preset: "Attack vertical", tool: "hammer" },
};
const WORK: Record<Trade, Gesture> = {
  builder: { preset: "Attack vertical", tool: "hammer" },
  miner: { preset: "Mine", tool: "pick" },
  carrier: { preset: "Lift", crate: true },
  farmer: { preset: "Dig", tool: "hoe" },
  cook: { preset: "Sweep floor", tool: "ladle" },
  smith: { preset: "Attack vertical", tool: "hammer" },
  scholar: { preset: "Think", tool: "scroll" },
  fisher: { preset: "Fish", tool: "rod" },
  none: { preset: "Pickup" },
};
export const tradeGestures = (trade: Trade): Record<string, Gesture> => ({
  stand: { preset: "Idle", frames: 1 },
  walk: { preset: "Walk" },
  carry: { preset: "Walk", crate: true, held: true },
  work: WORK[trade],
  sit: { preset: "Sit", frames: 1 },
});

interface Figure {
  joints: Record<string, THREE.Group>;
  names: string[];
  world: THREE.Group;
  stick: THREE.Group;
  presets: (name: string) => Pose[];
}

const hex = (c: string | number) => typeof c === "number" ? c : parseInt(c.slice(1), 16);
const figures = new Map<string, Figure>();

function figure(species: string): Figure {
  let found = figures.get(species);
  if (found) return found;
  const rig = buildCharacter(new THREE.Scene());
  const palette: Record<string, string> = {
    ...Object.fromEntries(Object.entries(ROLE_COLORS).map(([role, c]) => [role, `#${c.toString(16).padStart(6, "0")}`])),
    ...SPECIES[species].palette,
  };
  const voxel = createSpecies(rig, () => palette);
  voxel.apply(species);
  for (const m of rig.parts) {
    const c = palette[m.userData.role];
    if (c) (m.material as THREE.MeshLambertMaterial).color.set(c);
  }
  const all = buildPresets(rig.joints, rig.jointNames);
  const made = new Map<string, Pose[]>();
  const presets = (name: string) => {
    let frames = made.get(name);
    if (!frames) made.set(name, frames = voxel.decorate(name === "Sit" ? FR(rig.joints, rig.jointNames, SIT) : all[name]()));
    return frames;
  };
  figures.set(species, found = { joints: rig.joints, names: rig.jointNames, world: rig.world, stick: rig.stick, presets });
  return found;
}

/** A tool at the end of the stick (which lies along its z, from -1.5 to 9). */
function toolHead(stick: THREE.Group, tool: Tool): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y, z);
    stick.add(m);
    out.push(m);
  };
  const METAL = 0x8e96a8, DARK = 0x646b7c;
  if (tool === "axe") add(1.6, 3.4, 2.6, 0, -1.4, 8.2, METAL);
  if (tool === "pick") add(1.1, 7, 1.1, 0, 0, 8.8, DARK), add(1.3, 1.6, 1.6, 0, 0, 8.8, METAL);
  if (tool === "hammer") add(2.4, 4, 2.4, 0, 0, 9, DARK);
  if (tool === "hoe") add(3, 2.6, 0.7, 0, -1.2, 9, METAL);
  if (tool === "ladle") add(2.2, 1.8, 2.2, 0, -0.5, 9.4, METAL);
  if (tool === "rod") add(0.2, 6, 0.2, 0, -3, 9.2, 0xeef2f6), add(0.8, 1, 0.8, 0, -6.4, 9.2, 0xd8452f);
  return out;
}

/** The faces of every box seen, in the figure's own units (three: y up, facing +z). */
function faces(world: THREE.Group): Poly[] {
  world.updateMatrixWorld(true);
  const out: Poly[] = [], v = new THREE.Vector3();
  world.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.j) return; // the joint marks are not drawn
    const size = (m.geometry as THREE.BoxGeometry).parameters;
    if (size?.depth === undefined) return;
    const color = (m.material as THREE.MeshLambertMaterial).color.getHex();
    // ears, antlers, tail and tools: not the body's height, nor what it stands on
    const extra = /^(ear|tail|stick)/.test(m.parent?.name ?? "") || m.userData.role === "bone";
    for (const q of box([0, 0, 0], [size.width, size.height, size.depth], color)) {
      out.push({ ...q, extra, pts: q.pts.map((p) => v.set(p[0], p[1], p[2]).applyMatrix4(m.matrixWorld).toArray()) } as Poly);
    }
  });
  return out;
}

const hand = (f: Figure, side: "L" | "R") => new THREE.Vector3(0, -0.85, 0).applyMatrix4(f.joints[`wr${side}`].matrixWorld);

/** What is in the arms or the other hand, placed from where the hands are. */
function props(f: Figure, g: Gesture): Poly[] {
  if (g.crate) {
    const c = hand(f, "L").add(hand(f, "R")).multiplyScalar(0.5);
    return [
      ...box([c.x, c.y + 0.6, c.z + 0.7], [5.2, 3.4, 3.6], 0xc88a45),
      ...box([c.x, c.y + 2.5, c.z + 0.7], [5.6, 0.6, 4], 0x8a5a2c),
      ...box([c.x, c.y + 0.6, c.z + 0.7], [1.2, 3.6, 3.8], 0x8a5a2c),
    ];
  }
  if (g.tool === "scroll") {
    const c = hand(f, "L");
    return [...box([c.x + 0.6, c.y + 0.6, c.z + 0.8], [4, 2.8, 0.6], 0xf4ead0), ...box([c.x + 0.6, c.y + 2.2, c.z + 0.8], [4.6, 0.7, 0.9], 0x9a3f2e)];
  }
  return [];
}

/** Arms forward, holding. */
function hold(f: Figure): void {
  for (const [L, s] of [["L", -1], ["R", 1]] as const) {
    f.joints[`sh${L}`].rotation.set(-0.85, 0, s * 0.06);
    f.joints[`el${L}`].rotation.set(-0.75, 0, 0);
    f.joints[`wr${L}`].rotation.set(0, 0, 0);
  }
}

/** One posed frame, in the figure's units. */
function posed(species: string, g: Gesture, k: number): Poly[] {
  const f = figure(species);
  loadRaw(f.joints, f.names, f.presets(g.preset)[k]);
  if (g.held) hold(f);
  f.stick.visible = !!g.tool && g.tool !== "scroll";
  const head = g.tool ? toolHead(f.stick, g.tool) : [];
  const out = faces(f.world);
  out.push(...props(f, g));
  for (const m of head) f.stick.remove(m), m.geometry.dispose();
  return out;
}

const extraOf = (q: Poly) => (q as Poly & { extra?: boolean }).extra;
const lowest = (polys: Poly[]) => polys.filter((q) => !extraOf(q)).reduce((n, q) => Math.min(n, ...q.pts.map((p) => p[1])), Infinity);
const highest = (polys: Poly[]) => polys.reduce((n, q) => Math.max(n, ...q.pts.map((p) => p[1])), -Infinity);

let unit = 0;
/** Sheet px for one unit of the rigger: the astronaut standing is P high (the animals have its body). */
export function unitPx(): number {
  if (!unit) {
    const stood = posed(PLAYER, { preset: "Idle" }, 0);
    unit = P / (highest(stood) - lowest(stood));
  }
  return unit;
}

/** One frame as the sheets take it. `body`: without ears, antlers, tail and tool (to measure). */
export function castFaces(species: string, g: Gesture, k: number, body = false): Poly[] {
  const K = unitPx();
  const frame = posed(species, g, k), all = frame.filter((q) => !body || !extraOf(q));
  // a bouncing gesture is set down once for all its frames
  const floor = g.bounce ? Math.min(...Array.from({ length: g.frames ?? 4 }, (_, i) => lowest(posed(species, g, i)))) : lowest(frame);
  return all.map((q) => ({ color: q.color, pts: q.pts.map((p): [number, number, number] => [p[2] * K, p[0] * K, (p[1] - floor) * K]) }));
}

/** Tiles covered in one turn of a gait: twice the widest step between the ankles (the planted foot does not slide). */
export function strideOf(species: string, preset: string): number {
  const f = figure(species), K = unitPx();
  let wide = 0;
  for (const pose of f.presets(preset)) {
    loadRaw(f.joints, f.names, pose);
    f.world.updateMatrixWorld(true);
    const z = (n: string) => new THREE.Vector3().setFromMatrixPosition(f.joints[n].matrixWorld).z;
    wide = Math.max(wide, Math.abs(z("anL") - z("anR")));
  }
  return 2 * wide * K / PX_TILE;
}

const anims = (who: string, species: string, gestures: Record<string, Gesture>): Anim[] =>
  Object.entries(gestures).map(([name, g]) => ({ label: `vox_${who}_${name}`, frames: g.frames ?? 4, draw: (k) => castFaces(species, g, k) }));

/** The sheets of the cast: group `life_vox_<who>`. */
export const CAST = ["astronaut", ...TRADES] as const;

export function castAnims(who: string): Anim[] {
  return who === "astronaut" ? anims(who, PLAYER, PLAYER_GESTURES) : anims(who, TRADE_ANIMAL[who as Trade], tradeGestures(who as Trade));
}
