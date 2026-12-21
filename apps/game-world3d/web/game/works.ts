/// <reference lib="dom" />
/**
 * What the player builds, drawn in the 3D world: the buildings and their sites, the ghost of the
 * one about to be placed, the paths (trodden earth that joins by itself), the citizens at work and
 * a flag on each post, workshop and site (green works, yellow waits, red stuck, blue site). It only shows the state, never changes it.
 *
 * The rules count in tiles; tile (x, y) covers [x, x + 1] × [y, y + 1] on the ground (`tileShift` = 0.5).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { flows } from "@iso-engine/game/flows.ts";
import { tileKey } from "@iso-engine/game/graph.ts";
import type { BuildDef, Citizen, GameState, Placed, Point, Rules } from "@iso-engine/game/types.ts";
import { blend } from "../../../../libs/3d-web/character/pose.ts";
import type { Pose } from "../../../../libs/3d-web/character/types.ts";
import { CITY_FOLK } from "../../../../libs/3d-web/character/species.ts";
import { type Fire, Fires } from "../../../../libs/3d-web/look/fire.ts";
import { type Character, disposeCharacter, makeCharacter } from "../actors.ts";
import type { BuildingMesh } from "../buildings.ts";
import type { ChunkWorld } from "../chunks.ts";
import { isOre } from "../flora.ts";
import { footprint, footprintSize, placeable, PLACEABLES } from "../placeable.ts";
import type { Scene3D } from "../scene.ts";
import { PALETTE } from "../look/palette.ts";
import { colorOf } from "./icons.ts";
import { Badges } from "./badges.ts";
import { logRoads } from "./logPath.ts";
import { type Box, type Disc, pushOut, type Solids } from "./solids.ts";
import { pathStrength } from "./trails.ts";
import { FLAG_SIZE, flagMaterial } from "./flags.ts";
import { lookOf } from "./status.ts";
import { touches } from "./routing.ts";
import { PICTURES, Sprite } from "./sprites.ts";

/** Steepest ground under a building, from its lowest to its highest corner (3D units). */
const MAX_SLOPE = 0.75;
/** Points per tile side of the drawn paths. */
const FINE = 5;

/** The camp's three kinds of huts: building number `n` gets one, always the same. */
const HUTS = ["hutte", "hutte_tipi", "hutte_mammouth"];

/** The model of a building of the rules (number `n` when it is known), or null: it cannot be placed yet. */
export function modelOf(def: BuildDef, n = 0): string | null {
  const id = def.building === "campement_a" ? HUTS[n % HUTS.length] : def.building;
  return PLACEABLES.some((p) => p.id === id) ? id : null;
}

/** The tiles a building takes when the mouse is at `at` (3D point): centred on it. */
export function cellsAt(model: string, at: { x: number; z: number }): Point[] {
  const { w, h } = footprintSize(model);
  return footprint(model, { x: Math.round(at.x - w / 2), y: Math.round(at.z - h / 2) });
}

interface Shown {
  key: string;
  mesh: THREE.Mesh;
  /** Its picture, seen from above in place of the model. */
  sprite: Sprite | null;
  fires: Fire[];
}

interface Walker {
  char: Character;
  frames: Pose[];
  anim: string;
  clock: number;
  load: THREE.Mesh;
}

/** A patch of tiles on the ground, seen through what stands on it. */
function flat(color: number, opacity: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 14;
  m.frustumCulled = false;
  m.visible = false;
  return m;
}

export class Works {
  readonly group = new THREE.Group();
  private shown = new Map<number, Shown>();
  private walkers = new Map<number, Walker>();
  private fires = new Fires();
  private badges = new Badges();
  /** The inside of the huts, on the ground. */
  private huts: Box[] = [];
  private lights = new Map<number, THREE.Sprite>();
  private ghostMesh: THREE.Mesh | null = null;
  private ghostKey = "";
  private ghostSprite: Sprite | null = null;
  private ghostMat = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.72, depthWrite: false });
  private zoneArea = flat(0x6fc4ff, 0.16);
  private zoneMarks = flat(0xffd36b, 0.42);
  private zoneEdge = flat(0x9ad8ff, 0.95);
  private ghostCells = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  /** Le tracé en cours : rondins fantômes bleus, cases rouges, contour vert des bâtiments reliés. */
  private routeLogs: THREE.InstancedMesh | null = null;
  private routeKey = "";
  /** Les cases de terre du tracé à venir : à plat, en bleu (les rondins ne servent qu'aux ponts). */
  private goodCells = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x5aa9ff, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  private linkBox = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x5bd66b, depthTest: false, transparent: true }));
  private paths: THREE.Mesh | null = null;
  private logs: THREE.InstancedMesh | null = null;
  private pathKey = "";
  private pathEpoch = "";
  private clock = 0;
  private world: ChunkWorld;

  constructor(private scene: Scene3D) {
    this.world = scene.world;
    this.ghostCells.renderOrder = 15;
    this.ghostCells.frustumCulled = false;
    this.ghostCells.visible = false;
    this.linkBox.renderOrder = 19;
    this.linkBox.frustumCulled = false;
    this.linkBox.visible = false;
    this.goodCells.renderOrder = 16;
    this.goodCells.frustumCulled = false;
    this.goodCells.visible = false;
    this.group.add(this.fires.group, this.badges.group, this.ghostCells, this.goodCells, this.linkBox, this.zoneArea, this.zoneMarks, this.zoneEdge);
  }

  /** Lowest, highest and mean ground of a set of tiles, and whether water or a building of the world is there. Null: not loaded. */
  groundOf(cells: Point[]): { y: number; slope: number; dry: boolean } | null {
    let lo = Infinity, hi = -Infinity, sum = 0, n = 0, dry = true;
    for (const c of cells) {
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const g = this.world.groundAt(c.x + dx, c.y + dy);
        if (!g) return null;
        lo = Math.min(lo, g.y);
        hi = Math.max(hi, g.y);
        sum += g.y;
        n++;
        dry &&= g.dry;
      }
    }
    return n ? { y: sum / n, slope: hi - lo, dry } : null;
  }

  /** Why the ground refuses a building, as a text code of the rules, or null. */
  blocked(cells: Point[]): string | null {
    const g = this.groundOf(cells);
    if (!g || !g.dry) return "water_here";
    if (g.slope > MAX_SLOPE) return "too_steep";
    for (const c of cells) {
      const p = this.world.plantAt(c.x, c.y);
      if (p && p.sheet === "VoxRock" && !isOre(p.label)) return "plant_in_way"; // a tree is felled by the building, a rock is not
    }
    return null;
  }

  // ---------- the ghost ----------

  /** The building about to be placed (null: none); `ok`: the rules would accept it. */
  ghost(model: string | null, cells: Point[] = [], r = 0, ok = true, build = ""): void {
    const painted = !!model && PICTURES.has(build) && this.scene.player.view === "top", key = model ? `${model}|${r}|${painted ? ok : ""}` : "";
    if (key !== this.ghostKey) {
      this.ghostKey = key;
      if (this.ghostMesh) {
        this.group.remove(this.ghostMesh);
        this.ghostMesh.geometry.dispose();
        this.ghostMesh = null;
      }
      if (this.ghostSprite) {
        this.group.remove(this.ghostSprite.root);
        this.ghostSprite.dispose();
        this.ghostSprite = null;
      }
      if (painted) {
        this.ghostSprite = new Sprite(build, 1, ok ? 0xb8ffa0 : 0xff8a78);
        this.group.add(this.ghostSprite.root);
      } else if (model) {
        this.ghostMesh = new THREE.Mesh(geometryOf(placeable(model, { x: 0, y: 0, r, seed: 1 })), this.ghostMat);
        this.ghostMesh.renderOrder = 16;
        this.group.add(this.ghostMesh);
      }
    }
    this.ghostCells.visible = !!model && cells.length > 0;
    if (this.ghostSprite) {
      const at = cells.length ? this.groundOf(cells) : null;
      this.ghostSprite.root.visible = !!at;
      if (!at) return;
      this.ghostSprite.place(cells, at.y + at.slope * 0.35);
      this.ghostSprite.turn(this.scene.camera);
      return this.squares(cells, ok ? 0x86e86a : 0xff5a48);
    }
    if (!this.ghostMesh) return;
    const g = cells.length ? this.groundOf(cells) : null;
    this.ghostMesh.visible = !!g;
    if (!g) return;
    this.ghostMesh.position.set(cells[0].x + 0.5, g.y + 0.03 + g.slope * 0.35, cells[0].y + 0.5);
    this.ghostMat.color.setHex(ok ? 0x86e86a : 0xff5a48);
    this.squares(cells, ok ? 0x86e86a : 0xff5a48);
  }

  /**
   * What a building reaches (null: nothing): its area as one tinted patch with a border that follows the tiles, the
   * tiles where there is something to take, brighter, and a frame round each building it is linked to.
   */
  zone(z: { area: Point[]; marks: Point[]; links: Point[][] } | null): void {
    this.zoneArea.visible = this.zoneMarks.visible = this.zoneEdge.visible = !!z;
    if (!z) return;
    const h = (x: number, y: number) => (this.world.groundAt(x, y)?.y ?? 0) + 0.05;
    const patch = (cells: Point[], m: number) => {
      const pos: number[] = [];
      for (const c of cells) {
        const a = c.x + m, b = c.y + m, d = c.x + 1 - m, e = c.y + 1 - m;
        for (const [x, y] of [[a, b], [a, e], [d, e], [a, b], [d, e], [d, b]]) pos.push(x, h(x, y), y);
      }
      return new THREE.Float32BufferAttribute(pos, 3);
    };
    this.zoneArea.geometry.setAttribute("position", patch(z.area, 0));
    this.zoneMarks.geometry.setAttribute("position", patch(z.marks, 0.12));
    const line: number[] = [], w = 0.05;
    // the border: a thin strip on each side of a tile that has no neighbour in the set
    const border = (cells: Point[]) => {
      const inside = new Set(cells.map((c) => tileKey(c.x, c.y)));
      const strip = (x0: number, y0: number, x1: number, y1: number) => {
        for (const [x, y] of [[x0, y0], [x0, y1], [x1, y1], [x0, y0], [x1, y1], [x1, y0]]) line.push(x, h(x, y) + 0.02, y);
      };
      for (const { x, y } of cells) {
        if (!inside.has(tileKey(x, y - 1))) strip(x - w, y - w, x + 1 + w, y + w);
        if (!inside.has(tileKey(x, y + 1))) strip(x - w, y + 1 - w, x + 1 + w, y + 1 + w);
        if (!inside.has(tileKey(x - 1, y))) strip(x - w, y - w, x + w, y + 1 + w);
        if (!inside.has(tileKey(x + 1, y))) strip(x + 1 - w, y - w, x + 1 + w, y + 1 + w);
      }
    };
    border(z.area);
    z.links.forEach(border);
    this.zoneEdge.geometry.setAttribute("position", new THREE.Float32BufferAttribute(line, 3));
  }

  /** Coloured tiles on the ground (under the ghost, or where a path is about to go). */
  squares(cells: Point[], color: number): void {
    const pos: number[] = [];
    const y = (x: number, z: number) => (this.world.groundAt(x, z)?.y ?? 0) + 0.06;
    for (const c of cells) {
      const [a, b, x1, z1] = [c.x + 0.04, c.y + 0.04, c.x + 0.96, c.y + 0.96];
      const q = [[a, b], [a, z1], [x1, z1], [a, b], [x1, z1], [x1, b]];
      for (const [x, z] of q) pos.push(x, y(x, z), z);
    }
    this.ghostCells.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    (this.ghostCells.material as THREE.MeshBasicMaterial).color.setHex(color);
    this.ghostCells.visible = cells.length > 0;
  }

  /**
   * Le tracé d'un chemin en cours (null : rien). `good` : les cases qui seront posées (rondins fantômes bleus) ;
   * `bad` : les cases gênées (rouges) ; `erase` : on efface (cases rouges, pas de rondins) ;
   * `links` : les bâtiments qui seront reliés (un contour carré vert chacun).
   */
  showRoute(r: { good: Point[]; bad: Point[]; wet: Point[]; erase: boolean; links: Point[][]; on: (x: number, y: number) => boolean } | null): void {
    const key = r ? JSON.stringify([r.good, r.bad, r.wet, r.erase, r.links]) : "";
    if (key === this.routeKey) return;
    this.routeKey = key;
    if (this.routeLogs) {
      this.group.remove(this.routeLogs);
      this.routeLogs.dispose();
      this.routeLogs = null;
    }
    this.linkBox.visible = false;
    this.goodCells.visible = false;
    if (!r) return this.squares([], 0);
    this.squares(r.erase ? r.good : r.bad, 0xff5a48);
    if (!r.erase) {
      // la terre : des cases bleues à plat ; l'eau : des rondins (un pont)
      const wetKeys = new Set(r.wet.map((t) => tileKey(t.x, t.y)));
      const dry = r.good.filter((t) => !wetKeys.has(tileKey(t.x, t.y)));
      const pos: number[] = [];
      const gy = (x: number, z: number) => (this.world.groundAt(x, z)?.y ?? 0) + 0.07;
      for (const c of dry) {
        const [a, b, x1, z1] = [c.x + 0.06, c.y + 0.06, c.x + 0.94, c.y + 0.94];
        for (const [x, z] of [[a, b], [a, z1], [x1, z1], [a, b], [x1, z1], [x1, b]]) pos.push(x, gy(x, z), z);
      }
      this.goodCells.geometry.dispose();
      this.goodCells.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      this.goodCells.visible = pos.length > 0;
    }
    if (!r.erase && r.wet.length) {
      const set = new Set(r.wet.map((t) => tileKey(t.x, t.y)));
      const logs = logRoads(r.wet, (x, y) => set.has(tileKey(x, y)) || r.on(x, y), (x, z) => this.world.groundAt(x, z)?.y ?? 0, false);
      if (logs) {
        const white = new THREE.Color(0xffffff);
        for (let i = 0; i < logs.count; i++) logs.setColorAt(i, white);
        logs.material = GHOST_LOGS;
        logs.renderOrder = 17;
        this.routeLogs = logs;
        this.group.add(logs);
      }
    }
    const pos: number[] = [];
    const y = (x: number, z: number) => (this.world.groundAt(x, z)?.y ?? 0) + 0.12;
    for (const cells of r.links) {
      const x0 = Math.min(...cells.map((c) => c.x)) - 0.06, x1 = Math.max(...cells.map((c) => c.x)) + 1.06;
      const z0 = Math.min(...cells.map((c) => c.y)) - 0.06, z1 = Math.max(...cells.map((c) => c.y)) + 1.06;
      for (const [a, b, c, d] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) pos.push(a, y(a, b), b, c, y(c, d), d);
    }
    this.linkBox.geometry.dispose();
    this.linkBox.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    this.linkBox.visible = pos.length > 0;
  }

  // ---------- the state ----------

  /** Shows `s`: call it often, only what changed is drawn again. */
  sync(s: GameState, rules: Rules): void {
    let changed = false;
    const seen = new Set<number>();
    for (const p of s.placed) {
      seen.add(p.id);
      const def = rules.builds.find((b) => b.id === p.build), model = def && modelOf(def, p.id);
      if (!def || !model) continue;
      const fill = p.built
        ? def.role === "depot" || def.workshop
          ? Math.min(100, Math.round((4 * p.store.reduce((n, x) => n + x.n, 0)) / Math.max(1, def.capacity ?? def.workshop?.outCap ?? 20)) * 25)
          : 100
        : Math.round(p.progress * 10) * 10;
      const key = `${p.build}|${p.built}|${fill}|${p.r}`;
      const old = this.shown.get(p.id);
      if (old?.key === key) continue;
      const g = this.groundOf(p.cells);
      if (!g) continue; // its ground is not loaded yet: next time
      if (old) this.drop(p.id, old);
      const m = p.built
        ? placeable(model, { x: 0, y: 0, r: p.r, seed: p.id, fill })
        : placeable("chantier", { x: 0, y: 0, r: 0, seed: p.id, fill, size: footprintSize(model).w });
      const mesh = new THREE.Mesh(geometryOf(m), this.scene.realMaterial);
      mesh.position.set(p.cells[0].x + 0.5, g.y + 0.03 + g.slope * 0.35, p.cells[0].y + 0.5);
      mesh.castShadow = mesh.receiveShadow = this.scene.effects.shadows;
      mesh.name = p.build;
      this.group.add(mesh);
      const fires: Fire[] = [];
      for (let i = 0; i < m.fires.length; i += 4) {
        fires.push({ x: mesh.position.x + m.fires[i], y: g.y + m.fires[i + 1], z: mesh.position.z + m.fires[i + 2], size: m.fires[i + 3] });
      }
      let sprite: Sprite | null = null;
      if (PICTURES.has(p.build)) {
        sprite = new Sprite(p.build, p.built ? 1 : Math.max(0, Math.round(p.progress * 10) / 10));
        sprite.place(p.cells, g.y + g.slope * 0.35);
        this.group.add(sprite.root);
      }
      this.shown.set(p.id, { key, mesh, sprite, fires });
      changed = true;
    }
    for (const [id, o] of [...this.shown]) {
      if (seen.has(id)) continue;
      this.drop(id, o);
      changed = true;
    }
    if (changed) this.wasTop = null;
    this.face();
    this.badges.sync(s, rules, (p) => this.shown.get(p.id)?.mesh.position ?? null);
    this.syncPaths(s);
    this.syncLights(s, rules);
  }

  private wasTop: boolean | null = null;

  /** From above the pictures stand for the models, and face the camera; on foot the models are back. */
  private face(): void {
    const top = this.scene.player.view === "top";
    if (top !== this.wasTop) {
      this.wasTop = top;
      for (const o of this.shown.values()) {
        o.mesh.visible = !(top && o.sprite);
        if (o.sprite) o.sprite.root.visible = top;
      }
      // a painted fire has its flames already
      this.fires.set([...this.shown.values()].flatMap((o) => (top && o.sprite ? [] : o.fires)));
    }
    if (top) for (const o of this.shown.values()) o.sprite?.turn(this.scene.camera);
  }

  private drop(id: number, o: Shown): void {
    if (o.sprite) {
      this.group.remove(o.sprite.root);
      o.sprite.dispose();
    }
    this.group.remove(o.mesh);
    o.mesh.geometry.dispose();
    this.shown.delete(id);
  }

  /** The paths: a fine sheet over the ground, opaque where people walk, its edge soft and uneven. */
  private syncPaths(s: GameState): void {
    const keys = Object.keys(s.paths), key = keys.join(" ");
    // the ground may be drawn again with more detail: the sheet follows it
    const epoch = `${this.world.plantsEpoch}`;
    if (key === this.pathKey && (epoch === this.pathEpoch || !keys.length)) return;
    this.pathKey = key;
    this.pathEpoch = epoch;
    if (this.paths) {
      this.group.remove(this.paths);
      this.paths.geometry.dispose();
      this.paths = null;
    }
    if (this.logs) {
      this.group.remove(this.logs);
      this.logs.dispose();
      this.logs = null;
    }
    if (!keys.length) return;
    const on = (x: number, y: number) => !!s.paths[tileKey(x, y)];
    const near = new Set<string>();
    for (const k of keys) {
      const [x, y] = k.split(",").map(Number);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near.add(tileKey(x + dx, y + dy));
    }
    const pos: number[] = [], col: number[] = [], index: number[] = [];
    for (const k of near) {
      const [x, y] = k.split(",").map(Number);
      const first = pos.length / 3, a: number[] = [];
      for (let j = 0; j <= FINE; j++) {
        for (let i = 0; i <= FINE; i++) {
          const px = x + i / FINE, pz = y + j / FINE;
          a.push(pathStrength(px, pz, on));
          pos.push(px, (this.world.groundAt(px, pz)?.y ?? 0) + 0.035, pz);
        }
      }
      if (!a.some((v) => v > 0)) {
        pos.length = first * 3;
        continue;
      }
      for (let i = 0; i < a.length; i++) {
        col.push(1, 1, 1, a[i]);
      }
      for (let j = 0; j < FINE; j++) {
        for (let i = 0; i < FINE; i++) {
          const v = first + j * (FINE + 1) + i;
          index.push(v, v + FINE + 1, v + 1, v + 1, v + FINE + 1, v + FINE + 2);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
    g.setIndex(index);
    g.computeVertexNormals();
    this.paths = new THREE.Mesh(g, PATH_MATERIAL);
    this.paths.receiveShadow = true;
    this.paths.renderOrder = 1;
    this.group.add(this.paths);
    const tiles = keys.map((k) => k.split(",").map(Number)).map(([x, y]) => ({ x, y }));
    // trails are bare earth; logs only make the bridges
    const laid = tiles.filter((t) => s.bridges?.[tileKey(t.x, t.y)]);
    this.logs = logRoads(laid, on, (x, z) => this.world.groundAt(x, z)?.y ?? 0, this.scene.effects.shadows);
    if (this.logs) this.group.add(this.logs);
  }

  /** Un fanion au coin nord-est de chaque poste, atelier, réserve bloquée et chantier. Son humeur vient de `lookOf`. */
  private syncLights(s: GameState, rules: Rules): void {
    const want = new Map<number, { look: NonNullable<ReturnType<typeof lookOf>>; key: string }>();
    for (const f of flows(s, rules).buildings) {
      const look = lookOf(f, rules.builds.find((d) => d.id === f.build), rules);
      let mood = look;
      // un bâtiment bâti sans chemin qui le touche : fanion jaune (l'info-bulle dit « aucun chemin »)
      const placed = s.placed.find((p) => p.id === f.id), def = rules.builds.find((d) => d.id === f.build);
      if (!mood && placed?.built && (def?.role === "home" || def?.role === "depot") && !touches(placed.cells, (c) => !!s.paths[tileKey(c.x, c.y)])) mood = { mood: "wait", item: null };
      if (mood) want.set(f.id, { look: mood, key: `${mood.mood}|${mood.item ?? ""}` });
    }
    for (const [id, m] of [...this.lights]) {
      if (want.has(id) && this.shown.has(id)) continue;
      this.group.remove(m);
      this.lights.delete(id);
    }
    for (const [id, w] of want) {
      const p = s.placed.find((x) => x.id === id);
      if (!p || !this.shown.has(id)) continue;
      let m = this.lights.get(id);
      if (!m) {
        m = new THREE.Sprite(flagMaterial(w.look));
        m.center.set(0.125, 0); // le pied du mât est sur le coin
        m.scale.setScalar(FLAG_SIZE);
        // coin nord-est : x le plus grand + 1, y le plus petit (le haut de l'écran est -z)
        const x = Math.max(...p.cells.map((c) => c.x)) + 1, z = Math.min(...p.cells.map((c) => c.y));
        m.position.set(x, (this.world.groundAt(x, z)?.y ?? 0) + 0.03, z);
        m.renderOrder = 18;
        this.group.add(m);
        this.lights.set(id, m);
        m.userData.key = "";
      }
      if (m.userData.key !== w.key) {
        m.userData.key = w.key;
        m.material = flagMaterial(w.look);
      }
    }
  }

  // ---------- each frame ----------

  update(dt: number, s: GameState, rules: Rules): void {
    this.huts = s.placed.filter((p) => p.built && rules.builds.find((b) => b.id === p.build)?.houses).map((p) => ({
      x0: Math.min(...p.cells.map((c) => c.x)) + 0.3, z0: Math.min(...p.cells.map((c) => c.y)) + 0.3,
      x1: Math.max(...p.cells.map((c) => c.x)) + 0.7, z1: Math.max(...p.cells.map((c) => c.y)) + 0.7,
    }));
    this.clock += dt;
    this.face();
    this.fires.update(this.scene.player.pos, performance.now() / 1000);
    const seen = new Set<number>();
    for (const z of s.citizens) {
      seen.add(z.id);
      this.walk(z, dt, rules.settings.citizenSpeed);
    }
    for (const [id, w] of [...this.walkers]) {
      if (seen.has(id)) continue;
      this.group.remove(w.char.root);
      disposeCharacter(w.char.root);
      this.walkers.delete(id);
    }
  }

  /** A citizen glides to where the rules say it is (they tick 4 times a second), and moves its legs. */
  private walk(z: Citizen, dt: number, speed: number): void {
    const x = z.x + 0.5, zz = z.y + 0.5, size = this.scene.player.drawnSize;
    let w = this.walkers.get(z.id);
    if (!w) {
      const char = makeCharacter(CITY_FOLK[z.id % CITY_FOLK.length]);
      char.root.position.set(x, this.world.groundAt(x, zz)?.y ?? 0, zz);
      const load = new THREE.Mesh(LOAD_GEO, new THREE.MeshLambertMaterial());
      load.castShadow = true;
      // on the back, in character heights
      load.position.set(0, 0.66 / char.fit, -0.2 / char.fit);
      load.scale.setScalar(1 / char.fit);
      char.root.add(load);
      char.root.traverse((o) => (o.castShadow = true));
      this.group.add(char.root);
      this.walkers.set(z.id, w = { char, frames: [], anim: "", clock: z.id, load });
    }
    const root = w.char.root, dx = x - root.position.x, dz = zz - root.position.z, d = Math.hypot(dx, dz);
    root.scale.setScalar(w.char.fit * size);
    let moved = 0;
    if (d > 4) root.position.set(x, 0, zz);
    else if (d > 0.01) {
      // a little faster when it is late, so it never lags far behind
      moved = Math.min(d, dt * speed * (d > 0.5 ? 1.5 : 1));
      root.position.x += (dx / d) * moved;
      root.position.z += (dz / d) * moved;
      const turn = ((Math.atan2(dx, dz) - root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      root.rotation.y += turn * Math.min(1, dt * 10);
    }
    // they go round the trunks; one that has entered its hut is not seen
    const trunks = this.world.trunksNear(root.position.x, root.position.z, 1);
    if (trunks.length) {
      const free = pushOut({ discs: trunks, boxes: [] }, root.position.x, root.position.z, 0.16);
      root.position.x = free.x;
      root.position.z = free.z;
    }
    root.visible = !this.huts.some((h) => root.position.x > h.x0 && root.position.x < h.x1 && root.position.z > h.z0 && root.position.z < h.z1);
    const y = (this.world.groundAt(root.position.x, root.position.z)?.y ?? 0) - w.char.feet * size;
    root.position.y += (y - root.position.y) * (d > 4 ? 1 : Math.min(1, dt * 12));
    const anim = moved > 0 ? "Walk" : (z.phase === "build" || (z.phase === "gather" && !z.why)) && w.char.presets[WORK] ? WORK : "Idle";
    if (anim !== w.anim) {
      w.anim = anim;
      w.frames = w.char.decorate(w.char.presets[anim]());
    }
    w.clock += dt * (anim === "Walk" ? (4 * speed) / (w.char.stride.Walk * size) : anim === WORK ? 6 : 3);
    const i = Math.floor(w.clock) % w.frames.length;
    blend(w.char.rig.joints, w.char.rig.jointNames, w.frames[i], w.frames[(i + 1) % w.frames.length], w.clock % 1);
    w.load.visible = !!z.carry?.n;
    if (z.carry?.n) (w.load.material as THREE.MeshLambertMaterial).color.set(colorOf(z.carry.id));
  }

  /** What nobody walks through near (x, z): trunks, buildings, and (for the player) the citizens. */
  solidsNear(s: GameState, x: number, z: number, people = true): Solids {
    const boxes = s.placed.filter((p) => p.built).flatMap((p) => {
      const x0 = Math.min(...p.cells.map((c) => c.x)), z0 = Math.min(...p.cells.map((c) => c.y)), x1 = Math.max(...p.cells.map((c) => c.x)) + 1, z1 = Math.max(...p.cells.map((c) => c.y)) + 1;
      // a building leaves a little of its tiles free: people pass between two of them
      const m = 0.18;
      return x < x0 - 2 || x > x1 + 2 || z < z0 - 2 || z > z1 + 2 ? [] : [{ x0: x0 + m, z0: z0 + m, x1: x1 - m, z1: z1 - m }];
    });
    const discs: Disc[] = this.world.trunksNear(x, z, 1.5);
    if (people) {
      for (const w of this.walkers.values()) {
        const at = w.char.root.position;
        if (w.char.root.visible && Math.hypot(at.x - x, at.z - z) < 2) discs.push({ x: at.x, z: at.z, r: 0.17 });
      }
    }
    return { discs, boxes };
  }

  /** The place of a building on the screen helpers: its middle, a little up. */
  topOf(p: Placed): THREE.Vector3 | null {
    const o = this.shown.get(p.id);
    return o ? o.mesh.position.clone().add(new THREE.Vector3(0.5, 1, 0.5)) : null;
  }

  /** Another world, or no game: everything goes. */
  clear(): void {
    for (const [id, o] of [...this.shown]) this.drop(id, o);
    for (const w of this.walkers.values()) {
      this.group.remove(w.char.root);
      disposeCharacter(w.char.root);
    }
    this.walkers.clear();
    for (const m of this.lights.values()) this.group.remove(m);
    this.lights.clear();
    if (this.paths) {
      this.group.remove(this.paths);
      this.paths.geometry.dispose();
      this.paths = null;
    }
    if (this.logs) {
      this.group.remove(this.logs);
      this.logs.dispose();
      this.logs = null;
    }
    this.pathKey = "";
    this.fires.set([]);
    this.ghost(null);
    this.showRoute(null);
  }
}

/** Les rondins fantômes du tracé : bleus, un peu transparents, vus à travers les arbres. */
const GHOST_LOGS = new THREE.MeshBasicMaterial({ color: 0x5aa9ff, transparent: true, opacity: 0.8, depthTest: false });

/** The gesture of a citizen at its post. */
const WORK = "Pickup";
const LOAD_GEO = new THREE.IcosahedronGeometry(0.2, 1);
/** The camp's trodden earth: stains, worn patches, pebbles, and a ragged darker edge (as the roads of groundFx.ts). */
const PATH_MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
PATH_MATERIAL.onBeforeCompile = (sh) => {
  sh.uniforms.uEarth = { value: new THREE.Color(PALETTE.road.earth) };
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPlace;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlace = position.xz;");
  sh.fragmentShader = sh.fragmentShader
    .replace("#include <common>", `#include <common>
varying vec2 vPlace;
uniform vec3 uEarth;
float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(pHash(i), pHash(i + vec2(1.0, 0.0)), u.x), mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`)
    .replace("#include <color_fragment>", `
  vec2 t = vPlace;
  float edge = vColor.a + (pNoise(t * 5.0) - 0.5) * 0.22 + (pNoise(t * 17.0) - 0.5) * 0.12;
  vec3 e = uEarth * (0.82 + 0.36 * (pNoise(t * 1.3) * 0.6 + pNoise(t * 4.7 + 3.0) * 0.4));
  e *= 1.0 + (pNoise(t * 26.0) - 0.5) * 0.26;
  e *= 1.0 - 0.16 * smoothstep(0.55, 0.75, pNoise(t * 2.3 + 40.0) * 0.6 + pNoise(t * 6.1 + 13.0) * 0.4);
  e = mix(e, uEarth * 0.6, (1.0 - smoothstep(0.53, 0.6, edge)) * 0.85);
  diffuseColor.rgb = e;
  diffuseColor.a = smoothstep(0.47, 0.52, edge);`);
};

function geometryOf(m: BuildingMesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute("color", new THREE.BufferAttribute(m.colors, 3));
  g.setAttribute("aFx", new THREE.BufferAttribute(m.fx, 4));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.computeBoundingSphere();
  return g;
}
