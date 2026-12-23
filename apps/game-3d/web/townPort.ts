/**
 * The fishing port of a town by the water: a wooden quay on piles and its pier, a crane, drying nets and
 * baskets on the bank, small boats moored and rocking. While a link by water brings goods to the town,
 * a sailing ship calls: it comes alongside, the crane sets its crates on the quay, and it leaves.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Port } from "@iso-engine/game/townPlan.ts";
import { linkRate } from "@iso-engine/game/towns.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { cargoOf } from "@iso-game/3d/cargo.ts";

/** Seconds of one call of the ship: coming, unloading at the quay, leaving, away. */
export const CALL = { come: 14, lie: 12, go: 14, away: 8 };
/** Crates of one call. */
export const CRATES = 3;

/** How far the ship comes from, at most (tiles). */
const FROM = 9;

/**
 * The way the ship comes and goes from its berth: along the shore one way or the other, or straight out,
 * whichever stays longest on water (a river is narrow). `side` and `out` are a step of one tile.
 */
export function seaWay(p: Port, wet: (x: number, y: number) => boolean): { out: number; side: number; far: number } {
  let best = { out: 1, side: 0, far: 0 };
  for (const [out, side] of [[0, -1], [0, 1], [1, 0], [0.5, -0.87], [0.5, 0.87]]) {
    let far = 0;
    while (far < FROM) {
      const o = 3.1 + out * (far + 1), s = -0.5 + side * (far + 1);
      // the ship is wider than a tile: water under it and a tile beyond
      if (![0, 1].every((w) => wet(Math.floor(p.x + 0.5 + p.dx * (o + w) - p.dy * s), Math.floor(p.y + 0.5 + p.dy * (o + w) + p.dx * s)))) break;
      far++;
    }
    if (far > best.far) best = { out, side, far };
  }
  return best;
}

/** What a link by water brings to the town `id` now (an item), or null: no ship without it. */
export function incoming(s: GameState, rules: Rules, id: number): string | null {
  for (const l of s.links ?? []) {
    if (!rules.links?.find((d) => d.id === l.kind)?.water || !(linkRate(s, rules, l) > 0)) continue;
    if (l.b === id) return l.item;
    if (l.a === id && l.back !== undefined) return l.back;
  }
  return null;
}

/**
 * The call at `now`: how far out the ship is (tiles from its berth), whether it lies there, leaves, is
 * seen, and how much of the unloading is done (0 to 1).
 */
export function callAt(now: number): { out: number; lying: boolean; seen: boolean; leaving: boolean; done: number } {
  const whole = CALL.come + CALL.lie + CALL.go + CALL.away;
  let t = ((now % whole) + whole) % whole;
  const ease = (k: number) => k * k * (3 - 2 * k);
  if (t < CALL.come) return { out: FROM * ease(1 - t / CALL.come), lying: false, seen: true, leaving: false, done: 0 };
  if ((t -= CALL.come) < CALL.lie) return { out: 0, lying: true, seen: true, leaving: false, done: t / CALL.lie };
  if ((t -= CALL.lie) < CALL.go) return { out: FROM * ease(t / CALL.go), lying: false, seen: true, leaving: true, done: 1 };
  return { out: FROM, lying: false, seen: false, leaving: true, done: 1 };
}

/** Where the crate `i` is on its way from the deck (0) to the quay (1): one after the other. */
export const crateWay = (i: number, done: number): number => Math.min(1, Math.max(0, done * CRATES - i));

export class TownPort {
  readonly group = new THREE.Group();
  private boats: THREE.Mesh[] = [];
  private caller?: THREE.Mesh;
  private crates: THREE.Mesh[] = [];
  private crane?: THREE.Object3D;
  private way = { out: 1, side: 0, far: FROM };
  private crate = new THREE.BoxGeometry(0.36, 0.3, 0.36);
  private load = new THREE.MeshLambertMaterial();
  private built = "";

  constructor(private height: (x: number, z: number) => number | null, private material: THREE.Material, private shadows: boolean, private shape: (id: string) => THREE.BufferGeometry | null, private wet: (x: number, y: number) => boolean = () => true) {}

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

  /** `goods`: what a link by water brings (`incoming`), null when nothing comes. */
  update(p: Port, rank: number, now: number, goods: string | null = null): void {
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
      this.crane = this.set(p, "bourgade_crane", 0.2, -1, water + 0.22, face - Math.PI / 2);
      this.way = seaWay(p, this.wet);
      this.boats = [];
      for (const [out, side] of [[1.6, -2.9], [3.1, 2.9], [3.6, -0.9]].slice(0, rank >= 2 ? 3 : 2)) {
        const boat = this.set(p, "barque_peche", out, side, water, face + (side > 0 ? 0.15 : -0.2));
        if (boat) this.boats.push(boat);
      }
      this.caller = this.set(p, "voilier", 4, -0.5, water, face + Math.PI / 2);
      this.crates = Array.from({ length: CRATES }, () => new THREE.Mesh(this.crate, this.load));
      this.group.add(...this.crates);
    }
    this.boats.forEach((b, i) => {
      b.position.y = water + Math.sin(now * 1.3 + i * 2) * 0.025;
      b.rotation.z = Math.sin(now * 0.9 + i) * 0.04;
    });
    const call = callAt(now), comes = goods !== null;
    /** The tile place `out` towards the water and `side` along the shore. */
    const place = (out: number, side: number): [number, number] => [p.x + 0.5 + p.dx * out - p.dy * side, p.y + 0.5 + p.dy * out + p.dx * side];
    if (this.caller) {
      const k = call.out / FROM * this.way.far;
      const [x, z] = place(3.1 + this.way.out * k, -0.5 + this.way.side * k);
      this.caller.position.set(x, water + Math.sin(now) * 0.02, z);
      this.caller.visible = comes && call.seen;
    }
    // lighter than the goods' own colour: a crate of wood must show on a wooden deck
    if (goods !== null) this.load.color.setHex(cargoOf(goods).colour).offsetHSL(0, 0.1, 0.2);
    let lifted = 0;
    this.crates.forEach((c, i) => {
      // on the deck while the ship comes, then over to the quay one by one, carried away while it is gone
      const k = crateWay(i, call.done);
      if (k > 0 && k < 1) lifted = Math.sin(Math.PI * k);
      // still aboard, a crate moves with the ship
      const aboard = k > 0 ? 0 : call.out / FROM * this.way.far;
      const [x, z] = place(3 - 2.4 * k + this.way.out * aboard, (-1.1 + 0.6 * i) * (1 - k) + (-0.9 + 0.55 * (i - 1)) * k + this.way.side * aboard);
      c.position.set(x, water + 0.4 + Math.sin(Math.PI * k) * 1.1, z);
      c.visible = comes && call.seen;
    });
    // a small port has no crane until goods come by water
    if (this.crane) this.crane.visible = rank >= 2 || comes;
    // the crane turns its jib out to the ship with each crate and back
    if (this.crane) this.crane.rotation.y = face - Math.PI / 2 * (1 - (comes && call.lying ? lifted : 0));
  }
}
