/// <reference lib="dom" />
/**
 * The tree of the research window: a card per age, one under another, each with the same panels; one card that fills
 * the view, or (all of them) lower cards from further away. It is dragged, stepped with the wheel and the buttons,
 * pinched; drawing it again keeps where it was looked at.
 */
import { ancestorsOf } from "@iso-engine/game/research.ts";
import { unlockOf } from "@iso-engine/game/rules.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { clampView, frameAge, LEVELS, nextLevel, type Size, type View, zoomAt } from "../treeView.ts";
import { groupOf, nodeAge } from "./groups.ts";
import { GIVES, givesName, givesOf, givesOfKind, kindOf, kindOfPiece, type Mark, markName, MARKS } from "./kinds.ts";
import { badge, givesSign, pic, sign } from "./parts.ts";
import { PANEL_NAME } from "./panels.ts";
import { homeOf, type Piece, pieceOf, quarterPieces, researchPiece } from "./pieces.ts";
import { buildUrl, panelPicture, piecePicture, quarterPictures, unlockPicture } from "./pictures.ts";
import { KIND_NAME, researchAge, statusOf } from "./status.ts";
import { type Box, CARD_GAP, type Cards, curve, quarterBuild, SIZES, treeCards } from "./treeLayout.ts";

export interface MapDeps {
  rules(): Rules | null;
  state(): GameState | null;
  pick(id: string): void;
}

const MARGIN = 8;
const NS = "http://www.w3.org/2000/svg";

/** The name on a tile: without its article. */
export const shortName = (name: string): string => name.replace(/^(Le |La |Les |Une |Un |L'|L’)/, "").replace(/^./, (c) => c.toUpperCase());

/** A word too long for a narrow tile: the longest run without space or hyphen has 14 characters or more. */
export const longWord = (name: string): boolean => name.split(/[\s-]+/).some((w) => w.length >= 14);

/** The name's class: a long word on a narrow tile is set smaller. */
const nameCls = (name: string, p: Box): string => `sv-name${p.w < SIZES.phoneTileW && !p.quarter && longWord(name) ? " sv-long" : ""}`;

function path(d: string, data: Record<string, string>): Element {
  const el = document.createElementNS(NS, "path");
  el.setAttribute("d", d);
  for (const [k, v] of Object.entries(data)) el.setAttribute(k, v);
  return el;
}

/** How long the pointer rests on a tile before its chain is lit, and off it before the light goes out (ms). */
const HOVER_IN = 110, HOVER_OUT = 180;

export class SavoirMap {
  private world = h("div", { class: "sv-world" });
  readonly viewport = h("div", { class: "sv-map" }, this.world);
  private tabs = h("div", { class: "sv-tabs" });
  private tools = h("div", { class: "sv-zoom" });
  /** What is highlighted from the legend: the others are dimmed. */
  private only: Mark | null = null;
  private keys = MARKS.map(([k, text]) => h("button", { type: "button", dataset: { brings: k }, attrs: { "aria-pressed": "false" }, onclick: () => this.highlight(k) }, sign(k === "quarter" ? null : k, k === "quarter"), text));
  private legend = h("div", { class: "sv-legend" }, ...this.keys,
    ...GIVES.map(([g, text]) => h("span", {}, givesSign(g), text)),
    ...([["known", "Connue"], ["running", "En cours"], ["possible", "À lancer"], ["blocked", "Bloquée"]] as const)
      .map(([k, text]) => h("span", {}, h("u", { class: `sv-k-${k}` }), text)),
    ...([["in", "Avant"], ["out", "Après"]] as const).map(([k, text]) => h("span", { title: k === "in" ? "Ce qu'il faut chercher avant" : "Ce que la recherche ouvre ensuite" }, h("s", { class: `sv-way-${k}` }), text)));
  readonly el = h("div", { class: "sv-mapbox" }, h("div", { class: "sv-toolbar" }, this.tabs, this.tools), this.viewport, this.legend);
  /** "age": one card framed; "all": the cards from further away. */
  mode: "age" | "all" = "age";
  age = 1;
  view: View = { x: 0, y: 0, z: 1 };
  private tree: Cards | null = null;
  /** The view the cards were sized for. */
  private sized = "";
  private selected = "";
  /** The one under the pointer: lit as long as it stays there. */
  private hover = "";
  /** The light waits a little: crossing the tree lights nothing, and from a tile to the next it does not go out between. */
  private hoverWait: ReturnType<typeof setTimeout> | undefined;
  private scale = 1;
  private seen = "";
  /** A drag or a pinch just moved the view: its click chooses nothing. */
  private dragged = false;
  private nodes = new Map<string, HTMLElement>();
  /** Under the tiles: the lines of the chain between tiles no arrow joins. */
  private under: Element | null = null;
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

  /** A tile of the tree: a click chooses it, the pointer over it lights it. */
  private tile(id: string, cls: string, label: string, p: Box, ...inside: (HTMLElement | null)[]): HTMLElement {
    const over = (at: string, wait: number) => {
      clearTimeout(this.hoverWait);
      this.hoverWait = setTimeout(() => {
        if (this.hover === at) return;
        this.hover = at;
        this.light(this.selected);
      }, wait);
    };
    return h("button", {
      type: "button", class: `sv-node ${cls}`, title: label, attrs: { "aria-label": label }, dataset: { id },
      style: { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px` },
      onclick: (e: Event) => {
        e?.stopPropagation();
        if (this.dragged) this.dragged = false;
        else this.d.pick(id);
      },
      onpointerenter: (e: PointerEvent) => e.pointerType === "mouse" && over(id, HOVER_IN),
      onpointerleave: () => over("", HOVER_OUT),
    }, ...inside);
  }

  /** A piece of a quarter with no research: as its quarter is, known or not; no price, no badge. */
  private piece(s: GameState, rules: Rules, piece: Piece, p: Box): HTMLElement {
    const open = s.unlocks.includes(piece.quarter.id);
    const gives = givesOfKind(rules, piece.kind), brings = kindOfPiece(piece.build, piece.kind);
    const label = `${piece.kind.name}${brings ? ` · ${markName(brings)}` : ""}${gives ? ` · ${givesName(gives)}` : ""} · ${open ? piece.build.name : `s’ouvre avec ${piece.build.name}`}`;
    return this.tile(piece.id, `sv-k-${open ? "known" : "blocked"} sv-piece`, label, p,
      pic(piecePicture(rules, piece)), h("b", { class: nameCls(piece.kind.name, p), lang: "fr" }, piece.kind.name), brings ? sign(brings, true) : null, gives ? givesSign(gives) : null);
  }

  /** A research: a tile (picture over name) or, a composed building, one as wide as its panel; a mark in the corner. */
  private node(s: GameState, rules: Rules, id: string, p: Box): HTMLElement {
    const u = unlockOf(rules, id)!, st = statusOf(s, rules, u);
    const run = st.kind === "running" ? h("span", { class: "sv-fill" }, h("i", { dataset: { live: "1" }, style: { width: `${Math.round(st.progress * 100)}%` } })) : null;
    // the colour says the state; only the place in the line needs a number
    const place = st.kind === "line" ? badge(st.kind, st.line) : null;
    const brings = kindOf(rules, u), gives = givesOf(rules, u), group = groupOf(rules, id), home = p.quarter ? quarterBuild(rules, u) : undefined;
    const grown = homeOf(rules, id), made = researchPiece(rules, id)?.kind.name, of = grown?.build ?? (group && group.id !== id ? group.build : undefined);
    const part = of ? ` · ${of.name}` : "";
    const label = `${home ? `${home.name} · ` : ""}${made && made !== shortName(u.name) ? `${made} · Recherche : ` : ""}${u.name}${brings ? ` · ${markName(brings)}` : ""}${gives ? ` · ${givesName(gives)}` : ""}${part} · ${KIND_NAME[st.kind]}`;
    // a quarter shows what it grows: its first pieces, else its picture
    const shown = home ? quarterPictures(home) : [], name = home?.name ?? made ?? shortName(u.name);
    const picture = shown.length ? h("span", { class: "sv-group" }, ...shown.map((url) => pic(url))) : pic(home ? buildUrl(home) : unlockPicture(rules, u));
    return this.tile(id, `sv-k-${st.kind}${p.quarter ? " sv-quarter" : ""}`, label, p,
      picture, h("b", { class: nameCls(name, p), lang: "fr" }, name), brings ? sign(brings, !!group || !!grown || !!quarterBuild(rules, u)) : null, gives ? givesSign(gives) : null, place, run);
  }

  /** Makes the tree again, where it was looked at. */
  draw(): void {
    const rules = this.d.rules(), s = this.d.state();
    if (!rules || !s) return;
    const far = this.mode === "all", tree = this.tree = treeCards(rules, this.port.w ? this.room : { w: 0, h: 0 }, this.scale, far);
    this.sized = this.portKey;
    clearTimeout(this.hoverWait);
    this.hover = "";
    this.drawTools(rules, s);
    const bands = tree.bands.map((b) => {
      const name = rules.ages.find((a) => a.id === b.age)?.name.replace(/^Âge \d+ : /, "") ?? "";
      const open = () => this.dragged ? void (this.dragged = false) : this.fitAge(b.age);
      const title = far
        ? h("button", { type: "button", class: "sv-bandname", dataset: { band: String(b.age) }, onclick: (e: Event) => (e?.stopPropagation(), open()) },
          `Âge ${b.age} · ${name.replace(/^./, (c) => c.toUpperCase())}`)
        : null;
      return h("div", {
        class: `sv-band ${b.age === s.age ? "sv-now" : b.age < s.age ? "sv-done" : "sv-later"}${far ? " sv-far" : ""}`,
        dataset: { card: String(b.age) }, style: { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` },
        // from far, the empty of a card opens its age; else it lets go of the one chosen
        onclick: () => far ? open() : this.dragged ? void (this.dragged = false) : this.light(""),
      }, title, ...b.panels.map((p) =>
        h("div", { class: `sv-panel${p.empty ? " sv-empty" : ""}`, dataset: { panel: p.id }, style: { left: `${p.x - b.x}px`, top: `${p.y - b.y}px`, width: `${p.w}px`, height: `${p.h}px` } },
          h("div", { class: "sv-ph" }, pic(panelPicture(p.id)), h("b", {}, PANEL_NAME[p.id])))
      ));
    });
    const layer = (cls: string, head: string, tones: string[]) => {
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("class", cls);
      svg.setAttribute("width", String(tree.w));
      svg.setAttribute("height", String(tree.h));
      // the arrow heads, one of each tone
      const defs = document.createElementNS(NS, "defs");
      for (const tone of tones) {
        const marker = document.createElementNS(NS, "marker");
        for (const [k, v] of Object.entries({ id: `${head}${tone}`, viewBox: "0 0 8 8", refX: "8", refY: "4", markerWidth: "8", markerHeight: "8", markerUnits: "userSpaceOnUse", orient: "auto" })) marker.setAttribute(k, v);
        marker.append(path("M0,0 L8,4 L0,8 z", { class: `sv-tip${tone}` }));
        defs.append(marker);
      }
      svg.append(defs);
      return svg;
    };
    const under = this.under = layer("sv-links sv-under", "sv-under", ["in", "out"]), svg = layer("sv-links", "sv-head", ["", "in", "out", "dim"]);
    this.paths = tree.links.map((l) => {
      const el = path(l.d, { class: "sv-link", "data-from": l.from, "data-to": l.to });
      svg.append(el);
      return { from: l.from, to: l.to, el };
    });
    this.nodes.clear();
    const nodes = Object.entries(tree.nodes).map(([id, p]) => {
      const piece = pieceOf(rules, id), el = piece ? this.piece(s, rules, piece, p) : this.node(s, rules, id, p);
      this.nodes.set(id, el);
      return el;
    });
    this.world.style.width = `${tree.w}px`;
    this.world.style.height = `${tree.h}px`;
    this.world.replaceChildren(...bands, under as unknown as HTMLElement, svg as unknown as HTMLElement, ...nodes);
    this.light(this.selected);
    if (this.seen) this.show(this.view);
  }

  private drawTools(rules: Rules, s: GameState): void {
    this.tabs.replaceChildren(...this.tree!.bands.map(({ age }) => {
      const now = age === s.age, label = String(age);
      return h("button", {
        type: "button", class: `${now ? "sv-now" : age < s.age ? "sv-past" : ""}${this.mode === "age" && age === this.age ? " sv-on" : ""}`,
        title: rules.ages.find((x) => x.id === age)?.name ?? `Âge ${age}`, dataset: { age: String(age) }, onclick: () => this.fitAge(age),
      }, now ? h("span", {}, "Âge ", label) : label);
    }));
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
    // too small to read the names: the pictures alone
    this.world.className = `sv-world${smooth ? " sv-smooth" : ""}${this.view.z < 0.62 ? " sv-small" : ""}`;
    this.world.style.transform = `translate(${this.view.x}px, ${this.view.y}px) scale(${this.view.z})`;
  }

  /** The viewport changed its size: the cards are made again and framed. */
  resized(): void {
    if (!this.port.w || this.seen === this.portKey) return;
    if (this.mode === "all") this.showAll();
    else this.fitAge(this.age, false);
  }

  /** Frames the card of an age. */
  fitAge(age: number, smooth = true): void {
    const redraw = this.mode !== "age" || !this.tree || this.sized !== this.portKey;
    this.mode = "age";
    this.age = age;
    if (redraw) this.draw();
    const rules = this.d.rules(), tree = this.tree, band = tree?.bands.find((b) => b.age === age);
    if (!rules || !tree || !band || !this.port.w) return;
    // a phone shows the card from its top; a view too narrow for it, round the one chosen
    const chosen = tree.nodes[this.selected];
    // a card too high for the view is shown from its top, in its middle across
    const middle = Math.max(MARGIN, this.port.w / 2 - tree.card.w * tree.z / 2);
    const view = tree.narrow || tree.tall ? { x: tree.narrow ? MARGIN : middle, y: MARGIN - band.y * tree.z, z: tree.z } : frameAge(band, tree, this.port, this.scale, chosen && nodeAge(rules, this.selected, researchAge(rules)) === age ? chosen : undefined);
    this.show(view, smooth && !redraw);
    const s = this.d.state();
    if (s) this.drawTools(rules, s);
  }

  /** All the ages, one under another, opened on the current one. */
  showAll(): void {
    this.mode = "all";
    this.draw();
    const rules = this.d.rules(), s = this.d.state(), tree = this.tree;
    if (!rules || !s || !tree || !this.port.w) return;
    const z = tree.z;
    const band = tree.bands.find((b) => b.age === s.age) ?? tree.bands[0];
    this.age = band.age;
    // the card in the middle; one wider than the view shows its left
    const x = tree.card.w * z <= this.room.w ? this.port.w / 2 - tree.card.w * z / 2 : MARGIN;
    this.show({ x, y: MARGIN - band.y * z, z });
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
  highlight(k: Mark): void {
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

  /** Brings a node in sight, moving only the way it has to. */
  reveal(id: string): void {
    const n = this.tree?.nodes[id], port = this.port, rules = this.d.rules();
    if (!n || !rules || !port.w) return;
    const { z } = this.view, x = this.view.x + n.x * z, y = this.view.y + n.y * z;
    const across = x >= 4 && x + n.w * z <= port.w - 4, down = y >= 4 && y + n.h * z <= port.h - 4;
    if (across && down) return;
    if (this.mode === "age") this.age = nodeAge(rules, id, researchAge(rules)) ?? this.age;
    this.show({ x: across ? this.view.x : port.w / 2 - (n.x + n.w / 2) * z, y: down ? this.view.y : port.h / 2 - (n.y + n.h / 2) * z, z }, true);
    const s = this.d.state();
    if (s) this.drawTools(rules, s);
  }

  /**
   * Rings the one chosen ("": none). It, or the one under the pointer, lights its whole chain back in one colour and what it
   * opens in another (a composed building: its pieces in the quarters' violet), the rest dimmed; lines between panels of its age go behind the tiles.
   */
  light(id: string): void {
    this.selected = id;
    const rules = this.d.rules(), tree = this.tree;
    if (!rules || !tree) return;
    const at = this.hover || id, u = at ? unlockOf(rules, at) : undefined;
    const way = u ? ancestorsOf(rules, u) : new Set<string>();
    const next = new Set(tree.edges.filter(([from]) => from === at).map(([, to]) => to));
    const group = u ? groupOf(rules, at) : undefined;
    const kin = new Set([...(group?.id === at ? group.members.map((m) => m.id) : []), ...quarterPieces(rules).filter((p) => p.quarter.id === at).map((p) => p.id), ...rules.unlocks.filter((x) => homeOf(rules, x.id)?.quarter.id === at).map((x) => x.id)]);
    const lit = (from: string, to: string) => from === at ? next.has(to) ? "out" : "" : (to === at || way.has(to)) && way.has(from) ? "in" : "";
    for (const [i, el] of this.nodes) {
      const chain = i === at || way.has(i) || next.has(i) || kin.has(i);
      const marks = i === id ? ["sv-sel"] : u && chain && i !== at ? ["sv-chain", way.has(i) ? "sv-in" : next.has(i) ? "sv-out" : "sv-kin"] : [];
      if (u && !chain && i !== id) marks.push("sv-dim");
      const found = this.only ? unlockOf(rules, i) : undefined;
      // a piece with no research is a building of a quarter
      const has = found ? this.only === "quarter" ? !!groupOf(rules, i) || !!homeOf(rules, i) || !!quarterBuild(rules, found) : kindOf(rules, found) === this.only : !!pieceOf(rules, i) && (this.only === "quarter" || kindOfPiece(pieceOf(rules, i)!.build, pieceOf(rules, i)!.kind) === this.only);
      if (this.only && !has) marks.push("sv-off");
      el.className = [...el.className.split(" ").filter((c) => c && !["sv-sel", "sv-chain", "sv-in", "sv-out", "sv-kin", "sv-off", "sv-dim"].includes(c)), ...marks].join(" ");
    }
    for (const p of this.paths) {
      const tone = !u ? "" : lit(p.from, p.to) || "dim";
      p.el.setAttribute("data-way", tone);
      p.el.setAttribute("marker-end", `url(#sv-head${tone})`);
    }
    // the needs of the chain no arrow shows
    const under = this.under;
    if (!under) return;
    const drawn = new Set(this.paths.map((p) => `${p.from}>${p.to}`));
    const curves = u ? tree.edges.filter(([from, to]) => lit(from, to) && !drawn.has(`${from}>${to}`)) : [];
    under.replaceChildren(under.children[0], ...curves.map(([from, to]) => {
      const tone = lit(from, to);
      return path(curve(tree.nodes[from], tree.nodes[to]), { class: "sv-link", "data-way": tone, "data-from": from, "data-to": to, "marker-end": `url(#sv-under${tone})` });
    }));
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
      // all the ages (and a card higher than the view): the plain wheel goes through them, Ctrl (or a pinch of the trackpad) zooms
      if ((this.mode === "all" || this.tree?.narrow || this.tree?.tall) && !e.ctrlKey) return this.move(this.view.x - e.deltaX * unit, this.view.y - e.deltaY * unit);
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
