/**
 * What the rules' state says of the world's life, drawn in 3D: the weather, the
 * pools of light, the rails, belts and wires, the vehicles between towns, the
 * carrier robots, and the launch of the rocket. Rule tiles are centred half a
 * tile further in 3D (like the buildings).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { weatherAt } from "@iso-engine/game/weather.ts";
import { areaSize, fogOn, revealed } from "@iso-engine/game/fog.ts";
import type { GameEvent, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import type { Line } from "@iso-game/3d/belts.ts";
import type { Mover, MoverLook } from "@iso-game/3d/movers.ts";
import type { LightPool } from "@iso-game/3d/lights.ts";
import type { Point } from "@iso-game/3d/path.ts";
import { placeable } from "@iso-game/3d/placeable.ts";
import { quayReach } from "@iso-engine/game/waterway.ts";
import { BoatLinks } from "./boatLinks.ts";
import type { Scene3D } from "@iso-game/3d/scene.ts";

/** Seconds between two looks at what rarely changes (lines, lights, weather). */
const SLOW = 0.5;
/** Seconds a vehicle takes for 10 tiles when its link says nothing. */
const TRIP = 20;

/** The looks that draw a link of this kind (a train pulls a wagon). */
export function looksOf(kind: string): MoverLook[] {
  if (/boat/.test(kind)) return []; // on the water: boatLinks.ts
  if (/train/.test(kind)) return ["locomotive", "wagon"];
  if (/plane/.test(kind)) return ["avion"];
  return ["charrette"];
}

/** Where on its way a vehicle is at `time`: there and back. */
export const shuttle = (time: number, trip: number): number => {
  const k = (time / Math.max(1, trip)) % 2;
  return k <= 1 ? k : 2 - k;
};

const middle = (p: Placed) => ({
  x: p.cells.reduce((n, c) => n + c.x, 0) / p.cells.length + 0.5,
  z: p.cells.reduce((n, c) => n + c.y, 0) / p.cells.length + 0.5,
});

export class Network {
  private due = 0;
  private drawn = "";
  private lit = "";
  private roads: Point[][] = [];
  private boats: BoatLinks;
  /** The storm of an outing is coming: rain whatever the weather says. */
  storm = false;
  private pad: { group: THREE.Group; hidden: THREE.Object3D | null } | null = null;

  constructor(private scene: Scene3D, private works: THREE.Object3D) {
    this.boats = new BoatLinks((tiles) => tiles.filter((t) => scene.world.wetTile(t.x, t.y)));
  }

  private y = (x: number, z: number) => this.scene.world.groundAt(x, z)?.y ?? 0;
  private at = (x: number, z: number): Point => ({ x, z, y: this.y(x, z) });

  /** Once per frame. */
  update(dt: number, s: GameState, rules: Rules): void {
    this.due -= dt;
    if (this.due <= 0) {
      this.due = SLOW;
      this.weather(s, rules);
      this.lights(s, rules);
      this.lines(s, rules);
      // rule tiles: half a tile before the 3D point
      this.scene.setFogOfWar(fogOn(rules) ? this.seen(s, rules) : null);
    }
    this.vehicles(s, rules);
  }

  /** A tile's middle on the water, in 3D. */
  private at2 = (x: number, z: number): Point => this.at(x + 0.5, z + 0.5);

  /** The path tiles laid on water: no boat passes under them. */
  private bridges(s: GameState): Set<string> {
    return new Set(Object.keys(s.bridges));
  }

  private areas = new Map<string, boolean>();
  private areasOf = "";
  private sight: ((x: number, y: number) => boolean) | null = null;
  private now: { s: GameState; rules: Rules } | null = null;

  /** Is the tile revealed? The rules answer by area, and each answer costs a look at every building: asked once an area. */
  private seen(s: GameState, rules: Rules): (x: number, y: number) => boolean {
    this.now = { s, rules };
    const sig = `${s.age}|${s.placed.length}|${s.placed.filter((p) => p.built).length}|${Object.keys(s.seen_areas ?? {}).length}`;
    if (sig !== this.areasOf) this.areas.clear(), this.areasOf = sig;
    return this.sight ??= (x, y) => {
      const { s, rules } = this.now!, size = areaSize(rules), tx = Math.floor(x), ty = Math.floor(y);
      const key = `${Math.floor(tx / size)},${Math.floor(ty / size)}`;
      let v = this.areas.get(key);
      if (v === undefined) this.areas.set(key, v = revealed(s, rules, tx, ty));
      return v;
    };
  }

  private weather(s: GameState, rules: Rules): void {
    const from = rules.settings.weatherFrom ?? Infinity;
    const w = rules.weather && s.age >= from ? weatherAt(s.seed, s.time, rules, s.clockStart) : { kind: "clear" as const, power: 0 };
    if (this.storm) this.scene.setWeather("rain", 1);
    else this.scene.setWeather(w.kind, w.power);
  }

  private lights(s: GameState, rules: Rules): void {
    const pools: LightPool[] = [];
    for (const p of s.placed) {
      const light = p.built && rules.builds.find((b) => b.id === p.build)?.light;
      if (!light) continue;
      const m = middle(p);
      pools.push({ x: m.x, y: this.y(m.x, m.z), z: m.z, radius: light.radius });
    }
    // the same places: nothing to build again
    const sig = pools.map((p) => `${p.x},${p.y.toFixed(1)},${p.z},${p.radius}`).join(";");
    if (sig === this.lit) return;
    this.lit = sig;
    this.scene.setLights(pools);
  }

  /** Rails between neighbour rail tiles, the belts' own tiles, wires between poles that touch. */
  private lines(s: GameState, rules: Rules): void {
    const rails = Object.keys(s.paths).filter((k) => s.paths[k] === "rail" || s.paths[k] === "erail");
    const poles = s.placed.flatMap((p) => {
      const pole = p.built && rules.builds.find((b) => b.id === p.build)?.pole;
      return pole ? [{ ...middle(p), radius: pole.radius }] : [];
    });
    const belts = s.belts ?? [];
    const sig = `${rails.join(";")}|${belts.map((b) => b.tiles.join(";")).join("/")}|${poles.map((p) => `${p.x},${p.z}`).join(";")}`;
    if (sig === this.drawn) return;
    this.drawn = sig;
    const tile = (k: string) => {
      const [x, y] = k.split(",").map(Number);
      return this.at(x + 0.5, y + 0.5);
    };
    const out: Line[] = belts.map((b) => ({ kind: "belt" as const, points: b.tiles.map(tile) }));
    const railed = new Set(rails);
    for (const k of rails) {
      const [x, y] = k.split(",").map(Number);
      for (const next of [`${x + 1},${y}`, `${x},${y + 1}`]) if (railed.has(next)) out.push({ kind: "rail", points: [tile(k), tile(next)] });
    }
    poles.forEach((a, i) => {
      for (const b of poles.slice(i + 1)) {
        if (Math.hypot(a.x - b.x, a.z - b.z) <= a.radius + b.radius) out.push({ kind: "wire", points: [this.at(a.x, a.z), this.at(b.x, b.z)] });
      }
    });
    this.scene.belts.set(out);
  }

  private vehicles(s: GameState, rules: Rules): void {
    const movers: Mover[] = [];
    const place = (id: number) => id === 0 ? s.home ?? s.world.arrival : s.towns?.find((t) => t.id === id);
    this.roads = [];
    const levelOf = (id: number) => s.towns?.find((t) => t.id === id)?.level ?? 1;
    for (const link of s.links ?? []) {
      const a = place(link.a), b = place(link.b);
      if (!a || !b) continue;
      const def = rules.links?.find((l) => l.id === link.kind);
      if (def?.water) {
        // no way left (a bridge across): the boats are not drawn
        const way = this.boats.way(a, b, this.bridges(s), quayReach(s.placed));
        if (way) movers.push(...this.boats.movers(link, way, Math.min(3, Math.max(levelOf(link.a), levelOf(link.b))) + Number(s.placed.some((p) => p.built && p.build === "shipyard")), s.age, s.time, this.at2));
        continue;
      }
      const length = Math.hypot(b.x - a.x, b.y - a.y), trip = (def?.tripSeconds ?? TRIP) * Math.max(1, length / 10);
      // one point every few tiles, so the vehicle follows the ground
      const n = Math.max(2, Math.ceil(length / 4));
      const points = Array.from({ length: n + 1 }, (_, i) => this.at(a.x + (b.x - a.x) * i / n + 0.5, a.y + (b.y - a.y) * i / n + 0.5));
      this.roads.push(points);
      const t = shuttle(s.time + link.id * 7, trip), back = ((s.time + link.id * 7) / trip) % 2 > 1;
      const way = back ? [...points].reverse() : points, done = back ? 1 - t : t;
      looksOf(link.kind).forEach((look, i) => movers.push({ id: link.id * 10 + i, look, points: way, t: Math.max(0, done - i * 1.3 / Math.max(1, length)), load: 0xbfa24a }));
    }
    for (const p of s.placed) if (p.built && p.build === "fisher") movers.push(...this.boats.fisher(p.id, p.cells[0], s.time, this.at2));
    for (const r of s.robots ?? []) {
      const here = this.at(r.x + 0.5, r.y + 0.5), next = r.route?.[r.leg];
      const to = next ? this.at(next.x + 0.5, next.y + 0.5) : { ...here, x: here.x + 1 };
      movers.push({ id: r.id, look: "robot_porteur", points: [here, to], t: 0, load: r.carry?.n ? 0x8a5a2b : null });
    }
    this.scene.movers.set(movers);
  }

  /** The rules' events: the rocket leaves when the countdown starts. */
  events(events: GameEvent[], s: GameState, rules: Rules): void {
    if (!events.some((e) => e.type === "launching")) return;
    const pad = s.placed.find((p) => p.built && rules.builds.find((b) => b.id === p.build)?.role === "launchpad");
    if (pad) this.launch(pad);
  }

  /** The pad without its rocket, and the rocket alone, which leaves. */
  private launch(pad: Placed): void {
    const m = middle(pad), y = this.y(m.x, m.z), group = new THREE.Group();
    const mesh = (id: string, x: number, z: number, fill?: number) => {
      const b = placeable(id, { x: 0, y: 0, r: pad.r, seed: pad.id, fill });
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(b.positions, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(b.normals, 3));
      g.setAttribute("color", new THREE.BufferAttribute(b.colors, 3));
      g.setAttribute("aFx", new THREE.BufferAttribute(b.fx, 4));
      g.setIndex(new THREE.BufferAttribute(b.index, 1));
      const out = new THREE.Mesh(g, this.scene.realMaterial);
      out.position.set(x, y, z);
      group.add(out);
      return out;
    };
    // the pad's mesh is placed by its first cell, as `works` does
    mesh("pas_de_tir", pad.cells[0].x + 0.5, pad.cells[0].y + 0.5, 50);
    const rocket = mesh("fusee", m.x, m.z);
    const hidden = this.works.getObjectByName(pad.build) ?? null;
    if (hidden) hidden.visible = false;
    this.pad = { group, hidden };
    this.scene.player.group.parent?.add(group);
    this.scene.launch.start(new THREE.Vector3(m.x, y, m.z), rocket, () => this.clearPad());
  }

  private clearPad(): void {
    if (!this.pad) return;
    this.pad.group.parent?.remove(this.pad.group);
    for (const o of this.pad.group.children as THREE.Mesh[]) o.geometry.dispose();
    if (this.pad.hidden) this.pad.hidden.visible = true;
    this.pad = null;
  }
}
