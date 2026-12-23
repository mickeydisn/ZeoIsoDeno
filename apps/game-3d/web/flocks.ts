/**
 * The wild animals of the 3D game: small flocks in the meadows and the woods around the view, grazing, wandering,
 * leaving when the player comes (those of the pens are shown by libs/3d/character/animals/show.ts).
 * Only the drawing (libs/3d/character/animals/); nothing is drawn far from the eye or seen from the sky.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Scene3D } from "@iso-game/3d/scene.ts";
import { depthIn, pushOut } from "@iso-game/3d/solids.ts";
import { Beasts, loadKinds } from "../../../libs/3d/character/animals/beast.ts";
import { ShownAnimals } from "../../../libs/3d/character/animals/show.ts";
import { Flock, METRE } from "../../../libs/3d/character/animals/flock.ts";
import type { Where } from "../../../libs/3d/character/animals/format.ts";

/** Where the animals' files are served, and their list. */
const BASE = "/game-3d/animals";
/** A flock may live on each square of this side, one in ODDS of them. */
const SQUARE = 20, ODDS = 0.45;
/** Tiles: flocks are made within REACH of the view, forgotten past LOST, and no sheep is drawn past SEEN of the eye. */
const REACH = 30, LOST = 55, SEEN = 60;
/** Where the first flock is looked for, round the first view. */
const FIRST = [5, 12];

/**
 * Which habitats a spot offers: woods where trunks stand round it, meadow on open grass. The kinds of a pen are never
 * wild.
 */
function homeOf(x: number, z: number, wheres: Where[], grass: (x: number, z: number) => boolean, trunks: (x: number, z: number) => number, dry: boolean): Where[] {
  const wooded = dry && trunks(x, z) > 0, meadow = !wooded && grass(x, z) && grass(x + 1.5, z) && grass(x, z + 1.5);
  return wheres.filter((w) => (wooded && (w === "wood" || w === "any")) || (meadow && (w === "meadow" || w === "any")));
}

/** A steady chance for each square of each world. */
function chance(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function flockMesh(scene: Scene3D): THREE.Mesh {
  const world = scene.world;
  // an empty mesh that carries the flocks: it moves them each time it is drawn
  const carrier = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  carrier.frustumCulled = false;
  const flocks = new Map<string, Flock | null>();
  carrier.userData.flocks = flocks; // (read by essai/moutons.ts)
  const ground = (x: number, z: number) => world.groundAt(x, z);
  // the same trunks, rocks and buildings as the player
  const obstacles = {
    depth: (x: number, z: number, r: number) => depthIn(scene.player.solids(x, z), x, z, r),
    out: (x: number, z: number, r: number) => pushOut(scene.player.solids(x, z), x, z, r),
    trunks: (x: number, z: number) => world.trunksNear(x, z, 2).length,
  };
  const grass = (x: number, z: number) => {
    const c = world.colorAt(x, z);
    return !!ground(x, z)?.dry && !!c && c[1] >= c[0] * 0.98 && c[1] > c[2] * 1.15;
  };
  const view = new THREE.Frustum(), lens = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 0.5);
  let last = 0, first = true;
  // one drawing a kind; a flock is of the kind its place draws
  const herds: Beasts[] = [];
  const drawn = new Map<Flock, Beasts>();

  // the animals the rules show (pens, carts, the fallen) are drawn here too: `userData.shown` once loaded
  let shown: ShownAnimals | null = null;

  loadKinds(BASE).then((kinds) => {
    carrier.userData.shown = shown = new ShownAnimals(kinds, ground);
    carrier.add(shown.group);
    for (const kind of Object.values(kinds)) {
      const herd = new Beasts(kind);
      herds.push(herd);
      carrier.add(herd.group);
    }
  }).catch((e) => console.warn("Game: no animals", e));

  /** A flock on a grass spot of the square (or none), made once. */
  const settle = (key: string, x: number, z: number, random: () => number): boolean => {
    const home = homeOf(x, z, herds.map((h) => h.kind.file.herd.where), grass, obstacles.trunks, !!ground(x, z)?.dry);
    const fit = herds.filter((h) => home.includes(h.kind.file.herd.where));
    // the first flock the player meets is of sheep
    const herd = key === "first" ? fit.find((h) => h.kind.name === "sheep") : fit[Math.floor(random() * fit.length)];
    if (!herd) return false;
    const [least, most] = herd.kind.file.herd.count;
    const count = key === "first" ? most : least + Math.floor(random() * (most - least + 1));
    const flock = new Flock(x, z, count, herd.kind.file, ground, random, obstacles);
    flocks.set(key, flock);
    drawn.set(flock, herd);
    return true;
  };

  const populate = (at: THREE.Vector3) => {
    if (first && scene.mode === "player" && ground(at.x, at.z)) {
      const random = chance(1);
      for (let tries = 0; tries < 60 && first; tries++) {
        const a = random() * Math.PI * 2, r = FIRST[0] + random() * (FIRST[1] - FIRST[0]);
        first = !settle("first", at.x + Math.cos(a) * r, at.z + Math.sin(a) * r, random);
      }
    }
    const reach = Math.ceil(REACH / SQUARE), cx = Math.floor(at.x / SQUARE), cz = Math.floor(at.z / SQUARE);
    for (let j = cz - reach; j <= cz + reach; j++) {
      for (let i = cx - reach; i <= cx + reach; i++) {
        const key = `${i},${j}`;
        if (flocks.has(key)) continue;
        const random = chance(Math.imul(i, 73856093) ^ Math.imul(j, 19349663));
        if (random() > ODDS) flocks.set(key, null);
        else {
          // a square whose ground is not loaded yet is asked again later
          const x = (i + 0.2 + random() * 0.6) * SQUARE, z = (j + 0.2 + random() * 0.6) * SQUARE;
          if (ground(x, z) && !settle(key, x, z, random)) flocks.set(key, null);
        }
      }
    }
    for (const [key, f] of flocks) {
      if (key === "first") continue;
      const [x, z] = f?.centre ?? key.split(",").map((n) => (Number(n) + 0.5) * SQUARE);
      if (Math.hypot(x - at.x, z - at.z) > LOST) flocks.delete(key);
    }
  };

  carrier.onBeforeRender = (_renderer, _scene, camera) => {
    if (!herds.length || !world.ready) return;
    const done = () => herds.forEach((h) => h.done());
    const now = performance.now() / 1000, dt = Math.min(0.1, last ? now - last : 0);
    // the same frame may be drawn twice
    if (dt <= 0 && last) return;
    last = now;
    if (world.grain !== 1) {
      shown?.draw(0, camera, 0, 0);
      return done();
    }
    const player = scene.mode === "player" ? scene.player.pos : null;
    populate(player ?? scene.viewPoint);
    view.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // the sheep grow with the people (the view from above draws them larger)
    const size = METRE * scene.player.drawnSize / 0.6;
    for (const flock of flocks.values()) {
      if (!flock || camera.position.distanceTo(ball.center.set(flock.centre[0], camera.position.y, flock.centre[1])) > SEEN + 8) continue;
      flock.update(dt, player);
      const herd = drawn.get(flock)!;
      for (const b of flock.list) {
        const under = ground(b.x, b.z);
        if (!under) continue;
        ball.center.set(b.x, under.y + 0.2, b.z);
        if (camera.position.distanceTo(ball.center) > SEEN || !view.intersectsSphere(ball)) continue;
        herd.put(b.x, under.y, b.z, b.heading, size, b.clip, b.cycle, b.from, b.fromCycle, b.mix);
      }
    }
    done();
    shown?.draw(dt, camera, size, SEEN);
  };
  return carrier;
}
