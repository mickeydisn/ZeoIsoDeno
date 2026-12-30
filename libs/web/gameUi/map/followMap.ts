/// <reference lib="dom" />
/**
 * The small map that follows the player (the view, from the sky): he stays in the middle and the land slides under him
 * (landSheet.ts). Three zooms, kept. A click opens the big map.
 */
import { homeOf } from "@iso-engine/game/land/fog.ts";
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { button as kitButton } from "../kit/pieces.ts";
import { gameStore } from "../games/packedStore.ts";
import type { GameScene } from "../play/world/scene.ts";
import { drawDots, drawFrame, drawPlace, drawPlayer, drawSign, TOWN_FOLK } from "./followMarks.ts";
import { fit, groundUnder, nextZoom, toMap, ZOOMS, zoomOf } from "./followMath.ts";
import { townWalkers } from "./followTowns.ts";
import { LandSheet } from "./landSheet.ts";
import { type Thing, thingsOf } from "./mapThings.ts";
import { mapData } from "./mapData.ts";
import { miniOn } from "./mapWindow.ts";

const ZOOM_KEY = "zeoiso-minicarte-zoom";
/** Seconds between two looks at the page, and at the places found. */
const LOOK = 0.5, PLACES = 3;
/** Seconds between two drawings of the map, at least. */
const EVERY = 1 / 32;

export type FollowScene = Pick<GameScene, "land" | "camera" | "player" | "mode" | "shift">;

export class FollowMap {
  readonly root: HTMLElement;
  /** Where the quest sends the player (a point of the ground), or null. */
  target: Point | null = null;
  private canvas = h("canvas", { attrs: { role: "button", tabindex: "0", "aria-label": "Ouvrir la carte" } });
  private zoom = zoomOf(gameStore().getItem(ZOOM_KEY));
  private size = { w: 0, h: 0, ratio: 1 };
  private sheet = new LandSheet();
  /** The picture of the world: asked of the page twice a second, not each frame. */
  private box = { width: 0, height: 0 };
  private lookIn = 0;
  private waited = EVERY;
  private placesIn = 0;
  private places: Thing[] = [];
  private last: Point | null = null;
  private way = -Math.PI / 2;
  private people = new Map<number, Point>();

  constructor(private scene: FollowScene, open: () => void) {
    const button = (label: string, title: string, nearer: boolean) =>
      kitButton({ text: label, title, mini: true, press: () => this.turnZoom(nearer) });
    this.root = h("div", { class: "minimap ui ui-box", hidden: true }, this.canvas, h("div", { class: "minimap-zoom" }, button("+", "Plus près", true), button("−", "Plus loin", false)));
    this.canvas.addEventListener("click", open);
    this.canvas.addEventListener("keydown", (e) => e.key === "Enter" && open());
    this.root.addEventListener("pointerdown", (e) => e.stopPropagation());
    this.root.addEventListener("wheel", (e) => (e.preventDefault(), e.stopPropagation(), this.turnZoom(e.deltaY < 0)), { passive: false });
    new ResizeObserver(() => this.measure()).observe(this.canvas);
    this.showZoom();
  }

  /** The next zoom, round and round: what a click does before there is a big map. */
  cycle(): void {
    this.setZoom((this.level + 1) % ZOOMS.length);
  }
  private turnZoom(nearer: boolean): void {
    this.setZoom(nextZoom(this.level, nearer));
  }
  private setZoom(zoom: number): void {
    if (zoom === this.zoom) return;
    this.zoom = zoom;
    this.sheet.changed();
    gameStore().setItem(ZOOM_KEY, String(zoom));
    this.showZoom();
  }
  /** From the sky the closest zoom would show less than the screen does. */
  private get level(): number {
    return this.scene.mode === "satellite" ? Math.max(1, this.zoom) : this.zoom;
  }
  private showZoom(): void {
    const [near, far] = this.root.querySelectorAll<HTMLButtonElement>("button");
    near.disabled = this.level === 0 || this.scene.mode === "satellite" && this.level === 1;
    far.disabled = this.level === ZOOMS.length - 1;
  }

  private measure(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas, ratio = Math.min(3, globalThis.devicePixelRatio || 1);
    if (!w || !h) return;
    this.size = { w, h, ratio };
    this.canvas.width = Math.round(w * ratio);
    this.canvas.height = Math.round(h * ratio);
    this.sheet.changed();
  }

  /** Every frame of a game shown. */
  frame(since: number, s: GameState, rules: Rules): void {
    const dt = this.waited += since;
    if (dt < EVERY) return;
    this.waited = 0;
    if ((this.lookIn -= dt) <= 0) this.look();
    const { w, h: height, ratio } = this.size;
    if (this.root.hidden || !w) return;
    if ((this.placesIn -= dt) <= 0) this.placesIn = PLACES, this.places = thingsOf(mapData(s, rules)).filter((t) => t.id !== "camp");
    this.sheet.look(dt, this.scene.land, s, rules);
    const { box } = this, { player, camera, mode } = this.scene, under = groundUnder(player.pos, (p) => camera.screenOf(p));
    const middle = mode === "satellite" && under ? under({ x: box.width / 2, y: box.height / 2 }) : player.pos;
    const across = ZOOMS[this.level], whole = across === null ? fit(this.sheet.seen, w - 16, height - 16) : null, k = whole?.k ?? w / across!, at = whole ?? middle;

    const g = this.canvas.getContext("2d")!;
    this.sheet.draw(g, { x: at.x, y: at.y, k, w, h: height, ratio }, s, rules);
    const on = (p: Point) => toMap(p.x - at.x, p.y - at.y, k), inside = (p: Point) => Math.abs(p.x) < w / 2 && Math.abs(p.y) < height / 2;
    if (under && !whole) drawFrame(g, [[0, 0], [box.width, 0], [box.width, box.height], [0, box.height]].map(([x, y]) => on(under({ x, y }))));
    for (const t of this.places) {
      const p = on(t);
      if (inside(p)) drawSign(g, t.kind, p, t.color, 0.7);
    }
    drawDots(g, this.walkers(dt, s, on).filter(inside), whole ? 1.4 : Math.max(1.8, Math.min(3, k * 0.6)), "#8fe3ff");
    drawDots(g, townWalkers(s, rules, performance.now() / 1000, (x, y) => this.scene.land.wetTile(x, y)).map(on).filter(inside), Math.max(1.4, Math.min(2.4, k * 0.5)), TOWN_FOLK);
    const home = homeOf(s), camp = on({ x: home.x + 0.5, y: home.y + 0.5 }), target = this.target && on(this.target);
    // the quest is at the camp: one mark is enough
    if (!target || Math.hypot(target.x - camp.x, target.y - camp.y) > 14) drawPlace(g, "camp", camp, w, height);
    if (target) drawPlace(g, "target", target, w, height);
    drawPlayer(g, on(player.pos), this.heading(player.pos));
  }

  private look(): void {
    this.lookIn = LOOK;
    this.root.hidden = !miniOn();
    if (this.root.hidden) return;
    this.showZoom();
    this.box = this.scene.camera.box();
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

  /** The people, gliding: the rules move them four times a second. */
  private walkers(dt: number, s: GameState, on: (p: Point) => Point): Point[] {
    const k = Math.min(1, dt * 6), { shift } = this.scene;
    return s.citizens.map((z) => {
      let p = this.people.get(z.id);
      if (!p || Math.abs(z.x - p.x) + Math.abs(z.y - p.y) > 6) this.people.set(z.id, p = { x: z.x, y: z.y });
      p.x += (z.x - p.x) * k;
      p.y += (z.y - p.y) * k;
      return on({ x: p.x + shift, y: p.y + shift });
    });
  }
}
