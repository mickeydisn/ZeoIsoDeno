/// <reference lib="dom" />
/**
 * « Modèles de voie », the panel of the ready-made bits of track, shared by the three games: the list, one kit in hand
 * (turned, raised, laid), and the copy of a piece of the map. The kits of the player are kept in localStorage.
 */
import { h, readLocal, writeLocal } from "../../../../../libs/web/dom.ts";
import type { Drive } from "./drive.ts";
import { kitGlyph } from "./kitGlyph.ts";
import type { Sight } from "./kitGhosts.ts";
import {
  after, anchorOf, type Box, type End, endsOf, grab, type Grab, type Kit, kitOf, kitsFrom, kitsTo, makesOf, PRESETS, type Put, putKit, sizeOf, snap,
} from "./kits.ts";
import { cash } from "./money.ts";
import { type Make, MAKE_NAMES, type Plant, type Track } from "./types.ts";

export interface BenchHost {
  p: Plant;
  drive: Drive;
  /** Pieces are paid for here. */
  price: boolean;
  /** Why a piece may not be laid yet ("" if it may), e.g. « commande 3 ». */
  lock(make: Make): string;
  /** The tile under a point of the window; in the middle of the picture; where a tile is in the window. */
  pick(x: number, y: number): number;
  middle(): number;
  screenOf(cell: number, h: number): [number, number];
  show(sight: Sight | undefined): void;
  say(text: string, ms?: number): void;
  /** The bench opened, closed, or its panel changed height. */
  fit(): void;
  /** Opened or shut: the game puts its own hand back / comes back. */
  turned(on: boolean): void;
  /** Something was laid. */
  laid(): void;
}

const KEY = "demo-dungeon:modeles";
const MOST_KITS = 40;
/** Anchor buttons shown. */
const ENDS = 6;
/** How near a finger must be to an end to choose it, px. */
const NEAR = 44;

const button = (label: (Node | string)[] | string, press: () => void, cls = ""): HTMLButtonElement =>
  h("button", { type: "button", class: cls, onclick: press }, ...(typeof label === "string" ? [label] : label));
const coin = (gold: number): HTMLElement => h("small", { class: "fcoin" }, String(gold));
const plural = (n: number, word: string): string => `${n} ${word}${n > 1 ? "s" : ""}`;
/** A name input that keeps its keys and fingers to itself. */
const nameInput = (enter: () => void, escape: () => void): HTMLInputElement => {
  const el = h("input", { type: "text", class: "kname", maxLength: 24, autocomplete: "off", attrs: { "aria-label": "Nom du modèle", enterkeyhint: "done" } });
  el.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") el.blur(), enter();
    else if (e.key === "Escape") el.blur(), escape();
  });
  for (const type of ["keyup", "pointerdown", "pointerup", "touchstart", "click"]) el.addEventListener(type, (e) => e.stopPropagation());
  return el;
};

/** The full-width button of the three menus. */
export function kitsButton(open: () => void): HTMLButtonElement {
  return button("Modèles de voie ›", open, "kopen");
}

export class Bench {
  readonly el = h("aside", { class: "fpanel kpanel", hidden: true });
  private state: "shut" | "list" | "put" | "copy" = "shut";
  private own: Kit[] = [];
  /** The open line one was building when the bench was opened. */
  private from: Track | undefined;
  private scrolled = 0;
  // the kit in hand
  private kit: Kit | undefined;
  private turn = 0;
  private nudge = 0;
  private cell = -1;
  /** The player has touched the map, turned or raised it: the next touch on the anchor lays it. */
  private led = false;
  private put: Put | undefined;
  private drawPut: (() => void) | undefined;
  private judged = "";
  private judgedAt = 0;
  // the copy
  private corner = -1;
  private box: Box | undefined;
  private grabbed: Grab | undefined;
  private ends: End[] = [];
  private at: { line: number; end: 0 | 1 } | undefined;
  private drawCopy: (() => void) | undefined;
  private later: ReturnType<typeof setTimeout> | undefined;
  private forget: ReturnType<typeof setTimeout> | undefined;

  constructor(private host: BenchHost) {}

  get on(): boolean { return this.state !== "shut"; }

  /** The list; remembers the open line one was building, if any. */
  open(): void {
    const was = this.on;
    if (!was) this.from = this.host.drive.open ? this.host.drive.track : undefined, this.scrolled = 0;
    const kept = readLocal(KEY).list;
    this.own = kitsFrom(kept).map((k) => ({ ...k, own: true }));
    this.el.hidden = false;
    this.list();
    if (!was) this.host.turned(true), this.host.fit();
  }

  /** `back`: the cursor goes back on the line one was building. */
  close(back?: boolean): void {
    if (!this.on) return;
    this.drop();
    this.state = "shut", this.el.hidden = true, this.el.replaceChildren();
    this.host.show(undefined);
    const { drive, p } = this.host, t = this.from && p.tracks.find((o) => o.id === this.from!.id);
    if (back && t && !t.to && drive.track !== t) drive.enter(t);
    this.from = undefined;
    this.host.turned(false), this.host.fit();
  }

  /** What was in hand or being copied, and the timers. */
  private drop(): void {
    clearTimeout(this.later), clearTimeout(this.forget);
    this.kit = this.put = this.box = this.grabbed = this.at = this.drawPut = this.drawCopy = undefined;
    this.corner = this.cell = -1, this.turn = this.nudge = 0, this.led = false, this.ends = [], this.judged = "";
  }

  private sheet(state: Bench["state"], title: Node, shut: () => void, body: (Node | null)[], foot?: Node[]): void {
    this.state = state;
    const x = button("✕", shut, "fshut");
    x.setAttribute("aria-label", "Fermer");
    this.el.dataset.on = state;
    this.el.replaceChildren(h("div", { class: "fhead" }, title, x), h("div", { class: "fbody" }, ...body), ...(foot ? [h("div", { class: "ffoot" }, ...foot)] : []));
  }

  // ---- the list

  private lockOf(kit: Kit): string {
    for (const make of makesOf(kit)) {
      const why = this.host.lock(make);
      if (why) return `🔒 ${MAKE_NAMES[make]} : ${why}`;
    }
    return "";
  }

  private row(kit: Kit): HTMLButtonElement {
    const size = sizeOf(kit), locked = this.lockOf(kit);
    return button([
      h("span", { class: "kpic" }, kitGlyph(kit, { w: 64, h: 48 })),
      h("span", { class: "kwords" }, h("b", {}, kit.name), h("small", {}, `${plural(size.pieces, "pièce")} · ${size.wide} × ${size.deep}`),
        locked ? h("em", {}, locked) : this.host.price ? coin(size.gold) : null),
    ], () => locked ? this.host.say(locked) : this.take(kit), `krow${locked ? " off" : ""}`);
  }

  private list(): void {
    this.drop();
    this.host.show(undefined);
    const rows = (kits: readonly Kit[]) => h("div", { class: "krows" }, ...kits.map((k) => this.row(k)));
    this.sheet("list", h("h3", {}, "Modèles de voie"), () => this.close(true), [
      button("Copier sur la carte", () => this.copy(), "fcopy kwide"),
      h("h4", {}, "Mes modèles"),
      this.own.length ? rows(this.own) : h("p", {}, "Copie une voie de la carte pour en faire un."),
      h("h4", {}, "De base"),
      rows(PRESETS),
    ]);
    const body = this.el.querySelector(".fbody");
    if (body) body.scrollTop = this.scrolled;
    this.host.fit();
  }

  private keep(): void {
    writeLocal(KEY, { list: kitsTo(this.own) });
  }

  // ---- a kit in hand

  private take(kit: Kit): void {
    this.scrolled = this.el.querySelector(".fbody")?.scrollTop ?? 0;
    this.drop();
    this.kit = kit;
    const { p } = this.host, t = this.from && p.tracks.find((o) => o.id === this.from!.id);
    const on = t && !t.to ? after(p, kit, t) : undefined;
    if (on) this.cell = on.cell, this.turn = on.turn;
    else this.cell = this.host.middle();

    const title = h("h3", {}, kit.name);
    const picture = h("div", { class: "kbig" });
    const left = button("⟲", () => this.spin(1), "kturn"), right = button("⟳", () => this.spin(-1), "kturn");
    left.setAttribute("aria-label", "Tourner à gauche"), right.setAttribute("aria-label", "Tourner à droite");
    const height = h("b", {});
    const down = button("−", () => this.raise(-1)), up = button("+", () => this.raise(1));
    down.setAttribute("aria-label", "Plus bas"), up.setAttribute("aria-label", "Plus haut");
    const state = h("p", { class: "fstate" });
    const poser = button("", () => this.lay(), "fbig go");
    let drawn = -1;
    this.drawPut = () => {
      const { put } = this;
      if (drawn !== this.turn) drawn = this.turn, picture.replaceChildren(kitGlyph(this.kit!, { w: 180, h: 90 }, this.turn));
      height.textContent = this.nudge ? `Hauteur ${this.nudge > 0 ? "+" : "−"}${Math.abs(this.nudge)}` : "Hauteur auto";
      const why = put?.why ?? "";
      state.textContent = !put ? "Touche la carte pour le placer" : why || (put.joins.entry || put.joins.exit ? "Se raccorde à ta voie" : "Ça passe");
      state.className = `fstate${!put ? "" : why ? " error" : " ok"}`;
      poser.replaceChildren(h("span", {}, "Poser"), ...(this.host.price ? [coin(put?.gold ?? sizeOf(this.kit!).gold)] : []));
      poser.classList.toggle("off", !put || !!why);
    };
    this.sheet("put", title, () => this.list(), [
      picture,
      h("div", { class: "fpair kturns" }, left, right),
      h("div", { class: "kheight" }, down, height, up),
      kit.own ? this.ownRow(title) : null,
    ], [state, h("div", { class: "fpair" }, button("Retour", () => this.list()), poser)]);
    this.judge();
    this.host.fit();
  }

  /** « Renommer » and « Supprimer », for a kit of the player. */
  private ownRow(title: HTMLElement): HTMLElement {
    let naming = false;
    const done = () => {
      if (!naming) return;
      naming = false;
      const name = input.value.trim(), kit = this.kit!;
      if (name && name !== kit.name) {
        const next = { ...kit, name };
        this.own = this.own.map((k) => k.id === kit.id ? next : k), this.kit = next;
        this.keep();
      }
      title.textContent = this.kit!.name, rename.textContent = "Renommer";
    };
    const input = nameInput(done, () => (naming = false, title.textContent = this.kit!.name, rename.textContent = "Renommer"));
    const rename = button("Renommer", () => {
      if (naming) return done();
      naming = true, input.value = this.kit!.name, rename.textContent = "OK";
      title.replaceChildren(input), input.focus(), input.select();
    });
    let sure = false;
    const erase = button("Supprimer", () => {
      if (!sure) {
        sure = true, erase.textContent = "Supprimer ?";
        this.forget = setTimeout(() => (sure = false, erase.textContent = "Supprimer"), 4000);
        return;
      }
      this.own = this.own.filter((k) => k.id !== this.kit!.id);
      this.keep(), this.list();
    }, "bad");
    return h("div", { class: "fpair kown" }, rename, erase);
  }

  /** (on the screen the four ways go round against the clock) */
  private spin(by: number): void {
    this.turn = (this.turn + by + 4) % 4, this.led = true;
    this.judge();
  }

  private raise(by: number): void {
    this.nudge = Math.max(-9, Math.min(9, this.nudge + by)), this.led = true;
    this.judge();
  }

  private stamp(): string {
    const { p } = this.host;
    return `${cash(p)}|${p.tracks.length}|${p.tracks.reduce((n, t) => n + t.path.length, 0)}`;
  }

  private judgePut(): Put | undefined {
    return this.kit && this.cell >= 0 ? putKit(this.host.p, this.kit, this.cell, this.turn, this.nudge) : undefined;
  }

  /** The ghost judged and shown. */
  private judge(put = this.judgePut()): void {
    this.put = put;
    this.judged = this.stamp(), this.judgedAt = performance.now();
    this.host.show(put && { kind: "put", put, at: this.kit!.at });
    this.drawPut?.();
  }

  private lay(): void {
    if (this.state !== "put") return;
    // (the gold or the ground may have moved since)
    this.judge();
    const { put } = this;
    if (!put) return this.host.say("Touche la carte pour le placer");
    if (put.why) return this.host.say(put.why);
    const why = this.host.drive.stamp(put);
    if (why) return this.host.say(why);
    this.close();
    this.host.laid();
    this.host.say(this.host.drive.track ? "Posé ! « Construire » continue la voie" : "Posé et relié !", 3500);
  }

  // ---- the copy

  private copy(): void {
    this.scrolled = 0;
    this.drop();
    this.host.show(undefined);
    const picture = h("div", { class: "kbig" }), count = h("p", { class: "fstate" }), anchors = h("div", { class: "kends" });
    const none = h("p", { class: "fstate error", hidden: true }, "Aucune voie entière dans ce rectangle");
    const input = nameInput(() => save(), () => {});
    const how = h("p", {}, "Glisse un doigt sur la carte pour entourer des voies. Deux doigts déplacent la carte.");
    const found = h("div", { class: "kfound", hidden: true }, picture, count, h("h4", {}, "Point d’ancrage"), anchors,
      h("p", { class: "fhint" }, "C’est lui que tu poses sous ton doigt"), input);
    const save = () => this.save(input.value);
    const saver = button("Enregistrer", save, "fbig go");
    let typed = false;
    input.addEventListener("input", () => typed = true);
    this.drawCopy = () => {
      const got = this.grabbed, lines = got?.lines.length ?? 0;
      none.hidden = !got || !!lines, how.hidden = !!lines, found.hidden = !lines, saver.disabled = !lines;
      if (!lines) return this.host.fit();
      const kit = kitOf(this.host.p, got!, this.at!, "", "");
      picture.replaceChildren(kitGlyph(kit, { w: 180, h: 90 }));
      count.textContent = `${plural(sizeOf(kit).pieces, "pièce")}, ${plural(lines, "voie")}`;
      const chosen = (e: End) => e.line === this.at!.line && e.end === this.at!.end;
      const shown = this.ends.slice(0, ENDS);
      if (!shown.some(chosen)) shown.splice(-1, 1, ...this.ends.filter(chosen));
      anchors.replaceChildren(...shown.map((e) => {
        const b = button([h("i", { class: `kdot${e.end ? " out" : ""}` }), `${e.end ? "Sortie" : "Entrée"} ${e.line + 1}`], () => this.anchor(e), chosen(e) ? "on" : "");
        b.setAttribute("aria-pressed", String(chosen(e)));
        return b;
      }));
      if (!typed) input.value = this.freeName();
      this.host.fit();
    };
    this.sheet("copy", h("h3", {}, "Copier"), () => this.list(), [
      how, none, found,
    ], [h("div", { class: "fpair" }, button("Retour", () => this.list()), saver)]);
    this.drawCopy();
  }

  private freeName(): string {
    let n = 1;
    while (this.own.some((k) => k.name === `Modèle ${n}`)) n++;
    return `Modèle ${n}`;
  }

  private boxOf(a: number, b: number): Box {
    const { w } = this.host.p.grid;
    return { x0: a % w, y0: Math.floor(a / w), x1: b % w, y1: Math.floor(b / w) };
  }

  private showGrab(): void {
    this.host.show(this.box && { kind: "grab", box: this.box, grab: this.grabbed, ends: this.ends, at: this.at });
  }

  /** What is in the rectangle; without one, only the first corner. */
  private grabIn(box: Box): void {
    const { p } = this.host;
    this.box = box;
    this.grabbed = grab(p, box);
    this.ends = this.grabbed.lines.length ? endsOf(p, this.grabbed) : [];
    this.at = this.grabbed.lines.length ? anchorOf(this.grabbed) : undefined;
    this.showGrab();
  }

  private anchor(e: End): void {
    this.at = { line: e.line, end: e.end };
    this.showGrab();
    this.drawCopy?.();
  }

  private save(name: string): void {
    if (this.state !== "copy" || !this.grabbed?.lines.length || !this.at) return;
    if (this.own.length >= MOST_KITS) return this.host.say(`${MOST_KITS} modèles au plus : supprime-en un`, 3500);
    const kit = kitOf(this.host.p, this.grabbed, this.at, name.trim().slice(0, 24) || this.freeName(), `k${Date.now().toString(36)}`);
    this.own = [kit, ...this.own];
    this.keep(), this.list();
    this.host.say("Enregistré : touche-le pour le poser", 3500);
  }

  // ---- the fingers and the keys

  tap(x: number, y: number): void {
    if (this.state === "put") {
      const cell = this.host.pick(x, y);
      if (cell < 0) return;
      // (the anchor touched again; never the first touch, which may fall there by chance)
      if (this.led && cell === this.put?.cell) return this.lay();
      this.led = true;
      const near = snap(this.host.p, this.kit!, cell);
      if (near) this.turn = near.turn;
      this.cell = near?.cell ?? cell;
      return this.judge();
    }
    if (this.state !== "copy") return;
    clearTimeout(this.later);
    if (this.grabbed?.lines.length) {
      let best: End | undefined, far = NEAR;
      for (const e of this.ends) {
        const [ex, ey] = this.host.screenOf(e.cell, e.h), d = Math.hypot(ex - x, ey - y);
        if (d <= far) best = e, far = d;
      }
      if (best) return this.anchor(best);
    }
    const cell = this.host.pick(x, y);
    if (cell < 0) return;
    if (this.corner >= 0) this.grabIn(this.boxOf(this.corner, cell)), this.corner = -1;
    else {
      this.corner = cell, this.box = this.boxOf(cell, cell), this.grabbed = this.at = undefined, this.ends = [];
      this.showGrab();
    }
    this.drawCopy?.();
  }

  /** True only while copying: the finger draws the rectangle. */
  drag(from: [number, number], to: [number, number]): boolean {
    if (this.state !== "copy") return false;
    const a = this.host.pick(...from), b = this.host.pick(...to);
    if (a < 0 || b < 0) return true;
    const box = this.boxOf(a, b), old = this.box;
    this.corner = -1;
    if (old && box.x0 === old.x0 && box.y0 === old.y0 && box.x1 === old.x1 && box.y1 === old.y1) return true;
    this.grabIn(box);
    // (the panel is written once the finger rests, so that nothing grows under it)
    clearTimeout(this.later);
    this.later = setTimeout(() => this.drawCopy?.(), 250);
    return true;
  }

  /** True: used. */
  key(e: KeyboardEvent): boolean {
    if (!this.on || e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return false;
    if (e.key === "Escape") return this.state === "list" ? this.close(true) : this.list(), true;
    if (this.state !== "put") return false;
    if (e.key === "r" || e.key === "R") return this.spin(e.shiftKey ? 1 : -1), true;
    // (on a button, Enter presses that button)
    if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) return this.lay(), true;
    return false;
  }

  /** The gold or the ground changed: the ghost is judged again. */
  step(): void {
    if (this.state !== "put" || this.cell < 0) return;
    if (this.judged === this.stamp() && performance.now() - this.judgedAt < 1000) return;
    const was = this.put, put = this.judgePut();
    const says = (q: Put | undefined) => q && [q.why, q.base, q.gold, q.joins.entry, q.joins.exit, q.bad].join();
    this.judged = this.stamp(), this.judgedAt = performance.now();
    if (says(was) !== says(put)) this.judge(put);
  }
}
