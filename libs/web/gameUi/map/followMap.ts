/// <reference lib="dom" />
/**
 * The small map that follows the player (the view, from the sky): he stays in the middle and the land slides under him.
 * The land is a picture made ahead, wider than the map (`sheet`): most frames only move it. Three zooms, kept.
 * A click opens the big map.
 */
import { ageRadius, areaSize, fogOn, homeOf, sight } from "@iso-engine/game/fog.ts";
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { gameStore } from "../packedStore.ts";
import type { GameScene } from "../play/scene.ts";
import { landPicture } from "./land.ts";
import { miniOn } from "./mapWindow.ts";
import { type Area, fit, groundColor, groundUnder, nextZoom, PLATE, toMap, ZOOMS, zoomOf } from "./followMath.ts";
import { drawDots, drawFrame, drawPlace, drawPlayer } from "./followMarks.ts";
import { drawBuilt, Plates } from "./followPlates.ts";
import { mapTowns, townWalkers } from "./followTowns.ts";

const ZOOM_KEY = "zeoiso-minicarte-zoom";
/** Tiles drawn round what is seen: the player walks that far before the sheet is made again. */
const MARGIN = 14;
/** Seconds between two looks at what changed, and between two sheets while the plates come. */
const LOOK = 0.5, SOON = 0.15;
/** Px of a side of the sheet of the whole land. */
const WHOLE = 1024;
const DARK = "#1c1f22";

export type FollowScene = Pick<GameScene, "land" | "camera" | "player" | "mode" | "shift">;

/** A picture of the land: its corner (tiles), its side (tiles) and the px of a tile. */
interface Sheet extends Area {
  canvas: HTMLCanvasElement;
  scale: number;
}

export class FollowMap {
  readonly root: HTMLElement;
  /** Where the quest sends the player (a point of the ground), or null. */
  target: Point | null = null;
  private canvas = h("canvas", { attrs: { role: "button", tabindex: "0", "aria-label": "Ouvrir la carte" } });
  private zoom = zoomOf(gameStore().getItem(ZOOM_KEY));
  private size = { w: 0, h: 0, ratio: 1 };
  private plates: Plates | null = null;
  private world = "";
  private land: unknown = null;
  private sheet: Sheet = { canvas: document.createElement("canvas"), x: 0, y: 0, side: 0, scale: 1 };
  private seen: Area[] = [];
  private seenStamp = "";
  private stale = true;
  /** Where every plate in reach was found ready: not looked for again until he has walked a little. */
  private ready: Point | null = null;
  /** The picture of the world: asked of the page twice a second, not each frame. */
  private box = { width: 0, height: 0 };
  private lookIn = 0;
  private sheetIn = 0;
  private last: Point | null = null;
  private way = -Math.PI / 2;
  private people = new Map<number, Point>();

  constructor(private scene: FollowScene, open: () => void) {
    const button = (label: string, title: string, nearer: boolean) =>
      h("button", { type: "button", class: "mp-zoom", title, attrs: { "aria-label": title }, onclick: () => this.turnZoom(nearer) }, label);
    this.root = h("div", { class: "mp-mini mp-follow", hidden: true }, this.canvas, h("div", { class: "mp-zooms" }, button("+", "Plus près", true), button("−", "Plus loin", false)));
    this.canvas.addEventListener("click", open);
    this.canvas.addEventListener("keydown", (e) => e.key === "Enter" && open());
    this.root.addEventListener("pointerdown", (e) => e.stopPropagation());
    this.root.addEventListener("wheel", (e) => (e.preventDefault(), e.stopPropagation(), this.turnZoom(e.deltaY < 0)), { passive: false });
    new ResizeObserver(() => this.measure()).observe(this.canvas);
    this.showZoom();
  }

  private turnZoom(nearer: boolean): void {
    const zoom = nextZoom(this.level, nearer);
    if (zoom === this.zoom) return;
    this.zoom = zoom;
    this.changed();
    gameStore().setItem(ZOOM_KEY, String(zoom));
    this.sheetIn = 0;
    this.showZoom();
  }
  private changed(): void {
    this.stale = true;
    this.ready = null;
  }
  /** From the sky the closest zoom would show less than the screen does. */
  private get level(): number {
    return this.scene.mode === "satellite" ? Math.max(1, this.zoom) : this.zoom;
  }
  private showZoom(): void {
    const [near, far] = this.root.querySelectorAll<HTMLButtonElement>(".mp-zoom");
    near.disabled = this.level === 0 || this.scene.mode === "satellite" && this.level === 1;
    far.disabled = this.level === ZOOMS.length - 1;
  }

  private measure(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas, ratio = Math.min(3, globalThis.devicePixelRatio || 1);
    if (!w || !h) return;
    if (ratio !== this.size.ratio) this.land = null; // sharper plates
    this.size = { w, h, ratio };
    this.canvas.width = Math.round(w * ratio);
    this.canvas.height = Math.round(h * ratio);
    this.changed();
  }

  /** Every frame of a game shown. */
  frame(dt: number, s: GameState, rules: Rules): void {
    this.lookIn -= dt;
    this.sheetIn -= dt;
    if (this.lookIn <= 0) this.look(s, rules);
    const { w, h: height, ratio } = this.size;
    if (this.root.hidden || !w) return;
    const { box } = this, { player, camera, mode } = this.scene, under = groundUnder(player.pos, (p) => camera.screenOf(p));
    const sky = mode === "satellite" && under, middle = sky ? under({ x: box.width / 2, y: box.height / 2 }) : player.pos;
    const across = ZOOMS[this.level], whole = across === null ? fit(this.seen, w - 16, height - 16) : null, k = whole?.k ?? w / across!, at = whole ?? middle;
    this.prepare(at, k, s, rules, !!whole);

    const g = this.canvas.getContext("2d")!, { sheet } = this, a = k / sheet.scale * Math.SQRT1_2 * ratio, o = toMap(sheet.x - at.x, sheet.y - at.y, k);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = DARK;
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(a, -a, -a, -a, (o.x + w / 2) * ratio, (o.y + height / 2) * ratio);
    if (sheet.side) g.drawImage(sheet.canvas, 0, 0);
    g.setTransform(ratio, 0, 0, ratio, w / 2 * ratio, height / 2 * ratio);
    const on = (p: Point) => toMap(p.x - at.x, p.y - at.y, k);
    if (under && !whole) drawFrame(g, [[0, 0], [box.width, 0], [box.width, box.height], [0, box.height]].map(([x, y]) => on(under({ x, y }))));
    drawDots(g, this.walkers(dt, s, on, w, height), whole ? 1.4 : Math.max(1.8, Math.min(3, k * 0.6)), "#8fe3ff");
    drawDots(g, townWalkers(s, rules, performance.now() / 1000, (x, y) => this.scene.land.wetTile(x, y)).map(on), Math.max(1.4, Math.min(2.4, k * 0.5)), "#ffe9a8");
    const home = homeOf(s), camp = on({ x: home.x + 0.5, y: home.y + 0.5 }), target = this.target && on(this.target);
    // the quest is at the camp: one mark is enough
    if (!target || Math.hypot(target.x - camp.x, target.y - camp.y) > 14) drawPlace(g, "camp", camp, w, height);
    if (target) drawPlace(g, "target", target, w, height);
    drawPlayer(g, on(player.pos), this.heading(player.pos));
  }

  /** The way he last walked, on the map. */
  private heading(p: Point): number {
    const { last } = this, dx = last ? p.x - last.x : 0, dy = last ? p.y - last.y : 0, far = Math.hypot(dx, dy);
    if (far > 0.004 && far < 2) {
      const to = toMap(dx, dy, 1);
      this.way = Math.atan2(to.y, to.x);
    }
    this.last = { x: p.x, y: p.y };
    return this.way;
  }

  /** The people in sight, gliding: the rules move them four times a second. */
  private walkers(dt: number, s: GameState, on: (p: Point) => Point, w: number, height: number): Point[] {
    const out: Point[] = [], k = Math.min(1, dt * 6), { shift } = this.scene;
    for (const z of s.citizens) {
      let p = this.people.get(z.id);
      if (!p || Math.abs(z.x - p.x) + Math.abs(z.y - p.y) > 6) this.people.set(z.id, p = { x: z.x, y: z.y });
      p.x += (z.x - p.x) * k;
      p.y += (z.y - p.y) * k;
      const m = on({ x: p.x + shift, y: p.y + shift });
      if (Math.abs(m.x) < w / 2 && Math.abs(m.y) < height / 2) out.push(m);
    }
    return out;
  }

  // ---------- the picture of the land ----------

  /** What changed: another world, what is known, what is built. */
  private look(s: GameState, rules: Rules): void {
    this.lookIn = LOOK;
    this.root.hidden = !miniOn();
    if (this.root.hidden) return;
    this.showZoom();
    this.box = this.scene.camera.box();
    const world = `${s.world.id}:${s.seed}:${s.planet ?? ""}`;
    if (world !== this.world || this.land !== this.scene.land || !this.plates) {
      this.world = world;
      this.land = this.scene.land;
      this.people.clear();
      this.plates = new Plates(this.scene.land, Math.max(4, Math.min(10, Math.ceil(this.size.w / ZOOMS[0]! * this.size.ratio * 1.2))));
      this.seenStamp = "";
    }
    const side = areaSize(rules), me = s.player ?? { x: 0, y: 0 };
    const stamp = `${world}:${s.age}:${Object.keys(s.seen_areas ?? {}).length}:${Math.floor(me.x / side)},${Math.floor(me.y / side)}:${s.placed.length}`;
    if (stamp !== this.seenStamp) {
      this.seenStamp = stamp;
      this.seen = seenAreas(s, rules, side);
      this.changed();
    }
    if (this.plates.look(s, rules)) this.changed();
  }

  /** Makes the sheet again when the view leaves it or when something changed. */
  private prepare(at: Point, k: number, s: GameState, rules: Rules, whole: boolean): void {
    const reach = Math.hypot(this.size.w, this.size.h) / 2 / k, { sheet } = this;
    const out = !whole && (at.x - reach < sheet.x || at.y - reach < sheet.y || at.x + reach > sheet.x + sheet.side || at.y + reach > sheet.y + sheet.side);
    if (whole) return void (this.stale && this.sheetIn <= 0 && this.makeWhole(s, rules));
    // one plate for a picture: the nearest that is missing or old
    const near = !!this.ready && Math.hypot(at.x - this.ready.x, at.y - this.ready.y) < 4, next = near ? null : this.missing(at, reach);
    if (!near) this.ready = next ? null : { x: at.x, y: at.y };
    if (next) {
      if (this.plates!.draw(next.x, next.y, s, rules)) this.stale = true;
      if (!out && this.sheetIn > 0) return;
    }
    if (out || this.stale && this.sheetIn <= 0) this.makeSheet(at, reach, k, rules);
  }

  private missing(at: Point, reach: number): Point | null {
    const cx = Math.floor(at.x / PLATE), cy = Math.floor(at.y / PLATE), n = Math.ceil(reach / PLATE);
    let best: Point | null = null, far = Infinity;
    for (let x = cx - n; x <= cx + n; x++) {
      for (let y = cy - n; y <= cy + n; y++) {
        const d = Math.hypot((x + 0.5) * PLATE - at.x, (y + 0.5) * PLATE - at.y);
        if (d < far && d < reach + PLATE && this.known(x * PLATE, y * PLATE, PLATE) && !this.plates!.get(x, y)?.fresh) best = { x, y }, far = d;
      }
    }
    return best;
  }

  /** Is a part of this square known? */
  private known = (x: number, y: number, side: number): boolean => this.seen.some((a) => x < a.x + a.side && x + side > a.x && y < a.y + a.side && y + side > a.y);

  private blank(x: number, y: number, side: number, scale: number): CanvasRenderingContext2D {
    const { canvas } = this.sheet, px = Math.ceil(side * scale);
    if (canvas.width !== px) canvas.width = canvas.height = px;
    this.sheet = { canvas, x, y, side, scale };
    this.stale = false;
    this.sheetIn = SOON;
    const g = canvas.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = true;
    g.fillStyle = DARK;
    g.fillRect(0, 0, px, px);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    return g;
  }

  private makeSheet(at: Point, reach: number, k: number, rules: Rules): void {
    const x = Math.floor(at.x - reach - MARGIN), y = Math.floor(at.y - reach - MARGIN), side = Math.ceil(2 * (reach + MARGIN)) + 1;
    const g = this.blank(x, y, side, Math.ceil(k * this.size.ratio * 1.2));
    for (let px = Math.floor(x / PLATE); px * PLATE < x + side; px++) {
      for (let py = Math.floor(y / PLATE); py * PLATE < y + side; py++) {
        const plate = this.plates?.get(px, py);
        if (plate) g.drawImage(plate.canvas, px * PLATE - x, py * PLATE - y, PLATE, PLATE);
      }
    }
    this.fog(g, rules);
  }

  /** All the land known, from the map itself: a tile may be less than a px. */
  private makeWhole(s: GameState, rules: Rules): void {
    if (!this.seen.length) return;
    const xs = this.seen.map((a) => a.x), ys = this.seen.map((a) => a.y), { side: size } = this.seen[0];
    const x = Math.min(...xs), y = Math.min(...ys), side = Math.max(Math.max(...xs) - x, Math.max(...ys) - y) + size;
    const g = this.blank(x, y, side, WHOLE / side), land = landPicture({ x: x + side / 2, y: y + side / 2 }, side / 2, groundColor);
    if (land) g.drawImage(land, 0, 0, side, side);
    const towns = mapTowns(s, rules, (i, j) => this.scene.land.wetTile(i, j));
    drawBuilt(g, { ...s, paths: { ...towns.paths, ...s.paths }, placed: [...towns.placed, ...s.placed] }, rules, x, y, side);
    this.fog(g, rules);
  }

  /** Dark where nobody went, with a soft edge: a tiny mask, made wide. */
  private fog(g: CanvasRenderingContext2D, rules: Rules): void {
    if (!fogOn(rules)) return;
    const { x, y, side } = this.sheet, step = 4, x0 = Math.floor(x / step) * step, y0 = Math.floor(y / step) * step, n = Math.ceil(side / step) + 2;
    const mask = document.createElement("canvas"), m = (mask.width = mask.height = n, mask.getContext("2d")!);
    m.fillStyle = DARK;
    m.fillRect(0, 0, n, n);
    for (const a of this.seen) m.clearRect((a.x - x0) / step, (a.y - y0) / step, a.side / step, a.side / step);
    g.drawImage(mask, x0 - x, y0 - y, n * step, n * step);
  }
}

/** The areas of the fog that are open, as far as there are any. */
function seenAreas(s: GameState, rules: Rules, side: number): Area[] {
  const home = homeOf(s), cell = (v: number) => Math.floor(v / side), me = s.player ?? home, open = Object.keys(s.seen_areas ?? {}).map((k) => k.split(",").map(Number));
  const xs = [cell(home.x), cell(me.x), ...open.map(([x]) => x)], ys = [cell(home.y), cell(me.y), ...open.map(([, y]) => y)], more = Math.max(6, ageRadius(s, rules) + 1), out: Area[] = [], known = sight(s, rules);
  for (let x = Math.min(...xs) - more; x <= Math.max(...xs) + more; x++) {
    for (let y = Math.min(...ys) - more; y <= Math.max(...ys) + more; y++) if (known((x + 0.5) * side, (y + 0.5) * side)) out.push({ x: x * side, y: y * side, side });
  }
  return out;
}
