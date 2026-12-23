/// <reference lib="dom" />
/**
 * What the player builds, drawn in the 3D world: the buildings and their sites, the ghost of the
 * one about to be placed, the paths (trodden earth that joins by itself), the citizens at work and
 * a small dark sign over a building that is stuck (stuckSign.ts), nothing on the others. It only shows the state, never changes it.
 *
 * The rules count in tiles; tile (x, y) covers [x, x + 1] × [y, y + 1] on the ground (`tileShift` = 0.5).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { tileKey } from "@iso-engine/game/graph.ts";
import type { BuildDef, Citizen, GameState, Point, Rules } from "@iso-engine/game/types.ts";
import { type Fire, Fires } from "../../../libs/3d/look/fire.ts";
import type { BuildingMesh } from "@iso-game/3d/buildings.ts";
import { type ChunkWorld, still } from "@iso-game/3d/chunks.ts";
import { isOre } from "@iso-game/3d/flora.ts";
import { footprint, footprintSize, placeable, PLACEABLES } from "@iso-game/3d/placeable.ts";
import type { Scene3D } from "@iso-game/3d/scene.ts";
import { PALETTE } from "@iso-game/3d/look/palette.ts";
import { flowsNow } from "../../../libs/web/gameUi/flowsNow.ts";
import { colorOf } from "../../../libs/web/gameUi/icons.ts";
import { CAPSULE_SMOKE } from "@iso-engine/generator/voxelBuilding/kits/camp_capsule.ts";
import { type Box, type Disc, pushOut, type Solids } from "@iso-game/3d/solids.ts";
import { LevelArrows } from "./levelArrows.ts";
import { Scaffolds } from "./scaffolds.ts";
import { PathSheet } from "./pathSheet.ts";
import { woodPaths, woodStyle } from "./logPath.ts";
import { SIGN_SIZE, signMaterial } from "./stuckSign.ts";
import { lookOf } from "../../../libs/web/gameUi/status.ts";
import { type Family, levelGeometry, TALLER } from "./levelDress.ts";
import { BLOCKS, eraModel, HUTS } from "@iso-engine/game/eraLook.ts";
import { touches } from "../../../libs/web/gameUi/routing.ts";
import { BuildingModels } from "./buildingGeometry.ts";
import { TownBatch } from "./townBatch.ts";
import { groundDecal } from "../../../iso-game/3d/groundDecal.ts";
import { ON_PAVEMENT } from "./streetSheet.ts";
import { atWork, MovingParts } from "../../../libs/3d/movingParts.ts";
import { daylight } from "../../../libs/3d/look/daylight.ts";
import { clockOf, lightHour } from "@iso-engine/game/clock.ts";
import { reducedMotion } from "../../../libs/web/gameUi/launch/endScreen.ts";
import { clipOf, lookOfCitizen } from "./folk.ts";
import { Herd } from "../../../libs/3d/character/people/herd.ts";
import { HEIGHT } from "../../../libs/3d/character/people/character.ts";
import { kit } from "../../../libs/3d/character/people/kit.ts";
import { PEOPLE_WEATHER } from "../../../libs/3d/character/people/matter.ts";
import { WEATHER } from "../../../iso-game/3d/weather.ts";
import { citizenTrade, type Trade } from "@iso-engine/game/trades.ts";

/** Steepest ground under a building, from its lowest to its highest corner (3D units). */
const MAX_SLOPE = 0.75;
/** Points per tile side of the drawn paths. */

/** The model of a building of the rules (number `n` when it is known), or null: it cannot be placed yet. */
export function modelOf(def: BuildDef, n = 0, age = 1): string | null {
  // numbers in a row do not give the same front twice
  const id = def.building === "campement_a" ? HUTS[n % HUTS.length] : def.building === "immeuble_a" ? BLOCKS[n % BLOCKS.length] : eraModel(def, age);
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
  fires: Fire[];
}

/** Time of a frame given to making new building drawings (ms). */
const SYNC_BUDGET = 8;
const UP = new THREE.Vector3(0, 1, 0);

interface Walker {
  /** Where the citizen is drawn and where it looks. */
  pos: THREE.Vector3;
  turn: number;
  /** Drawn in this frame. */
  seen: boolean;
  clock: number;
  /** Tiles walked in this frame. */
  moved: number;
  /** Looked at again now and then (finding the work place takes a search). */
  trade: Trade;
}

/** A patch of tiles on the ground, seen through what stands on it. */
function flat(color: number, opacity: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 14;
  m.frustumCulled = false;
  m.visible = false;
  return m;
}

/** The family of a building's look at levels 2 and 3, and the colour of what it makes. */
const familyOf = (def: BuildDef): Family => def.role === "post" ? "post" : def.role === "depot" ? "depot" : def.role === "workshop" ? "workshop" : "house";
const goodsColor = (rules: Rules, def: BuildDef): string | undefined =>
  rules.items.find((i) => i.id === (def.workshop?.out[0]?.id ?? def.extractor?.item))?.color;

export class Works {
  private eye = new THREE.Matrix4();
  private view = new THREE.Frustum();
  private ball = new THREE.Sphere(new THREE.Vector3(), 0.8);
  private stand = new THREE.Matrix4();
  private tint = new THREE.Color();
  private herd = new Herd();
  private turned = new THREE.Quaternion();
  private big = new THREE.Vector3();
  private age = 1;
  readonly group = new THREE.Group();
  private shown = new Map<number, Shown>();
  private walkers = new Map<number, Walker>();
  private fires = new Fires();
  private moving: MovingParts;
  /** The last flows the moving parts were set from. */
  private workingFrom: unknown = null;
  /** The inside of the huts, on the ground. */
  private huts: Box[] = [];
  private lights = new Map<number, THREE.Sprite>();
  private models = new BuildingModels(geometryOf);
  /** The buildings drawn together, block by block. */
  private town = new TownBatch();
  /** Some buildings wait to be drawn: call `sync` again soon. */
  pending = false;
  private ghostMesh: THREE.Mesh | null = null;
  private ghostKey = "";
  private ghostMat = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.72, depthWrite: false });
  private zoneArea = flat(0x6fc4ff, 0.16);
  private zoneMarks = flat(0xffd36b, 0.42);
  private zoneEdge = flat(0x9ad8ff, 0.95);
  private ghostCells = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  /** Le tracé en cours : rondins fantômes bleus, cases rouges, contour vert des bâtiments reliés. */
  private routeLogs: THREE.Group | null = null;
  private routeKey = "";
  /** Les cases de terre du tracé à venir : à plat, en bleu (les rondins ne servent qu'aux ponts). */
  private goodCells = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x5aa9ff, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  private linkBox = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x5bd66b, depthTest: false, transparent: true }));
  private flagsAt = 0;
  private sheet?: PathSheet;
  private clock = 0;
  private ticks = 0;
  private world: ChunkWorld;

  private scaffolds?: Scaffolds;
  private arrows?: LevelArrows;

  constructor(private scene: Scene3D) {
    this.world = scene.world;
    // hidden with the player on the title, they would change the number of lights: every shader made twice
    scene.keepLights(this.fires.lights);
    this.moving = new MovingParts(scene.realMaterial, () => scene.effects.shadows);
    this.group.matrixAutoUpdate = false; // it never moves (see `still`)
    this.ghostCells.renderOrder = 15;
    this.ghostCells.frustumCulled = false;
    this.ghostCells.visible = false;
    this.linkBox.renderOrder = 19;
    this.linkBox.frustumCulled = false;
    this.linkBox.visible = false;
    this.goodCells.renderOrder = 16;
    this.goodCells.frustumCulled = false;
    this.goodCells.visible = false;
    this.group.add(this.herd.group, this.fires.group, this.ghostCells, this.goodCells, this.linkBox, this.zoneArea, this.zoneMarks, this.zoneEdge, this.moving.group, this.town.group);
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

  /** The buildings as the mouse sees them: their tiles, from the ground to the top of their drawing. */
  boxes(placed: GameState["placed"]): { id: number; cells: Point[]; floor: number; top: number }[] {
    return placed.flatMap((p) => {
      const mesh = this.shown.get(p.id)?.mesh, g = mesh && this.groundOf(p.cells);
      if (!mesh || !g) return [];
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      // a tall flag or a mast must not take the whole screen behind it
      const high = Math.min(2.2, Math.max(0.4, mesh.geometry.boundingBox!.max.y));
      return [{ id: p.id, cells: p.cells, floor: g.y, top: g.y + high }];
    });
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
  ghost(model: string | null, cells: Point[] = [], r = 0, ok = true): void {
    const key = model ? `${model}|${r}` : "";
    if (key !== this.ghostKey) {
      this.ghostKey = key;
      if (this.ghostMesh) {
        this.group.remove(this.ghostMesh);
        this.ghostMesh.geometry.dispose();
        this.ghostMesh = null;
      }
      if (model) {
        this.ghostMesh = new THREE.Mesh(geometryOf(placeable(model, { x: 0, y: 0, r, seed: 1 })), this.ghostMat);
        this.ghostMesh.renderOrder = 16;
        this.group.add(this.ghostMesh);
      }
    }
    this.ghostCells.visible = !!model && cells.length > 0;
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
      for (const o of this.routeLogs.children as THREE.Mesh[]) o.geometry.dispose();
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
      const wet = (x: number, y: number) => set.has(tileKey(x, y));
      const logs = woodPaths(r.wet, (x, y) => wet(x, y) || r.on(x, y), (x, z) => this.world.groundAt(x, z)?.y ?? 0, wet, false);
      if (logs) {
        for (const o of logs.children as THREE.Mesh[]) o.material = GHOST_LOGS, o.renderOrder = 17;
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
    const before = this.shown.size;
    this.syncBuildings(s, rules);
    (this.scaffolds ??= new Scaffolds(this.group as never)).sync(s, (x, z) => this.world.groundAt(x, z)?.y ?? 0);
    (this.arrows ??= new LevelArrows(this.group as never)).sync(s, rules, (x, z) => this.world.groundAt(x, z)?.y ?? 0);
    (this.sheet ??= new PathSheet(this.group as never, this.world, this.scene.effects.shadows, this.scene.realMaterial)).sync(s);
    // the flags read the flows of the whole village: once a second is enough, at once when a building comes or goes
    const now = performance.now();
    if (this.shown.size === before && now - this.flagsAt < 1000) return;
    this.flagsAt = now;
    this.syncLights(s, rules);
  }

  /** The buildings alone: also run each frame while some still wait to be drawn (`pending`). */
  private syncBuildings(s: GameState, rules: Rules): void {
    let changed = false;
    const seen = new Set<number>(), t0 = performance.now();
    this.pending = false;
    for (const p of s.placed) {
      seen.add(p.id);
      const def = rules.builds.find((b) => b.id === p.build), model = def && modelOf(def, p.id, p.age ?? def.age);
      if (!def || !model) continue;
      const fill = p.built
        ? def.role === "depot" || def.workshop
          ? Math.min(100, Math.round((4 * p.store.reduce((n, x) => n + x.n, 0)) / Math.max(1, def.capacity ?? def.workshop?.outCap ?? 20)) * 25)
          : 100
        : Math.round(p.progress * 10) * 10;
      const level = p.built ? p.level ?? 1 : 1;
      const key = `${p.build}|${model}|${p.built}|${fill}|${p.r}|${level}`;
      const old = this.shown.get(p.id);
      if (old?.key === key) continue;
      const wreck = def.salvage && PLACEABLES.some((q) => q.id === def.id) ? def.id : null;
      const id = p.built || wreck ? wreck ?? model : "chantier";
      const opts = p.built || wreck ? { x: 0, y: 0, r: p.r, seed: p.id, fill } : { x: 0, y: 0, r: 0, seed: p.id, fill, size: footprintSize(model).w };
      // a drawing not made yet takes time: past the frame's share, the others wait for the next call
      if (!this.models.has(id, opts) && performance.now() - t0 > SYNC_BUDGET) {
        this.pending = true;
        continue;
      }
      const g = this.groundOf(p.cells);
      if (!g) continue; // its ground is not loaded yet: next time
      if (old) this.drop(p.id, old);
      // a wreck is never "built": it has its own drawing, not the building site's
      const m = this.models.get(id, opts);
      const size = footprintSize(id, opts.size), tall = level > 1 ? TALLER[level - 2] : 1;
      // levels 2 and 3 (levelDress.ts): taller, a new roof, a base and props round it
      const mesh = new THREE.Mesh(level > 1 ? levelGeometry(m.geometry as never, level, size.w, size.h, familyOf(def), goodsColor(rules, def)) as never : m.geometry, this.scene.realMaterial);
      mesh.position.set(p.cells[0].x + 0.5, g.y + 0.03 + g.slope * 0.35, p.cells[0].y + 0.5);
      mesh.castShadow = mesh.receiveShadow = this.scene.effects.shadows;
      mesh.name = p.build;
      // no trampled earth on a pavement
      if (!ON_PAVEMENT.has(p.build)) mesh.add(groundDecal(size.w, size.h, p.id));
      still(mesh);
      // the pad stays on its own: the launch hides it (network.ts)
      if (def.role === "launchpad") this.group.add(mesh);
      else this.town.add(p.id, mesh);
      const fires: Fire[] = [];
      for (let i = 0; i < m.fires.length; i += 4) {
        fires.push({ x: mesh.position.x + m.fires[i], y: g.y + m.fires[i + 1] * tall, z: mesh.position.z + m.fires[i + 2], size: m.fires[i + 3] });
      }
      if (wreck === "capsule") {
        const [x, y, z] = CAPSULE_SMOKE; // from the centre of its 2 x 2 cells, z up
        fires.push({ x: mesh.position.x + 0.5 + x, y: mesh.position.y + z, z: mesh.position.z + 0.5 + y, size: 1.3, smoke: true });
      }
      this.shown.set(p.id, { key, mesh, fires });
      // chimneys and fires rise with the walls
      this.moving.add(p.id, mesh.position, m.parts, tall === 1 ? m.smoke : m.smoke.map((v, i) => (i % 4 === 1 ? v * tall : v)));
      changed = true;
    }
    for (const [id, o] of [...this.shown]) {
      if (seen.has(id)) continue;
      this.drop(id, o);
      changed = true;
    }
    if (changed) this.workingFrom = null, this.lightFires();
  }

  private drop(id: number, o: Shown): void {
    this.group.remove(o.mesh); // its geometry is shared: kept in `models`
    this.town.remove(id);
    this.moving.remove(id);
    this.shown.delete(id);
  }

  private lightFires(): void {
    this.fires.set([...[...this.shown.values()].flatMap((o) => o.fires), ...(reducedMotion() ? [] : this.moving.smoke()), ...this.moving.glows()]);
  }

  /** Moving parts and chimney smoke: a building works when nothing stops it (and a workshop has a batch going). */
  private move(s: GameState, rules: Rules): void {
    const k = clockOf(s.time, rules.settings, s.clockStart);
    this.fires.night = daylight(lightHour(k.hour, k.rise, k.set), k.season + k.seasonT).night;
    const flows = flowsNow(s, rules);
    if (flows !== this.workingFrom) {
      this.workingFrom = flows;
      const busy = atWork(flows.buildings);
      if (this.moving.setWorking((id) => busy.has(id))) this.lightFires();
    }
    this.moving.update(performance.now() / 1000, this.scene.player.pos, reducedMotion());
  }

  /** A small sign over each building that needs the player: stuck (`lookOf`), or a home or a reserve no path touches. */
  private syncLights(s: GameState, rules: Rules): void {
    const want = new Map<number, string | null>(); // building -> the missing item
    for (const f of flowsNow(s, rules).buildings) {
      const def = rules.builds.find((d) => d.id === f.build);
      if (def?.salvage) continue; // no sign on a wreck
      const look = lookOf(f, def, rules), placed = s.placed.find((p) => p.id === f.id);
      if (look?.mood === "stuck") want.set(f.id, look.item);
      else if (!look && placed?.built && (def?.role === "home" || def?.role === "depot") && !touches(placed.cells, (c) => !!s.paths[tileKey(c.x, c.y)])) want.set(f.id, null);
    }
    for (const [id, m] of [...this.lights]) {
      if (want.has(id) && this.shown.has(id)) continue;
      this.group.remove(m);
      this.lights.delete(id);
    }
    for (const [id, item] of want) {
      const p = s.placed.find((x) => x.id === id);
      if (!p || !this.shown.has(id)) continue;
      let m = this.lights.get(id);
      if (!m) {
        m = new THREE.Sprite(signMaterial(item));
        m.scale.setScalar(SIGN_SIZE);
        // north-east corner: the largest x + 1, the smallest y (the top of the screen is -z)
        const x = Math.max(...p.cells.map((c) => c.x)) + 0.9, z = Math.min(...p.cells.map((c) => c.y)) + 0.1;
        m.position.set(x, (this.world.groundAt(x, z)?.y ?? 0) + 0.3, z);
        m.renderOrder = 18;
        this.group.add(m);
        this.lights.set(id, m);
      }
      m.material = signMaterial(item);
      m.userData.key = item ?? "";
    }
  }

  // ---------- each frame ----------

  update(dt: number, s: GameState, rules: Rules): void {
    this.sheet?.step();
    this.town.step();
    this.huts = s.placed.filter((p) => p.built && rules.builds.find((b) => b.id === p.build)?.houses).map((p) => ({
      x0: Math.min(...p.cells.map((c) => c.x)) + 0.3, z0: Math.min(...p.cells.map((c) => c.y)) + 0.3,
      x1: Math.max(...p.cells.map((c) => c.x)) + 0.7, z1: Math.max(...p.cells.map((c) => c.y)) + 0.7,
    }));
    this.clock += dt;
    this.age = s.age;
    this.ticks++;
    if (this.pending) this.syncBuildings(s, rules);
    this.move(s, rules);
    this.fires.update(this.scene.player.pos, performance.now() / 1000);
    const speed = rules.settings.citizenSpeed, seen = new Set<number>(), shown: { z: Citizen; w: Walker; far: number }[] = [];
    this.eye.multiplyMatrices(this.scene.camera.projectionMatrix, this.scene.camera.matrixWorldInverse);
    this.view.setFromProjectionMatrix(this.eye);
    for (const z of s.citizens) {
      seen.add(z.id);
      const w = this.glide(z, dt, speed);
      if ((this.ticks + z.id) % 90 === 0) w.trade = citizenTrade(s, rules, z);
      // what is out of the view, or gone into its hut, is neither animated nor drawn
      w.seen = false;
      const out = !this.seenAt(w.pos) || this.huts.some((h) => w.pos.x > h.x0 && w.pos.x < h.x1 && w.pos.z > h.z0 && w.pos.z < h.z1);
      if (out) continue;
      shown.push({ z, w, far: w.pos.distanceToSquared(this.scene.player.pos) });
    }
    shown.sort((a, b) => a.far - b.far);
    const size = this.scene.player.drawnSize;
    shown.forEach(({ z, w }, i) => this.draw(z, w, i < this.scene.citizenDetail ? 1 : 2, size, dt, speed));
    PEOPLE_WEATHER.uWet.value = WEATHER.uWet.value;
    this.herd.done();
    for (const id of this.walkers.keys()) if (!seen.has(id)) this.walkers.delete(id);
  }

  private seenAt(at: THREE.Vector3): boolean {
    this.ball.center.copy(at).y += 0.4;
    return this.view.intersectsSphere(this.ball);
  }

  /** A citizen glides to where the rules say it is (they tick 4 times a second). */
  private glide(z: Citizen, dt: number, speed: number): Walker {
    const x = z.x + 0.5, zz = z.y + 0.5;
    let w = this.walkers.get(z.id);
    if (!w) {
      const pos = new THREE.Vector3(x, this.world.groundAt(x, zz)?.y ?? 0, zz);
      this.walkers.set(z.id, w = { pos, turn: 0, seen: false, clock: z.id * 0.37, moved: 0, trade: "none" });
    }
    const at = w.pos, dx = x - at.x, dz = zz - at.z, d = Math.hypot(dx, dz);
    w.moved = 0;
    if (d > 4) at.set(x, this.world.groundAt(x, zz)?.y ?? 0, zz);
    else if (d > 0.01) {
      // a little faster when it is late, so it never lags far behind
      w.moved = Math.min(d, dt * speed * (d > 0.5 ? 1.5 : 1));
      at.x += (dx / d) * w.moved;
      at.z += (dz / d) * w.moved;
      const turn = ((Math.atan2(dx, dz) - w.turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      w.turn += turn * Math.min(1, dt * 10);
    }
    // standing ones look for their ground now and then: it may have loaded or changed since
    if (!w.moved && (this.ticks + z.id) % 60 === 0) at.y = this.world.groundAt(at.x, at.z)?.y ?? at.y;
    if (w.moved && this.seenAt(at)) {
      // they go round the trunks
      const trunks = this.world.trunksNear(at.x, at.z, 1);
      if (trunks.length) {
        const free = pushOut({ discs: trunks, boxes: [] }, at.x, at.z, 0.16);
        at.x = free.x;
        at.z = free.z;
      }
      at.y += ((this.world.groundAt(at.x, at.z)?.y ?? at.y) - at.y) * Math.min(1, dt * 12);
    }
    return w;
  }

  /** One citizen, at detail `lod`, doing what he does. */
  private draw(z: Citizen, w: Walker, lod: number, size: number, dt: number, speed: number): void {
    w.seen = true;
    const look = lookOfCitizen(w.trade, this.age, z.id), clip = clipOf(z, w.trade, w.moved > 0);
    // walking, the cadence follows the ground covered, so the feet do not slide
    const stride = kit()?.of(look).stride.Walk ?? 0.8;
    w.clock += w.moved > 0 ? Math.min(w.moved, dt * speed * 1.5) / (stride * size) : dt / (kit()?.of(look).clips[clip].seconds ?? 1);
    this.stand.compose(w.pos, this.turned.setFromAxisAngle(UP, w.turn), this.big.setScalar(size / HEIGHT));
    const load = clip === "carry" ? z.carry!.id === "wood" ? 1 : 2 : 0;
    this.herd.put({ look, lod, clip, cycle: w.clock, load, color: load === 2 ? this.tint.set(colorOf(z.carry!.id)).getHex() : 0 }, this.stand);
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
        const at = w.pos;
        if (w.seen && Math.hypot(at.x - x, at.z - z) < 2) discs.push({ x: at.x, z: at.z, r: 0.17 });
      }
    }
    return { discs, boxes };
  }

  /** Another world, or no game: everything goes. */
  clear(): void {
    for (const [id, o] of [...this.shown]) this.drop(id, o);
    this.herd.clear();
    this.town.clear();
    this.walkers.clear();
    for (const m of this.lights.values()) this.group.remove(m);
    this.lights.clear();
    this.sheet?.clear();
    for (const id of [...this.shown.keys()]) this.moving.remove(id);
    this.fires.set([]);
    this.ghost(null);
    this.showRoute(null);
  }
}

/** The gesture of a citizen at its post. */
const WORK = "Pickup";

/** Les rondins fantômes du tracé : bleus, un peu transparents, vus à travers les arbres. */
const GHOST_LOGS = new THREE.MeshBasicMaterial({ color: 0x5aa9ff, transparent: true, opacity: 0.8, depthTest: false });

export function geometryOf(m: BuildingMesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute("color", new THREE.BufferAttribute(m.colors, 3));
  g.setAttribute("aFx", new THREE.BufferAttribute(m.fx, 4));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.computeBoundingSphere();
  return g;
}
