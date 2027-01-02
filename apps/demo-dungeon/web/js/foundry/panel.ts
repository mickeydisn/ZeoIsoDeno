/// <reference lib="dom" />
/**
 * « La Fonderie », the panel at the left, one of three: the order and its lines (orders.ts), where one always comes back; the card
 * of a line (tracks.ts); the menu of pieces while on a track. It is built again only when something changed; what moves with the game is written in place.
 */
import { h } from "../../../../../libs/web/dom.ts";
import type { Acts } from "./acts.ts";
import { glyph } from "../ending.ts";
import { makeGlyph } from "./glyphs.ts";
import { demandChips, demandsFor, type Drawn, linePath, orderSheet } from "./orders.ts";
import type { Pick } from "./drive.ts";
import { kitsButton } from "./kitBench.ts";
import { COST } from "./money.ts";
import { saysOf, SPECIALS, TRICKY, unlockedBy } from "./picks.ts";
import { arrows, climbing } from "./arrows.ts";
import { demandsOf } from "./needs.ts";
import { gauge } from "./report.ts";
import { rated } from "./ride.ts";
import { trackCard } from "./tracks.ts";
import { isStation, itemOf } from "./track.ts";
import { KMH, NEED } from "./speed.ts";
import { type Make, MAKE_NAMES } from "./types.ts";

/** What a panel is made of: what stays at the top, what scrolls, what stays at the bottom. */
export interface Sheet extends Drawn { head?: HTMLElement[]; foot?: HTMLElement[] }

export const button = (label: (Node | string)[] | string, press: () => void, cls = ""): HTMLButtonElement =>
  h("button", { type: "button", class: cls, onclick: press }, ...(typeof label === "string" ? [label] : label));

/** Of the list: the tricks, or the machines. What the track needs is at the top of both. */
let tricks = true;
/** The list shows the machines, the next time it is built. */
export const toMachines = (): void => void (tricks = false);
/** A button of the top of the panel: its sign, and under it the word that says what it does. */
const sign = (name: string, label: string, word: string, press: () => void, cls = "") => {
  const b = button([glyph(name), h("small", {}, word)], press, cls);
  b.setAttribute("aria-label", label);
  return b;
};
function onTrack(acts: Acts, again: () => void): Sheet {
  const { p, drive } = acts, t = drive.track!;
  const stuck = h("p", { class: "fwhy" });
  const live = () => {
    // (a wagon that stops before the end is said by the line above)
    stuck.textContent = t.stuck, stuck.hidden = !t.stuck || !!rated(p, t).stops;
  };
  live();
  const line = acts.lineOf(t);
  const head: HTMLElement[] = [h("div", { class: "fbar2" }, sign("trash", "Démolir toute la voie", "Effacer", () => acts.destroy(), "bad"), sign("check", "Terminé, retour à la commande", "Fini", () => acts.leave(), "ok"))];
  // (where it goes and the machines it must pass; those laid are full)
  if (line) head.push(h("div", { class: "fhead" }, linePath(acts, line, acts.links())));

  // (what the door asks of this track, against what it gives as it stands)
  const asks = demandsFor(acts, line).length ? line!.wants! : undefined;
  const ride = rated(p, t), supplied = itemOf(p, t).startsWith("@");
  if (asks) head.push(h("div", { class: "fneeds" }, ...demandChips(demandsOf(asks, ride, t.lastPep))));
  head.push(gauge(ride, drive.at));

  const missing: Make[] = line?.steps.filter((s) => !s.placed).map((s) => s.make) ?? [];
  const looks = (b: HTMLButtonElement, pick: Pick, on: boolean, name: string) => {
    b.classList.toggle("on", on = on && !acts.armed), b.classList.toggle("off", typeof drive.plan(pick) === "string");
    b.setAttribute("aria-pressed", String(on)), b.setAttribute("aria-label", name);
    return b;
  };
  // (what climbs: pulled by a chain, or by the speed it has; always at the same place, so that nothing moves under the thumb)
  const pull = button("⛓ Chaîne", () => acts.chain(drive.free), `fpull${drive.free ? "" : " ok"}${climbing(drive.pick) ? "" : " off"}`);
  pull.setAttribute("aria-label", drive.free ? "Montées sur l’élan" : "Montées tirées par la chaîne"), pull.setAttribute("aria-pressed", String(!drive.free));
  const supply = supplied, known = SPECIALS.filter((m) => isStation(m) ? !supply : TRICKY.includes(m));
  const listed = known.filter((m) => !unlockedBy(p, m) && (missing.includes(m) || TRICKY.includes(m) === (tricks || supply))).sort((a, b) => Number(missing.includes(b)) - Number(missing.includes(a)));
  const next = known.filter((m) => unlockedBy(p, m) && TRICKY.includes(m) === (tricks || supply)).sort((a, b) => unlockedBy(p, a) - unlockedBy(p, b))[0];
  const leaves = ride.felt.filter((f) => f.k === drive.at).at(-1)?.v ?? 0, tooSlow = (make: Make) => {
    const need = NEED[make] ?? 0;
    return need <= leaves ? "" : leaves ? `Trop lent : ${Math.round(leaves * KMH)}/${Math.round(need * KMH)} km/h` : "Le wagon n’arrive pas ici";
  };
  // (why each cannot be laid here, under its name; those that can come first, after what the door asks for)
  const rows = listed.map((make) => {
    const plan = drive.plan(make);
    return { make, no: typeof plan === "string" ? plan : tooSlow(make) };
  }).sort((a, b) => Number(missing.includes(b.make)) - Number(missing.includes(a.make)) || Number(!!a.no) - Number(!!b.no));
  const list = h("div", { class: "flist" }, ...rows.map(({ make, no }) => {
    const b = looks(button([makeGlyph(make, 26), h("span", {}, MAKE_NAMES[make], no ? h("em", {}, no) : null), h("small", { class: "fcoin" }, String(COST[make]))], () => acts.pick(make, saysOf(make))), make, drive.pick === make, MAKE_NAMES[make]);
    b.classList.toggle("need", missing.includes(make)), b.dataset.pick = make;
    return b;
  }), next ? h("p", { class: "fnext" }, `🔒 ${MAKE_NAMES[next]} : ${p.called ?? "commande"} ${unlockedBy(p, next)}`) : null);
  // (the machines of a game that has its own)
  const own = tricks ? undefined : acts.machines(), later = own?.find((m) => m.shut);
  const owned = own && h("div", { class: "flist" }, ...own.filter((m) => !m.shut).map((m) => {
    const b = button([m.sign, h("span", {}, m.name, m.no ? h("em", {}, m.no) : null), h("small", { class: "fcoin" }, String(m.cost))], m.press, `${acts.armed === m.id ? "on" : ""}${m.no ? " off" : ""}`);
    b.setAttribute("aria-pressed", String(acts.armed === m.id)), b.setAttribute("aria-label", m.name), b.dataset.pick = m.id;
    return b;
  }), later ? h("p", { class: "fnext" }, `🔒 ${later.name} : ${later.shut}`) : null);
  const tab = (label: string, on: boolean) => {
    const b = button(label, () => (tricks = on, again()), tricks === on ? "on" : "");
    b.setAttribute("aria-pressed", String(tricks === on));
    return b;
  };
  return {
    live, head,
    nodes: [stuck, ...(drive.tail ? [h("p", { class: "fhint" }, "La suite attend en orange")] : []), arrows(acts, looks),
      h("div", { class: "ftabs" }, ...(supply ? [] : [tab("Figures", true), tab("Machines", false)]), pull),
      ...(acts.clip.length && drive.canPaste ? [button(`Coller ${acts.clip.length} pièce${acts.clip.length > 1 ? "s" : ""}`, () => acts.paste(), "fcopy")] : []), owned ?? list],
    foot: [kitsButton(acts.kits)],
  };
}

export class Panel {
  readonly el = h("aside", { class: "fpanel" });
  private key = "";
  private kind = "";
  private live: (() => void) | undefined;
  private version = 0;
  private beat = 0;
  private pointed = "";

  /** `see`: the order chosen changed, the camera goes to it; `dressed`: the colours of a track changed. */
  constructor(private acts: Acts, private see: () => void, private dressed: () => void) {}
  private again(): void {
    this.key = "", this.show(this.version);
  }
  /** `version`: counts the changes. True if the panel was built again. */
  show(version: number): boolean {
    this.version = version;
    const { acts } = this, card = acts.card(), kind = acts.drive.track ? "track" : card ? `card ${card.track.id}` : `order ${acts.order?.n}`;
    const key = [version, kind, acts.p.orders.map((o) => o.state).join()].join();
    // (what moves with the game is read three times a second)
    if (key === this.key) return ++this.beat % 10 || this.live?.(), false;
    const rolls = () => this.el.querySelector(".flist") ?? this.el.querySelector(".fbody"), scrolled = kind === this.kind ? rolls()?.scrollTop ?? 0 : 0;
    this.key = key, this.kind = kind;
    const sheet = kind === "track" ? onTrack(acts, () => this.again()) : card ? trackCard(acts, card.track, card.at, this.dressed) : orderSheet(acts, this.see);
    this.live = sheet.live;
    const body = h("div", { class: "fbody" }, ...sheet.nodes);
    this.el.dataset.on = kind.split(" ")[0];
    this.el.replaceChildren(...(sheet.head ?? []), body, ...(sheet.foot ? [h("div", { class: "ffoot" }, ...sheet.foot)] : []));
    const list = rolls();
    if (list) list.scrollTop = scrolled;
    // (the line pointed at comes in sight, once)
    const pointed = `${kind} ${acts.focus} ${acts.chosen()}`;
    if (pointed !== this.pointed) this.pointed = pointed, body.querySelector(".fline.here")?.scrollIntoView({ block: "nearest" });
    return true;
  }
}
