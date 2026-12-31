/// <reference lib="dom" />
/**
 * The tree of the research window: a card per age, one under another, each with the same panels; one card fills the
 * view, or (all of them) the overview. It is dragged, stepped with the wheel and the buttons, pinched; drawing it
 * again keeps where it was looked at.
 */
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { button, choices } from "../kit/pieces.ts";
import { clampView, frameAge, LEVELS, nextLevel, type Size, type View, zoomAt } from "./window/treeView.ts";
import { nodeAge } from "./groups.ts";
import type { Mark } from "./kinds.ts";
import { legend } from "./mapLegend.ts";
import { LIGHTS, lights } from "./mapLight.ts";
import { type Link, linkLayer, tone } from "./mapLinks.ts";
import { found, overview } from "./mapOver.ts";
import { listenPointer } from "./mapPointer.ts";
import { cards, nodeArt, nodeTile, type TileOn } from "./mapTiles.ts";
import { researchAge, statusOf } from "./status.ts";
import { CARD_GAP, type Cards, treeCards } from "./treeLayout.ts";

export { shortName } from "./mapTiles.ts";

export interface MapDeps {
  rules(): Rules | null;
  state(): GameState | null;
  pick(id: string): void;
}

const MARGIN = 8;
/** With fewer researches found than this, the ones that can be launched stand out. */
const EARLY = 5;
/** How long the pointer rests on a tile before its chain is lit, and off it before the light goes out (ms). */
const HOVER_IN = 110, HOVER_OUT = 180;

export class SavoirMap {
  private world = h("div", { class: "kn-world" });
  readonly viewport = h("div", { class: "kn-map" }, this.world);
  private over = h("div", { class: "kn-over ui-scroll", hidden: true });
  private tools = h("div", { class: "ui-row wrap" });
  readonly el = h("div", { class: "kn-mapbox" }, this.tools, this.viewport, this.over);
  private keys = legend((k) => this.highlight(k));
  readonly legend = this.keys.el;
  /** What is highlighted from the legend: the others are put off. */
  private only: Mark | null = null;
  /** "age": one card framed; "all": the overview. */
  mode: "age" | "all" = "age";
  age = 1;
  view: View = { x: 0, y: 0, z: 1 };
  private tree: Cards | null = null;
  /** What `tree` was laid out for: the same is not laid out again. */
  private laidFor: { rules: Rules; port: string; scale: number } | null = null;
  /** The view the cards were sized for. */
  private sized = "";
  private seen = "";
  private selected = "";
  /** The one under the pointer: lit as long as it stays there. */
  private hover = "";
  /** The light waits a little: crossing the tree lights nothing, and from a tile to the next it does not go out between. */
  private hoverWait: ReturnType<typeof setTimeout> | undefined;
  private scale = 1;
  private early = false;
  /** The tiles made: those of the ages looked at. */
  private nodes = new Map<string, HTMLElement>();
  private made = new Set<number>();
  /** The tiles whose picture is still being made. */
  private bare = new Set<string>();
  /** The overview is made when it is looked at. */
  private overDone = false;
  private dots = new Map<string, HTMLElement>();
  private paths: Link[] = [];
  private dragged: () => boolean;

  constructor(private d: MapDeps) {
    const map = this;
    this.dragged = listenPointer(this.viewport, {
      get view() {
        return map.view;
      },
      scrolls: () => !!(this.tree?.narrow || this.tree?.tall),
      move: (x, y) => this.move(x, y),
      step: (dir, x, y) => this.step(dir, x, y),
      pinch: (v) => this.show({ ...v, z: Math.max(0.35, Math.min(LEVELS.at(-1)! * this.scale, v.z)) }),
      // pinched far out: all the ages
      pinched: () => this.mode === "age" && this.view.z < 0.45 && this.showAll(),
    });
  }

  private get port(): Size {
    return { w: this.viewport.clientWidth || 0, h: this.viewport.clientHeight || 0 };
  }

  private get portKey(): string {
    return `${this.port.w}x${this.port.h}`;
  }

  setScale(s: number): void {
    this.scale = s;
  }

  /** Opens on an age, framed the same way every time; `id`: centred on it when it does not all fit; `same`: nothing changed since it was drawn. */
  open(age: number, id: string, same = false): void {
    this.selected = id;
    this.mode = "age";
    this.age = age;
    this.viewport.hidden = false;
    if (same && this.laidFor?.rules === this.d.rules()) {
      clearTimeout(this.hoverWait);
      this.hover = "";
      this.light(id);
      this.over.hidden = true;
    } else this.draw();
    this.fitAge(age, false);
    if (id) this.reveal(id);
  }

  private on: TileOn = {
    press: (id) => {
      if (!this.dragged()) this.d.pick(id);
    },
    over: (id, mouse) => {
      if (!mouse) return;
      clearTimeout(this.hoverWait);
      this.hoverWait = setTimeout(() => {
        if (this.hover === id) return;
        this.hover = id;
        this.light(this.selected);
      }, id ? HOVER_IN : HOVER_OUT);
    },
  };

  /** Makes the tree again, where it was looked at. */
  draw(): void {
    const rules = this.d.rules(), s = this.d.state();
    if (!rules || !s) return;
    const { w, h: high } = this.port, laid = this.laidFor, same = !!this.tree && laid?.rules === rules && laid.port === this.portKey && laid.scale === this.scale;
    const tree = this.tree = same ? this.tree! : treeCards(rules, w ? { w: w - 2 * MARGIN, h: high - 2 * MARGIN } : { w: 0, h: 0 }, this.scale);
    this.laidFor = { rules, port: this.portKey, scale: this.scale };
    this.sized = this.portKey;
    this.early = found(rules, s)[0] < EARLY && rules.unlocks.some((u) => statusOf(s, rules, u).kind === "possible");
    this.world.className = this.worldClass();
    clearTimeout(this.hoverWait);
    this.hover = "";
    const links = linkLayer(tree);
    this.paths = links.paths;
    this.nodes = new Map();
    this.made.clear();
    this.bare.clear();
    this.world.style.width = `${tree.w}px`;
    this.world.style.height = `${tree.h}px`;
    // the empty of a card lets go of the one chosen
    this.world.replaceChildren(...cards(rules, s, tree, () => !this.dragged() && this.light("")), links.svg);
    this.overDone = false;
    this.dots.clear();
    this.drawTools();
    this.light(this.selected);
    if (this.seen) this.show(this.view);
    // a page not laid out yet has no view to go by
    if (!w) this.fill(tree.bands.map((b) => b.age));
  }

  /** Makes the tiles of these ages, once. */
  private fill(ages: number[]): void {
    const rules = this.d.rules(), s = this.d.state(), tree = this.tree, todo = ages.filter((a) => !this.made.has(a));
    if (!rules || !s || !tree || !todo.length) return;
    for (const age of todo) {
      const band = tree.bands.find((b) => b.age === age)!;
      this.made.add(age);
      for (const [id, p] of Object.entries(tree.nodes)) {
        if (p.y < band.y || p.y >= band.y + band.h) continue;
        const art = nodeArt(rules, id, p);
        if (art.coming) this.bare.add(id);
        this.nodes.set(id, nodeTile(s, rules, id, p, this.on, art.el));
        this.world.append(this.nodes.get(id)!);
      }
    }
    this.light(this.selected);
  }

  /** Pictures arrived: only those of the tiles that wait for one are looked at again. */
  pictures(): void {
    const rules = this.d.rules(), tree = this.tree;
    if (!rules || !tree) return;
    for (const id of this.bare) {
      const art = nodeArt(rules, id, tree.nodes[id]);
      if (!art.coming) this.bare.delete(id);
      this.nodes.get(id)!.firstElementChild!.replaceWith(art.el);
    }
  }

  private drawOver(): void {
    const rules = this.d.rules(), s = this.d.state();
    if (this.overDone || !rules || !s || !this.tree) return;
    this.overDone = true;
    this.over.replaceChildren(...overview(rules, s, this.tree, (age) => this.fitAge(age), this.dots));
    this.light(this.selected);
  }

  private drawTools(): void {
    const rules = this.d.rules(), s = this.d.state(), tree = this.tree;
    if (!rules || !s || !tree) return;
    const all = this.mode === "all";
    this.viewport.hidden = all;
    this.over.hidden = !all;
    if (all) this.drawOver();
    const ages = tree.bands.map(({ age }) => ({ id: String(age), label: age === s.age ? `Âge ${age}` : String(age), title: rules.ages.find((x) => x.id === age)?.name ?? `Âge ${age}` }));
    const [have, total] = found(rules, s, this.age);
    const tool = (name: string, o: Parameters<typeof button>[0]) => button({ ...o, mini: true, data: { map: name } });
    this.tools.replaceChildren(
      choices(ages, all ? null : String(this.age), (age) => this.fitAge(Number(age)), "age"),
      h("span", { class: "ui-grow dim" }, all ? "" : `${have} / ${total} trouvées`),
      tool("all", { text: "Tout voir", on: all, press: () => all ? this.fitAge(this.age) : this.showAll() }),
      tool("out", { icon: "minus", title: "Dézoomer", off: all && "Tous les âges sont là", press: () => this.step(-1) }),
      tool("in", { icon: "plus", title: "Zoomer", off: !all && !nextLevel(this.view.z, 1, this.scale) && "Au plus près", press: () => this.step(1) }),
    );
  }

  private worldClass(smooth = false): string {
    // too small to read the names: the pictures alone
    return `kn-world${this.early ? " early" : ""}${smooth ? " smooth" : ""}${this.view.z < 0.62 ? " small" : ""}`;
  }

  private show(v: View, smooth = false): void {
    if (!this.tree || !this.port.w) return;
    this.view = clampView(v, this.tree, this.port);
    this.seen = this.portKey;
    this.world.className = this.worldClass(smooth);
    this.world.style.transform = `translate(${this.view.x}px, ${this.view.y}px) scale(${this.view.z})`;
    const top = -this.view.y / this.view.z, end = top + this.port.h / this.view.z;
    this.fill(this.tree.bands.filter((b) => b.y < end && b.y + b.h > top).map((b) => b.age));
  }

  /** The viewport changed its size: the cards are made again and framed. */
  resized(): void {
    if (this.mode === "age" && this.port.w && this.seen !== this.portKey) this.fitAge(this.age, false);
  }

  /** Frames the card of an age. */
  fitAge(age: number, smooth = true): void {
    this.mode = "age";
    this.age = age;
    // shown again before it is measured
    this.viewport.hidden = false;
    const redraw = !this.tree || this.sized !== this.portKey;
    if (redraw) this.draw();
    const rules = this.d.rules(), tree = this.tree, band = tree?.bands.find((b) => b.age === age);
    if (!rules || !tree || !band || !this.port.w) return this.drawTools();
    const chosen = tree.nodes[this.selected];
    // a phone shows the card from its top; a card too high for the view too, in its middle across
    const middle = Math.max(MARGIN, this.port.w / 2 - tree.card.w * tree.z / 2);
    const view = tree.narrow || tree.tall ? { x: tree.narrow ? MARGIN : middle, y: MARGIN - band.y * tree.z, z: tree.z } : frameAge(band, tree, this.port, this.scale, chosen && nodeAge(rules, this.selected, researchAge(rules)) === age ? chosen : undefined);
    this.show(view, smooth && !redraw);
    this.drawTools();
  }

  /** All the ages on one screen. */
  showAll(): void {
    this.mode = "all";
    this.drawTools();
  }

  private ageAt(x: number, y: number): number | undefined {
    const wx = (x - this.view.x) / this.view.z, wy = (y - this.view.y) / this.view.z;
    return this.tree?.bands.find((b) => wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h + CARD_GAP)?.age;
  }

  /** Dragged or scrolled: the ages show the one under the middle. */
  private move(x: number, y: number): void {
    this.show({ ...this.view, x, y });
    const mid = this.ageAt(this.port.w / 2, this.port.h / 2);
    if (mid && mid !== this.age) this.age = mid, this.drawTools();
  }

  /** Highlights one kind of research; again: all of them. */
  highlight(k: Mark): void {
    this.only = this.only === k ? null : k;
    this.keys.lit(this.only);
    this.light(this.selected);
  }

  /** One step in or out, the point (x, y) of the viewport staying where it is; past the first step, all the ages. */
  step(dir: 1 | -1, x = this.port.w / 2, y = this.port.h / 2): void {
    if (this.mode === "all") {
      if (dir > 0) this.fitAge(this.age);
      return;
    }
    const next = nextLevel(this.view.z, dir, this.scale);
    if (!next) {
      if (dir < 0) this.showAll();
      return;
    }
    this.show(zoomAt(this.view, next, x, y), true);
    this.drawTools();
  }

  /** Brings a tile in sight, moving only the way it has to. */
  reveal(id: string): void {
    const n = this.tree?.nodes[id], port = this.port, rules = this.d.rules();
    if (!n || !rules || !port.w || this.mode === "all") return;
    const { z } = this.view, x = this.view.x + n.x * z, y = this.view.y + n.y * z;
    const across = x >= 4 && x + n.w * z <= port.w - 4, down = y >= 4 && y + n.h * z <= port.h - 4;
    if (across && down) return;
    this.age = nodeAge(rules, id, researchAge(rules)) ?? this.age;
    this.show({ x: across ? this.view.x : port.w / 2 - (n.x + n.w / 2) * z, y: down ? this.view.y : port.h / 2 - (n.y + n.h / 2) * z, z }, true);
    this.drawTools();
  }

  /** Rings the one chosen ("": none); it, or the one under the pointer, lights its chain (mapLight.ts). */
  light(id: string): void {
    this.selected = id;
    const rules = this.d.rules(), tree = this.tree;
    if (!rules || !tree) return;
    const lit = lights(rules, tree, this.hover || id, id, this.only);
    for (const list of [this.nodes, this.dots]) {
      for (const [i, el] of list) el.className = [...el.className.split(" ").filter((c) => c && !LIGHTS.includes(c)), ...lit.node(i)].join(" ");
    }
    for (const p of this.paths) tone(p, lit.way(p.from, p.to));
  }
}
