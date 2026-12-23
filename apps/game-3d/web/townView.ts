/**
 * The second towns as true places on the map: their street, houses and yard (townPlan.ts), scaffolds when
 * they grow, their people following the day (townDay.ts) and the carts of their links. Only the drawing.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { townPeople, townRank } from "@iso-engine/game/townLife.ts";
import { planCover, type PlanThing, type TownPlan, townPlan } from "@iso-engine/game/townPlan.ts";
import { cartAt, walkerAt } from "@iso-engine/game/townDay.ts";
import { clockOf } from "@iso-engine/game/clock.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { Town } from "@iso-engine/game/worldTypes.ts";
import { footprintSize, placeable } from "@iso-game/3d/placeable.ts";
import type { ChunkWorld } from "../../../iso-game/3d/chunks.ts";
import { Crowd } from "./crowd.ts";
import { PathSheet } from "./pathSheet.ts";
import { mergeMoved } from "./townBatch.ts";
import { type Block, blocksGeometry, propBlocks, scaffoldBlocks } from "./townProps.ts";
import { geometryOf, modelOf } from "./works.ts";

const MOST_WALKERS = 60, TRADES = ["none", "farmer", "builder", "cook"] as const;
/** Seconds between two houses of a town that grows, and how long a scaffold stands. */
const EACH = 0.7, SCAFFOLD = 10;
/** Far towns are not walked: tiles from the player. */
const NEAR = 120;

const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

const shapes = new Map<string, THREE.BufferGeometry>();
/** The drawing of a build, made once for each turn and variant. */
function shape(rules: Rules, build: string, r: number, seed: number, age: number): THREE.BufferGeometry | null {
  const def = rules.builds.find((b) => b.id === build), model = def && modelOf(def, seed, Math.max(age, def.age));
  if (!model) return null;
  const key = `${model}|${r}|${seed % 3}`;
  let g = shapes.get(key);
  if (!g) shapes.set(key, g = geometryOf(placeable(model, { x: 0, y: 0, r, seed: seed % 3 })));
  return g;
}

function sizeOf(rules: Rules, age: number) {
  return (build: string) => {
    const def = rules.builds.find((b) => b.id === build), model = def && modelOf(def, 0, Math.max(age, def.age));
    return model ? footprintSize(model) : { w: 2, h: 2 };
  };
}

interface Drawn {
  plan: TownPlan;
  key: string;
  /** When each house is finished (seconds of the page). */
  ready: number[];
  done: number;
  homes: number;
  rank: number;
  mesh?: THREE.Mesh;
  ground: THREE.Group;
  sheet?: PathSheet;
  synced?: number;
  paved?: GameState;
  /** When the ground was last missing: not tried again before two seconds. */
  tried?: number;
  /** The lit windows of the small houses, shown at night. */
  lights?: THREE.Mesh;
}

export class TownView {
  readonly group = new THREE.Group();
  /** Tiles under the towns: their trees and bushes are hidden. */
  readonly covered = new Set<string>();
  private towns = new Map<number, Drawn>();
  private walkers = new Crowd(MOST_WALKERS);
  private carts = new THREE.Group();
  private at = new THREE.Vector3();

  constructor(private height: (x: number, z: number) => number | null, private material: THREE.Material, private world?: ChunkWorld, private shadows = false) {
    this.group.add(this.carts, ...this.walkers.meshes);
    for (const m of this.walkers.meshes) m.frustumCulled = false;
  }

  private mesh(g: THREE.BufferGeometry, x: number, y: number, z: number): THREE.Mesh {
    const m = new THREE.Mesh(g, this.material);
    m.position.set(x, y, z);
    m.updateMatrix();
    return m;
  }

  /** The plan of a town again: its ground, and the order in which its new houses rise. */
  private lay(s: GameState, rules: Rules, t: Town, key: string, now: number): Drawn {
    const old = this.towns.get(t.id);
    // nothing on water, nor up a cliff
    const middle = this.height(t.x, t.y);
    const bad = (x: number, y: number) => {
      const h = this.height(x + 0.5, y + 0.5);
      return !!this.world?.wetTile(x, y) || (h !== null && middle !== null && Math.abs(h - middle) > 2.5);
    };
    const plan = townPlan(t, sizeOf(rules, s.age), bad);
    const rank = townRank(t), grown = old && rank > old.rank;
    const houses = plan.things.filter((a) => a.house);
    // a new rank builds the whole street again, a new home only itself; nothing rises when the game loads
    const ready = houses.map((_, i) => !old ? 0 : grown ? now + SCAFFOLD + i * EACH : i >= old.homes ? now + SCAFFOLD : old.ready[i] ?? 0);
    const d: Drawn = { plan, key, ready, done: -1, homes: houses.length, rank, mesh: old?.mesh, lights: old?.lights, ground: old?.ground ?? new THREE.Group(), sheet: old?.sheet };
    if (!old) this.group.add(d.ground);
    if (this.world) {
      d.sheet ??= new PathSheet(d.ground as never, this.world, this.shadows, this.material);
      // a town is paved as its rank says, whatever the age of the camp
      const age = plan.look === "town" ? Math.max(6, s.age) : s.age;
      d.paved = { paths: plan.paving, bridges: {}, placed: [], age, city: { rank } } as unknown as GameState;
      d.sheet.sync(d.paved);
    }
    this.towns.set(t.id, d);
    return d;
  }

  /** The buildings of a town as one mesh; scaffolds for those not finished. */
  private build(s: GameState, rules: Rules, d: Drawn, now: number): void {
    let all = true, house = 0;
    const parts: THREE.Mesh[] = [], blocks: Block[] = [];
    const ground = (x: number, z: number) => {
      const y = this.height(x, z);
      if (y === null) all = false;
      return y ?? 0;
    };
    const draw = (a: PlanThing) => {
      const g = shape(rules, a.build, a.r, Math.abs(a.x * 7 + a.y), s.age);
      if (g) parts.push(this.mesh(g, a.x + a.w / 2, ground(a.x + a.w / 2, a.y + a.h / 2) + 0.06, a.y + a.h / 2));
    };
    const windows: Block[] = [];
    for (const a of d.plan.things) {
      if (a.house && d.ready[house++] > now) blocks.push(...scaffoldBlocks(a.x, a.y, a.w, a.h, ground(a.x, a.y)));
      else {
        draw(a);
        // the blocks of the town light their own windows
        if (a.house && d.plan.look !== "town") {
          const front = a.r === 2 ? a.y + 0.04 : a.y + a.h - 0.04, y = ground(a.x + a.w / 2, front) + 0.3;
          for (const dx of [-0.5, 0.5]) windows.push([a.x + a.w / 2 + dx, y, front, 0.3, 0.26, 0.08, "#ffc766"]);
        }
      }
    }
    if (d.lights) {
      this.group.remove(d.lights);
      d.lights.geometry.dispose();
      d.lights = undefined;
    }
    if (windows.length) this.group.add((d.lights = new THREE.Mesh(blocksGeometry(windows), GLOW)));
    for (const p of d.plan.props) blocks.push(...propBlocks(p, ground));
    if (blocks.length) parts.push(this.mesh(blocksGeometry(blocks), 0, 0, 0));
    if (d.mesh) {
      this.group.remove(d.mesh);
      d.mesh.geometry.dispose();
      d.mesh = undefined;
    }
    if (parts.length) {
      // the merge wants vertices in world coordinates; the boxes already are, their base is their own height
      d.mesh = new THREE.Mesh(mergeMoved(parts), this.material);
      d.mesh.castShadow = d.mesh.receiveShadow = this.shadows;
      this.group.add(d.mesh);
    }
    // the ground of a far town may not be loaded yet: tried again at the next look
    d.done = all ? d.ready.filter((t) => t <= now).length : -1;
    d.tried = now;
  }

  update(s: GameState, rules: Rules, now = performance.now() / 1000, me?: { x: number; y: number }): void {
    let recover = false;
    for (const t of s.towns ?? []) {
      const key = `${t.biome}:${t.x},${t.y}:${t.homes ?? ""}:${townRank(t)}:${s.age}`;
      let d = this.towns.get(t.id);
      if (!d || d.key !== key) d = this.lay(s, rules, t, key, now), recover = true;
      if (d.done !== d.ready.filter((r) => r <= now).length && (d.done >= 0 || now - (d.tried ?? -9) > 2)) this.build(s, rules, d, now);
      // the ground that loads later draws its paving again
      if (d.paved && now - (d.synced ?? 0) > 2) d.synced = now, d.sheet!.sync(d.paved);
      d.sheet?.step();
    }
    if (recover) {
      this.covered.clear();
      for (const d of this.towns.values()) for (const k of planCover(d.plan)) this.covered.add(k);
    }
    this.live(s, rules, now, me);
  }

  /** The people and the carts of the towns near the player. */
  private live(s: GameState, rules: Rules, now: number, me?: { x: number; y: number }): void {
    const k = clockOf(s.time, rules.settings, s.clockStart);
    const near = (s.towns ?? []).filter((t) => !me || Math.hypot(t.x - me.x, t.y - me.y) < NEAR);
    let n = 0;
    const carts: [Town, number, number, boolean, boolean][] = [];
    const night = k.hour < k.rise || k.hour > k.set;
    for (const d of this.towns.values()) if (d.lights) d.lights.visible = night;
    for (const t of near) {
      const plan = this.towns.get(t.id)!.plan;
      for (let i = 0; i < Math.min(townPeople(t), MOST_WALKERS / Math.max(1, near.length)) && n < MOST_WALKERS; i++) {
        const w = walkerAt(plan, i, k.hour, k.rise, k.set, now);
        if (w) this.walkers.put(n++, this.at.set(w.x, this.height(w.x, w.y) ?? 0, w.y), w.turn, 0.85, TRADES[i % TRADES.length], i + t.id, w.moving);
      }
      for (const l of s.links ?? []) {
        // boats have their own drawing (boatLinks.ts)
        if (l.cut || (l.a !== t.id && l.b !== t.id) || rules.links?.find((d) => d.id === l.kind)?.water) continue;
        const other = l.a === t.id ? l.b : l.a, from = s.towns?.find((o) => o.id === other);
        const side = (from?.x ?? t.x - 1) > t.x ? 1 : -1, c = cartAt(now, l.id);
        // it stops at the edge of the square
        carts.push([t, t.x + side * (3 + c.away), side * (c.coming ? -1 : 1), c.unloading, c.away < 30]);
      }
    }
    this.walkers.done(n, now);
    while (this.carts.children.length > carts.length) this.carts.remove(this.carts.children[this.carts.children.length - 1]);
    carts.forEach(([t, x, heading, unloading, seen], i) => {
      let cart = this.carts.children[i] as THREE.Group | undefined;
      if (!cart) {
        const g = shape(rules, "carriage", 0, 1, s.age);
        if (!g) return;
        const load = blocksGeometry([[-0.5, 0, 1, 0.45, 0.4, 0.45, "#9a7040"], [0.1, 0, 1.1, 0.4, 0.35, 0.4, "#b08850"], [0.6, 0, 0.95, 0.35, 0.3, 0.35, "#8a6238"]]);
        this.carts.add(cart = new THREE.Group().add(new THREE.Mesh(g, this.material), new THREE.Mesh(load, this.material)) as THREE.Group);
      }
      cart.position.set(x, (this.height(x, t.y + 0.5) ?? 0) + 0.03, t.y + 0.5);
      cart.children[0].rotation.y = heading > 0 ? Math.PI / 2 : -Math.PI / 2;
      cart.children[1].visible = unloading;
      cart.visible = seen;
    });
  }
}
