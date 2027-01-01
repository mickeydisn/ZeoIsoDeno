/// <reference lib="dom" />
/**
 * « Les Foyers », the panel at the left, the very one of « La Fonderie » (styles/foundry.css): the orders with their stars and
 * the buildings to pass; on the track, the pieces; a ride asked for, its measures. Built anew when something changed.
 */
import { h } from "../../../../../libs/web/dom.ts";
import type { Acts } from "../foundry/acts.ts";
import { arrows, climbing } from "../foundry/arrows.ts";
import type { Pick } from "../foundry/drive.ts";
import { makeGlyph } from "../foundry/glyphs.ts";
import { saysOf, TRICKY } from "../foundry/picks.ts";
import { gauge, report } from "../foundry/report.ts";
import { rated } from "../foundry/ride.ts";
import { type Make, MAKE_NAMES } from "../foundry/types.ts";
import { glyph } from "../ending.ts";
import { type Good, GOOD_NAMES, makers, ROLE_NAMES } from "../linked/core.ts";
import { type Check, earned, GOALS, lockedBy, openGoal } from "./goals.ts";
import type { Hand } from "./hand.ts";
import { dropsAt, judge, trainOf, type Wants } from "./loop.ts";
import { KINDS } from "./town.ts";

export interface Game {
  hand: Hand;
  wants: Wants;
  stars(): readonly number[];
  /** The camera goes to a building. */
  see(stop: number): void;
}

const COLORS = ["#e2483d", "#43a6e0", "#e0a63a", "#3f9a56", "#8a62b0", "#d97f9c"];
const starred = (n: number, of = 3) => "★".repeat(n) + "☆".repeat(of - n);
const button = (label: (Node | string)[] | string, press: () => void, cls = ""): HTMLButtonElement =>
  h("button", { type: "button", class: cls, onclick: press }, ...(typeof label === "string" ? [label] : label));
const sign = (name: string, word: string, press: () => void, cls = "") => {
  const b = button([glyph(name), h("small", {}, word)], press, cls);
  b.setAttribute("aria-label", word);
  return b;
};
const chip = (name: string, now: string, ok?: boolean) => h("span", { class: `fneed${ok === undefined ? "" : ok ? " ok" : " no"}` }, h("span", {}, name), h("b", {}, now));
const goods = (list: [Good, number][]) => list.map(([g, n]) => `${n} ${GOOD_NAMES[g] ?? g}`).join(", ");
/** Which other game makes a good. */
const from = (good: Good) => [...new Set(makers(good).map((m) => ROLE_NAMES[m.role]))].filter((n) => n !== ROLE_NAMES.foyers).join(" ou ");

export class Panel {
  readonly el = h("aside", { class: "fpanel" });
  /** The order looked at; -1: the open one. */
  private chosen = -1;
  /** The measures of the ride are asked for. */
  looking = false;
  private kind = "";

  constructor(private game: Game, private again: () => void) {}

  private goal(): number {
    const open = openGoal(this.game.stars());
    return this.chosen >= 0 ? this.chosen : open < 0 ? GOALS.length - 1 : open;
  }
  private check(): Check {
    return { stops: this.game.hand.t.stops, v: judge(this.game.hand.t) };
  }
  /** The three stars of an order, against the track as it stands. */
  private needs(i: number, c: Check): HTMLElement[] {
    const won = this.game.stars()[i];
    return GOALS[i].needs.map((n, k) => {
      const ok = c.v.ride ? n.ok(c) : undefined;
      return chip(`${"★".repeat(k + 1)} ${n.says}`, won > k && !ok ? "✓" : n.now(c), ok === undefined ? (won > k ? true : undefined) : ok);
    });
  }

  private order(): { head: HTMLElement[]; nodes: HTMLElement[]; foot: HTMLElement[] } {
    const { game } = this, { hand, wants } = game, stars = game.stars(), i = this.goal(), open = openGoal(stars), c = this.check(), train = trainOf(hand.t);
    const picks = GOALS.map((g, k) => {
      const shut = open >= 0 && k > open;
      const b = button([h("b", {}, String(k + 1)), h("i", {}, shut ? "🔒" : starred(stars[k]))], () => shut ? undefined : (this.chosen = k, this.again()), `fpick${k === i ? " on" : ""}${shut ? " shut" : ""}`);
      b.setAttribute("aria-label", `Commande ${k + 1} : ${g.title}`);
      return b;
    });
    const rows = hand.t.stops.map((s, k) => {
      const served = !!c.v.served[k], here = wants.takes.filter(([g]) => dropsAt(g) === s.kind);
      const says = s.kind === "champ" ? wants.gives.length ? `Charge : ${goods(wants.gives)}` : "Les bras des champs"
        : here.length ? `Livre : ${here.map(([g, n]) => `${n} ${GOOD_NAMES[g]}${from(g) ? ` (de ${from(g)})` : ""}`).join(", ")}` : s.kind === "etude" ? `Science +${wants.science}` : "Des habitants à bord";
      const path = h("span", { class: `fpath${served ? "" : " none"}` }, h("b", { class: "fnum", style: { background: COLORS[k % 6] } }, String(k + 1)),
        h("span", { class: "fway" }, h("span", { class: "fbox gate" }, "🚉"), h("span", { class: "fbox", title: KINDS[s.kind].name }, KINDS[s.kind].sign)));
      path.style.setProperty("--line", COLORS[k % 6]);
      return button([path, h("span", { class: "fnote" }, h("small", {}, `${KINDS[s.kind].name} · ${says}`), h("i", {}, served ? "✓" : "›"))],
        () => (game.see(k), hand.open()), `fline ${served ? "ok" : "todo"}`);
    });
    const next = GOALS.find((g, k) => k > 0 && g.unlocks.length && open >= 0 && k > open);
    const head = [h("div", { class: "fpicks" }, ...picks), h("div", { class: "fprize" }, h("b", {}, GOALS[i].title), h("span", {}, starred(stars[i])))];
    const foot = train?.to
      ? [h("div", { class: "fbar2" }, sign("star", "Le tour", () => (this.looking = true, this.again()), "ok"), sign("hammer", "Modifier", () => hand.open()))]
      : [button(train ? "Reprendre la voie ›" : "Créer la voie ›", () => hand.open(), "go")];
    return {
      head, foot,
      nodes: [h("div", { class: "fstars" }, ...this.needs(i, c)), h("p", {}, GOALS[i].teaches),
        ...(c.v.word === "arret" || c.v.word === "fort" ? [h("p", { class: "fwhy" }, c.v.says)] : []),
        h("h4", { class: "fgoal" }, "Les lignes"), ...rows,
        ...(next ? [h("p", { class: "fnext" }, `🔒 ${next.unlocks.map((m) => MAKE_NAMES[m]).join(", ")} : sers la commande ${GOALS.indexOf(next)}`)] : []),
        h("p", { class: "fdecks" }, `Le quartier prend ${goods(wants.takes) || "rien"}${wants.gives.length ? ` et rend ${goods(wants.gives)}` : ""}. Science +${wants.science}.`)],
    };
  }

  private track(): { head: HTMLElement[]; nodes: HTMLElement[] } {
    const { hand } = this.game, { drive, t } = hand, k = drive.track!, stars = this.game.stars(), i = this.goal();
    const ride = rated(t.plant, k), c = this.check(), served = t.stops.filter((_, n) => c.v.served[n]).length;
    const head = [
      h("div", { class: "fbar2" }, sign("trash", "Effacer", () => hand.destroy(), "bad"), sign("check", "Fini", () => hand.leave(), "ok")),
      h("div", { class: "fneeds" }, chip(`Commande ${i + 1} · bâtiments`, `${served}/${t.stops.length}`), ...(c.v.ride ? this.needs(i, c) : [])),
      gauge(ride, drive.at),
    ];
    const looks = (b: HTMLButtonElement, pick: Pick, on: boolean, name: string) => {
      b.classList.toggle("on", on), b.classList.toggle("off", typeof drive.plan(pick) === "string");
      b.setAttribute("aria-pressed", String(on)), b.setAttribute("aria-label", name);
      return b;
    };
    const pull = button("⛓ Chaîne", () => hand.chain(drive.free), `fpull${drive.free ? "" : " ok"}${climbing(drive.pick) ? "" : " off"}`);
    pull.setAttribute("aria-pressed", String(!drive.free));
    const rows = TRICKY.filter((m) => !lockedBy(m, stars)).map((make) => ({ make, plan: drive.plan(make) }))
      .sort((a, b) => Number(typeof a.plan === "string") - Number(typeof b.plan === "string"));
    const locked = TRICKY.filter((m) => lockedBy(m, stars)).sort((a, b) => lockedBy(a, stars) - lockedBy(b, stars))[0] as Make | undefined;
    const list = h("div", { class: "flist" }, ...rows.map(({ make, plan }) => {
      const b = looks(button([makeGlyph(make, 26), h("span", {}, MAKE_NAMES[make], typeof plan === "string" ? h("em", {}, plan) : null)], () => hand.pick(make, saysOf(make))), make, drive.pick === make, MAKE_NAMES[make]);
      b.dataset.pick = make;
      return b;
    }), locked ? h("p", { class: "fnext" }, `🔒 ${MAKE_NAMES[locked]} : commande ${lockedBy(locked, stars)}`) : null);
    return {
      head,
      nodes: [...(drive.tail ? [h("p", { class: "fhint" }, "La suite attend en orange")] : []),
        arrows(hand as unknown as Acts, looks), h("div", { class: "ftabs" }, pull), list],
    };
  }

  private ride(): { head: HTMLElement[]; nodes: HTMLElement[] } {
    const { hand } = this.game, v = judge(hand.t);
    return {
      head: [h("div", { class: "fbar2" }, sign("hammer", "Modifier", () => (this.looking = false, hand.open())), sign("check", "Fini", () => (this.looking = false, this.again()), "ok"))],
      nodes: [h("p", { class: `fstate ${v.word === "bon" ? "ok" : "error"}` }, v.says), ...(v.ride ? report(v.ride, true) : [])],
    };
  }

  /** Built anew; the scroll is kept while it shows the same thing. */
  show(): void {
    const track = this.game.hand.drive.track, kind = track ? "track" : this.looking && trainOf(this.game.hand.t)?.to ? "card" : "order";
    const rolls = () => this.el.querySelector(".flist") ?? this.el.querySelector(".fbody"), scrolled = kind === this.kind ? rolls()?.scrollTop ?? 0 : 0;
    this.kind = kind;
    const sheet: { head: HTMLElement[]; nodes: HTMLElement[]; foot?: HTMLElement[] } = kind === "track" ? this.track() : kind === "card" ? this.ride() : this.order();
    this.el.dataset.on = kind;
    this.el.replaceChildren(...sheet.head, h("div", { class: "fbody" }, ...sheet.nodes), ...(sheet.foot ? [h("div", { class: "ffoot" }, ...sheet.foot)] : []));
    const list = rolls();
    if (list) list.scrollTop = scrolled;
  }
  /** The order a tour served is no longer held on. */
  follow(): void {
    this.chosen = -1;
  }
  /** Whether a tour would earn something on the order looked at. */
  worth(): number {
    return earned(GOALS[this.goal()], this.check());
  }
}
