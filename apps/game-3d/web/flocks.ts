/**
 * The animals of the 3D game: the wild herds of the rules (the player hunts them) and the beasts of the pens. Only the drawing
 * (libs/3d/character/animals/): each beast stays near its tile, and nothing is drawn far from the eye.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Scene3D } from "@iso-game/3d/scene.ts";
import type { PlantRef } from "@iso-game/3d/chunks.ts";
import { depthIn, pushOut } from "@iso-game/3d/solids.ts";
import { herdsNear } from "@iso-engine/game/nourriture.ts";
import { tileKey } from "@iso-engine/game/graph.ts";
import { Beasts, loadKind } from "../../../libs/3d/character/animals/beast.ts";
import { Flock, METRE } from "../../../libs/3d/character/animals/flock.ts";

/** Where the animals' files are served, and their list. */
const BASE = "/game-3d/animals";
/** Tiles: beasts are made within REACH of the view, forgotten past LOST, and none is drawn past SEEN of the eye. */
const REACH = 30, LOST = 55, SEEN = 60;
/** A kind with no drawing yet is shown as a sheep of this size. */
const STAND_IN: Record<string, number> = { deer: 1.15, boar: 0.9, rabbit: 0.75, cow: 1.45, hen: 0.65, horse: 1.45, wolf: 0.85 };

/** What the page knows of the game: its seed, the beasts taken, and the pens (their kind and their beasts). */
export interface BeastGame {
  seed: number;
  harvested: Record<string, number | null>;
  pens: { id: number; x: number; y: number; kind: string; heads: number }[];
}

/** A wild beast as the player aims at it: the tile it lives on, and where it stands now (null: hunted or gone). */
export type Prey = PlantRef & { where: () => THREE.Vector3 };

/** A steady chance for each beast. */
function chance(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Shown {
  flock: Flock;
  kind: string;
  prey: Prey | null;
}

export function flockMesh(scene: Scene3D, game: () => BeastGame | null): THREE.Mesh {
  const world = scene.world;
  // an empty mesh that carries the beasts: it moves them each time it is drawn
  const carrier = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  carrier.frustumCulled = false;
  const flocks = new Map<string, Shown>();
  const ground = (x: number, z: number) => world.groundAt(x, z);
  // the same trunks, rocks and buildings as the player
  const obstacles = {
    depth: (x: number, z: number, r: number) => depthIn(scene.player.solids(x, z), x, z, r),
    out: (x: number, z: number, r: number) => pushOut(scene.player.solids(x, z), x, z, r),
  };
  const view = new THREE.Frustum(), lens = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 0.5);
  let last = 0;
  // one drawing a kind of the files
  const herds = new Map<string, Beasts>();

  fetch(`${BASE}/animals.json`).then((res) => res.json()).then(async (names: string[]) => {
    for (const name of names) {
      const herd = new Beasts(await loadKind(BASE, name), 256);
      herds.set(name, herd);
      carrier.add(herd.group);
    }
  }).catch((e) => console.warn("Game: no animals", e));

  const drawing = (kind: string) => herds.get(kind) ?? herds.get("sheep") ?? [...herds.values()][0];

  const make = (key: string, kind: string, x: number, z: number, count: number, roam: number, seed: number, prey: PlantRef | null): void => {
    const file = drawing(kind).kind.file;
    const still = { ...file, herd: { ...file.herd, roam, fear: 0 } };
    const flock = new Flock(x, z, count, still, ground, chance(seed), prey ? obstacles : undefined);
    if (!flock.list.length) return; // no room there
    const shown: Shown = { flock, kind, prey: null };
    if (prey) {
      shown.prey = { ...prey, where: () => new THREE.Vector3(flock.list[0].x, ground(flock.list[0].x, flock.list[0].z)?.y ?? 0, flock.list[0].z) };
    }
    flocks.set(key, shown);
  };

  const populate = (s: BeastGame, at: THREE.Vector3) => {
    const k = world.tileShift, wanted = new Set<string>();
    for (const herd of herdsNear(s.seed, at.x - k, at.z - k, REACH)) {
      for (const b of herd.beasts) {
        const tile = tileKey(b.x, b.y), key = `wild ${tile}`;
        if (tile in s.harvested || Math.hypot(b.x + k - at.x, b.y + k - at.z) > LOST) continue;
        wanted.add(key);
        // a tile whose ground is not loaded yet is asked again later
        if (flocks.has(key) || !ground(b.x + k, b.y + k)?.dry) continue;
        const prey = { x: b.x, y: b.y, sheet: b.sheet, label: b.label, height: 0.45, tree: false };
        make(key, herd.kind, b.x + k, b.y + k, 1, 0.7, Math.imul(b.x, 73856093) ^ Math.imul(b.y, 19349663), prey);
      }
    }
    for (const pen of s.pens) {
      const key = `pen ${pen.id} ${pen.kind} ${pen.heads}`;
      if (Math.hypot(pen.x + k - at.x, pen.y + k - at.z) > LOST) continue;
      wanted.add(key);
      if (!flocks.has(key) && ground(pen.x + k, pen.y + k + 1.6)) make(key, pen.kind, pen.x + k, pen.y + k + 1.6, pen.heads, 1.3, pen.id * 977, null);
    }
    for (const key of flocks.keys()) if (!wanted.has(key)) flocks.delete(key);
  };

  /** The wild beasts drawn now (the aim of the mouse, and the trials). */
  carrier.userData.prey = (): Prey[] => [...flocks.values()].flatMap((f) => f.prey ? [f.prey] : []);
  carrier.userData.flocks = flocks;

  carrier.onBeforeRender = (_renderer, _scene, camera) => {
    if (!herds.size || !world.ready) return;
    const done = () => herds.forEach((h) => h.done());
    const now = performance.now() / 1000, dt = Math.min(0.1, last ? now - last : 0);
    // the same frame may be drawn twice
    if (dt <= 0 && last) return;
    last = now;
    const s = game();
    if (world.grain !== 1 || !s) return done();
    populate(s, scene.mode === "player" ? scene.player.pos : scene.viewPoint);
    view.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // the beasts grow with the people (the view from above draws them larger)
    const size = METRE * scene.player.drawnSize / 0.6;
    for (const { flock, kind } of flocks.values()) {
      if (camera.position.distanceTo(ball.center.set(flock.centre[0], camera.position.y, flock.centre[1])) > SEEN + 8) continue;
      flock.update(dt, null);
      const herd = drawing(kind), own = herds.has(kind) ? 1 : STAND_IN[kind] ?? 1;
      for (const b of flock.list) {
        const under = ground(b.x, b.z);
        if (!under) continue;
        ball.center.set(b.x, under.y + 0.2, b.z);
        if (camera.position.distanceTo(ball.center) > SEEN || !view.intersectsSphere(ball)) continue;
        herd.put(b.x, under.y, b.z, b.heading, size * own, b.clip, b.cycle, b.from, b.fromCycle, b.mix);
      }
    }
    done();
  };
  return carrier;
}
