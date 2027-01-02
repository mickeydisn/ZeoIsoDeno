/// <reference lib="dom" />
/**
 * « Les Foyers », the panel at the left, the very one of « La Fonderie » (styles/foundry.css): the orders with their stars and
 * the buildings to pass; on the track, the pieces; a ride asked for, its measures. Built anew when something changed.
 */
import { h } from "../../../../../libs/web/dom.ts";
import type { Acts } from "../foundry/acts.ts";
import { arrows, climbing } from "../foundry/arrows.ts";
import type { Pick } from "../foundry/drive.ts";
import { kitsButton } from "../foundry/kitBench.ts";
import { openSays } from "../foundry/chain.ts";
import { makeGlyph } from "../foundry/glyphs.ts";
import { setsOf } from "../foundry/orders.ts";
import { saysOf, TRICKY } from "../foundry/picks.ts";
import { gauge, report } from "../foundry/report.ts";
import { rated } from "../foundry/ride.ts";
import { type Make, MAKE_NAMES } from "../foundry/types.ts";
import { glyph } from "../ending.ts";
import { type Good, GOOD_NAMES } from "../linked/core.ts";
import { type Check, checkOf, GOALS, lockedBy, openGoal, quaysFor, RIDES } from "./goals.ts";
import { riddenOf, shortOf } from "./rides.ts";
import type { Hand } from "./hand.ts";
import { type Aim, type Errand, errandAt, isRide, judge, nameOf, quaysOf, REACHES, ruleOf, signOf, type Spot, towardOf, trainOf, type Wants } from "./loop.ts";
import { gladOf, type Met, wantedOf, type Wish } from "./wishes.ts";

export interface Game {
  hand: Hand;
  wants: Wants;
  errands: readonly Errand[];
  wishes: readonly Wish[];
  stars(): readonly number[];
  /** What one builds toward; only this is then named on the map. */
  aim(): Aim | undefined;
  toward(aim: Aim): void;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const starred = (n: number, of = 3) => "★".repeat(n) + "☆".repeat(of - n);
const button = (label: (Node | string)[] | string, press: () => void, cls = ""): HTMLButtonElement =>
  h("button", { type: "button", class: cls, onclick: press }, ...(typeof label === "string" ? [label] : label));
const sign = (name: string, word: string, press: () => void, cls = "") => {
  const b = button([glyph(name), h("small", {}, word)], press, cls);
  b.setAttribute("aria-label", word);
  return b;
};
const chip = (name: string, now: string, ok?: boolean) => h("span", { class: `fneed${ok === undefined ? "" : ok ? " ok" : " no"}` }, h("span", {}, name), h("b", {}, now));
/** How a building is served: what was measured, or how to get there. */
const stateOf = ({ wish, ok, now }: Met): string => ok === undefined ? wish.tip : ok ? `Mesuré : ${now}` : `Mesuré : ${now}. ${wish.tip}`;
/** A brake is a platform here. */
const called = (make: Make) => make === "brake" ? "Quai" : MAKE_NAMES[make];
const goods = (list: [Good, number][]) => list.map(([g, n]) => `${n} ${GOOD_NAMES[g] ?? g}`).join(", ");

export class Panel {
  readonly el = h("aside", { class: "fpanel" });
  /** The order looked at; -1: the open one. */
  private chosen = -1;
  /** The measures of the ride are asked for. */
  looking = false;
  private kind = "";

  constructor(private game: Game, private again: () => void) {}

  /** The order shown, by its place. */
  goal(): number {
    const open = openGoal(this.game.stars());
    return this.chosen >= 0 ? this.chosen : open < 0 ? GOALS.length - 1 : open;
  }
  private check(): Check {
    const { t } = this.game.hand;
    return checkOf(t, this.game.errands, judge(t), quaysFor(this.game.stars()), this.game.wishes);
  }
  /** The three stars of an order, against the track as it stands. */
  private needs(i: number, c: Check): HTMLElement[] {
    const won = this.game.stars()[i];
    return GOALS[i].needs.flatMap(({ also, ...own }, k) => [own, ...(also && this.game.wishes.length ? [also] : [])].map((n) => {
      // (the errands and the roofs are counted while one builds; the thrill, once it is finished)
      const ok = c.v.ride || (k < 2 && trainOf(this.game.hand.t)) ? n.ok(c) : undefined;
      return chip(`${"★".repeat(k + 1)} ${n.says}`, won > k && !ok ? "✓" : n.now(c), ok === undefined ? (won > k ? true : undefined) : ok);
    }));
  }

  private order(): { head: HTMLElement[]; nodes: HTMLElement[]; foot: HTMLElement[] } {
    const { game } = this, { hand, wants } = game, stars = game.stars(), i = this.goal(), open = openGoal(stars), c = this.check(), train = trainOf(hand.t);
    const picks = GOALS.map((g, k) => {
      const shut = open >= 0 && k > open;
      const b = button([h("b", {}, String(k + 1)), h("i", {}, shut ? "🔒" : starred(stars[k]))], () => shut ? undefined : (this.chosen = k, this.again()), `fpick${k === i ? " on" : ""}${shut ? " shut" : ""}`);
      b.setAttribute("aria-label", `Commande ${k + 1} : ${g.title}`);
      return b;
    });
    const trip = c.trips[i], t = hand.t;
    // (the errands of this order first, then those of before, which the same ride still does)
    const rows = game.errands.filter((e) => e.day <= i).sort((a, b) => b.day - a.day || 0).map((e) => {
      const done = trip.done.has(e.id), rule = ruleOf(e), why = trip.why.get(e.id) ?? "", bad = trip.acts.some((a) => a.errand === e && a.what === "spoilt") && !done;
      const box = (s: Spot) => h("span", { class: "fbox", title: nameOf(t, s) }, signOf(t, s));
      const path = h("span", { class: `fpath${done ? "" : " none"}` }, h("b", { class: "fnum", style: { background: hex(e.color) } }, e.sign), h("span", { class: "fway" }, box(e.from), box(e.to)));
      path.style.setProperty("--line", hex(e.color));
      const row = button([path, h("span", { class: "fnote" }, h("small", {}, `${e.day < i ? `Commande ${e.day + 1} · ` : ""}${e.what} : ${nameOf(t, e.from)} → ${nameOf(t, e.to)}${rule ? ` · ${rule}` : ""}`, ...(done || !train ? [] : [h("br", {}), why])), h("i", {}, done ? "✓" : bad ? "✗" : e.day < i ? "" : "›"))],
        () => game.toward(e), `fline ${done ? "ok" : bad ? "error" : "todo"}${e.day < i ? " past" : ""}`);
      // (those of an order before are only told of: they are chosen on their own order)
      row.disabled = e.day < i;
      return row;
    });
    const next = GOALS.find((g, k) => k > 0 && g.unlocks.length && open >= 0 && k > open);
    const head = [h("div", { class: "fpicks" }, ...picks), h("div", { class: "fprize" }, h("b", {}, GOALS[i].title), h("span", {}, starred(stars[i])))];
    const foot = train?.to
      ? [h("div", { class: "fbar2" }, sign("star", "Le tour", () => (this.looking = true, this.again()), "ok"), sign("hammer", "Modifier", () => hand.open()))]
      : [button(train ? "Continuer la voie ›" : "Créer la voie ›", () => hand.open(), "go")];
    return {
      head, foot: [kitsButton(hand.kits), ...foot],
      nodes: [h("div", { class: "fstars" }, ...this.needs(i, c)), h("p", {}, GOALS[i].teaches),
        ...(c.v.word === "arret" || c.v.word === "fort" ? [h("p", { class: "fwhy" }, c.v.says)] : []),
        h("h4", { class: "fgoal" }, "Les livraisons"), ...rows, ...this.wishes(i, c), ...this.bits(), ...this.rides(i),
        ...(next ? [h("p", { class: "fnext" }, `🔒 ${next.unlocks.map((m) => MAKE_NAMES[m]).join(", ")} : sers la commande ${GOALS.indexOf(next)}`)] : []),
        h("p", { class: "fdecks" }, `Le quartier prend ${goods(wants.takes) || "rien"}${wants.gives.length ? ` et rend ${goods(wants.gives)}` : ""}. Science +${wants.science}.`)],
    };
  }

  /** What the buildings ask of the train as it goes by, those of this order first. */
  private wishes(i: number, c: Check): HTMLElement[] {
    const { game } = this, { t } = game.hand, met = (c.met ?? []).filter((m) => m.wish.day <= i).sort((a, b) => b.wish.day - a.wish.day);
    if (!met.length) return [];
    return [h("h4", { class: "fgoal" }, `Les exigences : ${gladOf(met, i)}/${wantedOf(game.wishes, i)}`), ...met.map((m) => {
      // (chosen by the delivery of this order that goes there; else only told of)
      const { wish, ok } = m, e = errandAt(game.errands.filter((o) => o.day === i), c.trips[i], wish.stop);
      const row = button([h("span", { class: "fask" }, h("span", { class: "fbox", title: nameOf(t, wish.stop) }, signOf(t, wish.stop)), h("b", {}, `${wish.sign} ${wish.says}`), h("i", {}, ok ? "✓" : ok === undefined ? "" : "✗")),
        h("span", { class: "fnote" }, h("small", {}, `${nameOf(t, wish.stop)}, à ${wish.reach} cases`, h("br", {}), stateOf(m)))], () => e && game.toward(e), `fline ${ok ? "ok" : ok === undefined ? "todo" : "error"}${e ? "" : " past"}`);
      row.disabled = !e;
      return row;
    })];
  }

  /** The bits of line the train does not ride yet, and what may be set on the map to make more. */
  private bits(): HTMLElement[] {
    const { hand } = this.game, { bits } = hand;
    return [...(bits.length ? [h("h4", { class: "fgoal" }, `Morceaux de voie · ${bits.length}`)] : []), ...bits.map((k) => {
      const path = h("span", { class: "fpath" }, h("span", { class: "fway" }, h("span", { class: "fopen" }, "○"), k.to ? h("span", { class: "fbox" }, "🏁") : h("span", { class: "fopen" }, "…")));
      path.style.setProperty("--line", hex(0xb9a6d9));
      return button([path, h("span", { class: "fnote" }, h("small", {}, `${k.path.length} pièce${k.path.length > 1 ? "s" : ""} · ${openSays(k)}`), h("i", {}, "›"))], () => hand.enter(k), "fline todo");
    }), h("h4", { class: "fgoal" }, "À poser sur la carte"), setsOf(hand, ["brake"], called, false),
      h("p", {}, `Quai : le train y freine, et sert les arrêts à ${REACHES.quayStop} cases (au lieu de ${REACHES.stop}) et les toits à ${REACHES.quayRoof} (au lieu de ${REACHES.roof}). Tu en as ${quaysFor(this.game.stars())}.`)];
  }

  /** The attractions of the town, and whether the ride goes through them. */
  private rides(i: number): HTMLElement[] {
    const { hand } = this.game, { plant } = hand.t, all = plant.sections ?? [], on = riddenOf(plant, trainOf(hand.t)?.path), most = Math.min(all.length, RIDES[i]);
    if (!all.length) return [];
    return [h("h4", { class: "fgoal" }, most ? `Les attractions : ${most} à traverser` : "Les attractions : +0,5 de frisson"), ...all.map((s) => {
      const path = h("span", { class: `fpath${on.has(s.id) ? "" : " none"}` }, h("b", { class: "fnum", style: { background: hex(s.color) } }, "🎢"), h("span", { class: "fway" }, h("span", { class: "fbox" }, s.sign), h("span", { class: "fbox" }, "🏁")));
      path.style.setProperty("--line", hex(s.color));
      return button([path, h("span", { class: "fnote" }, h("small", {}, s.name), h("i", {}, on.has(s.id) ? "✓" : "›"))], () => this.game.toward(s), `fline ${on.has(s.id) ? "ok" : "todo"}`);
    })];
  }

  /** What one builds toward, over everything else. */
  private heading(c: Check): HTMLElement[] {
    const aim = this.game.aim(), { t } = this.game.hand;
    if (!aim) return [];
    const trip = c.trips[this.goal()], ride = isRide(aim), to = ride ? undefined : towardOf(aim, trip);
    const done = ride ? riddenOf(t.plant, trainOf(t)?.path).has(aim.id) : trip.done.has(aim.id);
    const el = h("div", { class: `faim${done ? " ok" : ""}` }, h("span", { class: "fbox" }, ride ? aim.sign : signOf(t, to!)),
      h("span", {}, h("b", {}, ride ? shortOf(aim) : nameOf(t, to!)), h("small", {}, ride ? "Attraction : entre par le vert" : `${aim.sign} ${aim.what} : ${nameOf(t, aim.from)} → ${nameOf(t, aim.to)}`)), h("i", {}, done ? "✓" : "")) as HTMLElement;
    el.style.setProperty("--line", hex(aim.color));
    // (what the buildings of this delivery ask for, measured on the track as it lies)
    return [el, ...(ride ? [] : (c.met ?? []).filter((m) => m.wish.stop === aim.from || m.wish.stop === aim.to).map((m) =>
      h("div", { class: `fask wish${m.ok === undefined ? "" : m.ok ? " ok" : " no"}` }, h("span", {}, h("b", {}, `${m.wish.sign} ${m.wish.says}`), h("small", {}, `${nameOf(t, m.wish.stop)}, à ${m.wish.reach} cases · ${stateOf(m)}`)), h("i", {}, m.ok ? "✓" : m.ok === undefined ? "" : "✗"))))];
  }

  private track(): { head: HTMLElement[]; nodes: HTMLElement[]; foot: HTMLElement[] } {
    const { hand } = this.game, { drive, t } = hand, k = drive.track!, stars = this.game.stars(), i = this.goal();
    const ride = rated(t.plant, k), c = this.check(), quays = quaysFor(stars), laid = quaysOf(k, 99).length;
    const head = [
      ...this.heading(c),
      h("div", { class: "fbar2" }, sign("trash", "Effacer", () => hand.destroy(), "bad"), sign("check", "Fini", () => hand.leave(), "ok")),
      h("div", { class: "fneeds" }, ...this.needs(i, c), chip("Quais", `${laid}/${quays}`, laid > quays ? false : undefined)),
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
      const b = looks(button([makeGlyph(make, 26), h("span", {}, called(make), typeof plan === "string" ? h("em", {}, plan) : null)], () => hand.pick(make, make === "brake" ? "Quai : freine, et sert arrêts et toits de plus loin" : saysOf(make))), make, drive.pick === make, called(make));
      b.dataset.pick = make;
      return b;
    }), locked ? h("p", { class: "fnext" }, `🔒 ${MAKE_NAMES[locked]} : commande ${lockedBy(locked, stars)}`) : null);
    return {
      head,
      nodes: [...(drive.tail ? [h("p", { class: "fhint" }, "La suite attend en violet")] : []),
        arrows(hand as unknown as Acts, looks), h("div", { class: "ftabs" }, pull), list],
      foot: [kitsButton(hand.kits)],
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
}
