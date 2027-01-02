/// <reference lib="dom" />
/**
 * « La Fonderie », the one panel one always comes back to: the orders with their stars, and the lines the chosen one asks for.
 * A line is drawn from its start to its end: a square is a building, a ring a machine standing on another line, and the
 * coloured numbers say which line plugs in where. Also the banner of an order served.
 */
import { h } from "../../../../../libs/web/dom.ts";
import type { Acts } from "./acts.ts";
import { type Demand, demandsOf } from "./needs.ts";
import { rated } from "./ride.ts";
import { css, type End, type Link, linksOf } from "./chain.ts";
import { makeGlyph, parcelGlyph, supplyGlyph } from "./glyphs.ts";
import { kitsButton } from "./kitBench.ts";
import { COST } from "./money.ts";
import type { Sheet } from "./panel.ts";
import { lineGlyph, SPECIALS, unlockedBy } from "./picks.ts";
import { isStation } from "./track.ts";
import { type Make, MAKE_NAMES, type Parcel, type Plant, type Supply, SUPPLY_NAMES, type Want } from "./types.ts";

/** A piece of a panel; `live` writes anew what changes as the game runs. */
export interface Drawn { nodes: HTMLElement[]; live?: () => void }

/** A parcel as a way in wants it. */
const wanted = (w: Want): Parcel => ({ item: w.item, wrap: w.wrap ?? undefined, paint: w.paint ?? 0, stamp: !!w.stamp, ribbon: !!w.ribbon, pep: 0, with: w.with });
const drawn = (acts: Acts, parcel: Parcel, size: number) => parcelGlyph(parcel, acts.items()[parcel.item]?.icon, size, parcel.with && acts.items()[parcel.with]?.icon);
/** What a line carries, in words. */
export function cargo(acts: Acts, l: Link): string {
  const item = l.gives?.item;
  return l.from.kind === "open" ? "Voie libre" : !item ? "Emballages vides" : item.startsWith("@") ? SUPPLY_NAMES[item.slice(1) as Supply] : `${acts.name(item)}${l.maker ? ` (commande ${l.maker})` : ""}`;
}
/** What the door of a line asks, each beside what the line gives now: green, red, or grey while there is nothing to measure. */
export function demandsFor(acts: Acts, l: Link | undefined): Demand[] {
  const t = l?.track, there = !!t?.to && "port" in t.to && t.to.port === (l!.to.kind === "building" ? l!.to.port : -1);
  return demandsOf(l?.wants, there ? rated(acts.p, t!) : undefined, there ? t!.lastPep : undefined);
}
export const demandChips = (list: readonly Demand[]): HTMLElement[] => list.map((d) =>
  h("span", { class: `fneed${d.ok === undefined ? "" : d.ok ? " ok" : " no"}` }, h("span", {}, `${d.name} ${d.asks}`), h("b", {}, d.now ?? "—")));
/** The number of a line, in its colour. */
export const chip = (l: Link | undefined, cls = ""): HTMLElement => h("b", { class: `fnum ${cls}`, style: { background: l ? css(l.hex) : "#8d879c" } }, l ? String(l.n) : "?");

/** A line from its start to its end, in signs. */
export function linePath(acts: Acts, l: Link, links: readonly Link[]): HTMLElement {
  const { p } = acts, of = (n: number) => links[n - 1];
  const end = (e: End, last: boolean): HTMLElement => {
    if (e.kind === "open") return h("span", { class: "fopen", title: last ? "Finit dans le vide" : "Rien n’arrive" }, last ? "…" : "○");
    if (e.kind === "machine") return h("span", { class: `fring${e.piece === undefined ? " none" : ""}`, title: `${MAKE_NAMES[e.make]}, voie ${e.host}` }, makeGlyph(e.make, 20), chip(of(e.host)));
    const node = acts.nodeOf(e.port, links);
    if (node) return h("span", { class: `fring${node.open ? " opens" : ""}`, title: node.name, onclick: (e: Event) => { if (node.open) e.stopPropagation(), node.open(); } }, node.sign, chip(node.line === undefined ? undefined : of(node.line)));
    const port = p.ports[e.port], name = p.machines[port.m]?.name ?? "Réserve";
    const sign = port.gives ? drawn(acts, port.gives, 24) : port.wants && port.wants !== "any" ? drawn(acts, wanted(port.wants), 24) : h("span", {}, "🔥");
    const gate = p.machines[port.m].target === "gate";
    return h("span", { class: `fbox${gate ? " gate" : ""}`, title: name }, sign, gate ? h("em", {}, last ? "sortie" : "entrée") : null);
  };
  const el = h("span", { class: `fpath${l.track ? "" : " none"}` }, chip(l), h("span", { class: "fway" }, end(l.from, false),
    ...l.steps.map((s) => h("span", { class: `fring${s.placed ? "" : " none"}`, title: MAKE_NAMES[s.make] }, makeGlyph(s.make, 18), ...(s.feeds.length ? [h("span", { class: "ffeeds" }, ...s.feeds.map((n) => chip(of(n))))] : []))),
    end(l.to, true)));
  el.style.setProperty("--line", css(l.hex));
  return el;
}
const SIGNS: Record<string, string> = { ok: "✓", error: "!", locked: "🔒" };
const signOf = (l: Link) => SIGNS[l.state] ?? (l.track ? "…" : "+");
/** Of the line pointed at: what a second touch does. */
export const againOf = (l: Link): string => l.state === "locked" ? SIGNS.locked : !l.track ? "Créer ›" : l.track.to ? "Voir ›" : "Continuer ›";

/** The orders, then the lines of the one chosen. `see`: the camera goes to them. */
export function orderSheet(acts: Acts, see: () => void): Sheet {
  const go = (order: number, line?: number) => (acts.goTo(order, line), see());
  const cuts = acts.cuts();
  const { p } = acts, o = acts.order;
  if (!o) return { nodes: [h("p", {}, "Aucun atelier dans cette arène.")] };
  const troubled = (x: typeof o) => linksOf(p, x).some((l) => l.state === "error");
  const picks = p.orders.map((x) => {
    const shut = x.state === "shut", cut = cuts.some((c) => c.order === x.n), stars = `${x.state === "done" ? "★" : "☆"}${x.wild ? "★" : "☆"}`;
    const press = () => {
      if (!shut) return (acts.choose(x.n), see());
      const why = acts.shutWhy(x.n);
      if (why) go(why.order, why.line), acts.say(why.says, 6000);
    };
    const el = h("button", { type: "button", class: `fpick${x === o ? " on" : ""}${shut ? " shut" : ""}${cut ? " cut" : ""}`, onclick: press, attrs: { "aria-label": shut ? `Commande ${x.n}, fermée : pourquoi ?` : cut ? `Commande ${x.n}, une ligne coupée` : `Commande ${x.n} : ${x.title}`, "aria-pressed": String(x === o) } },
      h("b", {}, String(x.n)), h("i", {}, shut ? "🔒" : cut ? "⚠" : stars));
    return { x, el };
  });
  const alerts = cuts.map((c) => h("button", { type: "button", class: "falert", onclick: () => go(c.order, c.line) }, h("span", {}, `⚠ Commande ${c.order} : la ligne ${c.line} est coupée`), h("b", {}, "›")));
  const links = acts.links(), m = acts.chosen(), rows: { el: HTMLElement; says: HTMLElement; sign: HTMLElement; asks: HTMLElement; asked: string }[] = [];
  const touches = (l: Link) => l.n === acts.focus || (acts.focus === undefined && m !== undefined && [l.from, l.to].some((e) => e.kind === "building" && p.ports[e.port]?.m === m));
  const row = (l: Link) => {
    const says = h("small"), sign = h("i"), asks = h("span", { class: "fneeds" });
    const el = h("button", { type: "button", class: "fline", onclick: () => { const now = acts.links()[l.n - 1]; if (now) acts.choice(now); } }, linePath(acts, l, links), asks, h("span", { class: "fnote" }, says, sign));
    el.dataset.line = String(l.n);
    rows.push({ el, says, sign, asks, asked: "" });
    return el;
  };
  const nodes: HTMLElement[] = [];
  let group: number | undefined;
  for (const l of links) {
    const q = p.ports[l.door], m = q?.m ?? -1;
    if (m !== group) {
      group = m;
      const made = q && p.ports.find((x, k) => o.ports.includes(k) && x.out && x.m === q.m)?.gives;
      nodes.push(h("h4", { class: "fgoal" }, !q ? "Autres voies" : p.machines[q.m].name ?? "Atelier", ...(made ? [h("span", {}, "→"), drawn(acts, made, 20)] : [])));
    }
    nodes.push(row(l));
  }
  const one = h("span", { class: "fneed" }, h("span", {}, "★ Servir la commande"), h("b", {}, o.state === "done" ? "✓" : `${o.got}/${o.wanted}`));
  const two = h("span", { class: "fneed" }, h("span", {}, `★★ Pep moyen ${o.star} mini`), h("b"));
  const three = o.top ? h("span", { class: "fneed" }, h("span", {}, `★★★ Partout : Pep ${o.top} mini`), h("b")) : undefined;
  nodes.unshift(h("div", { class: "fstars" }, one, two, ...(three ? [three] : [])));
  nodes.push(h("h4", { class: "fgoal" }, "À poser sur la carte"), setsOf(acts, SPECIALS.filter((m) => isStation(m) && !unlockedBy(p, m))));
  nodes.push(h("p", { class: "fdecks" }, o.top ? "Porte d’entrée : le stock commun. Sortie : vers le stock commun." : "Tes decks donnent les bâtiments et les produits. Les machines viennent avec les commandes."));
  const pep = h("span"), live = () => {
    acts.links().forEach((l, i) => {
      const r = rows[i];
      if (!r) return;
      const says = `${cargo(acts, l)} · ${l.why}`, cls = `fline ${l.state}${touches(l) ? " here" : ""}`, sign = l.n === acts.focus ? againOf(l) : signOf(l);
      const demands = demandsFor(acts, l), asked = JSON.stringify(demands);
      if (r.asked !== asked) r.asked = asked, r.asks.replaceChildren(...demandChips(demands));
      if (r.says.textContent !== says) r.says.textContent = says;
      if (r.sign.textContent !== sign) r.sign.textContent = sign;
      if (r.el.className !== cls) r.el.className = cls;
    });
    for (const { x, el } of picks) if (x.state !== "shut") el.classList.toggle("bad", troubled(x));
    pep.textContent = o.wild ? "★★" : o.state === "done" ? "★☆" : "☆☆";
    one.className = `fneed${o.state === "done" ? " ok" : ""}`;
    two.className = `fneed${o.wild ? " ok" : o.got ? " no" : ""}`, two.lastElementChild!.textContent = o.wild ? "✓" : o.got ? String(Math.round(o.pep)) : "—";
    if (three) three.className = `fneed${o.pep >= o.top! ? " ok" : ""}`, three.lastElementChild!.textContent = o.pep >= o.top! ? "✓" : "—";
  };
  live();
  return {
    live,
    head: [h("div", { class: "fpicks" }, ...picks.map(({ el }) => el)), ...alerts, h("div", { class: "fprize" }, h("b", {}, o.title), pep)],
    nodes, foot: [kitsButton(acts.kits)],
  };
}

/** What may be set anywhere on the map, to be joined later: the machines there are, and a bit of line. */
export function setsOf(acts: Pick<Acts, "placing" | "hold">, makes: readonly Make[], name = (m: Make) => MAKE_NAMES[m], price = true): HTMLElement {
  return h("div", { class: "fsets" }, ...[...makes, "belt" as const].map((m) => {
    const says = m === "belt" ? "Bout de voie" : name(m), on = acts.placing === m;
    return h("button", { type: "button", class: on ? "on" : "", onclick: () => acts.hold(m), title: says, attrs: { "aria-label": says, "aria-pressed": String(on) } }, m === "belt" ? lineGlyph("ahead", 24) : makeGlyph(m, 24), h("span", {}, says), price ? h("small", { class: "fcoin" }, String(COST[m])) : null);
  }));
}

/** The banner of an order served, four seconds. */
export class Cheer {
  readonly el = h("div", { class: "fbanner", hidden: true, attrs: { role: "status" }, onclick: () => (this.el.hidden = true) });
  private served = new Set<number>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** The plant as it starts: what is done already gets no banner. */
  begin(p: Plant): void {
    for (const o of p.orders) if (o.state === "done") this.served.add(o.n);
  }
  check(p: Plant): void {
    for (const o of p.orders) {
      if (o.state !== "done" || this.served.has(o.n)) continue;
      this.served.add(o.n);
      const next = p.orders.find((x) => x.state === "open");
      this.el.replaceChildren(h("b", {}, "Commande servie !"), h("span", {}, next ? next.teaches || next.title : "Toutes les commandes sont servies."));
      this.el.hidden = false;
      clearTimeout(this.timer), this.timer = setTimeout(() => (this.el.hidden = true), 4000);
    }
  }
  close(): void {
    clearTimeout(this.timer);
  }
}
