/// <reference lib="dom" />
/**
 * Characters of the Voxel Rigger (apps/asset-voxel-rigger) walking on the land
 * of the 3D world. Each one is driven by the iso game's `CityEntity`
 * (iso-game/world/entity): it waits, picks a random goal up to 20 tiles away,
 * finds a path (PathFactory) and walks it tile by tile. On the way it plays
 * the rigger's Walk; when it stands, a calm Idle (and, rarely, a small gesture).
 * One character is one tile high (times `size`).
 *
 * Scale of the refonte: 1 tile = 3 m, a character 0.6 tile (1.8 m), walking at
 * 1.6 tiles / s. The step cadence follows the real speed (see `STRIDE`)
 * so the feet do not slide.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { createWalker } from "@iso-game/world/entity/walker.ts";
import type { Walker } from "@iso-game/core/walker.ts";
import type { ActorPlace } from "./actorSave.ts";
import { blend } from "../../libs/3d/character/pose.ts";
import { buildPresets } from "../../libs/3d/character/presets.ts";
import { buildCharacter, type CharacterRig } from "../../libs/3d/character/buildCharacter.ts";
import { person } from "../../libs/3d/character/people/character.ts";
import type { Look } from "../../libs/3d/character/people/outfit.ts";
import { clothMaterial } from "../../libs/3d/look/cloth.ts";
import { applyStyles } from "../../libs/3d/character/partStyle.ts";
import { CITY_FOLK, createSpecies, PLAYER_SPECIES, SPECIES } from "../../libs/3d/character/species.ts";
import { PLAYBACK, PRESET_GROUPS, ROLE_COLORS, STICK_PRESETS } from "../../libs/3d/character/constants.ts";
import type { AppearanceConfig, Pose } from "../../libs/3d/character/types.ts";

/** Seconds of calm Idle before the next check for a gesture. */
const MIN_PLAY = 6, MAX_PLAY = 14;
/** At rest: Idle; now and then (1 time in GESTURE_ODDS) a short gesture of this list, for GESTURE_TIME seconds. */
const REST = "Idle";
const GESTURES = ["Shrug", "Yawn", "Think"];
const GESTURE_ODDS = 0.25, GESTURE_TIME = 2.6;
/** Walking speed of the inhabitants, tiles per second (as the player's default). */
const WALK_SPEED = 1.6;
/** Share of the inhabitants drawn among the other species (animals, the rigger's humans). */
const OTHER_SHARE = 0.1;
/** The iso game ticks its entities once per drawn frame, at about 60 per second. */
const TICK = 1 / 60;

/** Farther than this (in character heights) an inhabitant is a few pixels: not drawn; and with no shadow. */
const SEEN_FAR = 130, SHADOW_FAR = 45;
/** The layers of fur are drawn up to here. */
const FUR_FAR = 9;

/** The terrain as the characters see it. Tile i is at column i % size, row floor(i / size). */
export interface Ground {
  size: number;
  /** Top of each tile column (3D height). */
  top: ArrayLike<number>;
  /** The ground as drawn at a world point (slopes), when the world knows it. */
  at?: (x: number, z: number) => number | undefined;
  /** Level of each tile, for the path finder (it climbs 2 levels at most). */
  lvl: ArrayLike<number>;
  /** 1 = can be walked on (no sea, no river). */
  dry: ArrayLike<number>;
  /** Tiles where a character may appear. */
  spawn: number[];
}

/** A tile the iso entity and its PathFactory can use. */
interface WalkTile {
  x: number;
  y: number;
  lvl: number;
  isBlock: boolean;
  isFrise: boolean;
  building: null;
  rFlore: number;
  isLoaded: boolean;
  nearTiles: WalkTile[];
  nearSquareTiles: WalkTile[];
  addEntity(): void;
  removeEntity(): void;
}

const noop = () => {};
const tile = (x: number, y: number, lvl: number, isBlock: boolean): WalkTile => ({
  x, y, lvl, isBlock, isFrise: false, building: null, rFlore: 0, isLoaded: true,
  nearTiles: [], nearSquareTiles: [], addEntity: noop, removeEntity: noop,
});

/** The terrain as a map of tiles (what CityEntity calls `fm`). */
class WalkMap {
  readonly tiles: WalkTile[] = [];
  constructor(readonly ground: Ground) {
    const { size, lvl, dry } = ground;
    for (let i = 0; i < size * size; i++) {
      this.tiles.push(tile(i % size, Math.floor(i / size), Math.round(lvl[i]), !dry[i]));
    }
    for (const t of this.tiles) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const x = t.x + dx, y = t.y + dy;
          if (x < 0 || y < 0 || x >= size || y >= size) continue;
          const n = this.tiles[y * size + x];
          t.nearSquareTiles.push(n);
          if (!dx || !dy) t.nearTiles.push(n);
        }
      }
    }
  }
  /** Outside the map: a blocked tile, so goals there are given up. */
  getTile(x: number, y: number): WalkTile {
    const s = this.ground.size;
    return x >= 0 && y >= 0 && x < s && y < s ? this.tiles[y * s + x] : tile(x, y, 0, true);
  }
}

interface Actor extends Character {
  entity: Walker;
  /** World tile it was last on, or was saved on: it goes back there on a new terrain. */
  home?: ActorPlace;
  anim: string;
  /** When the next standing animation is drawn (s). */
  until: number;
  /** Shifts the cycle, so the characters don't move in step. */
  phase: number;
  /** Last place, to know if it walks and where to look. */
  last: THREE.Vector3;
  still: number;
  /** Near enough to cast a shadow. */
  near?: boolean;
  furry?: boolean;
  /** Animation clock (cycles), advanced by the real speed while it walks. */
  clock: number;
  /** Walking speed measured on its moves (tiles / s), smoothed. */
  speed: number;
}

/** The rigger's default role colours, as hex strings. */
const DEFAULT_PALETTE = Object.fromEntries(
  Object.entries(ROLE_COLORS).map(([role, c]) => [role, "#" + c.toString(16).padStart(6, "0")]),
);
export const ANIMATIONS = PRESET_GROUPS.flatMap(([, names]) => names);
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

function play(a: Actor, name: string, now: number): void {
  a.anim = name;
  a.until = now + (GESTURES.includes(name) ? GESTURE_TIME : MIN_PLAY + Math.random() * (MAX_PLAY - MIN_PLAY));
}

/**
 * Distance (in character heights) walked in one cycle of Walk or Run: two long
 * steps. The cadence follows the speed with it, so the feet hardly slide.
 */
const STRIDE = { Walk: 1.25, Run: 2.3 };

/**
 * One mesh per joint instead of one per box (about 50 draws per character
 * become 20): the boxes of a joint never move against each other, their colours
 * go in the vertices.
 */
function mergeParts(root: THREE.Object3D): void {
  const material = clothMaterial();
  const groups: THREE.Object3D[] = [];
  root.traverse((o) => !(o instanceof THREE.Mesh) && groups.push(o));
  for (const g of groups) {
    const parts = g.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh) && !o.userData.j && !o.userData.keep && !(o.material as THREE.Material).transparent);
    if (!parts.length) continue;
    const pos: number[] = [], nor: number[] = [], col: number[] = [];
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const p of parts) {
      g.remove(p);
      if (p.visible) {
        p.updateMatrix();
        nm.getNormalMatrix(p.matrix);
        const flat = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry;
        const a = flat.getAttribute("position"), b = flat.getAttribute("normal"), c = (p.material as THREE.MeshLambertMaterial).color;
        for (let i = 0; i < a.count; i++) {
          v.fromBufferAttribute(a as THREE.BufferAttribute, i).applyMatrix4(p.matrix);
          pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(b as THREE.BufferAttribute, i).applyMatrix3(nm).normalize();
          nor.push(v.x, v.y, v.z);
          col.push(c.r, c.g, c.b);
        }
      }
      p.geometry.dispose();
      (p.material as THREE.Material).dispose();
    }
    if (!pos.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.add(new THREE.Mesh(geo, material));
  }
}

/** Height and lowest point of the visible meshes, at rest. */
function measure(root: THREE.Object3D): { height: number; bottom: number } {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3(), part = new THREE.Box3();
  const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !shown(o)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(part.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld));
  });
  return box.isEmpty() ? { height: 1, bottom: 0 } : { height: box.max.y - box.min.y, bottom: box.min.y };
}

/** Shortest turn from angle a to b. */
const turn = (a: number, b: number) => ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

export class Actors {
  readonly group = new THREE.Group();
  private list: Actor[] = [];
  private map: WalkMap | null = null;
  private scale = 1;
  /** Places read from a save, given to the characters as they are put. */
  private saved: ActorPlace[] = [];
  private lastTime = 0;
  private acc = 0;

  /** New terrain: every character goes to a new place. */
  place(ground: Ground): void {
    this.map = new WalkMap(ground);
    for (const a of this.list) this.put(a);
  }

  /** Size of a character, in tiles. */
  set size(scale: number) {
    this.scale = scale;
    for (const a of this.list) a.root.scale.setScalar(a.fit * scale);
  }

  set count(n: number) {
    while (this.list.length > n) {
      const a = this.list.pop()!;
      this.group.remove(a.root);
      this.dispose(a);
    }
    while (this.list.length < n) {
      const a = this.create();
      this.put(a);
      this.list.push(a);
      this.group.add(a.root);
    }
  }

  /** Where every character stands (world tiles), to save them. */
  places(): ActorPlace[] {
    return this.list.map((a) => a.home ?? { x: a.root.position.x, z: a.root.position.z });
  }

  /** Puts the characters back on the places of a save (now, or as soon as the ground is there). */
  restore(places: ActorPlace[]): void {
    this.saved = [...places];
    this.list.forEach((a, i) => a.home = places[i]);
    for (const a of this.list) this.put(a);
  }

  /** Draws new characters, places and animations. */
  shuffle(): void {
    const n = this.list.length;
    this.count = 0;
    this.count = n;
  }

  /** Call once per frame, `now` in seconds. `eye`: the camera; an inhabitant too far to be seen is not drawn. */
  update(now: number, eye?: THREE.Vector3): void {
    const dt = Math.min(0.1, this.lastTime ? now - this.lastTime : 0);
    this.lastTime = now;
    this.acc += dt;
    for (; this.acc >= TICK; this.acc -= TICK) {
      for (const a of this.list) {
        if (!a.root.visible) continue;
        const e = a.entity;
        // after a walk, a rest of 2 to 10 s before the next one (the entity's own wait)
        if (!e.currentGoal && !e.nextGoalList.length) {
          e.nextGoalList.push({ id: "randomMove", waitCount: Math.floor(120 + Math.random() * 480) });
        }
        e.doTick();
      }
    }
    const ground = this.map?.ground;
    for (const a of this.list) {
      if (!ground || !a.root.visible) continue;
      this.follow(a, ground, dt, now);
      if (eye) {
        const d = eye.distanceTo(a.root.position) / this.scale;
        a.body.visible = d < SEEN_FAR;
        const near = d < SHADOW_FAR;
        if (a.near !== near) {
          a.near = near;
          a.root.traverse((o) => (o.castShadow = near && !o.userData.fur));
        }
        const furry = d < FUR_FAR;
        if (a.furry !== furry) {
          a.furry = furry;
          a.root.traverse((o) => o.userData.fur && (o.visible = furry));
        }
        if (d >= SEEN_FAR) continue;
      }
      // walking: the cadence follows the real speed (4 frames = 2 steps = one stride)
      const rate = a.anim === "Walk" ? Math.min(7.5, a.speed / (a.stride.Walk * this.scale)) : PLAYBACK.DEFAULT_FPS / 4;
      a.clock += dt * rate;
      a.animate(a.anim, a.clock + a.phase);
    }
  }

  /** Puts the character where its entity is, turned the way it walks. */
  private follow(a: Actor, g: Ground, dt: number, now: number): void {
    const e = a.entity, half = g.size / 2;
    const x = e.tile.x + e.offset.x - half, z = e.tile.y + e.offset.y - half;
    const y = (g.at?.(x, z) ?? g.top[e.tile.y * g.size + e.tile.x]) - a.feet * this.scale;
    const p = a.root.position;
    const dx = x - a.last.x, dz = z - a.last.z;
    const walking = dx * dx + dz * dz > 1e-9;
    if (dt > 0) a.speed += (Math.hypot(dx, dz) / dt - a.speed) * Math.min(1, dt * 8);
    p.x = x;
    p.z = z;
    p.y += (y - p.y) * Math.min(1, dt * 12);
    a.last.set(x, y, z);
    a.home = { x, z };
    if (walking) {
      a.still = 0;
      a.root.rotation.y += turn(a.root.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 10);
      if (a.anim !== "Walk") play(a, "Walk", now);
    } else {
      a.still += dt;
      // a short stop between two steps is not a stop
      if (a.still > 0.25 && (a.anim === "Walk" || now > a.until)) {
        // calm Idle; from time to time a small gesture, then back to Idle
        const gesture = a.anim === REST && Math.random() < GESTURE_ODDS;
        play(a, gesture ? pick(GESTURES) : REST, now);
      }
    }
  }

  private create(): Actor {
    const c = makeCharacter();
    c.root.scale.setScalar(c.fit * this.scale);
    c.root.rotation.y = Math.random() * Math.PI * 2;
    const actor: Actor = {
      ...c,
      stride: c.stride,
      entity: createWalker(this.map ?? new WalkMap(EMPTY)),
      home: this.saved[this.list.length],
      anim: "",
      until: 0,
      phase: Math.random(),
      last: new THREE.Vector3(),
      still: 0,
      clock: 0,
      speed: WALK_SPEED,
    };
    actor.entity.speed = WALK_SPEED * TICK;
    // each one waits a different time before its first walk
    actor.entity.tickWaitingCount = Math.floor(Math.random() * 240);
    play(actor, REST, performance.now() / 1000);
    return actor;
  }

  /** On a random dry tile, with its goals forgotten. */
  private put(a: Actor): void {
    const map = this.map;
    let i = map && map.ground.spawn.length ? pick(map.ground.spawn) : -1;
    // back where it was, when that tile is on this terrain and dry
    if (map && a.home) {
      const s = map.ground.size, x = Math.round(a.home.x + s / 2), y = Math.round(a.home.z + s / 2);
      if (x >= 0 && y >= 0 && x < s && y < s && map.ground.dry[y * s + x]) i = y * s + x;
    }
    a.root.visible = i >= 0;
    if (!map || i < 0) return;
    const e = a.entity;
    e.setMap(map);
    e.teleport(map.tiles[i]);
    e.offset = { x: 0, y: 0 };
    e.clearGoal();
    e.nextGoalList = [{ id: "randomMove", waitCount: Math.floor(Math.random() * 240) }];
    const g = map.ground;
    a.root.position.set(e.tile.x - g.size / 2, g.top[i] - a.feet * this.scale, e.tile.y - g.size / 2);
    a.last.copy(a.root.position);
  }

  private dispose(a: Actor): void {
    a.entity.kill();
    disposeCharacter(a.root);
  }
}

/** A character (a person, or a creature of the Voxel Rigger), its feet at 0 once scaled by `fit` (one unit high). */
export interface Character {
  root: THREE.Group;
  /** What is drawn of it: hidden when too far to be seen. */
  body: THREE.Object3D;
  /** Poses the animation `name` of the rigger at `cycle` (1 = once through). */
  animate: (name: string, cycle: number) => void;
  /** Scale that makes the character one unit high, and its lowest point at that scale. */
  fit: number;
  feet: number;
  /** Distance walked in one cycle of Walk / Run, in character heights (for the cadence). */
  stride: { Walk: number; Run: number };
  /** What moves by itself (the player's cape): call it each frame after the animation. */
  tick: (dt: number) => void;
  /** A person with a helmet takes it off, or puts it back on. */
  bare?: (off: boolean) => void;
}

/**
 * The rigger's species, the choices of `makeCharacter`: the player's first,
 * then the town's inhabitants, then the others.
 */
export const SPECIES_NAMES = [
  PLAYER_SPECIES,
  ...CITY_FOLK,
  ...Object.keys(SPECIES).filter((n) => n !== PLAYER_SPECIES && !CITY_FOLK.includes(n)),
];
const OTHERS = SPECIES_NAMES.filter((n) => n !== PLAYER_SPECIES && !CITY_FOLK.includes(n));

/** An inhabitant: mostly one of the 4 of the town, sometimes another species. */
export const randomResident = (): string => Math.random() < OTHER_SHARE ? pick(OTHERS) : pick(CITY_FOLK);

/** Height of the soles of a sculpted or hand-built character (`base`: its joints' rest places), in its present pose. */
function soles(rig: CharacterRig, base: Record<string, number[]>): number {
  let root: THREE.Object3D = rig.joints.hips;
  while (root.parent) root = root.parent;
  root.updateMatrixWorld(true);
  // the ankle at rest is as high as the bones between it and the ground
  const rest = ["hips", "hpL", "knL", "anL"].reduce((y, n) => y + base[n][1], 0);
  const at = new THREE.Vector3();
  return Math.min(...["anL", "anR"].map((n) => rig.joints[n].getWorldPosition(at).y)) - rest;
}

/** true = the player keeps the old voxel astronaut (until the author says yes to the new one). */
const OLD_PLAYER = false;
/** The woman survivor, chosen at the start of a game (no voxel species of her own). */
export const PLAYER_WOMAN = "Astronaute F";
const isPlayer = (name: string) => name === PLAYER_SPECIES || name === PLAYER_WOMAN;

/** The species we draw as realistic people (libs/3d/character/people); the creatures stay the rigger's. */
const isPerson = (name: string) =>
  isPlayer(name) ? !OLD_PLAYER || name === PLAYER_WOMAN : CITY_FOLK.includes(name) || SPECIES[name].kind === "human";
const WOMEN = ["Cueilleuse", "Tanneuse", "Maid"];
/** What the person of species `name` looks like (all made from the validated lumberjack for now). */
const lookOf = (name: string): Look =>
  // the player is the survivor of the capsule
  ({ sex: WOMEN.includes(name) || name === PLAYER_WOMAN ? "female" : "male", trade: isPlayer(name) ? "survivor" : "none", age: 1, v: 0 });

/** A character of species `name` (an inhabitant of the town if none). */
export function makeCharacter(name = randomResident()): Character {
  if (isPerson(name)) {
    const p = person(lookOf(name));
    return Object.defineProperties({ root: p.root, body: p.root, animate: p.animate, bare: p.bare, fit: p.fit, feet: p.feet, tick: () => {} } as unknown as Character, {
      stride: { get: () => p.stride, enumerable: true },
    });
  }
  const root = new THREE.Group();
  // buildCharacter only needs something to add the character to
  const rig = buildCharacter(root as unknown as THREE.Scene);
  for (const mark of rig.marks) mark.visible = false;
  rig.stick.visible = false;
  const palette = { ...DEFAULT_PALETTE, ...SPECIES[name].palette };
  const species = createSpecies(rig, () => palette);
  species.apply(name);
  applyStyles(
    { palette, parts: {}, styles: {}, round: SPECIES[name].round ?? 0 } as unknown as AppearanceConfig,
    rig.parts,
  );
  const presets = buildPresets(rig.joints, rig.jointNames);
  const def = SPECIES[name];
  // a sculpted or hand-built body stands on the soles of its resting pose
  const shaped = def.sculpt ? { height: def.sculpt.meta.height, base: def.sculpt.meta.base } : def.body === "built" ? { height: def.height!, base: def.skeleton! } : null;
  if (shaped) {
    // it stands on the soles of its resting pose (long legs bend more than the rigger's short ones)
    const rest = species.decorate(presets[REST]());
    blend(rig.joints, rig.jointNames, rest[0], rest[0], 0);
  }
  const { height, bottom } = shaped ? { height: shaped.height, bottom: soles(rig, shaped.base) } : measure(root);
  mergeParts(root);
  const frames = new Map<string, Pose[]>();
  const c: Character = {
    root,
    body: rig.world,
    animate(anim, cycle) {
      let f = frames.get(anim);
      if (!f) frames.set(anim, f = species.decorate(presets[anim]()));
      rig.stick.visible = STICK_PRESETS.has(anim);
      const t = cycle * 4, i = Math.floor(t) % 4;
      blend(rig.joints, rig.jointNames, f[i], f[(i + 1) % 4], t % 1);
    },
    fit: 1 / height,
    feet: bottom / height,
    stride: STRIDE,
    tick: species.tick,
  };
  return c;
}

export function disposeCharacter(root: THREE.Object3D): void {
  // a person shares its geometry and materials with everyone
  if (root.userData.dispose) return root.userData.dispose();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose();
  });
}

/** A 1-tile map, until the first terrain comes. */
const EMPTY: Ground = { size: 1, top: [0], lvl: [0], dry: [0], spawn: [] };
