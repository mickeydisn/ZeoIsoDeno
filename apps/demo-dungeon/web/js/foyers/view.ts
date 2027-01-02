/// <reference lib="dom" />
/**
 * « Les Foyers » on the screen, by daylight: the village as the engine packs it, its fields, the one big ride (drawn with the
 * tracks of « La Fonderie »), the train with its riders, the party-goers of « Fête » at their doors, and the signs. Only draws.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { h } from "../../../../../libs/web/dom.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { Crowd, figuresOf } from "../feast/crowd.ts";
import { bySlices } from "../shared/slices.ts";
import { Rig, ZOOM } from "../foundry/camera.ts";
import { Cursor } from "../foundry/cursor.ts";
import type { Drive } from "../foundry/drive.ts";
import { cubes, type Door, DoorMarks, doorsOf } from "../foundry/doors.ts";
import { asTrack } from "../foundry/sections.ts";
import { freeSections, stepOf } from "../foundry/ground.ts";
import { fixtures, waiting } from "../foundry/ghosts.ts";
import { KitGhosts } from "../foundry/kitGhosts.ts";
import { build, type Built, centre, sample, STRIDE } from "../foundry/shape.ts";
import { Solid } from "../foundry/solid.ts";
import { moved, type Line, speedAt } from "../foundry/speed.ts";
import type { Piece, Section, Track } from "../foundry/types.ts";
import type { Packed } from "../pack.ts";
import { VERTEX } from "../scene.ts";
import { shortOf } from "./rides.ts";
import { nameOf, signOf, type Spot } from "./loop.ts";
import { chance, type Town, xy } from "./town.ts";
import { type Place, placeAt, type Zone, type ZoneKind } from "./zones.ts";

const FRAGMENT = `
precision highp float;
varying vec3 vColor; varying float vCut;
void main() {
  if (vCut > 0.0) discard;
  // (a fine morning: lighter, a touch warm)
  gl_FragColor = vec4(mix(vColor * 1.12, vec3(1.0, 0.97, 0.88), 0.14), 1.0);
}`;
const SKY = 0xbfe6fb;
/** The reaches on the ground: their colour, how clear, which lies over which. */
const ZONES: Record<ZoneKind, { hex: number; clear: number; order: number }> = {
  wish: { hex: 0x2fa8f5, clear: 0.5, order: 2 }, wishOk: { hex: 0x2fc45a, clear: 0.5, order: 2 }, wishNo: { hex: 0xff4a3a, clear: 0.5, order: 2 },
  quayRoof: { hex: 0xd9c2ff, clear: 0.16, order: 0 }, roof: { hex: 0xfff3c0, clear: 0.3, order: 1 }, quay: { hex: 0xa050ff, clear: 0.34, order: 2 }, stop: { hex: 0xffd21a, clear: 0.5, order: 3 }, lit: { hex: 0xffd21a, clear: 0.45, order: 4 },
};
const TOPS = [0xc0563b, 0x3f7cc0, 0xe0a63a, 0x5a9a56, 0x8a62b0, 0xd97f9c], HAIR = [0x5a3a24, 0xd9b05a, 0x2b2320];
/** Wagons of the train, and the tiles between two. */
export const WAGONS = 3;
const GAP = 1.05, BIG = 1.35;

/** One wagon with two riders (`up`: arms in the air); x forward, z up. */
function wagon(first: number, up: boolean, tail: boolean): THREE.BufferGeometry {
  const s = new Solid();
  s.box(0xe8533f, -0.36, -0.22, 0.02, 0.36, 0.22, 0.14);
  for (const y of [-0.2, 0.17]) s.box(0xffc94a, -0.36, y, 0.14, 0.36, y + 0.03, 0.22);
  s.box(0xffc94a, 0.32, -0.2, 0.14, 0.36, 0.2, 0.28);
  for (const x of [-0.24, 0.24]) for (const y of [-0.25, 0.19]) s.box(0x3a3340, x - 0.07, y, -0.03, x + 0.07, y + 0.06, 0.08);
  if (tail) s.box(0x9b6a3c, -0.33, -0.17, 0.14, 0.3, 0.17, 0.17);
  else {
    for (const [i, x] of [[0, -0.16], [1, 0.14]]) {
      const top = TOPS[(first + i) % TOPS.length];
      s.box(top, x - 0.07, -0.11, 0.14, x + 0.07, 0.11, 0.34);
      s.box(0xf2c9a0, x - 0.075, -0.075, 0.34, x + 0.075, 0.075, 0.48);
      s.box(HAIR[(first + i) % 3], x - 0.08, -0.08, 0.46, x + 0.05, 0.08, 0.52);
      for (const y of [-0.16, 0.12]) s.box(top, x - 0.03, y, up ? 0.3 : 0.2, x + 0.03, y + 0.04, up ? 0.56 : 0.3);
    }
  }
  return s.geometry();
}

const inside = (el: HTMLElement, x: number, y: number): boolean => { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };

export interface Pop { el: HTMLElement; at: THREE.Vector3; left: number }

/** What its people do. */
const MOVES = ["Walk", "Cheer", "Idle"] as const;

export class View {
  readonly canvas = document.createElement("canvas");
  readonly signs = h("div", { class: "fy-signs" });
  private renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
  private scene = new THREE.Scene();
  private rig = new Rig();
  private time = { value: 0 };
  private townMat = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uTime: this.time }, side: THREE.DoubleSide });
  private painted = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  /** What waits to be joined again: of violet glass, seen through the houses; the track itself is orange. */
  private glass = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  private townMesh: THREE.Mesh | null = null;
  /** When all is built, and how much of the mesh is then drawn: not what went. */
  private stands: { at: number; index?: number } | null = null;
  private rails = new THREE.Group();
  /** How far what is looked at reaches, on the ground. */
  private areas = new THREE.Group();
  private fields = new THREE.Group();
  private marks = new THREE.Group();
  private roofs = new THREE.Group();
  private crowd: Crowd | null = null;
  /** The people are made while the village is built; they come once they are all there. */
  private folk = bySlices(figuresOf(MOVES));
  private cars = new THREE.Group();
  private carGeo: THREE.BufferGeometry[][] = [];
  private crates: THREE.Mesh[] = [];
  private paths: Float32Array[] = [];
  private town: Town | null = null;
  private labels: { spot: Spot; el: HTMLElement; asks: HTMLElement; wish: HTMLElement; at: THREE.Vector3 }[] = [];
  /** The names of the attractions. */
  private shows: { id: number; el: HTMLElement; at: THREE.Vector3 }[] = [];
  private pops: Pop[] = [];
  private cursor = new Cursor();
  /** The ghost of the kit in hand, or of what is being copied. */
  readonly kits = new KitGhosts();
  /** The ways in and out shown while one builds: their cubes, and the pictures in them. */
  private doors: readonly Door[] = [];
  private pictures = new DoorMarks({});
  private clear = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  private edges = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  private skins = Object.fromEntries(Object.entries(ZONES).map(([kind, z]) => [kind, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: z.clear, depthWrite: false, side: THREE.DoubleSide })])) as Record<ZoneKind, THREE.MeshBasicMaterial>;
  private w = 1;
  private hh = 1;
  private clock = 0;
  private v = new THREE.Vector3();
  private hidden = { top: 0, bottom: 0, left: 0, right: 0 };

  constructor() {
    this.renderer.setClearColor(SKY);
    const sun = new THREE.DirectionalLight(0xfff2d0, 0.55);
    sun.position.set(-3, -2, 5);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x90a070, 0.75), sun, this.fields, this.areas, this.rails, this.cars, this.marks, this.roofs, this.cursor.group, this.kits.group);
    for (let i = 0; i < WAGONS; i++) {
      this.carGeo.push([wagon(i * 2, false, i === WAGONS - 1), wagon(i * 2, true, i === WAGONS - 1)]);
      const m = new THREE.Mesh(this.carGeo[i][0], this.painted);
      m.matrixAutoUpdate = false, m.frustumCulled = false, this.cars.add(m);
    }
    this.cars.visible = false;
  }
  /** The village, as far as it is built. */
  set(p: Packed): void {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p.position, 3)), g.setAttribute("aColor", new THREE.BufferAttribute(p.color, 4, true));
    g.setAttribute("aTile", new THREE.BufferAttribute(p.tile, 4)), g.setIndex(new THREE.BufferAttribute(p.index, 1));
    if (this.townMesh) this.scene.remove(this.townMesh), this.townMesh.geometry.dispose();
    this.townMesh = new THREE.Mesh(g, this.townMat), this.townMesh.frustumCulled = false, this.scene.add(this.townMesh);
    this.time.value = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1e4 : 0;
    this.stands = { at: p.shown, index: p.lasts?.index };
  }
  /** The fields, the signs and the people of the village. */
  settle(town: Town): void {
    this.town = town;
    const { grid } = town.plant, s = new Solid(), R = chance(7);
    for (const stop of town.stops) {
      if (stop.kind !== "champ") continue;
      for (const [n, cell] of stop.cells.entries()) {
        const [x, y] = centre(town.plant, cell, grid.level[cell]), z = grid.level[cell] * LEVEL_Z;
        s.box(0x8a5a34, x - 0.5, y - 0.5, z, x + 0.5, y + 0.5, z + 0.05);
        for (let row = -0.35; row <= 0.36; row += 0.23) {
          for (let k = -0.38; k <= 0.4; k += 0.19) {
            const tall = 0.14 + R() * 0.12;
            s.box(n % 3 ? 0x6fbf4a : 0xe8c64a, x + k - 0.05, y + row - 0.05, z + 0.05, x + k + 0.05, y + row + 0.05, z + 0.05 + tall);
          }
        }
      }
    }
    this.fields.clear();
    if (!s.empty) this.fields.add(new THREE.Mesh(s.geometry(), this.painted));
    const label = (spot: Spot, cells: number[], top: number, cls: string) => {
      const mid = cells.map((c) => centre(town.plant, c, grid.level[c]));
      const x = mid.reduce((a, b) => a + b[0], 0) / mid.length, y = mid.reduce((a, b) => a + b[1], 0) / mid.length;
      const asks = h("span", {}), wish = h("small", { hidden: true }), el = h("div", { class: `fy-sign ${cls}` }, h("span", {}, `${signOf(town, spot)} ${nameOf(town, spot)}`, asks), wish);
      this.signs.append(el);
      this.labels.push({ spot, el, asks, wish, at: new THREE.Vector3(x, y, Math.max(top, grid.level[cells[0]] * LEVEL_Z + 0.5) + 0.4) });
    };
    this.signs.replaceChildren(this.pictures.root), this.labels = [], this.pops = [], this.shows = [];
    for (const s of town.plant.sections ?? []) {
      const q = s.path[s.path.length >> 1], [x, y, z] = centre(town.plant, q.cell, q.h), el = h("div", { class: "fy-sign ride" }, `${s.sign} ${shortOf(s)}`);
      this.signs.append(el), this.shows.push({ id: s.id, el, at: new THREE.Vector3(x, y, z + 1.4) });
    }
    town.stops.forEach((stop, i) => label(i, stop.cells, stop.top, stop.kind));
    if (town.station >= 0) {
      const gate = new Solid(), flat = (c: number) => centre(town.plant, c, grid.level[c]);
      label("in", [town.plant.ports[town.out].cell], 0.6, "gare"), label("out", [town.plant.ports[town.in].cell], 0.6, "gare");
      // (the station: two posts and a beam, and where the track leaves and comes back)
      for (const cell of new Set([town.station, town.last])) {
        const [x, y] = flat(cell), z = grid.level[cell] * LEVEL_Z;
        gate.box(0xfff1d6, x - 0.45, y - 0.45, z, x + 0.45, y + 0.45, z + 0.08);
        for (const d of [-0.36, 0.28]) gate.box(0xe8533f, x + d, y + d, z, x + d + 0.09, y + d + 0.09, z + 0.72);
        for (const d of [-0.36, -0.2, -0.04, 0.12, 0.28]) gate.box(0xffc94a, x + d, y + d, z + 0.72, x + d + 0.16, y + d + 0.16, z + 0.86);
      }
      this.fields.add(new THREE.Mesh(gate.geometry(), this.painted));
    }
  }
  /** What one builds toward: nothing else is then named or marked on the map. `at`: the stop it is at now. */
  only: { spots: readonly Spot[]; at?: Spot; ride?: Section } | undefined;
  /** The orders ask for attractions: till then they are not named. */
  rides = false;
  /** Whether an attraction is named, and may be touched. */
  rideShown(id?: number): boolean { return this.only ? this.only.ride?.id === id : this.rides; }
  /** Which attractions the ride goes through. */
  ridden(on: ReadonlySet<number>): void {
    for (const l of this.shows) l.el.classList.toggle("on", on.has(l.id)), l.el.hidden = !this.rideShown(l.id);
  }
  /** What is to be taken and set down at each stop, and whether all of it is done there. */
  tasks(of: (spot: Spot) => { says: string; done: boolean; /** It is asked for by now. */ open: boolean; /** What the building asks of the train, and whether it gets it. */ wish?: { says: string; ok?: boolean } }): void {
    for (const l of this.labels) {
      const { says, done, open, wish } = of(l.spot);
      l.wish.hidden = !wish, l.wish.textContent = wish ? `${wish.says}${wish.ok === undefined ? "" : wish.ok ? " ✓" : " ✗"}` : "", l.wish.className = wish?.ok === undefined ? "" : wish.ok ? "ok" : "no";
      if (l.asks.textContent !== says) l.asks.textContent = says;
      l.el.classList.toggle("on", done);
      l.el.hidden = this.only ? !this.only.spots.includes(l.spot) : !open, l.el.classList.toggle("aim", !!this.only && this.only.at === l.spot);
    }
  }
  /** How far things reach, laid on the ground. */
  zones(list: readonly Zone[]): void {
    for (const m of this.areas.children) (m as THREE.Mesh).geometry.dispose();
    this.areas.clear();
    const p = this.town?.plant;
    if (!p) return;
    for (const { kind, cells } of list) {
      const { hex, order } = ZONES[kind], all = new Set(cells), fill = new Solid(), edge = new Solid(), e = 0.045;
      for (const c of cells) {
        const [x, y] = centre(p, c, 0), z = p.grid.level[c] * LEVEL_Z + 0.03 + order * 0.012;
        if (!p.house.has(c)) fill.quad(hex, [x - 0.5, y - 0.5, z], [x + 0.5, y - 0.5, z], [x + 0.5, y + 0.5, z], [x - 0.5, y + 0.5, z]);
        for (const [dx, dy, d] of [[1, 0, 0], [0, 1, 1], [-1, 0, 2], [0, -1, 3]] as const) {
          if (all.has(stepOf(p.grid, c, d))) continue;
          const u = x + dx * 0.5, v = y + dy * 0.5, a = dx ? e : 0.5, b = dy ? e : 0.5;
          edge.box(hex, u - a, v - b, z, u + a, v + b, z + 0.05);
        }
      }
      for (const [s, skin] of [[fill, this.skins[kind]], [edge, this.edges]] as const) if (!s.empty) { const m = new THREE.Mesh(s.geometry(), skin); m.frustumCulled = false, m.renderOrder = order, this.areas.add(m); }
    }
  }
  /** The attraction whose name is under a point of the window. */
  ride(cx: number, cy: number): Section | undefined {
    const named = this.shows.find(({ el }) => !el.hidden && inside(el, cx, cy));
    return named && this.town?.plant.sections?.find((s) => s.id === named.id);
  }
  /** The building under a point of the window: its name, or itself. */
  building(cx: number, cy: number): Place | undefined {
    const town = this.town;
    if (!town) return;
    for (const { el, spot } of this.labels) {
      if (!el.hidden && typeof spot === "number" && inside(el, cx, cy)) return { ...placeAt(town, town.stops[spot].cells[0]), stop: spot };
    }
    const r = this.canvas.getBoundingClientRect(), at = this.ray(cx - r.left, cy - r.top), { x, y, w, h: deep, level } = town.plant.grid;
    for (let z = 12; z >= -3; z -= 0.08) {
      const [ax, ay] = at(z), i = Math.floor(ax) - x, j = Math.floor(ay) - y, c = j * w + i;
      if (i < 0 || j < 0 || i >= w || j >= deep || level[c] < 0) continue;
      const ground = level[c] * LEVEL_Z + 0.2, got = placeAt(town, c);
      if (got && z <= Math.max(ground, got.stop !== undefined ? town.stops[got.stop].top : 0, got.roof !== undefined ? town.roofs[got.roof].top : 0)) return got;
      if (z <= ground) return;
    }
  }
  /** A lamp over each building of the town: lit, the ride passes near. */
  lights(lit: readonly boolean[]): void {
    for (const m of this.roofs.children) (m as THREE.Mesh).geometry.dispose();
    this.roofs.clear();
    const p = this.town?.plant, s = new Solid();
    if (!p) return;
    this.town!.roofs.forEach((r, i) => {
      const mid = r.cells.map((c) => centre(p, c, p.grid.level[c])), x = mid.reduce((a, b) => a + b[0], 0) / mid.length, y = mid.reduce((a, b) => a + b[1], 0) / mid.length, z = r.top + 0.25, half = lit[i] ? 0.26 : 0.15;
      s.box(0x5a4a3a, x - 0.04, y - 0.04, r.top - 0.1, x + 0.04, y + 0.04, z);
      s.box(lit[i] ? 0xffd23a : 0x7f8aa0, x - half, y - half, z, x + half, y + half, z + half * 2);
    });
    if (!s.empty) this.roofs.add(new THREE.Mesh(s.geometry(), this.painted));
  }
  /** The track anew; `plan`: the pieces « Construire » would lay, and the bits of line it does not ride yet; `drive`: what it keeps of a track cut midway is shown. */
  laid(track: Track | null, hot: ReadonlySet<number> | undefined, plan: readonly Piece[], drive?: Drive): void {
    for (const m of [...this.rails.children, ...this.marks.children]) (m as THREE.Mesh).geometry.dispose();
    this.rails.clear(), this.marks.clear(), this.paths = [];
    const town = this.town;
    if (!town) return;
    const p = town.plant, out: Built = { deck: new Solid(), frame: new Solid() };
    fixtures(p, out);
    for (const t of p.tracks) if (t !== track) build(p, t, out, { rail: 0xb9a6d9, side: 0x8f7fb0, deck: 0xe9dff5, fixed: new Map((p.sections ?? []).map((s) => [s.id, s.color])) });
    if (track) {
      build(p, track, out, { rail: 0xff8a3d, side: 0x3fa4d8, deck: 0xffe7b0, hot: hot as Set<number> | undefined, fixed: new Map((p.sections ?? []).map((s) => [s.id, s.color])) });
      this.paths = track.path.map((_, k) => sample(p, track, k));
    }
    for (const s of [out.deck, out.frame]) if (!s.empty) { const m = new THREE.Mesh(s.geometry(), this.painted); m.frustumCulled = false, this.rails.add(m); }
    const rest: Built = { deck: new Solid(), frame: new Solid() };
    waiting(p, drive, rest, 0xa03cff, 0x6a2fb0);
    for (const s of [rest.deck, rest.frame]) if (!s.empty) { const m = new THREE.Mesh(s.geometry(), this.glass); m.frustumCulled = false, m.renderOrder = 1, this.marks.add(m); }
    this.doors = doorsOf(p, { drive, ports: () => [town.out, town.in], signs: (k) => signOf(town, k === town.out ? "in" : "out") }).filter((d) => this.marked(d, drive));
    const faces = new Solid(), lines = new Solid();
    cubes(p, this.doors, faces, faces, lines);
    for (const [s, skin, order] of [[faces, this.clear, 2], [lines, this.edges, 3]] as const) if (!s.empty) { const m = new THREE.Mesh(s.geometry(), skin); m.frustumCulled = false, m.renderOrder = order, this.marks.add(m); }
    const mark = new Solid();
    for (const q of plan) {
      const [x, y, z] = centre(p, q.cell, q.h);
      mark.box(0xffe14a, x - 0.18, y - 0.18, z + 0.02, x + 0.18, y + 0.18, z + 0.1);
    }
    if (!mark.empty) this.marks.add(new THREE.Mesh(mark.geometry(), this.painted));
  }
  /** Whether a way in or out is shown: of the track one is on, and of what one builds toward. */
  private marked(d: Door, drive?: Drive): boolean {
    const { only, town } = this;
    if (!town) return true;
    if (!only) return this.rides || d.port !== undefined || !freeSections(town.plant).some((s) => s.path.some((q) => q.cell === d.cell && q.h === d.h));
    // (one's own platforms, to go through on the way)
    if (d.make === "brake") return true;
    if (d.port !== undefined) return only.spots.includes(d.port === town.out ? "in" : "out");
    return [...drive?.track?.path ?? [], ...drive?.tail?.path ?? [], ...only.ride?.path ?? []].some((q) => q.cell === d.cell && q.h === d.h);
  }
  get mode(): "iso" | "top" { return this.rig.mode; }
  swap(): void { this.rig.mode = this.rig.mode === "iso" ? "top" : "iso"; }
  /** The angle on the screen of each of the four ways. */
  angles(): number[] { return this.rig.angles(); }
  /** The camera goes to the cursor when it leaves what is free of the window. */
  follow(cell: number, h: number): void {
    const p = this.town?.plant;
    if (!p) return;
    this.rig.aim(this.w, this.hh);
    const at = new THREE.Vector3(...centre(p, cell, h)), [x, y] = this.project(at), { top, bottom, left, right } = this.hidden;
    const w = this.w - left - right, tall = this.hh - top - bottom;
    if (x < left + w * 0.2 || x > left + w * 0.8 || y < top + tall * 0.25 || y > top + tall * 0.75) this.see(cell);
  }
  /** One builds from a tile toward another: both in sight if the zoom allows it, else where one goes. */
  toward(from: number, to: number): void {
    const p = this.town?.plant;
    if (!p) return;
    this.rig.goal = null, this.rig.aim(this.w, this.hh);
    const at = (c: number) => new THREE.Vector3(...centre(p, c, p.grid.level[c])), { top, bottom, left, right } = this.hidden;
    const w = this.w - left - right, tall = this.hh - top - bottom, [ax, ay] = this.project(at(from)), [bx, by] = this.project(at(to));
    const inside = (x: number, y: number) => x > left + w * 0.1 && x < left + w * 0.9 && y > top + tall * 0.15 && y < top + tall * 0.9;
    if (inside(ax, ay) && inside(bx, by)) return;
    this.glideTo(Math.abs(ax - bx) < w * 0.8 && Math.abs(ay - by) < tall * 0.7 ? at(from).add(at(to)).multiplyScalar(0.5) : at(to));
  }
  /** The camera glides until a tile is in the middle of what is free. */
  see(cell: number): void {
    const p = this.town?.plant;
    if (p) this.glideTo(new THREE.Vector3(...centre(p, cell, p.grid.level[cell])));
  }
  private glideTo(at: THREE.Vector3): void {
    this.rig.aim(this.w, this.hh);
    const { top, bottom, left, right } = this.hidden;
    const a = this.ray(this.w / 2, this.hh / 2)(at.z), b = this.ray(left + (this.w - left - right) / 2, top + (this.hh - top - bottom) / 2)(at.z);
    this.rig.goal = new THREE.Vector3(at.x + a[0] - b[0], at.y + a[1] - b[1], at.z);
  }
  /** The tile in the middle of the free part of the picture; -1: none. */
  middle(): number {
    if (!this.town) return -1;
    this.size(), this.rig.aim(this.w, this.hh);
    const r = this.canvas.getBoundingClientRect(), { top, bottom, left, right } = this.hidden;
    return this.pick(r.left + left + (this.w - left - right) / 2, r.top + top + (this.hh - top - bottom) / 2);
  }
  /** Where a tile is in the window. */
  screenOf(cell: number, h: number): [number, number] {
    const r = this.canvas.getBoundingClientRect(), [x, y] = this.project(new THREE.Vector3(...centre(this.town!.plant, cell, h)));
    return [r.left + x, r.top + y];
  }
  /** The piece of a track under a point of the window, so many px around; not of an attraction that is not shown. */
  pieceUnder(cx: number, cy: number, most = 24): { track: Track; piece: number } | undefined {
    const p = this.town?.plant, r = this.canvas.getBoundingClientRect();
    if (!p) return;
    let best: { track: Track; piece: number } | undefined, far = most;
    for (const track of [...p.tracks, ...freeSections(p).filter((s) => this.rideShown(s.id)).map(asTrack)]) {
      track.path.forEach((q, piece) => {
        const [x, y] = this.project(new THREE.Vector3(...centre(p, q.cell, q.h))), d = Math.hypot(r.left + x - cx, r.top + y - cy);
        if (d < far) far = d, best = { track, piece };
      });
    }
    return best;
  }
  /** The train: `at` is its head, along the track (piece and share); null: none. `crates`: what the last wagon still holds. */
  train(line: Line | null, at: number, crates: readonly number[]): number {
    this.cars.visible = !!line && this.paths.length > 0;
    for (const c of this.crates) c.visible = false;
    if (!line || !this.paths.length) return 0;
    let tail = at;
    for (let i = 0; i < WAGONS; i++) {
      const here = i ? moved(line, at, -GAP * i) : at;
      const k = Math.max(0, Math.min(this.paths.length - 1, Math.floor(here))), path = this.paths[k], n = path.length / STRIDE - 1;
      const f = Math.max(0, Math.min(1, here - k)) * n, a = Math.min(n - 1, Math.floor(f)), j = a * STRIDE, m = j + STRIDE, g = f - a;
      const way = new THREE.Vector3(path[m] - path[j], path[m + 1] - path[j + 1], path[m + 2] - path[j + 2]).normalize();
      const roll = path[j + 5] + (path[m + 5] - path[j + 5]) * g, side = new THREE.Vector3(path[j + 3] * Math.cos(roll), path[j + 4] * Math.cos(roll), Math.sin(roll));
      const up = new THREE.Vector3().crossVectors(way, side).normalize();
      side.crossVectors(up, way);
      const car = this.cars.children[i] as THREE.Mesh, z = path[j + 2] + (path[m + 2] - path[j + 2]) * g;
      car.matrix.makeBasis(way, side, up).setPosition(path[j] + (path[m] - path[j]) * g, path[j + 1] + (path[m + 1] - path[j + 1]) * g, z + 0.04).scale(new THREE.Vector3(BIG, BIG, BIG));
      // (arms up when it falls, and fast)
      car.geometry = this.carGeo[i][speedAt(line, here) > 4 || way.z < -0.4 ? 1 : 0];
      if (i === WAGONS - 1) {
        crates.forEach((hex, c) => {
          let box = this.crates[c];
          if (!box) {
            const s = new Solid();
            s.box(0xffffff, -0.07, -0.07, 0, 0.07, 0.07, 0.13);
            box = this.crates[c] = new THREE.Mesh(s.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true }));
            box.matrixAutoUpdate = false, box.frustumCulled = false, this.scene.add(box);
          }
          (box.material as THREE.MeshBasicMaterial).color.setHex(hex), box.visible = true;
          const spot = new THREE.Matrix4().makeTranslation(-0.22 + (c % 3) * 0.2, c % 6 < 3 ? -0.08 : 0.09, 0.17 + Math.floor(c / 6) * 0.14);
          box.matrix.multiplyMatrices(car.matrix, spot);
        });
        tail = here;
      }
    }
    return tail;
  }
  /** A word that rises from a building. */
  pop(spot: Spot, says: string, bad = false, up = 0): void {
    const at = this.labels.find((l) => l.spot === spot)?.at;
    if (!at) return;
    const el = h("div", { class: `fy-pop${bad ? " bad" : ""}` });
    el.textContent = says, this.signs.append(el);
    this.pops.push({ el, at: at.clone().setZ(at.z + up), left: 1.6 });
  }
  /** The party-goers: at their doors, in the fields; `glad`: a fine ride runs. */
  private people(glad: boolean): void {
    const town = this.town;
    if (!town || !this.folk.done) return;
    const crowd = this.crowd ??= new Crowd(MOVES);
    if (!crowd.group.parent) this.scene.add(crowd.group);
    const { grid } = town.plant;
    crowd.start();
    town.stops.forEach((stop, i) => {
      if (stop.kind === "champ") {
        for (let n = 0; n < 2; n++) {
          const t = this.clock * 0.35 + i * 2 + n * 3.1, cell = stop.cells[0], [x0, y0] = xy(grid, cell);
          const x = grid.x + x0 + 1 + Math.cos(t) * 0.6, y = grid.y + y0 + 1 + Math.sin(t) * 0.6;
          crowd.add(2 + n, "Walk", this.clock * 0.7 + n * 0.3, x, y, grid.level[cell] * LEVEL_Z + 0.05, t + Math.PI / 2, 0.55);
        }
        return;
      }
      // (beside the door: an open tile by the house)
      const c = stop.cells[0], [cx, cy] = xy(grid, c);
      for (let n = 0; n < 2; n++) {
        const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][(i + n * 2) % 4];
        let k = 1;
        while (k < 4 && stop.cells.includes((cy + dy * k) * grid.w + cx + dx * k)) k++;
        const cell = (cy + dy * k) * grid.w + cx + dx * k, level = grid.level[cell] ?? -1;
        if (level < 0 || town.plant.house.has(cell)) continue;
        crowd.add((i + n) % 6, glad ? "Cheer" : "Idle", this.clock * (glad ? 1.4 : 0.4) + i * 0.17, grid.x + cx + dx * k + 0.5 - dx * 0.3, grid.y + cy + dy * k + 0.5 - dy * 0.3 + n * 0.12, level * LEVEL_Z, Math.atan2(-dy, -dx), 0.6);
      }
    });
    crowd.end();
  }
  inset(hidden: Partial<{ top: number; bottom: number; left: number; right: number }>): void {
    this.hidden = { top: 0, bottom: 0, left: 0, right: 0, ...hidden };
  }
  /** All the buildings in sight. */
  frame(): void {
    const town = this.town;
    if (!town) return;
    this.size();
    const cells = town.stops.flatMap((s) => s.cells).concat((town.plant.sections ?? []).flatMap((s) => s.path.map((q) => q.cell))).concat(town.station >= 0 ? [town.station, town.last] : []);
    if (!cells.length) return;
    const at = cells.map((c) => centre(town.plant, c, town.plant.grid.level[c]));
    const mid = [0, 1, 2].map((d) => (Math.min(...at.map((a) => a[d])) + Math.max(...at.map((a) => a[d]))) / 2);
    this.rig.look.set(mid[0], mid[1], mid[2]), this.rig.aim(this.w, this.hh);
    const right = new THREE.Vector3().setFromMatrixColumn(this.rig.camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(this.rig.camera.matrixWorld, 1);
    const span = (axis: THREE.Vector3) => { const d = at.map((a) => new THREE.Vector3(...a).dot(axis)); return Math.max(...d) - Math.min(...d) + 3; };
    const { top, bottom, left, right: r } = this.hidden, w = Math.max(80, this.w - left - r), h = Math.max(80, this.hh - top - bottom);
    this.rig.zooms.iso = Math.max(14, Math.min(ZOOM.iso.first, w / span(right), h / span(up)));
    // (the middle of what is left free)
    this.pan(left + w / 2 - this.w / 2, top + h / 2 - this.hh / 2);
  }
  private size(): void {
    const w = this.canvas.clientWidth || innerWidth, hh = this.canvas.clientHeight || innerHeight;
    if (w === this.w && hh === this.hh) return;
    this.w = w, this.hh = hh, this.renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1)), this.renderer.setSize(w, hh, false);
  }
  private project(at: THREE.Vector3): [number, number] {
    const v = this.v.copy(at).project(this.rig.camera);
    return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.hh];
  }
  private ray(x: number, y: number): (z: number) => [number, number] {
    const from = new THREE.Vector3(x / this.w * 2 - 1, 1 - y / this.hh * 2, 0).unproject(this.rig.camera), out = this.rig.out;
    return (z) => { const k = (z - from.z) / out.z; return [from.x + out.x * k, from.y + out.y * k]; };
  }
  /** The tile of the ground under a point of the window; -1: none. */
  pick(cx: number, cy: number): number {
    const r = this.canvas.getBoundingClientRect(), at = this.ray(cx - r.left, cy - r.top), { x, y, w, h: deep, level } = this.town!.plant.grid;
    for (let z = 12; z >= -3; z -= 0.08) {
      const [ax, ay] = at(z), i = Math.floor(ax) - x, j = Math.floor(ay) - y;
      if (i >= 0 && j >= 0 && i < w && j < deep && level[j * w + i] >= 0 && z <= level[j * w + i] * LEVEL_Z + 0.2) return j * w + i;
    }
    return -1;
  }
  pan(dx: number, dy: number): void {
    this.rig.goal = null;
    this.rig.aim(this.w, this.hh);
    const z = this.rig.look.z, a = this.ray(0, 0)(z), b = this.ray(dx, dy)(z);
    this.rig.look.x -= b[0] - a[0], this.rig.look.y -= b[1] - a[1];
  }
  pinch(k: number): void { this.rig.pinch(k); }
  draw(dt: number, glad: boolean, drive: Drive | undefined): void {
    this.size(), this.rig.advance(dt), this.rig.glide(dt), this.rig.aim(this.w, this.hh);
    if (this.town) this.cursor.draw(this.town.plant, drive, dt, this.clock);
    this.time.value += dt * 2, this.clock += dt;
    if (this.stands && this.time.value > this.stands.at) this.stands.index !== undefined && this.townMesh?.geometry.setDrawRange(0, this.stands.index), this.stands = null;
    this.people(glad);
    this.renderer.render(this.scene, this.rig.camera);
    const { left, right, top, bottom } = this.hidden, w = Math.max(80, this.w - left - right), tall = Math.max(80, this.hh - top - bottom);
    if (this.town) this.pictures.draw(this.town.plant, this.doors, (x, y, z) => this.project(new THREE.Vector3(x, y, z)), this.rig.zoom, { x: left + w / 2, y: top + tall / 2, w, h: tall });
    for (const { el, at } of [...this.labels, ...this.shows]) { const [x, y] = this.project(at); el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }
    for (const p of [...this.pops]) {
      p.left -= dt, p.at.z += dt * 0.8;
      const [x, y] = this.project(p.at);
      p.el.style.transform = `translate(${x.toFixed(1)}px,${(y - 24).toFixed(1)}px) translate(-50%,-100%)`;
      if (p.left <= 0) p.el.remove(), this.pops.splice(this.pops.indexOf(p), 1);
    }
  }
  close(): void {
    this.folk.stop();
    this.townMesh?.geometry.dispose();
    for (const g of [...this.rails.children, ...this.fields.children, ...this.marks.children, ...this.roofs.children, ...this.areas.children]) (g as THREE.Mesh).geometry.dispose();
    for (const pair of this.carGeo) pair.forEach((g) => g.dispose());
    for (const c of this.crates) c.geometry.dispose(), (c.material as THREE.Material).dispose();
    for (const m of Object.values(this.skins)) m.dispose();
    this.townMat.dispose(), this.painted.dispose(), this.glass.dispose(), this.clear.dispose(), this.edges.dispose(), this.cursor.close(), this.kits.close();
    this.renderer.dispose(), this.renderer.forceContextLoss();
  }
}
