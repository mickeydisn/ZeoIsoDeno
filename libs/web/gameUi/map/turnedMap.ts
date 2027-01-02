/// <reference lib="dom" />
/**
 * The big map of a page that gives its land: the same drawing as the small one (landSheet.ts), turned like the screen.
 * Drag, wheel, two fingers; a click picks a place. For the window "Carte".
 */
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";
import type { SceneLand } from "../play/world/scene.ts";
import { goodsOf, isShaped, middleTile } from "./growShape.ts";
import { iconUrl } from "../../itemIcons.ts";
import { detailMode } from "../games/settings.ts";
import { drawDots, drawName, drawPlayer, drawSign, INK, type SignKind, TOWN_FOLK } from "./followMarks.ts";
import { around, fit, frameOn, fromMap, mainGroup, toMap } from "./followMath.ts";
import { townWalkers } from "./followTowns.ts";
import { type LayerId, layerSpots } from "./layers.ts";
import { LandSheet } from "./landSheet.ts";
import { type Thing, thingsOf } from "./mapThings.ts";
import type { MapData } from "./mapData.ts";

/** Px of a tile at the closest, and how far a click still finds a place (px). */
const CLOSE = 12, REACH = 16;
/** The closest the buildings are framed: the streets round them stay in sight. */
const TOWN = 8;
/** Tiles kept in sight round a place out of the land known. */
const ROUND = 16;
const LINK = "#e09a35", CUT = "#ee5a4a";
/** Which names are kept when two would meet: the smallest first. */
const RANK: Record<Thing["kind"], number> = { camp: 0, town: 1, train: 1, part: 2, outpost: 3, cave: 4, ruin: 4, village: 5 };
/** Below this many px a tile, the buildings are too small for a picture of their resources. */
const ICONS_FROM = 5;
const icons = new Map<string, HTMLImageElement>();

interface Shown {
  data: MapData;
  state: GameState;
  rules: Rules;
  layer: LayerId;
  picked: Point | null;
}

export class TurnedMap {
  readonly root = document.createElement("canvas");
  /** The land to draw: given before `show`. */
  land: SceneLand | null = null;
  private sheet = new LandSheet();
  private view = { x: Number.NaN, y: 0, k: 1 };
  private size = { w: 0, h: 0, ratio: 1 };
  private shown: Shown | null = null;
  private tip = "";
  private fingers = new Map<number, Point>();
  private moved = false;
  private last = 0;

  constructor(private pick: (thing: Thing | null, x: number, y: number) => void) {
    this.root.addEventListener("pointerdown", (e) => {
      if (!this.fingers.size) this.moved = false;
      this.fingers.set(e.pointerId, this.at(e));
      this.root.setPointerCapture(e.pointerId);
    });
    this.root.addEventListener("pointermove", (e) => this.move(e));
    this.root.addEventListener("pointerup", (e) => {
      if (this.fingers.size === 1 && !this.moved) {
        const p = this.at(e), t = this.near(p), on = this.tileAt(p);
        if (!t?.from) this.pick(t, Math.round(on.x), Math.round(on.y));
      }
      this.fingers.delete(e.pointerId);
    });
    this.root.addEventListener("pointercancel", (e) => this.fingers.delete(e.pointerId));
    this.root.addEventListener("wheel", (e) => (e.preventDefault(), this.zoomAt(this.at(e), e.deltaY < 0 ? 1.25 : 0.8)), { passive: false });
    new ResizeObserver(() => this.measure()).observe(this.root);
  }

  show(data: MapData, state: GameState, rules: Rules, layer: LayerId, picked: Point | null): void {
    const first = !this.shown;
    this.shown = { data, state, rules, layer, picked };
    if (first) this.reframe(), requestAnimationFrame(this.frame);
  }
  /** At the next drawing, framed again: the discovered land, or the buildings under a layer. */
  reframe(): void {
    this.view.x = Number.NaN;
  }
  /** Looks at a tile, `k` px for each. */
  focus(x: number, y: number, k = this.view.k): void {
    this.view = { x, y, k };
  }

  // ---------- the hand ----------

  /** Px from the middle of the map. */
  private at(e: MouseEvent): Point {
    const box = this.root.getBoundingClientRect();
    return { x: e.clientX - box.left - box.width / 2, y: e.clientY - box.top - box.height / 2 };
  }
  private tileAt(p: Point): Point {
    const d = fromMap(p.x, p.y, this.view.k);
    return { x: this.view.x + d.x, y: this.view.y + d.y };
  }
  private on = (p: Point): Point => toMap(p.x - this.view.x, p.y - this.view.y, this.view.k);

  private move(e: PointerEvent): void {
    const p = this.at(e), old = this.fingers.get(e.pointerId);
    this.tip = this.near(p)?.id ?? "";
    if (!old || !this.moved && Math.hypot(p.x - old.x, p.y - old.y) < 4) return;
    this.moved = true;
    const other = [...this.fingers].find(([id]) => id !== e.pointerId)?.[1];
    this.fingers.set(e.pointerId, p);
    if (other) return this.zoomAt(other, Math.hypot(p.x - other.x, p.y - other.y) / Math.max(1, Math.hypot(old.x - other.x, old.y - other.y)));
    const d = fromMap(old.x - p.x, old.y - p.y, this.view.k);
    this.view.x += d.x;
    this.view.y += d.y;
    this.hold();
  }

  /** The tile under the pointer stays there. */
  private zoomAt(p: Point, by: number): void {
    const { w, h } = this.size, least = Math.min(CLOSE, fit(this.reach(), w - 8, h - 8).k), k = Math.max(least, Math.min(CLOSE, this.view.k * by)), tile = this.tileAt(p), d = fromMap(p.x, p.y, k);
    this.view = { x: tile.x - d.x, y: tile.y - d.y, k };
    this.hold();
  }

  /** The land known, and the places told of beyond it. */
  private reach = (): typeof this.sheet.seen => [...this.sheet.seen, ...(this.shown?.data.marks ?? []).map((m) => ({ x: m.x - ROUND, y: m.y - ROUND, side: 2 * ROUND }))];

  /** The land known cannot be lost: the farther the view, the nearer its middle stays. */
  private hold(): void {
    const { w, h } = this.size, all = fit(this.reach(), w - 8, h - 8), room = Math.max(0, this.view.k / all.k - 1) * Math.max(w, h) / 2, off = this.on(all);
    const way = fromMap(off.x - Math.max(-room, Math.min(room, off.x)), off.y - Math.max(-room, Math.min(room, off.y)), this.view.k);
    this.view.x += way.x;
    this.view.y += way.y;
  }

  private near(p: Point): Thing | null {
    const far = (t: Thing) => Math.hypot(this.on(t).x - p.x, this.on(t).y - p.y);
    return (this.shown ? thingsOf(this.shown.data) : []).filter((t) => far(t) <= REACH).sort((a, b) => far(a) - far(b))[0] ?? null;
  }

  // ---------- the drawing ----------

  private measure(): void {
    const { clientWidth: w, clientHeight: h } = this.root, ratio = Math.min(3, globalThis.devicePixelRatio || 1);
    if (!w || !h || w === this.size.w && h === this.size.h && ratio === this.size.ratio) return;
    this.size = { w, h, ratio };
    this.root.width = Math.round(w * ratio);
    this.root.height = Math.round(h * ratio);
    this.sheet.changed();
  }

  /** While the window is open: the land comes piece by piece, the people of the state move. */
  private frame = (now: number): void => {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (!this.root.isConnected) return void (this.shown = null);
    requestAnimationFrame(this.frame);
    if (this.size.w && this.land) this.draw(dt);
  };

  private draw(dt: number): void {
    const { data, state, rules, layer, picked } = this.shown!, { w, h, ratio } = this.size, g = this.root.getContext("2d")!;
    this.sheet.look(dt, this.land!, state, rules);
    if (Number.isNaN(this.view.x)) {
      const built = mainGroup(state.placed.flatMap((p) => p.cells));
      this.view = layer === "none"
        ? frameOn(around(this.sheet.seen, data.home), w, h, CLOSE)
        : frameOn(built.length ? built : [{ ...data.home, side: 1 }], w, h, TOWN, 32);
    }
    this.sheet.draw(g, { ...this.view, w, h, ratio }, state, rules);
    for (const spot of layerSpots(layer, state, rules)) this.drawSpot(g, spot);
    for (const l of data.links) {
      const a = this.on(l.from), b = this.on(l.to);
      g.strokeStyle = l.blocked ? CUT : LINK;
      g.lineWidth = 3;
      g.setLineDash(l.blocked ? [10, 7] : []);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
    g.setLineDash([]);
    if (detailMode.stays && detailMode.mode !== "off" && this.view.k >= ICONS_FROM) this.drawResources(g, state, rules, detailMode.mode);
    const things = thingsOf(data), taken: { x: number; y: number; half: number }[] = [];
    for (const t of things) drawSign(g, t.kind, this.on(t), t.color, t.id === this.tip ? 1.3 : 1);
    // the people of the towns, once their streets can be told apart
    if (this.view.k > 1.5) drawDots(g, townWalkers(state, rules, performance.now() / 1000, (x, y) => this.land!.wetTile(x, y)).map(this.on), Math.min(3, this.view.k * 0.5), TOWN_FOLK);
    if (state.player) drawPlayer(g, this.on(state.player), -Math.PI / 2);
    // the names: the one under the mouse, then those that have room
    const rank = (t: Thing) => t.id === this.tip ? -1 : t.from ? 6 : RANK[t.kind];
    for (const t of [...things].sort((a, b) => rank(a) - rank(b))) {
      const p = this.on(t), y = p.y + 21, half = drawName(g, t.name, p.x, y, true);
      if (t.id !== this.tip && taken.some((b) => Math.abs(b.x - p.x) < b.half + half + 4 && Math.abs(b.y - y) < 18)) continue;
      taken.push({ x: p.x, y, half });
      drawName(g, t.name, p.x, y);
    }
    if (data.hint) {
      // only the way to the next part is told: turned like the land
      const a = data.hint.angle * Math.PI / 180, d = toMap(Math.cos(a), Math.sin(a), 1);
      drawName(g, "?", d.x * (w / 2 - 20), d.y * (h / 2 - 20), false, "#ffc94a", 24);
    }
    if (picked) drawSign(g, "cross", this.on({ x: picked.x + 0.5, y: picked.y + 0.5 }), "#ffffff", 1);
  }

  /** As the detail view of the world (Alt): in each building, the pictures of its resources. */
  private drawResources(g: CanvasRenderingContext2D, state: GameState, rules: Rules, mode: "stores" | "recipes"): void {
    const side = Math.round(Math.max(14, Math.min(24, this.view.k * 2))), mid = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length + 0.5;
    for (const { p, items } of goodsOf(state.placed, rules, mode)) {
      const at = isShaped(p) ? middleTile(p.cells) : null;
      const c = this.on(at ? { x: at.x + 0.5, y: at.y + 0.5 } : { x: mid(p.cells.map((q) => q.x)), y: mid(p.cells.map((q) => q.y)) });
      items.forEach((item, i) => {
        let img = icons.get(item);
        if (!img) icons.set(item, img = Object.assign(new Image(), { src: iconUrl(item) }));
        const x = c.x + (i - (items.length - 1) / 2) * side - side / 2, y = c.y - side / 2;
        g.fillStyle = mode === "stores" ? "rgba(20, 20, 20, 0.75)" : "rgba(39, 43, 52, 0.9)";
        g.fillRect(x, y, side, side);
        if (mode === "recipes") (g.strokeStyle = "#0e1014", g.lineWidth = 1, g.strokeRect(x + 0.5, y + 0.5, side - 1, side - 1));
        if (img.complete && img.naturalWidth) g.drawImage(img, x + 1, y + 1, side - 2, side - 2);
      });
    }
  }

  private drawSpot(g: CanvasRenderingContext2D, spot: ReturnType<typeof layerSpots>[number]): void {
    const p = this.on(spot), r = Math.max(3, spot.r * this.view.k);
    g.fillStyle = spot.color;
    g.beginPath();
    if (spot.square) g.rect(p.x - r / 2, p.y - r / 2, r, r);
    else g.arc(p.x, p.y, r, 0, 2 * Math.PI);
    g.fill();
    if (!spot.square) return;
    g.lineWidth = 1.5;
    g.strokeStyle = INK;
    g.stroke();
    // a shape says it too: stopped, slowed, fine
    if (spot.line || r < 12 || !document.documentElement.classList.contains("shapes")) return;
    const kind: SignKind = spot.color.startsWith("rgba(240, 90") ? "part" : spot.color.startsWith("rgba(240, 200") ? "ruin" : "village";
    drawSign(g, kind, p, INK, Math.min(1, r / 24));
  }
}
