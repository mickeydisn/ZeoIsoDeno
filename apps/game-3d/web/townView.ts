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
import { type Block, blocksGeometry, scaffoldBlocks } from "./townProps.ts";
import { cropStage } from "@iso-engine/game/crops.ts";
import { cropGeometry, cropMaterial, type CropRect } from "./crops.ts";
import { groundGeometry } from "./townGround.ts";
import { incoming, TownPort } from "./townPort.ts";
import { glowGeometry, windowsOf } from "./townLights.ts";
import { geometryOf, modelOf } from "./works.ts";

const MOST_WALKERS = 60, TRADES = ["none", "farmer", "builder", "cook"] as const;
/** Seconds between two houses of a town that grows, and how long a scaffold stands. */
const EACH = 0.7, SCAFFOLD = 10;
/** Far towns are not walked: tiles from the player. */
const NEAR = 120;

const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
/** The light of a window on the ground, added to what is under it. */
const POOL = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide });

const shapes = new Map<string, THREE.BufferGeometry>();
/** The small things of the "town" kit are drawings, not builds of the rules. */
const own = (build: string) => build.startsWith("bourgade_") || ["tas_de_bois", "barque_peche", "voilier"].includes(build);

/** The drawing of a build, made once for each turn and variant. */
function shape(rules: Rules, build: string, r: number, seed: number, age: number): THREE.BufferGeometry | null {
  const def = rules.builds.find((b) => b.id === build), model = own(build) ? build : def && modelOf(def, seed, Math.max(age, def.age));
  if (!model) return null;
  const key = `${model}|${r}|${seed % 3}`;
  let g = shapes.get(key);
  if (!g) shapes.set(key, g = geometryOf(placeable(model, { x: 0, y: 0, r, seed: seed % 3 })));
  return g;
}

function sizeOf(rules: Rules, age: number) {
  return (build: string) => {
    const def = rules.builds.find((b) => b.id === build), model = own(build) ? build : def && modelOf(def, 0, Math.max(age, def.age));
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
  /** The lit windows of the small houses and their light on the ground, shown at night. */
  lights?: THREE.Group;
  crops?: THREE.Mesh;
  cropKey?: string;
  soil?: THREE.Mesh;
}

export class TownView {
  readonly group = new THREE.Group();
  /** Tiles under the towns: their trees and bushes are hidden. */
  readonly covered = new Set<string>();
  private towns = new Map<number, Drawn>();
  private walkers = new Crowd(MOST_WALKERS);
  private carts = new THREE.Group();
  private at = new THREE.Vector3();
  private plants = cropMaterial();
  private earth = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  private ports = new Map<number, TownPort>();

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
    const plan = townPlan(t, sizeOf(rules, s.age), bad, (x, y) => !!this.world?.wetTile(x, y));
    const rank = townRank(t), grown = old && rank > old.rank;
    const houses = plan.things.filter((a) => a.house);
    // a new rank builds the whole street again, a new home only itself; nothing rises when the game loads
    const ready = houses.map((_, i) => !old ? 0 : grown ? now + SCAFFOLD + i * EACH : i >= old.homes ? now + SCAFFOLD : old.ready[i] ?? 0);
    const d: Drawn = { plan, key, ready, done: -1, homes: houses.length, rank, mesh: old?.mesh, lights: old?.lights, crops: old?.crops, soil: old?.soil, ground: old?.ground ?? new THREE.Group(), sheet: old?.sheet };
    if (!old) this.group.add(d.ground);
    // only the town has true streets; the smaller places draw their own earth and stones
    if (this.world && plan.look === "town") {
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
    const parts: THREE.Mesh[] = [], blocks: Block[] = [], crops: CropRect[] = [];
    const ground = (x: number, z: number) => {
      const y = this.height(x, z);
      if (y === null) all = false;
      return y ?? 0;
    };
    const draw = (a: PlanThing) => {
      const g = shape(rules, a.build, a.r, Math.abs(a.x * 7 + a.y), s.age);
      if (g) parts.push(this.mesh(g, a.x + a.w / 2, ground(a.x + a.w / 2, a.y + a.h / 2) + 0.06, a.y + a.h / 2));
    };
    const windows: Block[] = [], glows: [number, number, number, number][] = [];
    for (const a of d.plan.things) {
      if (a.house && d.ready[house++] > now) blocks.push(...scaffoldBlocks(a.x, a.y, a.w, a.h, ground(a.x, a.y)));
      else {
        draw(a);
        // the blocks of the town light their own windows
        const g = a.house && d.plan.look !== "town" ? shape(rules, a.build, a.r, Math.abs(a.x * 7 + a.y), s.age) : null;
        if (g) windowsOf(g, a, ground, windows, glows);
      }
    }
    if (d.lights) {
      this.group.remove(d.lights);
      for (const m of d.lights.children as THREE.Mesh[]) m.geometry.dispose();
      d.lights = undefined;
    }
    if (windows.length) {
      d.lights = new THREE.Group().add(new THREE.Mesh(blocksGeometry(windows), GLOW), new THREE.Mesh(glowGeometry(glows, ground), POOL)) as THREE.Group;
      this.group.add(d.lights);
    }
    for (const p of d.plan.props) {
      if (p.type === "field" || p.type === "garden") {
        crops.push({ x: p.x, y: p.y, w: p.w, h: p.h, garden: p.type === "garden", stage: "bare" });
        if (p.type === "field") draw({ build: "bourgade_scarecrow", x: p.x + (p.w >> 1), y: p.y + 1, r: 0, w: 1, h: 1 });
      } else if (p.type === "stall") draw({ build: "bourgade_stall", x: p.x, y: p.y, r: 0, w: 2, h: 1 });
      else if (p.type === "well") draw({ build: "bourgade_well", x: p.x, y: p.y, r: 0, w: 1, h: 1 });
      else if (p.type === "logs") for (let i = 0; i < p.w; i++) draw({ build: "tas_de_bois", x: p.x + i, y: p.y, r: 0, w: 1, h: 1 });
      else {
        // posts and rails north, south and east of the yard, a gate on its south side
        for (let i = 0; i < p.w; i++) {
          draw({ build: "bourgade_fence", x: p.x + i, y: p.y - 0.5, r: 0, w: 1, h: 1 });
          draw({ build: i === 1 ? "bourgade_gate" : "bourgade_fence", x: p.x + i, y: p.y + p.h - 0.5, r: 0, w: 1, h: 1 });
        }
        for (let j = 0; j < p.h; j++) draw({ build: "bourgade_fence", x: p.x + p.w - 0.5, y: p.y + j, r: 1, w: 1, h: 1 });
      }
    }
    d.cropKey = undefined;
    this.sow(s, rules, d, crops);
    if (d.soil) {
      this.group.remove(d.soil);
      d.soil.geometry.dispose();
      d.soil = undefined;
    }
    if (d.plan.look !== "town") {
      const middle = d.plan.look === "hamlet" ? d.plan.yard.y + 0.5 : d.plan.yard.y;
      d.soil = new THREE.Mesh(groundGeometry({ paving: d.plan.paving, cobbles: d.plan.look === "burg", street: { z: middle, half: 1 } }, ground), this.earth);
      d.soil.receiveShadow = this.shadows;
      this.group.add(d.soil);
    }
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

  /** The fields at their stage of the day: built again only when one of them changes. */
  private sow(s: GameState, rules: Rules, d: Drawn, list?: CropRect[]): void {
    const rects = list ?? (d.crops?.userData.list as CropRect[] | undefined) ?? [];
    for (const r of rects) r.stage = r.garden ? "green" : cropStage(s.time, rules.settings.dayMinutes, Math.abs(r.x + r.y * 3));
    const key = rects.map((r) => r.stage).join();
    if (key === d.cropKey) return;
    d.cropKey = key;
    if (d.crops) {
      this.group.remove(d.crops);
      d.crops.geometry.dispose();
      d.crops = undefined;
    }
    if (!rects.length) return;
    d.crops = new THREE.Mesh(cropGeometry(rects, (x, z) => this.height(x, z) ?? 0), this.plants);
    d.crops.userData.list = rects;
    d.crops.receiveShadow = this.shadows;
    this.group.add(d.crops);
  }

  update(s: GameState, rules: Rules, now = performance.now() / 1000, me?: { x: number; y: number }): void {
    let recover = false;
    for (const t of s.towns ?? []) {
      const key = `${t.biome}:${t.x},${t.y}:${t.homes ?? ""}:${townRank(t)}:${t.choice ?? ""}:${s.age}`;
      let d = this.towns.get(t.id);
      if (!d || d.key !== key) d = this.lay(s, rules, t, key, now), recover = true;
      if (d.done !== d.ready.filter((r) => r <= now).length && (d.done >= 0 || now - (d.tried ?? -9) > 2)) this.build(s, rules, d, now);
      // the ground that loads later draws its paving again
      if (d.paved && now - (d.synced ?? 0) > 2) d.synced = now, d.sheet!.sync(d.paved);
      d.sheet?.step();
      this.sow(s, rules, d);
      if (d.plan.port && this.world) {
        let port = this.ports.get(t.id);
        if (!port) this.group.add((port = new TownPort(this.height, this.material, this.shadows, (id) => shape(rules, id, 0, 1, s.age), (x, y) => !!this.world?.wetTile(x, y))).group), this.ports.set(t.id, port);
        port.update(d.plan.port, townRank(t), now, incoming(s, rules, t.id));
      }
    }
    if (recover) {
      this.covered.clear();
      for (const d of this.towns.values()) for (const k of planCover(d.plan)) this.covered.add(k);
    }
    this.live(s, rules, now, me);
  }

  /** The people and the carts of the towns near the player. */
  private live(s: GameState, rules: Rules, now: number, me?: { x: number; y: number }): void {
    this.plants.userData.time.value = now % 3600;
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
        if (w && !this.world?.wetTile(Math.floor(w.x), Math.floor(w.y))) this.walkers.put(n++, this.at.set(w.x, this.height(w.x, w.y) ?? 0, w.y), w.turn, 0.85, TRADES[i % TRADES.length], i + t.id, w.moving);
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
