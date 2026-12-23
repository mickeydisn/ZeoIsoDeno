/// <reference lib="dom" />
/**
 * What the player aims at: the plant and the tile under the mouse (top view) or in front of them (on foot),
 * and the marks that show it on the ground.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Point } from "@iso-engine/game/types.ts";
import type { PlantRef } from "@iso-game/3d/chunks.ts";
import type { Scene3D } from "@iso-game/3d/scene.ts";
import { type Block, groundPoint, inReach, pickBlock, segmentDistance } from "../../../libs/web/gameUi/aim.ts";
import type { Prey } from "./flocks.ts";

const GOLD = 0xffd36b, RED = 0xff7a6b, WHITE = 0xffffff;

/** What the mouse points at, this frame. */
export interface Aim {
  plant: PlantRef | null;
  /** The ground tile under the cursor (null: the mouse is off the ground). */
  tile: Point | null;
  /** 3D point under the cursor. */
  point: THREE.Vector3 | null;
  far: boolean;
}

export class Aiming {
  /** The wild beasts drawn now: aimed at like a plant (flocks.ts). */
  prey: () => Prey[] = () => [];
  /** The buildings that take the mouse over their picture (given while a trail is drawn). */
  blocks: () => Block[] = () => [];
  now: Aim = { plant: null, tile: null, point: null, far: false };
  /** The pointer in the window, and whether it is over the world. */
  mouse = { x: 0, y: 0, inside: false };
  private world: Scene3D["world"];
  private ray = new THREE.Raycaster();
  private ring = new THREE.Mesh(corners(), overlay(GOLD));
  private square = new THREE.LineLoop(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3)),
    new THREE.LineBasicMaterial({ color: WHITE, transparent: true, opacity: 0.5, depthTest: false }),
  );

  constructor(private scene: Scene3D, private canvas: HTMLCanvasElement) {
    this.world = scene.world;
    for (const o of [this.ring, this.square]) {
      o.visible = false;
      o.renderOrder = 20;
      o.frustumCulled = false;
      // the player's group is shown on foot only, and is a plain group at the origin: the marks live there
      scene.player.group.add(o);
    }
  }

  /** The pointer in the picture of the world. */
  get at(): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: this.mouse.x - r.left, y: this.mouse.y - r.top };
  }

  /** The plant under the mouse (top view) or in front of the player (on foot), and the tile under the mouse. */
  find(me: Point, reach: number): void {
    const pl = this.scene.player, world = this.world, cam = this.scene.camera;
    const aim: Aim = { plant: null, tile: null, point: null, far: false };
    if (pl.view === "top") {
      if (this.mouse.inside) {
        const ndc = this.ndc();
        this.ray.setFromCamera(ndc, cam);
        const o = this.ray.ray.origin, d = this.ray.ray.direction;
        const g = groundPoint(o, d, (x, z) => world.groundAt(x, z)?.y ?? null, pl.pos.y);
        if (g) {
          aim.point = new THREE.Vector3(g.x, g.y, g.z);
          aim.tile = pickBlock(o, d, this.blocks()) ?? world.tileOf(g.x, g.z);
          aim.plant = this.plantUnderMouse(aim.tile);
        }
      }
    } else aim.plant = this.plantInFront(me, reach);
    if (aim.plant) aim.far = !inReach(me, aim.plant, reach);
    this.now = aim;
  }

  private ndc(): THREE.Vector2 {
    const r = this.canvas.getBoundingClientRect();
    return new THREE.Vector2(((this.mouse.x - r.left) / r.width) * 2 - 1, -((this.mouse.y - r.top) / r.height) * 2 + 1);
  }

  /** Where a plant stands in the 3D world: a tree on its tile's vertex, the others in the middle of the cell. */
  placeOf(p: PlantRef): THREE.Vector3 {
    const moving = (p as Partial<Prey>).where;
    if (moving) return moving();
    const k = p.tree ? 0 : this.world.tileShift;
    const x = p.x + k, z = p.y + k;
    return new THREE.Vector3(x, this.world.groundAt(x, z)?.y ?? 0, z);
  }

  /** The plant whose picture (from its foot to its top) is nearest the mouse, within a few pixels. */
  private plantUnderMouse(tile: Point): PlantRef | null {
    const cam = this.scene.camera, r = this.canvas.getBoundingClientRect();
    const sc = (v: THREE.Vector3) => {
      const p = v.clone().project(cam);
      return { x: ((p.x + 1) / 2) * r.width + r.left, y: ((1 - p.y) / 2) * r.height + r.top };
    };
    let best: PlantRef | null = null, bestD = Infinity;
    // a tall plant shows above its foot, so the ones south of the mouse's ground point count too
    for (let dz = -1; dz <= 5; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const p = this.world.plantAt(tile.x + dx, tile.y + dz);
        if (!p) continue;
        const foot = this.placeOf(p), top = foot.clone().setY(foot.y + p.height);
        const a = sc(foot), b = sc(top);
        const len = Math.hypot(a.x - b.x, a.y - b.y);
        const dist = segmentDistance(this.mouse.x, this.mouse.y, a.x, a.y, b.x, b.y);
        const limit = Math.max(12, len * (p.tree ? 0.3 : 0.45));
        if (dist <= limit && dist < bestD) {
          best = p;
          bestD = dist;
        }
      }
    }
    // a beast is where it walks, not on its tile
    for (const p of this.prey()) {
      const foot = p.where(), a = sc(foot), b = sc(foot.clone().setY(foot.y + p.height));
      const dist = segmentDistance(this.mouse.x, this.mouse.y, a.x, a.y, b.x, b.y);
      if (dist <= 24 && dist < bestD) {
        best = p;
        bestD = dist;
      }
    }
    return best;
  }

  /** On foot: the nearest plant in reach, in front of where the camera looks. */
  private plantInFront(me: Point, reach: number): PlantRef | null {
    const pl = this.scene.player;
    const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
    const tx = Math.floor(me.x), ty = Math.floor(me.y);
    let best: PlantRef | null = null, bestD = Infinity;
    const r = Math.ceil(reach) + 1;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const p = this.world.plantAt(tx + dx, ty + dy);
        if (!p) continue;
        const vx = p.x - me.x, vz = p.y - me.y, d = Math.hypot(vx, vz);
        if (d > reach + 0.5 || (d > 0.8 && (vx * fx + vz * fz) / d < Math.cos(THREE.MathUtils.degToRad(35)))) continue;
        if (d < bestD) {
          best = p;
          bestD = d;
        }
      }
    }
    for (const p of this.prey()) {
      const at = p.where(), vx = at.x - this.scene.player.pos.x, vz = at.z - this.scene.player.pos.z, d = Math.hypot(vx, vz);
      if (d <= reach + 0.5 && d < bestD && (vx * fx + vz * fz) / (d || 1) > Math.cos(THREE.MathUtils.degToRad(35))) {
        best = p;
        bestD = d;
      }
    }
    return best;
  }

  /** The marks on the ground: four corners round the aimed plant, and the mouse's tile. */
  show(tool: boolean): void {
    const { plant, tile, far } = this.now, world = this.world;
    const t = performance.now() / 1000;
    this.ring.visible = !!plant && this.scene.player.view === "top"; // on foot the plant is named instead
    this.square.visible = !plant && !!tile && !tool && this.scene.player.view === "top";
    if (plant) {
      const p = this.placeOf(plant);
      const radius = (plant.tree ? 0.55 + Math.min(0.9, plant.height * 0.12) : 0.5) * (1 + 0.05 * Math.sin(t * 6));
      this.ring.position.set(p.x, p.y + 0.06, p.z);
      this.ring.scale.setScalar(radius);
      (this.ring.material as THREE.MeshBasicMaterial).color.setHex(far ? RED : GOLD);
    }
    if (tile) {
      const a = this.square.geometry.getAttribute("position") as THREE.BufferAttribute;
      [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([cx, cz], i) => {
        const x = tile.x + cx, z = tile.y + cz;
        a.setXYZ(i, x, (world.groundAt(x, z)?.y ?? 0) + 0.08, z);
      });
      a.needsUpdate = true;
    }
  }
}

/** Four corners of a square of half side 1, flat on the ground. */
function corners(): THREE.BufferGeometry {
  const L = 0.55, W = 0.14, pos: number[] = [];
  const bar = (x0: number, z0: number, x1: number, z1: number) => pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      bar(sx, sz, sx * (1 - L), sz * (1 - W));
      bar(sx, sz, sx * (1 - W), sz * (1 - L));
    }
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
}

/** A mark drawn over everything (the ground marks must be seen through trees). */
function overlay(color: number, opacity = 0.9): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
}
