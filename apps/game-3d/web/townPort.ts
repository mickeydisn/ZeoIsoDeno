/**
 * The fishing port of a town by the water: a wooden quay on piles and its pier, a crane, drying nets and
 * baskets on the bank, small boats moored and rocking, a sailing boat that comes alongside and unloads.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Port } from "@iso-engine/game/townPlan.ts";

/** Seconds of one call of the boat: coming, lying at the quay, leaving. */
export const CALL = { come: 14, lie: 12, go: 14, away: 8 };

/** How far out the calling boat is (tiles from the quay), whether it lies there, and whether it is seen. */
export function callAt(now: number): { out: number; lying: boolean; seen: boolean; leaving: boolean } {
  const whole = CALL.come + CALL.lie + CALL.go + CALL.away;
  let t = ((now % whole) + whole) % whole;
  const ease = (k: number) => k * k * (3 - 2 * k);
  if (t < CALL.come) return { out: 9 * ease(1 - t / CALL.come), lying: false, seen: true, leaving: false };
  if ((t -= CALL.come) < CALL.lie) return { out: 0, lying: true, seen: true, leaving: false };
  if ((t -= CALL.lie) < CALL.go) return { out: 9 * ease(t / CALL.go), lying: false, seen: true, leaving: true };
  return { out: 9, lying: false, seen: false, leaving: true };
}

export class TownPort {
  readonly group = new THREE.Group();
  private boats: THREE.Mesh[] = [];
  private caller?: THREE.Mesh;
  private cargo?: THREE.Group;
  private built = "";

  constructor(private height: (x: number, z: number) => number | null, private material: THREE.Material, private shadows: boolean, private shape: (id: string) => THREE.BufferGeometry | null) {}

  /** A drawing set at `out` tiles towards the water and `side` tiles along the shore from the first wet tile. */
  private set(p: Port, id: string, out: number, side: number, y: number, turn = 0): THREE.Mesh | undefined {
    const g = this.shape(id);
    if (!g) return;
    g.computeBoundingBox();
    const b = g.boundingBox!, m = new THREE.Mesh(g, this.material), holder = new THREE.Group();
    m.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    m.castShadow = m.receiveShadow = this.shadows;
    holder.add(m);
    holder.position.set(p.x + 0.5 + p.dx * out - p.dy * side, y, p.y + 0.5 + p.dy * out + p.dx * side);
    holder.rotation.y = turn;
    this.group.add(holder);
    return holder as unknown as THREE.Mesh;
  }

  update(p: Port, rank: number, now: number): void {
    const water = this.height(p.x + p.dx * 2 + 0.5, p.y + p.dy * 2 + 0.5), land = this.height(p.x - p.dx * 2 + 0.5, p.y - p.dy * 2 + 0.5);
    if (water === null || land === null) return;
    const key = `${p.x},${p.y},${rank},${water.toFixed(1)}`;
    // the front of a drawing looks south: turned so that it looks out to the water
    const face = Math.atan2(p.dx, p.dy);
    if (key !== this.built) {
      this.built = key;
      this.group.clear();
      // the deck reaches the bank; the pier goes on over the water
      for (const [out, side] of [[0, -1], [0, 1], [2, 1]]) this.set(p, "bourgade_quay", out + 0.3, side, water - 0.04, face);
      this.set(p, "bourgade_nets", -2, -2, land, face);
      this.set(p, "bourgade_nets", -2.2, 1.2, land, face);
      this.set(p, "tas_de_bois", -2, 3, land);
      if (rank >= 2) this.set(p, "bourgade_crane", 0.2, -1, water + 0.22, face - Math.PI / 2);
      this.boats = [];
      for (const [out, side] of [[1.6, -2.9], [3.1, 2.9], [3.6, -0.9]].slice(0, rank >= 2 ? 3 : 2)) {
        const boat = this.set(p, "barque_peche", out, side, water, face + (side > 0 ? 0.15 : -0.2));
        if (boat) this.boats.push(boat);
      }
      this.caller = this.set(p, "voilier", 4, -0.5, water, face + Math.PI / 2);
      this.cargo = new THREE.Group();
      for (const [out, side] of [[0.6, -0.3], [0.7, 0.1], [0.2, -0.2]]) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.24), new THREE.MeshLambertMaterial({ color: 0x9a7040 }));
        crate.position.set(p.x + 0.5 + p.dx * out - p.dy * side, water + 0.34, p.y + 0.5 + p.dy * out + p.dx * side);
        this.cargo.add(crate);
      }
      this.group.add(this.cargo);
    }
    this.boats.forEach((b, i) => {
      b.position.y = water + Math.sin(now * 1.3 + i * 2) * 0.025;
      b.rotation.z = Math.sin(now * 0.9 + i) * 0.04;
    });
    const call = callAt(now);
    if (this.caller) {
      const out = 3.1 + call.out;
      this.caller.position.set(p.x + 0.5 + p.dx * out + p.dy * 0.5, water + Math.sin(now) * 0.02, p.y + 0.5 + p.dy * out - p.dx * 0.5);
      this.caller.visible = call.seen;
    }
    if (this.cargo) this.cargo.visible = call.lying || call.leaving;
  }
}
