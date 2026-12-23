/**
 * The animals of the 3D game: the wild herds of the rules (the player hunts them), the beasts of the pens, the pack of wolves
 * and the horses that draw the carriers. Only the drawing (libs/3d/character/animals/): the rules say who is where, and
 * nothing is drawn far from the eye.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Scene3D } from "@iso-game/3d/scene.ts";
import type { PlantRef } from "@iso-game/3d/chunks.ts";
import { depthIn, pushOut } from "@iso-game/3d/solids.ts";
import { herdsNear } from "@iso-engine/game/nourriture.ts";
import { tileKey } from "@iso-engine/game/graph.ts";
import { Beasts, loadKinds } from "../../../libs/3d/character/animals/beast.ts";
import { ShownAnimals } from "../../../libs/3d/character/animals/show.ts";
import { Flock, METRE } from "../../../libs/3d/character/animals/flock.ts";

/** Where the animals' files are served. */
const BASE = "/game-3d/animals";
/** Tiles: beasts are made within REACH of the view, forgotten past LOST, and none is drawn past SEEN of the eye. */
const REACH = 30, LOST = 55, SEEN = 60;
/** Seconds a hunted beast lies in the grass. */
const DOWN = 3;
/** A kind of the rules with no drawing of its own. */
const AS: Record<string, string> = { goat: "sheep" };

/** What the page knows of the game: its seed, the beasts taken, the pens (and the pack), the horses at work. */
export interface BeastGame {
  seed: number;
  harvested: Record<string, number | null>;
  pens: { id: number; x: number; y: number; kind: string; heads: number }[];
  carts: { id: number; x: number; y: number }[];
}

/** A wild beast as the player aims at it: the tile it lives on, and where it stands now. */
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

interface Wild {
  flock: Flock;
  kind: string;
  tile: string;
  prey: Prey;
}

export function flockMesh(scene: Scene3D, game: () => BeastGame | null): THREE.Mesh {
  const world = scene.world;
  // an empty mesh that carries the beasts: it moves them each time it is drawn
  const carrier = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  carrier.frustumCulled = false;
  const wild = new Map<string, Wild>();
  const ground = (x: number, z: number) => world.groundAt(x, z);
  // the same trunks, rocks and buildings as the player
  const obstacles = {
    depth: (x: number, z: number, r: number) => depthIn(scene.player.solids(x, z), x, z, r),
    out: (x: number, z: number, r: number) => pushOut(scene.player.solids(x, z), x, z, r),
  };
  const view = new THREE.Frustum(), lens = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 0.5);
  let last = 0;
  // the wild herds, one drawing a kind; the pens, carts and fallen go through `shown` (`userData.shown` once loaded)
  const herds = new Map<string, Beasts>();
  let shown: ShownAnimals | null = null;
  const fallen = new Map<string, number>(), pens = new Set<string>(), carts = new Map<string, { x: number; z: number; heading: number }>();

  loadKinds(BASE).then((kinds) => {
    for (const [name, kind] of Object.entries(kinds)) {
      const herd = new Beasts(kind, 256);
      herds.set(name, herd);
      carrier.add(herd.group);
    }
    carrier.userData.shown = shown = new ShownAnimals(kinds, ground);
    carrier.add(shown.group);
  }).catch((e) => console.warn("Game: no animals", e));

  const drawing = (kind: string) => herds.get(AS[kind] ?? kind) ?? herds.get("sheep")!;

  const populate = (s: BeastGame, at: THREE.Vector3) => {
    const k = world.tileShift, wanted = new Set<string>();
    for (const herd of herdsNear(s.seed, at.x - k, at.z - k, REACH)) {
      for (const b of herd.beasts) {
        const tile = tileKey(b.x, b.y), x = b.x + k, z = b.y + k;
        if (tile in s.harvested || Math.hypot(x - at.x, z - at.z) > LOST) continue;
        wanted.add(tile);
        // a tile whose ground is not loaded yet is asked again later
        if (wild.has(tile) || !ground(x, z)?.dry) continue;
        const file = drawing(herd.kind).kind.file;
        const still = { ...file, herd: { ...file.herd, roam: 0.7, fear: 0 } };
        const flock = new Flock(x, z, 1, still, ground, chance(Math.imul(b.x, 73856093) ^ Math.imul(b.y, 19349663)), obstacles);
        if (!flock.list.length) continue; // no room there
        const where = () => new THREE.Vector3(flock.list[0].x, ground(flock.list[0].x, flock.list[0].z)?.y ?? 0, flock.list[0].z);
        wild.set(tile, { flock, kind: herd.kind, tile, prey: { x: b.x, y: b.y, sheet: b.sheet, label: b.label, height: 0.45, tree: false, where } });
      }
    }
    for (const [tile, w] of wild) {
      if (wanted.has(tile)) continue;
      // hunted: it lies down a moment
      if (tile in s.harvested && shown) {
        const b = w.flock.list[0];
        fallen.set(`down ${tile}`, 0);
        shown.down(`down ${tile}`, AS[w.kind] ?? w.kind, b.x, b.z, b.heading);
      }
      wild.delete(tile);
    }
  };

  /** The pens, the pack and the horses of this frame. */
  const show = (s: BeastGame, dt: number) => {
    if (!shown) return;
    const k = world.tileShift, gone = new Set([...pens, ...carts.keys()]);
    for (const p of s.pens) {
      const id = `pen ${p.id}`;
      // the run in front of the pen
      const tiles = [-1, 0, 1].flatMap((dx) => [2, 3].map((dy) => ({ x: p.x + k - 0.5 + dx, y: p.y + k - 0.5 + dy })));
      if (!ground(p.x + k, p.y + k + 1)) continue;
      shown.pen(id, AS[p.kind] ?? p.kind, p.heads, tiles);
      pens.add(id);
      gone.delete(id);
    }
    for (const c of s.carts) {
      const id = `cart ${c.id}`, x = c.x + k, z = c.y + k, was = carts.get(id);
      const moved = !!was && Math.hypot(x - was.x, z - was.z) > 1e-3;
      const heading = moved ? Math.atan2(x - was.x, z - was.z) : was?.heading ?? 0;
      carts.set(id, { x, z, heading });
      // ahead of the carrier, as if it pulled
      shown.cart(id, "horse", x + Math.sin(heading) * 0.45, z + Math.cos(heading) * 0.45, heading);
      gone.delete(id);
    }
    for (const id of gone) {
      shown.remove(id);
      pens.delete(id);
      carts.delete(id);
    }
    for (const [id, t] of fallen) {
      if (t > DOWN) {
        shown.remove(id);
        fallen.delete(id);
      } else fallen.set(id, t + dt);
    }
  };

  /** The wild beasts drawn now (the aim of the mouse, and the trials). */
  carrier.userData.prey = (): Prey[] => [...wild.values()].map((w) => w.prey);

  carrier.onBeforeRender = (_renderer, _scene, camera) => {
    if (!shown || !world.ready) return;
    const done = () => herds.forEach((h) => h.done());
    const now = performance.now() / 1000, dt = Math.min(0.1, last ? now - last : 0);
    // the same frame may be drawn twice
    if (dt <= 0 && last) return;
    last = now;
    const s = game();
    shown.group.visible = world.grain === 1 && !!s;
    if (world.grain !== 1 || !s) return done();
    populate(s, scene.mode === "player" ? scene.player.pos : scene.viewPoint);
    show(s, dt);
    view.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // the beasts grow with the people (the view from above draws them larger)
    const size = METRE * scene.player.drawnSize / 0.6;
    for (const { flock, kind } of wild.values()) {
      flock.update(dt, null);
      const b = flock.list[0], under = ground(b.x, b.z);
      if (!under) continue;
      ball.center.set(b.x, under.y + 0.2, b.z);
      if (camera.position.distanceTo(ball.center) > SEEN || !view.intersectsSphere(ball)) continue;
      drawing(kind).put(b.x, under.y, b.z, b.heading, size, b.clip, b.cycle, b.from, b.fromCycle, b.mix);
    }
    done();
    shown.draw(dt, camera, size, SEEN);
  };
  return carrier;
}
