/// <reference lib="dom" />
/**
 * « La Fonderie » on the screen: the arena as the engine packs it, slant or from above, the tracks with their stations, what
 * rides them, the ghosts of what may be laid, and the marks. It reads the plant; it only empties its events.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import type { Packed } from "../pack.ts";
import { VERTEX } from "../scene.ts";
import { Booms } from "./boom.ts";
import { type Mode, Rig, ZOOM } from "./camera.ts";
import { portsOf } from "./chain.ts";
import { Cursor } from "./cursor.ts";
import { type Door, DoorMarks, doorsOf } from "./doors.ts";
import { asTrack } from "./sections.ts";
import { freeSections } from "./ground.ts";
import { type Aim, ghosts, waiting, fixtures } from "./ghosts.ts";
import { rated } from "./ride.ts";
import { shown } from "./track.ts";
import { shells, type Shells } from "./shells.ts";
import { railOf, wagonOf } from "./looks.ts";
import { KitGhosts } from "./kitGhosts.ts";
import { Marks } from "./marks.ts";
import { type Items, Parcels } from "./parcels.ts";
import { build, type Built, centre, sample, STRIDE, UP } from "./shape.ts";
import { Solid } from "./solid.ts";
import { Stations } from "./stations.ts";
import { type Event3, isLoose, type Order, type Piece, type Plant, spanOf, type Track } from "./types.ts";

const FRAGMENT = `
precision highp float;
varying vec3 vColor; varying float vCut;
uniform float uLit;
// (less light and less colour on the town while one builds: the tracks stand out)
void main() {
  if (vCut > 0.0) discard;
  float grey = dot(vColor, vec3(0.3, 0.59, 0.11));
  gl_FragColor = vec4(mix(vec3(grey), vColor, 0.4 + 0.6 * uLit) * uLit, 1.0);
}`;
/** The light on the town while one plays; whole to look at the works. */
const DIM = 0.5;

export type { Aim };
/** The slats of a track: light, tinted by the colour of each. */
function slats(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  g.fillStyle = "#c9c9c9", g.fillRect(0, 0, 32, 32);
  g.fillStyle = "#ffffff", g.fillRect(6, 0, 6, 32);
  g.fillStyle = "#555555", g.fillRect(0, 0, 6, 32);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping, t.anisotropy = 4;
  return t;
}

export class View {
  readonly canvas = document.createElement("canvas");
  private renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: "high-performance" });
  private scene = new THREE.Scene();
  private rig = new Rig();
  private time = { value: 0 };
  /** When all is built, and how much of the mesh is then drawn: not what went. */
  private stands: { at: number; index?: number } | null = null;
  private lit = { value: 1 };
  private clock = 0;
  private built = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uTime: this.time, uLit: this.lit }, side: THREE.DoubleSide });
  private skin = slats();
  private deck = new THREE.MeshBasicMaterial({ map: this.skin, vertexColors: true, side: THREE.DoubleSide });
  private painted = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private glass = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
  /** What waits to be joined again: seen through the buildings. */
  private rest = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  private lines = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  private town: THREE.Mesh | null = null;
  private grid: THREE.LineSegments | null = null;
  private tracks = new THREE.Group();
  private stations = new Stations();
  private booms = new Booms();
  private cursor = new Cursor();
  private hidden = { left: 0, right: 0, top: 0, bottom: 0 };
  /** What is seen through everything. */
  private over = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  /** The faces of the clear cubes: about a building, and on its doors. */
  private soft = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.07, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  private strong = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.22, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  private parcels: Parcels;
  private marks = new Marks();
  /** The ghost of the kit in hand, or of what is being copied. */
  readonly kits = new KitGhosts();
  /** The ways in and out shown now, and the pictures in them. */
  private doors: readonly Door[] = [];
  private pictures: DoorMarks;
  /** Of each track, the samples of its pieces. */
  private paths = new Map<number, Float32Array[]>();
  private plant: Plant | null = null;
  /** The buildings of the order chosen. */
  private asked: Set<number> | undefined;
  private w = 1;
  private hh = 1;
  private v = new THREE.Vector3();
  private t = new THREE.Vector3();
  private s = new THREE.Vector3();
  private u = new THREE.Vector3();

  constructor(items: Items) {
    this.parcels = new Parcels(items), this.pictures = new DoorMarks(items), this.marks.root.append(this.pictures.root);
    this.renderer.setClearColor(0x201a26);
    this.scene.add(this.tracks, this.stations.group, this.parcels.group, this.cursor.group, this.booms.group, this.kits.group);
  }
  /** The marks of the ways in and out, and the signs, in the window, over the picture. */
  get signs(): HTMLElement { return this.marks.root; }
  set onAlert(go: Marks["go"]) { this.marks.go = go; }
  get mode(): Mode { return this.rig.mode; }
  get zoom(): number { return this.rig.zoom; }
  /** From slant to straight down, or back, the same point staying in the middle. */
  swap(): void {
    this.size(), this.rig.aim(this.w, this.hh);
    const cell = this.plant ? this.pickAt(this.plant, this.w / 2, this.hh / 2) : -1;
    const z = cell >= 0 ? this.plant!.grid.level[cell] * LEVEL_Z : this.rig.look.z;
    const [x, y] = this.ray(this.w / 2, this.hh / 2)(z);
    this.rig.look.set(x, y, z), this.rig.goal = null;
    this.rig.mode = this.rig.mode === "iso" ? "top" : "iso";
  }
  /** The arena as far as it stands: what is new in it rises from now. */
  set(p: Packed): void {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p.position, 3)), g.setAttribute("aColor", new THREE.BufferAttribute(p.color, 4, true));
    g.setAttribute("aTile", new THREE.BufferAttribute(p.tile, 4)), g.setIndex(new THREE.BufferAttribute(p.index, 1));
    if (this.town) this.scene.remove(this.town), this.town.geometry.dispose();
    this.town = new THREE.Mesh(g, this.built), this.town.frustumCulled = false, this.scene.add(this.town);
    this.time.value = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1e4 : 0;
    this.stands = { at: p.shown, index: p.lasts?.index };
    // the lines of the tiles, for the view from above
    const { x, y, w, h, level } = p.grid, at: number[] = [];
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const l = level[j * w + i];
        if (l < 0) continue;
        const a = x + i, b = y + j, z = l * LEVEL_Z + 0.03;
        at.push(a, b, z, a + 1, b, z, a + 1, b, z, a + 1, b + 1, z, a + 1, b + 1, z, a, b + 1, z, a, b + 1, z, a, b, z);
      }
    }
    if (this.grid) this.scene.remove(this.grid), this.grid.geometry.dispose();
    const lines = new THREE.BufferGeometry();
    lines.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    this.grid = new THREE.LineSegments(lines, this.lines), this.grid.frustumCulled = false, this.scene.add(this.grid);
  }
  /** The middle of the arena, as much of it as can be read. */
  frame({ x, y, wide, deep }: { x: number; y: number; wide: number; deep: number }): void {
    this.size();
    this.rig.look.set(x, y, 0), this.rig.goal = null, this.rig.pinch(1);
    const fit = this.free().w / Math.max(wide, deep, 1) * 1.25;
    this.rig.zooms.iso = Math.max(ZOOM.iso.min, Math.min(ZOOM.iso.first, fit));
    this.rig.zooms.top = Math.max(ZOOM.top.min, Math.min(ZOOM.top.first, fit));
  }
  /** What the panels hide, in css px. */
  inset(hidden: { left?: number; right?: number; top?: number; bottom?: number }): void {
    this.hidden = { left: 0, right: 0, top: 0, bottom: 0, ...hidden };
  }
  /** The part of the picture left free: its middle and its size. */
  private free(): { x: number; y: number; w: number; h: number } {
    const { left, right, top, bottom } = this.hidden, w = Math.max(80, this.w - left - right), h = Math.max(80, this.hh - top - bottom);
    return { x: left + w / 2, y: top + h / 2, w, h };
  }
  /** The angle on the screen of each of the four ways. */
  angles(): number[] {
    return this.rig.angles();
  }
  /** The camera glides until a point is in the middle of what is free, if it is further than `slack` (a share) from it. */
  private toward(at: [number, number, number], slack: number): void {
    this.size();
    const { rig } = this, look = rig.look.clone();
    if (rig.goal) rig.look.copy(rig.goal);
    rig.aim(this.w, this.hh);
    const f = this.free(), [sx, sy] = this.project(...at), dx = f.x - sx, dy = f.y - sy;
    if (Math.abs(dx) > f.w / 2 * slack || Math.abs(dy) > f.h / 2 * slack) {
      const z = rig.look.z, a = this.ray(0, 0)(z), b = this.ray(dx, dy)(z);
      rig.goal = new THREE.Vector3(rig.look.x - b[0] + a[0], rig.look.y - b[1] + a[1], z);
    }
    rig.look.copy(look), rig.aim(this.w, this.hh);
  }
  /** The ways in and out of an order, all in the free part of the picture. */
  frameOrder(p: Plant, order: Order): void {
    this.frameCells(p, order.ports.map((k) => p.ports[k].cell));
  }
  /** The camera goes where all these tiles are in sight. */
  frameCells(p: Plant, cells: readonly number[]): void {
    const at = cells.map((c) => new THREE.Vector3(...centre(p, c, p.grid.level[c])));
    if (!at.length) return;
    this.size(), this.rig.aim(this.w, this.hh);
    const right = new THREE.Vector3().setFromMatrixColumn(this.rig.camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(this.rig.camera.matrixWorld, 1);
    const span = (axis: THREE.Vector3) => { const d = at.map((a) => a.dot(axis)); return [Math.min(...d), Math.max(...d)]; };
    const [l, r] = span(right), [b, t] = span(up), f = this.free(), kind = this.rig.mode;
    this.rig.zooms[kind] = Math.max(ZOOM[kind].min, Math.min(ZOOM[kind].first, f.w * 0.85 / (r - l + 2), f.h * 0.8 / (t - b + 2)));
    const mid = at.reduce((s, a) => s.add(a), new THREE.Vector3()).divideScalar(at.length);
    mid.addScaledVector(right, (l + r) / 2 - mid.dot(right)).addScaledVector(up, (b + t) / 2 - mid.dot(up));
    this.toward([mid.x, mid.y, mid.z], 0);
  }
  /** All the tracks anew. */
  laid(p: Plant, aim: Aim): void {
    this.plant = p;
    for (const m of [...this.tracks.children]) (m as THREE.Mesh).geometry.dispose();
    this.tracks.clear(), this.paths.clear();
    const all: Built = { deck: new Solid(), frame: new Solid() }, ghost: Built = { deck: new Solid(), frame: new Solid() }, over: Built = { deck: new Solid(), frame: new Solid() }, rest: Built = { deck: new Solid(), frame: new Solid() };
    // (the tracks of the order stand out, or the one of the line pointed at alone)
    const lit = new Set((aim.links ?? []).filter((l) => aim.focus === undefined || l.n === aim.focus).map((l) => l.track?.id));
    for (const track of p.tracks) {
      const bright = !aim.links || lit.has(track.id) || track.id === aim.drive?.track?.id;
      for (const s of [all.deck, all.frame]) s.tone = bright ? 1 : 0.4, s.light = bright && aim.links ? 0.28 : 0;
      const chosen = track.id === aim.drive?.track?.id, open = !track.to || isLoose(track);
      build(p, track, all, { rail: chosen ? 0xffffff : track.look?.rail ?? (open ? 0x7dff9a : railOf(track.look)), side: 0x4a3f66, deck: chosen || open ? 0x49a877 : "port" in track.from ? 0x6a5c8c : 0x5c6f86, hot: chosen ? rated(p, track).hot : undefined });
      this.paths.set(track.id, track.path.map((_, k) => sample(p, track, k)));
    }
    for (const s of [all.deck, all.frame]) s.tone = 1, s.light = 0;
    fixtures(p, all);
    this.asked = aim.links && new Set(aim.links.flatMap(portsOf).map((k) => p.ports[k].m));
    this.stations.laid(p, all.frame, this.asked);
    ghosts(p, aim, ghost, over), waiting(p, aim.drive, rest);
    const about: Shells = { soft: new Solid(), strong: new Solid(), lines: over.frame };
    shells(p, aim, this.doors = doorsOf(p, aim), about);
    const mesh = (solid: Solid, material: THREE.Material, order = 0) => {
      if (solid.empty) return;
      const m = new THREE.Mesh(solid.geometry(), material);
      m.frustumCulled = false, m.renderOrder = order, this.tracks.add(m);
    };
    mesh(all.deck, this.deck), mesh(all.frame, this.painted), mesh(ghost.deck, this.glass, 1), mesh(ghost.frame, this.glass, 1), mesh(rest.deck, this.rest, 1), mesh(rest.frame, this.rest, 1), mesh(about.soft, this.soft, 2), mesh(about.strong, this.strong, 3), mesh(over.frame, this.over, 4);
  }
  /** A thing broke or ran off its track: where it was, that is shown. */
  private lost(p: Plant, e: Event3): void {
    if (e.what !== "boom" && e.what !== "fall") return;
    const track = p.tracks.find((t) => t.id === e.track), k = e.piece ?? 0;
    if (!track?.path[k]) return;
    const line = sample(p, track, k), n = line.length / STRIDE - 1, j = Math.round(Math.max(0, Math.min(1, (e.at ?? k) - k)) * n) * STRIDE;
    const [x, y, z] = [line[j], line[j + 1], line[j + 2]];
    if (e.what === "boom") this.booms.burst(x, y, z);
    else this.booms.fall(x, y, z, line[j + 4], -line[j + 3]);
  }
  /** What rides, what the stations hold, what the kiosks offer. */
  private carried(p: Plant): void {
    const { t, s, u } = this;
    this.parcels.begin();
    for (const track of p.tracks) {
      let path = this.paths.get(track.id);
      if (!path || path.length !== track.path.length) this.paths.set(track.id, path = track.path.map((_, k) => sample(p, track, k)));
      track.riders.forEach((r, i) => {
        const k = Math.max(0, Math.min(path.length - 1, Math.floor(r.at))), line = path[k];
        if (!line) return;
        const n = line.length / STRIDE - 1, f = Math.max(0, Math.min(1, r.at - k)) * n, a = Math.min(n - 1, Math.floor(f)), j = a * STRIDE, m = j + STRIDE, g = f - a;
        t.set(line[m] - line[j], line[m + 1] - line[j + 1], line[m + 2] - line[j + 2]);
        const roll = line[j + 5] + (line[m + 5] - line[j + 5]) * g, flat = Math.cos(roll);
        s.set(line[j + 3] * flat, line[j + 4] * flat, Math.sin(roll));
        // (in the air, and on the level, it stays upright; in a loop it turns with the track)
        const make = track.path[k].make;
        if (make === "jump") t.z = 0;
        // (an elevator takes it up as it stands, not nose first)
        if (make === "elevator") t.set(s.y, -s.x, 0);
        t.normalize(), u.crossVectors(t, s).normalize();
        this.parcels.ride(r.parcel, line[j] + (line[m] - line[j]) * g, line[j + 1] + (line[m + 1] - line[j + 1]) * g, line[j + 2] + (line[m + 2] - line[j + 2]) * g + 0.01, t, s, u, this.clock, track.id * 31 + i, track.look?.wagon ?? wagonOf(track.look), track.look?.style === "mono");
      });
      track.path.forEach((q, k) => {
        if (!q.stock?.length && !q.waste?.length && !q.extras?.length) return;
        const line = path[k], j = (line.length / STRIDE >> 1) * STRIDE, sx = line[j + 3], sy = line[j + 4];
        const put = (what: NonNullable<Piece["stock"]>[number], i: number, side: number) => {
          const v = side * (0.43 + (i % 2) * 0.01), w = (i - 1.5) * 0.2;
          this.parcels.supply(what, line[j] + sx * v + sy * w, line[j + 1] + sy * v - sx * w, line[j + 2] - 0.08, 0.5);
        };
        q.stock?.forEach((what, i) => put(what, i, 1));
        q.extras?.forEach((what, i) => this.parcels.icon(what, line[j] + sx * 0.45 + sy * (i - 1.5) * 0.24, line[j + 1] + sy * 0.45 - sx * (i - 1.5) * 0.24, line[j + 2] + 0.2));
        q.waste?.forEach((what, i) => put(what, i, -1));
      });
    }
    for (const port of p.ports) {
      const m = p.machines[port.m], item = port.gives?.item;
      if (!port.out || m?.kind !== "depot" || m.target !== "kiosk" || item?.[0] !== "@" || (this.asked && !this.asked.has(port.m))) continue;
      const [x, y, z] = centre(p, m.cells[0], p.grid.level[m.cells[0]]);
      this.parcels.supply(item.slice(1) as NonNullable<Piece["stock"]>[number], x, y, z - UP + 0.24, 1.15);
    }
    this.parcels.end(Math.max(10, Math.min(28, this.zoom * 0.42)));
  }
  /** Where a point of the world is in the picture. */
  private project = (x: number, y: number, z: number): [number, number] => {
    const v = this.v.set(x, y, z).project(this.rig.camera);
    return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.hh];
  };
  private size(): void {
    const w = this.canvas.clientWidth || innerWidth, hh = this.canvas.clientHeight || innerHeight;
    if (w === this.w && hh === this.hh) return;
    this.w = w, this.hh = hh, this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)), this.renderer.setSize(w, hh, false);
  }
  /** `dt`: seconds since the last picture. */
  draw(p: Plant | null, aim: Aim, dt: number): void {
    this.size();
    this.rig.advance(dt), this.rig.glide(dt), this.rig.aim(this.w, this.hh);
    this.lit.value += ((aim.drive ? DIM : 1) - this.lit.value) * Math.min(1, dt * 4);
    this.time.value += dt * 2, this.clock += dt;
    if (this.stands && this.time.value > this.stands.at) this.stands.index !== undefined && this.town?.geometry.setDrawRange(0, this.stands.index), this.stands = null;
    this.skin.offset.x = -(this.clock * 1.6 % 1);
    this.lines.opacity = this.rig.soft * 0.22;
    if (this.grid) this.grid.visible = this.rig.turned > 0;
    if (p) {
      this.plant = p;
      for (const e of p.events) this.stations.event(e), this.lost(p, e);
      p.events.length = 0;
      this.stations.draw(dt, this.clock);
      this.booms.draw(dt);
      this.carried(p);
      this.cursor.draw(p, aim.drive?.track ? aim.drive : undefined, dt, this.clock);
      this.marks.draw(p, { order: aim.order, links: aim.links ?? [], focus: aim.focus, track: aim.drive?.track, cuts: aim.cuts }, this.project, this.w, this.hh, this.zoom, this.rig.turned > 0.5, this.free()), this.pictures.draw(p, this.doors, this.project, this.zoom, this.free());
    }
    this.renderer.render(this.scene, this.rig.camera);
  }
  /** The ray of the camera through a point of the picture: its place on the ground of a height, by `z`. */
  private ray(x: number, y: number): (z: number) => [number, number] {
    const from = new THREE.Vector3(x / this.w * 2 - 1, 1 - y / this.hh * 2, 0).unproject(this.rig.camera), out = this.rig.out;
    return (z) => { const k = (z - from.z) / out.z; return [from.x + out.x * k, from.y + out.y * k]; };
  }
  private pickAt(p: Plant, px: number, py: number): number {
    const at = this.ray(px, py), { x, y, w, h: deep, level } = p.grid;
    for (let z = 12; z >= -3; z -= 0.08) {
      const [ax, ay] = at(z), i = Math.floor(ax) - x, j = Math.floor(ay) - y;
      if (i >= 0 && j >= 0 && i < w && j < deep && level[j * w + i] >= 0 && z <= level[j * w + i] * LEVEL_Z + 0.2) return j * w + i;
    }
    return -1;
  }
  /** A point of the window as a point of the picture. */
  private local(cx: number, cy: number): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [cx - r.left, cy - r.top];
  }
  /** The tile of the ground under the pointer, at the height of what lies there; -1: none. */
  pick(p: Plant, cx: number, cy: number): number {
    return this.pickAt(p, ...this.local(cx, cy));
  }
  /** The building under the finger, its walls and its roof too; or the one just beside it. */
  buildingUnder(p: Plant, cx: number, cy: number): number | undefined {
    const [px, py] = this.local(cx, cy), { x, y, w, h: deep, level } = p.grid;
    const hit = (ax: number, ay: number): number | undefined => {
      const at = this.ray(ax, ay);
      for (let z = 14; z >= -2; z -= 0.1) {
        const [gx, gy] = at(z), i = Math.floor(gx) - x, j = Math.floor(gy) - y;
        if (i < 0 || j < 0 || i >= w || j >= deep) continue;
        const cell = j * w + i, m = p.house.get(cell);
        if (m !== undefined && z <= Math.max(p.machines[m].top, level[cell] * LEVEL_Z + 1)) return m;
        if (level[cell] >= 0 && z <= level[cell] * LEVEL_Z) return undefined;
      }
    };
    for (const r of [0, 10, 20]) for (let k = 0; k < (r ? 8 : 1); k++) {
      const m = hit(px + Math.cos(k * Math.PI / 4) * r, py + Math.sin(k * Math.PI / 4) * r);
      if (m !== undefined && p.machines[m].kind !== "other") return m;
      if (m !== undefined && !r) return m;
    }
  }
  /** The way in or out whose cube is there. */
  portUnder(cx: number, cy: number): number | undefined {
    return this.pictures.under(...this.local(cx, cy));
  }
  /** The piece of a track drawn the nearest to the pointer; of a free bit of the ground too (its id is under 0). */
  pieceUnder(p: Plant, cx: number, cy: number): { track: Track; piece: number } | undefined {
    const [x, y] = this.local(cx, cy);
    let best: { track: Track; piece: number } | undefined, near = Math.max(18, this.zoom * 0.5);
    for (const track of [...p.tracks, ...freeSections(p).map(asTrack)]) {
      track.path.forEach((q, k) => {
        let d = Infinity;
        // (a long one is under the finger all along)
        const line = this.paths.get(track.id)?.[k], n = line && spanOf(q.make) > 1 ? line.length / STRIDE - 1 : 0;
        for (let i = 0; i <= (n ? 6 : 0); i++) {
          const j = Math.round(i / 6 * n) * STRIDE, [sx, sy] = n ? this.project(line![j], line![j + 1], line![j + 2]) : this.project(...centre(p, q.cell, q.h));
          d = Math.min(d, Math.hypot(x - sx, y - sy));
        }
        // (the one over the other, when two share a tile from above)
        if (d < near || (best && d < near + 1 && q.h > best.track.path[best.piece].h)) near = d, best = { track, piece: k };
      });
    }
    return best;
  }
  /** The tile in the middle of the free part of the picture; -1: none. */
  middle(p: Plant): number {
    this.size(), this.rig.aim(this.w, this.hh);
    const { x, y } = this.free();
    return this.pickAt(p, x, y);
  }
  /** Where a tile is in the window. */
  screenOf(p: Plant, cell: number, h: number): [number, number] {
    const r = this.canvas.getBoundingClientRect(), [sx, sy] = this.project(...centre(p, cell, h));
    return [r.left + sx, r.top + sy];
  }
  /** The view comes near, to work on a tile. */
  near(): void {
    this.rig.near();
  }
  /** The view goes with the cursor, once it leaves the middle. */
  /** `m`: the building chosen; its ways in and out must be in sight too. */
  follow(p: Plant, cell: number, h: number, m?: number): void {
    const at = centre(p, cell, h), doors = m === undefined ? [] : p.ports.filter((q, k) => q.m === m && shown(p, k));
    if (doors.length) for (const i of [0, 1]) at[i] = (at[i] + doors.reduce((n, q) => n + centre(p, q.cell, 0)[i], 0) / doors.length) / 2;
    this.toward(at, 0.35);
  }
  /** The ground follows the fingers. */
  pan(dx: number, dy: number): void {
    this.rig.goal = null;
    this.rig.aim(this.w, this.hh);
    const z = this.rig.look.z, a = this.ray(0, 0)(z), b = this.ray(dx, dy)(z);
    this.rig.look.x -= b[0] - a[0], this.rig.look.y -= b[1] - a[1];
  }
  pinch(k: number): void {
    this.rig.pinch(k);
  }
  close(): void {
    this.town?.geometry.dispose(), this.grid?.geometry.dispose();
    for (const m of [...this.tracks.children]) (m as THREE.Mesh).geometry.dispose();
    this.stations.close(), this.booms.close(), this.parcels.close(), this.cursor.close(), this.kits.close();
    for (const m of [this.built, this.deck, this.painted, this.glass, this.rest, this.over, this.soft, this.strong, this.lines]) m.dispose();
    this.skin.dispose();
    this.renderer.dispose(), this.renderer.forceContextLoss();
  }
}
