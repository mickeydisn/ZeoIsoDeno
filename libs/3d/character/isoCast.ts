/**
 * The voxel cast of Iso game 2: the Voxel Rigger's figures and presets, turned
 * into the faces of the life sheets (libs/engine/asset/isoLife): the astronaut is
 * the player, one animal a trade the citizens, one more the mayor (isoMayor.ts). Facing +x, feet on the ground,
 * a little over P high (scale.ts, castLabels.ts). Headless: no DOM, no camera of its own.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { P } from "../../engine/asset/isoLife/scale.ts";
import { PERSON_CELL, type Trade, TRADES } from "../../engine/asset/isoLife/living/people.ts";
import type { Anim, Cell } from "../../engine/asset/isoLife/sheet.ts";
import { box, type Poly, PX_TILE } from "../../engine/asset/isoLife/solid.ts";
import { CAST_TALLER, PLAYER_EDGE, VILLAGER_RIM } from "../../engine/registry/castLabels.ts";
import { buildCharacter } from "./buildCharacter.ts";
import { ROLE_COLORS } from "./constants.ts";
import { dressMayor, lantern, MAYOR_ANIMAL, MAYOR_COLORS, raiseLantern } from "./isoMayor.ts";
import { FR, loadRaw, resample } from "./pose.ts";
import { buildPresets } from "./presets.ts";
import { createSpecies, SPECIES } from "./species.ts";
import type { Pose } from "./types.ts";

export const CAST_CELL: Cell = PERSON_CELL;
/** The player: the rigger's human "Worker" (its sheet and labels keep the name `vox_astronaut`, the player's). */
export const PLAYER = "Worker";
/** Colours of the cast only (the rigger keeps its own): three grey animals told apart. */
const coat = (skin: string, dark: string, light: string, body: string, more: Record<string, string>): Record<string, string> =>
  ({ skin, hair: dark, grey: body, sleeve: body, belly: body, greyL: light, pad: light, ...more });
const CAST_COLORS: Record<string, Record<string, string>> = {
  // brown grey, a clear mask and rings
  Raccoon: coat("#a89480", "#3a2c24", "#cdbca6", "#86725f", { orange: "#97836e", dark: "#3a2c24", glove: "#3a2c24", padD: "#3a2c24", tail: "#a89480", tailB: "#3a2c24", muzzle: "#f2ead8" }),
  // black and white
  Badger: coat("#2c2c32", "#1e1e22", "#a9adb6", "#3a3a40", { muzzle: "#ffffff", orange: "#44444a", earIn: "#ffffff" }),
  // blue grey, lighter
  Wolf: coat("#9db4d0", "#647c9e", "#dbe6f4", "#7690b2", { orange: "#86a0c2", dark: "#46597a", glove: "#46597a", padD: "#46597a", tail: "#9db4d0", muzzle: "#eef3fa" }),
  [MAYOR_ANIMAL]: MAYOR_COLORS,
};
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
  /** The preset's keys taken as a loop and sampled this many times (pose.ts). */
  smooth?: number;
  /** The mayor's lantern held up in the right hand (isoMayor.ts). */
  lantern?: boolean;
  /** The legs opened this much more: a longer stride. */
  open?: number;
}

/** The rigger has no sitting preset. */
const SIT = "dy:0 hpL:-92,0,-10 knL:40 hpR:-92,0,10 knR:40 shL:-38,0,-6 elL:-30 shR:-38,0,6 elR:-30 chest:-3 head:3";

// gesture -> preset, all of it here
export const PLAYER_GESTURES: Record<string, Gesture> = {
  stand: { preset: "Idle", frames: 1 },
  walk: { preset: "Run", bounce: true, frames: 6, smooth: 6, open: 1.25 },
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
  cook: { preset: "Poke", tool: "ladle" },
  smith: { preset: "Attack vertical", tool: "hammer" },
  scholar: { preset: "Think", tool: "scroll" },
  fisher: { preset: "Fish", tool: "rod" },
  none: { preset: "Pickup" },
};
export const tradeGestures = (trade: Trade): Record<string, Gesture> => ({
  stand: { preset: "Idle", frames: 1 },
  walk: { preset: "Walk", frames: 6, smooth: 6, open: 1.2 },
  carry: { preset: "Walk", frames: 6, smooth: 6, open: 1.2, crate: true, held: true },
  work: WORK[trade],
  sit: { preset: "Sit", frames: 1 },
});
/** The mayor's: the lantern in all of them; he carries a roll of plans, and works with a hammer in the other hand, or the axe and the pick of the player. */
export const MAYOR_GESTURES: Record<string, Gesture> = Object.fromEntries(Object.entries({
  stand: { preset: "Idle", frames: 1 },
  walk: { preset: "Walk", frames: 6, smooth: 6, open: 1.2 },
  carry: { preset: "Walk", frames: 6, smooth: 6, open: 1.2, tool: "scroll" },
  work: { preset: "Dig", tool: "hammer" },
  sit: { preset: "Sit", frames: 1 },
  gather: { preset: "Pickup" },
  chop: { preset: "Attack horizontal", tool: "axe" },
  mine: { preset: "Attack horizontal", tool: "pick" },
} satisfies Record<string, Gesture>).map(([name, g]) => [name, { ...g, lantern: true }]));

interface Figure {
  joints: Record<string, THREE.Group>;
  names: string[];
  world: THREE.Group;
  stick: THREE.Group;
  presets: (name: string, smooth?: number) => Pose[];
}

const figures = new Map<string, Figure>();

function figure(species: string): Figure {
  let found = figures.get(species);
  if (found) return found;
  const rig = buildCharacter(new THREE.Scene());
  const palette: Record<string, string> = {
    ...Object.fromEntries(Object.entries(ROLE_COLORS).map(([role, c]) => [role, `#${c.toString(16).padStart(6, "0")}`])),
    ...SPECIES[species].palette,
    ...CAST_COLORS[species],
  };
  const voxel = createSpecies(rig, () => palette);
  voxel.apply(species);
  for (const m of rig.parts) {
    const c = palette[m.userData.role];
    if (c) (m.material as THREE.MeshLambertMaterial).color.set(c);
  }
  // the animals' grey pack is a block on their back
  rig.joints.pack.visible = false;
  if (species === MAYOR_ANIMAL) dressMayor(rig.joints, rig.parts);
  const head = rig.joints.head, hips = rig.joints.hips;
  rig.parts.forEach((m, i) => {
    // a hair bigger each, so that faces in the same plane do not fight
    m.scale.multiplyScalar(1 + (m.userData.species ? 0.02 : 0) + i * 0.0002);
    // the badger's white stripe, wider
    if (species === "Badger" && m.parent === head && m.userData.role === "muzzle" && (m.geometry as THREE.BoxGeometry).parameters.width === 1.2) m.scale.x *= 1.8;
    if (m.parent === hips && ["prop", "metal"].includes(m.userData.role)) m.userData.beltTool = true;
  });
  const all = buildPresets(rig.joints, rig.jointNames);
  const made = new Map<string, Pose[]>();
  const presets = (name: string, smooth?: number) => {
    const key = `${name}${smooth ?? ""}`;
    let frames = made.get(key);
    if (!frames) {
      const keys = name === "Sit" ? FR(rig.joints, rig.jointNames, SIT) : all[name]();
      // the tail's sway is one turn of the frames shown
      made.set(key, frames = voxel.decorate(smooth ? resample(keys, smooth) : keys));
    }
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
    if (!isBox(m)) return;
    const size = (m.geometry as THREE.BoxGeometry).parameters;
    const color = (m.material as THREE.MeshLambertMaterial).color.getHex();
    // ears, antlers, tail and tools: not the body's height, nor what it stands on
    const extra = /^(ear|tail|stick)/.test(m.parent?.name ?? "") || m.userData.role === "bone" || !!m.userData.extra;
    for (const q of box([0, 0, 0], [size.width, size.height, size.depth], color)) {
      out.push({ ...q, extra, pts: q.pts.map((p) => v.set(p[0], p[1], p[2]).applyMatrix4(m.matrixWorld).toArray()) } as Poly);
    }
  });
  return out;
}

/** A box that is drawn (not a joint's mark). */
const isBox = (o: THREE.Object3D): o is THREE.Mesh => !!(o as THREE.Mesh).isMesh && !o.userData.j && (o as THREE.Mesh).geometry.type === "BoxGeometry";

/** The boxes seen that hang on these joints. */
function on(f: Figure, ...names: string[]): THREE.Mesh[] {
  return names.flatMap((n) => (n === "stick" ? f.stick : f.joints[n]).children.filter((c): c is THREE.Mesh => isBox(c) && c.visible));
}

/** How much of the boxes `a` is inside the boxes `b` (units cubed, by samples). The matrices must be up to date. */
export function overlap(a: THREE.Mesh[], b: THREE.Mesh[]): number {
  const v = new THREE.Vector3(), inverse = b.map((m) => new THREE.Matrix4().copy(m.matrixWorld).invert());
  const half = b.map((m) => (m.geometry as THREE.BoxGeometry).parameters);
  let sum = 0;
  const N = 4;
  for (const m of a) {
    const s = (m.geometry as THREE.BoxGeometry).parameters, cell = s.width * s.height * s.depth / N ** 3;
    for (let i = 0; i < N ** 3; i++) {
      const at = (k: number, size: number) => ((k + 0.5) / N - 0.5) * size;
      v.set(at(i % N, s.width), at(Math.floor(i / N) % N, s.height), at(Math.floor(i / N / N), s.depth)).applyMatrix4(m.matrixWorld);
      const inside = b.some((_, j) => {
        const p = v.clone().applyMatrix4(inverse[j]);
        return Math.abs(p.x) < half[j].width / 2 - 0.1 && Math.abs(p.y) < half[j].height / 2 - 0.1 && Math.abs(p.z) < half[j].depth / 2 - 0.1;
      });
      if (inside) sum += cell;
    }
  }
  return sum;
}

const BODY = ["hips", "waist", "chest", "head", "hpL", "hpR", "knL", "knR"];
/** The forearm and the hand of a side. */
const armOf = (f: Figure, L: string) => on(f, `el${L}`, `wr${L}`);

/** An arm that goes through the body, the head or a leg is moved out, or forward, as little as will do. */
function clearArms(f: Figure): void {
  const body = on(f, ...BODY);
  for (const [L, s] of [["L", -1], ["R", 1]] as const) {
    const sh = f.joints[`sh${L}`], from = sh.quaternion.clone(), turned = new THREE.Quaternion(), e = new THREE.Euler();
    let best = Infinity;
    const chosen = from.clone();
    for (const out of [0, 0.1, 0.2, 0.3, 0.42]) {
      for (const forward of [0, -0.15, -0.3]) {
        sh.quaternion.copy(from).premultiply(turned.setFromEuler(e.set(forward, 0, s * out)));
        f.world.updateMatrixWorld(true);
        const score = overlap(armOf(f, L), body) + out * 1.5 - forward * 1.5;
        if (score < best) best = score, chosen.copy(sh.quaternion);
      }
    }
    sh.quaternion.copy(chosen);
  }
  f.world.updateMatrixWorld(true);
}

const low = (meshes: THREE.Mesh[]) => {
  const b = new THREE.Box3();
  for (const m of meshes) b.expandByObject(m);
  return b.min.y;
};

/** Turns `joint` (its x) as little as will do for `what` to stay above `floor`, and out of the body. */
function lift(f: Figure, joint: THREE.Object3D, what: () => THREE.Mesh[], floor: number, body: THREE.Mesh[]): void {
  const from = joint.rotation.x;
  let best = Infinity, chosen = from;
  for (let i = 0; i <= 24; i++) {
    const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.13;
    joint.rotation.x = from + turn;
    f.world.updateMatrixWorld(true);
    const under = Math.max(0, floor - low(what()));
    const score = under * 40 + (body.length ? overlap(what(), body) : 0) + Math.abs(turn) * 0.6;
    if (score < best) best = score, chosen = joint.rotation.x;
  }
  joint.rotation.x = chosen;
  f.world.updateMatrixWorld(true);
}

/** Deep bends hide the face and the tool: the trunk and the head go only so far forward. */
function upright(f: Figure): void {
  for (const [n, most] of [["waist", 0.16], ["chest", 0.22], ["head", 0.05]] as const) {
    const r = f.joints[n].rotation;
    if (r.x > most) r.x = most + (r.x - most) * 0.15;
  }
}

const hand = (f: Figure, side: "L" | "R") => new THREE.Vector3(0, -0.85, 0).applyMatrix4(f.joints[`wr${side}`].matrixWorld);

/** What is in the arms or the other hand, placed from where the hands are. */
function props(f: Figure, g: Gesture): Poly[] {
  if (g.crate) {
    const c = hand(f, "L").add(hand(f, "R")).multiplyScalar(0.5);
    // clear of the chest
    c.z = Math.max(c.z, f.joints.chest.getWorldPosition(new THREE.Vector3()).z + 3.3);
    return [
      ...box([c.x, c.y + 0.6, c.z + 0.7], [5.2, 3.4, 3.6], 0xc88a45),
      ...box([c.x, c.y + 2.5, c.z + 0.7], [5.6, 0.6, 4], 0x8a5a2c),
      ...box([c.x, c.y + 0.6, c.z + 0.7], [1.2, 3.6, 3.8], 0x8a5a2c),
    ];
  }
  if (g.tool === "scroll") {
    // the mayor's right hand has the lantern: his plans are in the left
    const c = hand(f, g.lantern ? "R" : "L");
    return [...box([c.x + 0.6, c.y + 0.6, c.z + 0.8], [4, 2.8, 0.6], 0xf4ead0), ...box([c.x + 0.6, c.y + 2.2, c.z + 0.8], [4.6, 0.7, 0.9], 0x9a3f2e)];
  }
  return [];
}

/** All that is in the hands. */
const carried = (f: Figure, g: Gesture): Poly[] => [...props(f, g), ...(g.lantern ? lantern(hand(f, "L")) : [])];

/** Arms forward, holding. */
function hold(f: Figure): void {
  for (const [L, s] of [["L", -1], ["R", 1]] as const) {
    f.joints[`sh${L}`].rotation.set(-0.85, 0, s * 0.06);
    f.joints[`el${L}`].rotation.set(-0.75, 0, 0);
    f.joints[`wr${L}`].rotation.set(0, 0, 0);
  }
}

/** One posed frame, in the figure's units. `raw`: the preset as it is, nothing moved (to compare). */
function posed(species: string, g: Gesture, k: number, raw = false): Poly[] {
  const f = figure(species);
  loadRaw(f.joints, f.names, f.presets(g.preset, g.smooth)[k]);
  if (g.open) for (const n of ["hpL", "hpR"]) f.joints[n].rotation.x *= g.open;
  f.stick.visible = !!g.tool && g.tool !== "scroll";
  // the belt's hammer is put away when a tool is in hand
  for (const m of f.joints.hips.children) if (m.userData.beltTool) m.visible = !g.tool;
  const head = g.tool ? toolHead(f.stick, g.tool) : [];
  if (g.held) hold(f);
  if (!raw) upright(f);
  if (g.lantern) raiseLantern(f.joints, g.preset === "Sit");
  f.world.updateMatrixWorld(true);
  if (!raw && !g.held && !g.crate) clearArms(f);
  if (!raw) {
    const floor = low(on(f, ...BODY, "anL", "anR", "toeL", "toeR"));
    if (f.stick.visible) lift(f, f.stick, () => on(f, "stick"), floor, on(f, "head", "chest", "waist", "hips"));
    const tail = on(f, "tail1", "tail2", "tail3");
    if (tail.length && low(tail) < floor) lift(f, f.joints.tail1, () => on(f, "tail1", "tail2", "tail3"), floor, on(f, "hips", "waist", "chest", "hpL", "hpR"));
  }
  const out = faces(f.world);
  out.push(...carried(f, g));
  for (const m of head) f.stick.remove(m), m.geometry.dispose();
  f.stick.rotation.set(0, 0, 0);
  return out;
}

/** The worst places where a figure goes through itself: what, in what, how much (units cubed). */
export function clashes(species: string, g: Gesture, k: number, raw = false): [string, number][] {
  posed(species, g, k, raw);
  const f = figure(species), found: [string, number][] = [];
  // the pose is still on the joints; the stick is shown again as it was posed
  f.stick.visible = !!g.tool && g.tool !== "scroll";
  f.world.updateMatrixWorld(true);
  const pairs: [string, string[], string[]][] = [
    ["armL-body", ["elL", "wrL"], BODY], ["armR-body", ["elR", "wrR"], BODY], ["muzzle-trunk", ["head"], ["chest", "waist"]],
    ["tail-body", ["tail2", "tail3"], ["hips", "waist", "chest", "hpL", "hpR"]], ["tool-body", ["stick"], ["head", "chest", "waist", "hips"]],
  ];
  for (const [name, a, b] of pairs) found.push([name, overlap(on(f, ...a), on(f, ...b))]);
  return found;
}

const extraOf = (q: Poly) => (q as Poly & { extra?: boolean }).extra;
const lowest = (polys: Poly[]) => polys.filter((q) => !extraOf(q)).reduce((n, q) => Math.min(n, ...q.pts.map((p) => p[1])), Infinity);
const highest = (polys: Poly[]) => polys.reduce((n, q) => Math.max(n, ...q.pts.map((p) => p[1])), -Infinity);

let unit = 0;
/** Sheet px for one unit of the rigger: the astronaut standing is P + CAST_TALLER high (the animals have its body). */
export function unitPx(): number {
  if (!unit) {
    const stood = posed(PLAYER, { preset: "Idle" }, 0);
    unit = (P + CAST_TALLER) / (highest(stood) - lowest(stood));
  }
  return unit;
}

/** One frame as the sheets take it. `body`: without ears, antlers, tail and tool (to measure). */
export function castFaces(species: string, g: Gesture, k: number, body = false): Poly[] {
  const K = unitPx();
  const frame = posed(species, g, k), all = frame.filter((q) => !body || !extraOf(q));
  // a bouncing gesture is set down once for all its frames
  const floor = g.bounce ? Math.min(...Array.from({ length: g.frames ?? 4 }, (_, i) => lowest(posed(species, g, i)))) : lowest(frame);
  return all.map((q) => ({ color: q.color, flat: q.flat, pts: q.pts.map((p): [number, number, number] => [p[2] * K, p[0] * K, (p[1] - floor) * K]) }));
}

/** Tiles covered in one turn of a gait: twice the widest step between the ankles (the planted foot does not slide). */
export function strideOf(species: string, g: Gesture): number {
  const f = figure(species), K = unitPx();
  let wide = 0;
  for (const pose of f.presets(g.preset, g.smooth)) {
    loadRaw(f.joints, f.names, pose);
    if (g.open) for (const n of ["hpL", "hpR"]) f.joints[n].rotation.x *= g.open;
    f.world.updateMatrixWorld(true);
    const z = (n: string) => new THREE.Vector3().setFromMatrixPosition(f.joints[n].matrixWorld).z;
    wide = Math.max(wide, Math.abs(z("anL") - z("anR")));
  }
  return 2 * wide * K / PX_TILE;
}

const anims = (who: string, species: string, gestures: Record<string, Gesture>): Anim[] =>
  Object.entries(gestures).map(([name, g]) => ({
    label: `vox_${who}_${name}`, frames: g.frames ?? 4, draw: (k) => castFaces(species, g, k),
    // the player's white rim is the page's: under it a faint dark hair
    rim: who === "astronaut" ? PLAYER_EDGE : VILLAGER_RIM,
  }));

/** The sheets of the cast: group `life_vox_<who>`. The mayor is no trade: no citizen is one. */
export const CAST = ["astronaut", ...TRADES, "mayor"] as const;

export function castAnims(who: string): Anim[] {
  if (who === "astronaut") return anims(who, PLAYER, PLAYER_GESTURES);
  if (who === "mayor") return anims(who, MAYOR_ANIMAL, MAYOR_GESTURES);
  return anims(who, TRADE_ANIMAL[who as Trade], tradeGestures(who as Trade));
}
