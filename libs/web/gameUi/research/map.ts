/// <reference lib="dom" />
/**
 * The tree of the research window: a card per age, one under another; one card at a readable size, or (all of them) the
 * same cards further away. It is dragged, stepped with the wheel and the buttons, pinched; drawing it again keeps where
 * it was looked at.
 */
import { ancestorsOf } from "@iso-engine/game/research.ts";
import { unlockOf } from "@iso-engine/game/rules.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { clampView, frameAge, LEVELS, nextLevel, type Size, type View, zoomAt } from "../treeView.ts";
import { groupOf, nodeAge, plainPiece } from "./groups.ts";
import { BRINGS, type Brings, bringsName, kindOf } from "./kinds.ts";
import { badge, pic, sign } from "./parts.ts";
import { buildUrl, unlockPicture } from "./pictures.ts";
import { researchAge, statusOf } from "./status.ts";
import { type Box, CARD_GAP, type Cards, treeCards } from "./treeLayout.ts";

export interface MapDeps {
  rules(): Rules | null;
  state(): GameState | null;
  pick(id: string): void;
}

/** All the ages: how many cards stand in the height of the view, and the least zoom a finger can still use. */
const SEEN = 2.05, TOUCH = 0.45, MARGIN = 8;
const NS = "http://www.w3.org/2000/svg";

/** A group's name in a small square: without its article. */
const short = (name: string): string => name.replace(/^(?:l[ae]s?|les) |^l['’]/i, "").replace(/^./, (c) => c.toUpperCase());

/** Does the straight way between two tiles pass over another one? Such a link would only be a mess: the rings say it. */
function crossesTile(nodes: Record<string, Box>, from: string, to: string): boolean {
  const a = nodes[from], b = nodes[to];
  if (!a || !b) return true;
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2, dx = b.x + b.w / 2 - ax, dy = b.y + b.h / 2 - ay;
  return Object.entries(nodes).some(([id, n]) => {
    if (id === from || id === to) return false;
    for (let k = 1; k < 40; k++) {
      const x = ax + dx * k / 40, y = ay + dy * k / 40;
      if (x > n.x && x < n.x + n.w && y > n.y && y < n.y + n.h) return true;
    }
    return false;
  });
}

export class SavoirMap {
  private world = h("div", { class: "sv-world" });
  readonly viewport = h("div", { class: "sv-map" }, this.world);
  private tabs = h("div", { class: "sv-tabs" });
  private tools = h("div", { class: "sv-zoom" });
  /** What is highlighted from the legend: the others are dimmed. */
  private only: Brings | null = null;
  private keys = BRINGS.map(([k, text]) => h("button", { type: "button", dataset: { brings: k }, attrs: { "aria-pressed": "false" }, onclick: () => this.highlight(k) }, sign(k), text));
  private legend = h("div", { class: "sv-legend" }, ...this.keys,
    ...([["known", "Connue"], ["running", "En cours"], ["possible", "À lancer"], ["blocked", "Bloquée"]] as const)
      .map(([k, text]) => h("span", {}, h("u", { class: `sv-k-${k}` }), text)));
  readonly el = h("div", { class: "sv-mapbox" }, h("div", { class: "sv-toolbar" }, this.tabs, this.tools), this.viewport, this.legend);
  /** "age": one card framed; "all": the cards from further away. */
  mode: "age" | "all" = "age";
  age = 1;
  view: View = { x: 0, y: 0, z: 1 };
  private tree: Cards | null = null;
  /** The view the cards were sized for. */
  private sized = "";
  private selected = "";
  private scale = 1;
  private seen = "";
  /** A drag or a pinch just moved the view: its click chooses nothing. */
  private dragged = false;
  private nodes = new Map<string, HTMLElement>();
  private titles: HTMLElement[] = [];
  private frameEls = new Map<string, HTMLElement>();
  private paths: { from: string; to: string; el: Element }[] = [];

  constructor(private d: MapDeps) {
    this.listen();
  }

  private get port(): Size {
    return { w: this.viewport.clientWidth || 0, h: this.viewport.clientHeight || 0 };
  }

  setScale(s: number): void {
    this.scale = s;
  }

  /** Opens on an age, framed the same way every time; `id`: centred on it when it does not all fit. */
  open(age: number, id: string): void {
    this.selected = id;
    this.mode = "age";
    this.age = age;
    this.draw();
    this.fitAge(age, false);
    if (id) this.reveal(id);
  }

  private get room(): Size {
    return { w: this.port.w - 2 * MARGIN, h: this.port.h - 2 * MARGIN };
  }

  private get portKey(): string {
    return `${this.port.w}x${this.port.h}`;
  }

  /** A tile: a picture, a name, the colour of its state and one corner mark. The rest is said by the panel. */
  private node(s: GameState, rules: Rules, id: string, p: Box): HTMLElement {
    const mini = this.mode === "all", style = { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px` };
    const make = (cls: string, label: string, ...body: (HTMLElement | null)[]) =>
      h("button", {
        type: "button", class: `sv-node ${cls}${mini ? " sv-mini" : ""}`, title: label, attrs: { "aria-label": label }, dataset: { id }, style,
        onclick: () => this.dragged ? void (this.dragged = false) : this.d.pick(id),
      }, ...body);
    const art = (url: string, mark: HTMLElement | null = null) => h("span", { class: "sv-art" }, pic(url), mark);
    const name = (text: string) => mini && !p.head ? null : h("b", { class: "sv-name", lang: "fr" }, text);
    const plain = plainPiece(rules, id);
    if (plain) {
      const b = plain.build, open = b.age <= s.age;
      return make(`sv-piece${open ? "" : " sv-closed"}`, `${b.name}${open ? "" : ` · âge ${b.age}`}`, art(buildUrl(b)));
    }
    const u = unlockOf(rules, id)!, st = statusOf(s, rules, u), age = researchAge(rules)(u);
    const cls = `sv-k-${st.kind}${p.head ? " sv-head" : ""}${age > s.age ? " sv-later" : ""}`;
    const run = st.kind === "running" ? h("span", { class: "sv-fill" }, h("i", { dataset: { live: "1" }, style: { width: `${Math.round(st.progress * 100)}%` } })) : null;
    // a lock on every closed one would be a wall of locks: their grey says it
    const mark = st.kind === "blocked" ? null : badge(st.kind, st.line);
    const home = p.head ? groupOf(rules, id) : undefined, brings = kindOf(rules, u), type = sign(brings);
    if (home) return make(cls, `${home.build.name} · ${u.name} · ${bringsName(brings)}`, art(buildUrl(home.build), mark), name(mini ? short(home.build.name) : home.build.name), type, run);
    return make(cls, `${u.name} · ${bringsName(brings)}`, art(unlockPicture(rules, u), mark), name(u.name), type, run);
  }

  /** Makes the tree again, where it was looked at. */
  draw(): void {
    const rules = this.d.rules(), s = this.d.state();
    if (!rules || !s) return;
    const tree = this.tree = treeCards(rules, this.port.w ? this.room : { w: 0, h: 0 }, this.scale), mini = this.mode === "all";
    this.sized = this.portKey;
    this.drawTools(rules, s);
    this.nodes.clear();
    this.frameEls.clear();
    this.titles = [];
    const bands = tree.bands.map((b) => {
      const name = rules.ages.find((a) => a.id === b.age)?.name.replace(/^Âge \d+ : /, "") ?? "";
      const open = () => this.dragged ? void (this.dragged = false) : this.fitAge(b.age);
      const title = h("button", { type: "button", class: "sv-bandname", dataset: { band: String(b.age) }, onclick: (e: Event) => (e?.stopPropagation(), open()) },
        `Âge ${b.age} · ${name.replace(/^./, (c) => c.toUpperCase())}`);
      this.titles.push(title);
      return h("div", {
        class: `sv-band ${b.age === s.age ? "sv-now" : b.age < s.age ? "sv-done" : "sv-later"}${mini ? " sv-far" : ""}`,
        dataset: { card: String(b.age) }, style: { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` },
        // from far, the empty of a card opens its age
        ...(mini ? { onclick: open } : {}),
      }, title);
    });
    const frames = tree.frames.map((f) => {
      const el = h("div", { class: "sv-frame", dataset: { group: f.id }, style: { left: `${f.x}px`, top: `${f.y}px`, width: `${f.w}px`, height: `${f.h}px` } });
      this.frameEls.set(f.id, el);
      return el;
    });
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "sv-links");
    svg.setAttribute("width", String(tree.w));
    svg.setAttribute("height", String(tree.h));
    this.paths = tree.links.filter((l) => !crossesTile(tree.nodes, l.from, l.to)).map((l) => {
      const el = document.createElementNS(NS, "path");
      el.setAttribute("d", l.d);
      el.setAttribute("transform", `translate(${l.dx},${l.dy})`);
      el.setAttribute("data-from", l.from);
      el.setAttribute("data-to", l.to);
      svg.append(el);
      return { from: l.from, to: l.to, el };
    });
    const nodes = Object.entries(tree.nodes).map(([id, p]) => {
      const el = this.node(s, rules, id, p);
      this.nodes.set(id, el);
      return el;
    });
    this.world.style.width = `${tree.w}px`;
    this.world.style.height = `${tree.h}px`;
    this.world.replaceChildren(...bands, ...frames, svg, ...nodes);
    this.light(this.selected);
    if (this.seen) this.show(this.view);
  }

  private drawTools(rules: Rules, s: GameState): void {
    const ages = this.tree!.bands.map((b) => b.age);
    this.tabs.replaceChildren(...ages.map((a) => h("button", {
      type: "button", class: `${a === s.age ? "sv-now" : a < s.age ? "sv-past" : ""}${this.mode === "age" && a === this.age ? " sv-on" : ""}`,
      title: rules.ages.find((x) => x.id === a)?.name ?? `Âge ${a}`, dataset: { age: String(a) }, onclick: () => this.fitAge(a),
    }, a === s.age ? h("span", {}, "Âge ", String(a)) : String(a))));
    const tool = (name: string, text: string, label: string, on: () => void, disabled = false, lit = false) =>
      h("button", { type: "button", class: lit ? "sv-on" : "", title: label, attrs: { "aria-label": label }, dataset: { map: name }, disabled, onclick: on }, text);
    this.tools.replaceChildren(
      tool("mine", "Âge actuel", "Âge actuel", () => this.fitAge(this.d.state()!.age)),
      tool("all", "Tout voir", "Tout voir", () => this.showAll(), false, this.mode === "all"),
      tool("out", "−", "Dézoomer", () => this.step(-1), this.mode === "all"),
      tool("in", "+", "Zoomer", () => this.step(1), this.mode === "age" && !nextLevel(this.view.z, 1, this.scale)),
    );
  }

  private show(v: View, smooth = false): void {
    if (!this.tree || !this.port.w) return;
    this.view = clampView(v, this.tree, this.port);
    this.seen = this.portKey;
    this.world.className = smooth ? "sv-world sv-smooth" : "sv-world";
    this.world.style.transform = `translate(${this.view.x}px, ${this.view.y}px) scale(${this.view.z})`;
    // a card wider than the view (a phone): its title stays in sight
    const hidden = Math.max(0, -this.view.x / this.view.z);
    for (const t of this.titles) t.style.setProperty("padding-left", `${Math.round(hidden) + 14}px`);
  }

  /** The viewport changed its size: the cards are made again and framed. */
  resized(): void {
    if (!this.port.w || this.seen === this.portKey) return;
    if (this.mode === "all") this.showAll();
    else this.fitAge(this.age, false);
  }

  fitAge(age: number, smooth = true): void {
    const redraw = this.mode !== "age" || !this.tree || this.sized !== this.portKey;
    this.mode = "age";
    this.age = age;
    if (redraw) this.draw();
    const rules = this.d.rules(), tree = this.tree, band = tree?.bands.find((b) => b.age === age);
    if (!rules || !tree || !band || !this.port.w) return;
    const chosen = nodeAge(rules, this.selected, researchAge(rules)) === age ? tree.nodes[this.selected] : undefined;
    // a card wider than the view (a phone): on the one chosen, else from where its tiles begin
    const focus = chosen ?? { x: band.content.x, w: Math.min(band.content.w, this.room.w / tree.z) };
    this.show(frameAge(band, tree, this.port, this.scale, focus), smooth && !redraw);
    const s = this.d.state();
    if (s) this.drawTools(rules, s);
  }

  /** All the ages, one under another, opened on the current one. */
  showAll(): void {
    this.mode = "all";
    this.draw();
    const rules = this.d.rules(), s = this.d.state(), tree = this.tree;
    if (!rules || !s || !tree || !this.port.w) return;
    const fit = Math.min(this.room.w / tree.card.w, this.room.h / (SEEN * (tree.card.h + CARD_GAP)));
    const z = Math.min(tree.z, Math.max(fit, Math.min(TOUCH, this.port.h / tree.card.h)));
    const band = tree.bands.find((b) => b.age === s.age) ?? tree.bands[0];
    this.age = band.age;
    this.show({ x: this.port.w / 2 - (band.content.x + band.content.w / 2) * z, y: MARGIN - band.y * z, z });
    this.drawTools(rules, s);
  }

  private ageAt(x: number, y: number): number | undefined {
    const wx = (x - this.view.x) / this.view.z, wy = (y - this.view.y) / this.view.z;
    return this.tree?.bands.find((b) => wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h + CARD_GAP)?.age;
  }

  /** Dragged or scrolled: the tabs show the age under the middle. */
  private move(x: number, y: number): void {
    this.show({ ...this.view, x, y });
    const mid = this.ageAt(this.port.w / 2, this.port.h / 2), rules = this.d.rules(), s = this.d.state();
    if (mid && mid !== this.age && rules && s) this.age = mid, this.drawTools(rules, s);
  }

  /** Highlights one kind of research; again: all of them. */
  highlight(k: Brings): void {
    this.only = this.only === k ? null : k;
    for (const key of this.keys) {
      const on = key.dataset.brings === this.only;
      key.className = on ? "sv-on" : "";
      key.setAttribute("aria-pressed", String(on));
    }
    this.light(this.selected);
  }

  /** One step in or out, the point (x, y) of the viewport staying where it is; past the first step, all the ages. */
  step(dir: 1 | -1, x = this.port.w / 2, y = this.port.h / 2): void {
    if (this.mode === "all") {
      if (dir > 0) this.fitAge(this.ageAt(x, y) ?? this.age);
      return;
    }
    const next = nextLevel(this.view.z, dir, this.scale);
    if (!next) {
      if (dir < 0) this.showAll();
      return;
    }
    this.show(zoomAt(this.view, next, x, y), true);
    const rules = this.d.rules(), s = this.d.state();
    if (rules && s) this.drawTools(rules, s);
  }

  /** Brings a node in sight. */
  reveal(id: string): void {
    const n = this.tree?.nodes[id], port = this.port, rules = this.d.rules();
    if (!n || !rules || !port.w) return;
    const { z } = this.view, x = this.view.x + n.x * z, y = this.view.y + n.y * z;
    if (x >= 4 && x + n.w * z <= port.w - 4 && y >= 4 && y + n.h * z <= port.h - 4) return;
    if (this.mode === "age") this.age = nodeAge(rules, id, researchAge(rules)) ?? this.age;
    this.show({ x: port.w / 2 - (n.x + n.w / 2) * z, y: port.h / 2 - (n.y + n.h / 2) * z, z }, true);
    const s = this.d.state();
    if (s) this.drawTools(rules, s);
  }

  /** Rings the one chosen and draws the links that lead to it; the others are not drawn. */
  light(id: string): void {
    this.selected = id;
    const rules = this.d.rules();
    if (!rules) return;
    const u = unlockOf(rules, id), way = u ? ancestorsOf(rules, u) : new Set<string>();
    for (const [i, el] of this.nodes) {
      const marks = i === id ? ["sv-sel"] : way.has(i) ? ["sv-chain"] : [];
      const found = this.only ? unlockOf(rules, i) : undefined;
      if (this.only && (!found || kindOf(rules, found) !== this.only)) marks.push("sv-off");
      el.className = [...el.className.split(" ").filter((c) => c && c !== "sv-sel" && c !== "sv-chain" && c !== "sv-off"), ...marks].join(" ");
    }
    for (const [i, el] of this.frameEls) el.dataset.sel = i === id ? "1" : "";
    for (const p of this.paths) p.el.setAttribute("data-way", way.has(p.from) && (way.has(p.to) || p.to === id) ? "chain" : "");
  }

  /** The wheel steps toward the pointer, a drag moves, two fingers pinch; the map behind hears none of it. */
  private listen(): void {
    const local = (x: number, y: number): [number, number] => {
      const r = this.viewport.getBoundingClientRect();
      return [x - r.left, y - r.top];
    };
    let wheel = 0, wheelAt = 0;
    this.viewport.addEventListener("wheel", (e) => {
      e.preventDefault();
      const unit = e.deltaMode ? 16 : 1;
      // all the ages: the plain wheel goes through them, Ctrl (or a pinch of the trackpad) zooms
      if (this.mode === "all" && !e.ctrlKey) return this.move(this.view.x - e.deltaX * unit, this.view.y - e.deltaY * unit);
      const now = performance.now();
      if (now - wheelAt > 300) wheel = 0;
      wheelAt = now;
      wheel += e.deltaY * unit * (e.ctrlKey ? 8 : 1);
      if (Math.abs(wheel) < 60) return;
      this.step(wheel < 0 ? 1 : -1, ...local(e.clientX, e.clientY));
      wheel = 0;
    }, { passive: false });
    const fingers = new Map<number, { x: number; y: number }>();
    let from: { x: number; y: number; view: View; id: number } | null = null;
    let pinch: { d: number; z: number; wx: number; wy: number } | null = null;
    const two = () => {
      const [a, b] = [...fingers.values()];
      return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: local((a.x + b.x) / 2, (a.y + b.y) / 2) };
    };
    this.viewport.addEventListener("pointerdown", (e) => {
      if (!fingers.size) this.dragged = false;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) {
        const t = two();
        pinch = { d: t.d, z: this.view.z, wx: (t.m[0] - this.view.x) / this.view.z, wy: (t.m[1] - this.view.y) / this.view.z };
        from = null;
        this.dragged = true;
      } else if (fingers.size === 1) from = { x: e.clientX, y: e.clientY, view: this.view, id: e.pointerId };
    });
    this.viewport.addEventListener("pointermove", (e) => {
      if (!fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && fingers.size === 2) {
        const t = two(), k = t.d / pinch.d;
        if (this.mode === "all") {
          if (k > 1.25) {
            pinch = null;
            this.fitAge(this.ageAt(...t.m) ?? this.age);
          }
          return;
        }
        const z = Math.max(0.35, Math.min(LEVELS.at(-1)! * this.scale, pinch.z * k));
        return this.show({ x: t.m[0] - pinch.wx * z, y: t.m[1] - pinch.wy * z, z });
      }
      if (!from || from.id !== e.pointerId) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!this.dragged && Math.hypot(dx, dy) < 6) return;
      if (!this.dragged) this.viewport.setPointerCapture(e.pointerId);
      this.dragged = true;
      this.move(from.view.x + dx, from.view.y + dy);
    });
    for (const type of ["pointerup", "pointercancel"] as const) {
      this.viewport.addEventListener(type, (e) => {
        fingers.delete(e.pointerId);
        from = null;
        // pinched far out: all the ages
        if (pinch && fingers.size < 2) {
          pinch = null;
          if (this.mode === "age" && this.view.z < 0.45) this.showAll();
        }
      });
    }
    // pressing on the tree neither focuses a node nor selects text: the click chooses
    this.viewport.addEventListener("mousedown", (e) => e.preventDefault());
    this.viewport.addEventListener("scroll", () => (this.viewport.scrollLeft = this.viewport.scrollTop = 0));
  }
}
