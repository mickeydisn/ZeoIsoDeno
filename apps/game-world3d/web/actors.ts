/// <reference lib="dom" />
/**
 * Characters of the Voxel Rigger (apps/asset-voxel-rigger) walking on the land
 * of the 3D world. Each one is driven by the iso game's `CityEntity`
 * (iso-game/world/entity): it waits, picks a random goal up to 20 tiles away,
 * finds a path (PathFactory) and walks it tile by tile. On the way it plays
 * the rigger's Walk; when it stands, a random animation. One character is one
 * tile high (times `size`).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { CityEntity } from "@iso-game/world/entity/cityEntity.ts";
import type { World } from "@iso-game/world/world.ts";
import type { MapStore } from "@iso-engine/map/store.ts";
import { blend } from "../../asset-voxel-rigger/web/client/animation/pose.ts";
import { buildPresets } from "../../asset-voxel-rigger/web/client/animation/presets.ts";
import { buildCharacter, type CharacterRig } from "../../asset-voxel-rigger/web/client/character/buildCharacter.ts";
import { applyStyles } from "../../asset-voxel-rigger/web/client/character/partStyle.ts";
import { createSpecies, SPECIES } from "../../asset-voxel-rigger/web/client/character/species.ts";
import { PLAYBACK, PRESET_GROUPS, ROLE_COLORS, STICK_PRESETS } from "../../asset-voxel-rigger/web/client/constants.ts";
import type { AppearanceConfig, Pose, PresetFactory } from "../../asset-voxel-rigger/web/client/types.ts";

/** Seconds an animation is played before another one is drawn. */
const MIN_PLAY = 4, MAX_PLAY = 10;
/** The iso game ticks its entities once per drawn frame, at about 60 per second. */
const TICK = 1 / 60;
/** Walk cycle speed, in animation frames per second. */
const WALK_FPS = 8;

/** The terrain as the characters see it. Tile i is at column i % size, row floor(i / size). */
export interface Ground {
  size: number;
  /** Top of each tile column (3D height). */
  top: ArrayLike<number>;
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
  entity: CityEntity;
  frames: Pose[];
  anim: string;
  /** When the next standing animation is drawn (s). */
  until: number;
  /** Shifts the cycle, so the characters don't move in step. */
  phase: number;
  /** Last place, to know if it walks and where to look. */
  last: THREE.Vector3;
  still: number;
}

/** The rigger's default role colours, as hex strings. */
const DEFAULT_PALETTE = Object.fromEntries(
  Object.entries(ROLE_COLORS).map(([role, c]) => [role, "#" + c.toString(16).padStart(6, "0")]),
);
const ANIMATIONS = PRESET_GROUPS.flatMap(([, names]) => names);
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

function play(a: Actor, name: string, now: number): void {
  a.anim = name;
  a.frames = a.decorate(a.presets[name]());
  a.rig.stick.visible = STICK_PRESETS.has(name);
  a.until = now + MIN_PLAY + Math.random() * (MAX_PLAY - MIN_PLAY);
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
  /** The iso entities' world: only its list of entities is used. */
  private world = { entities: [] } as unknown as World;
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

  /** Draws new characters, places and animations. */
  shuffle(): void {
    const n = this.list.length;
    this.count = 0;
    this.count = n;
  }

  /** Call once per frame, `now` in seconds. */
  update(now: number): void {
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
      const t = now * (a.anim === "Walk" ? WALK_FPS : PLAYBACK.DEFAULT_FPS) + a.phase;
      const i = Math.floor(t) % 4;
      blend(a.rig.joints, a.rig.jointNames, a.frames[i], a.frames[(i + 1) % 4], t % 1);
    }
  }

  /** Puts the character where its entity is, turned the way it walks. */
  private follow(a: Actor, g: Ground, dt: number, now: number): void {
    const e = a.entity, half = g.size / 2;
    const x = e.tile.x + e.offset.x - half, z = e.tile.y + e.offset.y - half;
    const y = g.top[e.tile.y * g.size + e.tile.x] - a.feet * a.root.scale.y;
    const p = a.root.position;
    const dx = x - a.last.x, dz = z - a.last.z;
    const walking = dx * dx + dz * dz > 1e-6;
    p.x = x;
    p.z = z;
    p.y += (y - p.y) * Math.min(1, dt * 12);
    a.last.set(x, y, z);
    if (walking) {
      a.still = 0;
      a.root.rotation.y += turn(a.root.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 10);
      if (a.anim !== "Walk") play(a, "Walk", now);
    } else {
      a.still += dt;
      // a short stop between two steps is not a stop
      if (a.still > 0.25 && (a.anim === "Walk" || now > a.until)) play(a, pick(ANIMATIONS), now);
    }
  }

  private create(): Actor {
    const c = makeCharacter();
    c.root.scale.setScalar(c.fit * this.scale);
    c.root.rotation.y = Math.random() * Math.PI * 2;
    const actor: Actor = {
      ...c,
      entity: new CityEntity(this.world, (this.map ?? new WalkMap(EMPTY)) as unknown as MapStore),
      frames: [],
      anim: "",
      until: 0,
      phase: Math.random() * 4,
      last: new THREE.Vector3(),
      still: 0,
    };
    // each one waits a different time before its first walk
    actor.entity.tickWaitingCount = Math.floor(Math.random() * 240);
    play(actor, pick(ANIMATIONS), performance.now() / 1000);
    return actor;
  }

  /** On a random dry tile, with its goals forgotten. */
  private put(a: Actor): void {
    const map = this.map;
    const i = map && map.ground.spawn.length ? pick(map.ground.spawn) : -1;
    a.root.visible = i >= 0;
    if (!map || i < 0) return;
    const e = a.entity;
    e.fm = map as unknown as MapStore;
    e.teleport(map.tiles[i] as unknown as CityEntity["tile"]);
    e.offset = { x: 0, y: 0 };
    e.clearGoal();
    e.nextGoalList = [{ id: "randomMove", waitCount: Math.floor(Math.random() * 240) }];
    const g = map.ground;
    a.root.position.set(e.tile.x - g.size / 2, g.top[i] - a.feet * a.root.scale.y, e.tile.y - g.size / 2);
    a.last.copy(a.root.position);
  }

  private dispose(a: Actor): void {
    a.entity.kill();
    disposeCharacter(a.root);
  }
}

/** A rigger character, its feet at 0 once scaled by `fit` (one unit high). */
export interface Character {
  root: THREE.Group;
  rig: CharacterRig;
  presets: Record<string, PresetFactory>;
  decorate: (frames: Pose[]) => Pose[];
  /** Scale that makes the character one unit high, and its lowest point at that scale. */
  fit: number;
  feet: number;
}

/** The rigger's species, the choices of `makeCharacter`. */
export const SPECIES_NAMES = Object.keys(SPECIES);

/** A character of the Voxel Rigger, of species `name` (a random one if none). */
export function makeCharacter(name = pick(SPECIES_NAMES)): Character {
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
  const { height, bottom } = measure(root);
  return {
    root,
    rig,
    presets: buildPresets(rig.joints, rig.jointNames),
    decorate: species.decorate,
    fit: 1 / height,
    feet: bottom / height,
  };
}

export function disposeCharacter(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose();
  });
}

/** A 1-tile map, until the first terrain comes. */
const EMPTY: Ground = { size: 1, top: [0], lvl: [0], dry: [0], spawn: [] };
