/// <reference lib="dom" />
/** The menus of the demonstrator: the four families, the place in hand, the sheet of a quarter. They show and ask; demo.ts decides. */
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import type { BuildDef, Placed } from "@iso-engine/game/types.ts";
import { h } from "../../../../libs/web/dom.ts";
import { gainLines, kindGains } from "../../../../libs/web/gameUi/build/gains.ts";
import { kindPicture } from "../../../../libs/web/gameUi/growPictures.ts";
import { iconUrl } from "../../../../libs/web/itemIcons.ts";
import { ageOfKind, type Demo, FAMILIES, type Family, levelsOfFamily, type Say } from "./demo.ts";
import { effectsOf } from "./effects.ts";
import { type Ground, GROUNDS } from "./ground.ts";
import type { Free } from "./scene.ts";

export interface UiActions {
  ground(g: Ground): void;
  frame(): void;
  restart(): void;
  /** The flag of the open quarter is taken in hand, or put back. */
  flag(on: boolean): void;
}

/** Ms a message stays, and ms a button waits for its second touch. */
const MESSAGE = 4200, SURE = 3000;
const GRID = { steam: "Vapeur", electric: "Courant" };

type Press = (e: Event) => void;
const button = (cls: string, text: string, press: Press, disabled = false) => h("button", { type: "button", class: cls, disabled, onclick: press }, text);

export class Ui {
  private top = h("header", {});
  private bottom = h("footer", {});
  private toast = h("p", { class: "toast", attrs: { role: "status" } });
  private demo: Demo | null = null;
  private groundNow: Ground = "flat";
  /** The level chosen in each family. */
  private level = new Map<Family, number>();
  /** The family whose levels are listed. */
  private levels: Family | null = null;
  private flagging = false;
  /** The cards of the open quarter, kept while it is open: a card touched must not move under the finger. */
  private sheet: { id: number; build: string; tall: boolean; cards: Map<string, HTMLElement>; list: HTMLElement } | null = null;
  private seen: IntersectionObserver | null = null;
  private sure: { what: string; until: number } | null = null;
  private wait: ReturnType<typeof setTimeout> | undefined;

  constructor(host: HTMLElement, private act: UiActions) {
    host.append(this.top, this.toast, this.bottom);
  }

  show(demo: Demo, ground: Ground): void {
    this.demo = demo, this.groundNow = ground, this.sheet = null, this.flagging = false;
    demo.say = (s) => this.say(s);
    this.draw();
  }

  /** What the menus cover of the map. */
  free(): Free {
    return { top: this.top.getBoundingClientRect().bottom, bottom: innerHeight - this.bottom.getBoundingClientRect().top };
  }

  say(s: Say): void {
    this.toast.textContent = s.text;
    this.toast.className = `toast on${s.bad ? " bad" : ""}`;
    clearTimeout(this.wait);
    this.wait = setTimeout(() => (this.toast.className = "toast"), MESSAGE);
  }

  flagged(on: boolean): void {
    this.flagging = on;
    this.draw();
  }

  /** Asks for a second touch before something goes away. */
  private twice(what: string, go: () => void): void {
    if (this.sure?.what === what && performance.now() < this.sure.until) return this.sure = null, go();
    this.sure = { what, until: performance.now() + SURE };
    setTimeout(() => this.draw(), SURE + 50);
    this.draw();
  }
  private asks = (what: string) => this.sure?.what === what && performance.now() < this.sure.until;

  draw(): void {
    const { demo } = this;
    if (!demo) return;
    this.top.replaceChildren(
      h("div", { class: "grounds", attrs: { role: "group", "aria-label": "Terrain" } }, ...GROUNDS.map((g) => button(g.id === this.groundNow ? "on" : "", g.name, () => g.id !== this.groundNow && this.act.ground(g.id)))),
      button(`plain${this.asks("restart") ? " sure" : ""}`, this.asks("restart") ? "Tout effacer ?" : "Recommencer", () => this.twice("restart", this.act.restart), !demo.quarters().length),
      button("plain", "Tout voir", this.act.frame),
    );
    const open = demo.quarter(demo.open);
    if (this.sheet && this.sheet.id !== open?.id) this.sheet = null;
    this.bottom.className = open && !this.flagging && !demo.hand ? "sheet" : "";
    if (demo.hand) this.bottom.replaceChildren(...this.placing(demo));
    else if (open && this.flagging) this.bottom.replaceChildren(...this.flagBar(demo, open));
    else if (open) this.drawSheet(demo, open);
    else this.bottom.replaceChildren(...this.families(demo));
  }

  // ---------- what can be built ----------

  private families(demo: Demo): HTMLElement[] {
    const chosen = (f: Family) => {
      const list = levelsOfFamily(demo.rules, f);
      return list.find((l) => l.level === this.level.get(f)) ?? list[0];
    };
    const cards = FAMILIES.map((f) => {
      const { def, level } = chosen(f.id);
      return h("div", { class: "family" },
        h("button", { type: "button", class: "card", title: def.name, dataset: { family: f.id }, onclick: () => (this.levels = null, demo.choose(def.id)) }, this.art(this.face(def)), h("b", {}, f.name)),
        button("level", `Niveau ${level}`, () => (this.levels = this.levels === f.id ? null : f.id, this.draw())));
    });
    const { levels } = this;
    return [
      ...levels ? [h("div", { class: "levels" }, ...levelsOfFamily(demo.rules, levels).map((l) => button(l === chosen(levels) || l.level === chosen(levels).level ? "on" : "", String(l.level), () => (this.level.set(levels, l.level), this.levels = null, this.draw()))))] : [],
      h("div", { class: "families" }, ...cards),
    ];
  }

  /** What tells a family from another: the piece its quarters begin with. */
  private face(def: BuildDef): string | null {
    const g = def.grows!, k = g.kinds.find((x) => x.id === g.first) ?? g.kinds[0];
    return kindPicture(g.config, k.target, () => this.draw());
  }

  private placing(demo: Demo): HTMLElement[] {
    const def = demo.def(demo.hand!), { place } = demo;
    const text = !place ? "Touche la carte pour choisir l’endroit." : place.ok ? "L’endroit convient." : place.why ?? "Je regarde l’endroit…";
    return [
      h("div", { class: "head" }, h("h2", {}, def.name), h("p", { class: place?.why ? "bad" : place?.ok ? "good" : "" }, text)),
      h("div", { class: "row" }, button("plain", "Annuler", () => demo.choose(null)), button("main", "Construire ici", () => demo.build(), !place?.ok)),
    ];
  }

  private flagBar(demo: Demo, p: Placed): HTMLElement[] {
    return [
      h("div", { class: "head" }, h("h2", {}, "Le drapeau"), h("p", {}, "Touche la carte : le quartier poussera plutôt de ce côté.")),
      h("div", { class: "row" }, button("plain", "Annuler", () => this.act.flag(false)), p.grow!.flag ? button("plain", "Enlever le drapeau", () => (demo.flag(p.id, null), this.act.flag(false))) : null),
    ];
  }

  // ---------- one quarter ----------

  private art(url: string | null): HTMLElement {
    return h("i", { class: url ? "art" : "art wait", style: url ? { "background-image": `url(${url})` } : {} });
  }

  private drawSheet(demo: Demo, p: Placed): void {
    const def = demo.def(p.build), { done, coming, max } = demo.size(p), full = done + coming >= max;
    if (this.sheet?.id !== p.id) this.sheet = { id: p.id, build: p.build, tall: false, cards: new Map(), list: h("div", { class: "pieces" }) }, this.fill(demo, p, def);
    const { sheet } = this;
    for (const k of demo.kinds(p)) this.mark(sheet!.cards.get(k.id)!, demo, p, k, full);
    this.bottom.classList.toggle("tall", sheet!.tall);
    this.bottom.replaceChildren(
      h("div", { class: "title" },
        h("div", {}, h("h2", {}, def.name), h("p", {}, `${done} ${done > 1 ? "morceaux" : "morceau"} sur ${max}${coming ? `, encore ${coming} à venir` : full ? " : complet" : ""}`)),
        button("plain small", sheet!.tall ? "Réduire" : "Agrandir", () => (sheet!.tall = !sheet!.tall, this.draw())),
        button("plain small close", "Fermer", () => (demo.open = null, this.draw()))),
      this.effects(demo, p),
      sheet!.list,
      h("div", { class: "row tools" },
        button("main", "+5 au hasard", () => demo.random(p.id, 5), full),
        button("plain", "Annuler", () => demo.undo(p.id), !done && !coming),
        button("plain", "Drapeau", () => this.act.flag(true)),
        button(`plain${this.asks("remove") ? " sure" : ""}`, this.asks("remove") ? "Enlever ?" : "Enlever", () => this.twice("remove", () => demo.remove(p.id)))),
    );
  }

  /** What the quarter gives by now. */
  private effects(demo: Demo, p: Placed): HTMLElement {
    const { gains, trades, power } = effectsOf(demo.state, demo.rules, p);
    const list = [
      ...gains.map((g) => h("li", {}, g.text)),
      ...power.map((w) => h("li", { class: w.gives < w.needs ? "bad" : "" }, `${GRID[w.grid]} : ${[w.gives ? `donne ${w.gives}` : "", w.needs ? `demande ${w.needs}` : ""].filter(Boolean).join(", ")}`)),
      ...trades.map((t) => h("li", { class: "trade" }, ...t.makes.map((id) => h("i", { style: { "background-image": `url(${iconUrl(id)})` } })), t.n > 1 ? `${t.name} ×${t.n}` : t.name)),
    ];
    return h("ul", { class: "effects" }, ...(list.length ? list : [h("li", {}, "Ajoute des morceaux pour voir ce qu’ils donnent.")]));
  }

  private fill(demo: Demo, p: Placed, def: BuildDef): void {
    const { cards, list } = this.sheet!;
    this.seen?.disconnect();
    // a picture is made when its card comes into sight: each one opens a sheet
    const seen = this.seen = new IntersectionObserver((all) => {
      for (const e of all) {
        if (!e.isIntersecting) continue;
        seen.unobserve(e.target);
        const el = e.target as HTMLElement, k = demo.kinds(p).find((x) => x.id === el.dataset.kind)!;
        const put = () => {
          const url = kindPicture(def.grows!.config, k.target, put);
          if (url) el.querySelector(".art")!.replaceWith(this.art(url));
        };
        put();
      }
    }, { root: list, rootMargin: "120px" });
    for (const k of demo.kinds(p)) {
      const gains = gainLines(kindGains({ s: demo.state, rules: demo.rules }, def, k, 0));
      const card = h("button", { type: "button", class: "piece", dataset: { kind: k.id }, onclick: () => demo.add(p.id, k.id) },
        this.art(null), h("span", { class: "age" }, `Âge ${ageOfKind(k)}`), h("em", { class: "count" }), h("b", {}, k.name), h("small", {}, ...gains.slice(0, 1).map((g) => g.text)));
      cards.set(k.id, card);
      list.append(card);
      seen.observe(card);
    }
  }

  private mark(card: HTMLElement, demo: Demo, p: Placed, k: GrowKind, full: boolean): void {
    const n = demo.count(p, k.id), none = demo.noRoom(p.id, k.id), count = card.querySelector(".count")!;
    count.textContent = none ? "Pas de place" : n ? `×${n}` : "";
    card.classList.toggle("none", none);
    (card as HTMLButtonElement).disabled = full;
  }
}
