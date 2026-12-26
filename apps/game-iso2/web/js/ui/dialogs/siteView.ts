/// <reference lib="dom" />
/**
 * The window of a building site (BuildingDialog), on one screen: how far it is, what it waits for, who comes and why
 * nobody does, what the bag can give, and the way to take the order back. It asks siteStatus.ts, as the tooltip does.
 */
import { siteGift, type SiteMaterial, type SiteStatus } from "@iso-engine/game/siteStatus.ts";
import { nameOf, say } from "@iso-engine/game/rules.ts";
import { dismantleWhy, refundOf } from "@iso-engine/game/takeDown.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { adviceLine, amount, helperDoes, peopleLine } from "../../../../../../libs/web/gameUi/build/siteWords.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { siteText } from "../../../../../../libs/web/gameUi/play/tips.ts";
import type { Delayed } from "./delayed.ts";
import { bar, note, title } from "./squares.ts";
import type { Win } from "./win.ts";

export function siteBody(v: Win, st: SiteStatus, wait: Delayed): HTMLElement[] {
  const { rules, p, s } = v, n = Math.round(st.progress * 100);
  const head = st.stage ? `Chantier · étape ${st.stage.n} sur ${st.stage.of}` : "Chantier";
  return [h("div", { class: "i2-site" },
    title(head, h("b", { class: "i2-site-n" }, `${n} %`)),
    bar(st.progress, head),
    ...priority(v),
    st.state === "fete" ? note(siteText(rules, p, s)) : null,
    h("div", { class: "i2-site-mats" }, ...st.materials.map((m) => material(v, st, m))),
    ...give(v, st),
    ...people(v, st),
    ...cancel(v, wait),
  )];
}

/** The switch that puts this site before the others. */
function priority(v: Win): HTMLElement[] {
  const on = !!v.p.first;
  return [
    h("button", { type: "button", class: `i2-site-first${on ? " on" : ""}`, attrs: { "aria-pressed": String(on) }, dataset: { change: "site-first" }, onclick: () => {
      v.on.act({ type: "siteFirst", id: v.p.id, on: !on });
      v.redraw();
    } }, h("i", {}, on ? "★" : "☆"), h("span", {}, on ? "Prioritaire" : "Priorité", h("small", {}, "Les habitants libres viennent ici d'abord.")), h("b", {}, on ? "Oui" : "Non")),
  ];
}

/** One material: its picture and name, where there is some of it, and how much is there of what is needed. */
function material(v: Win, st: SiteStatus, m: SiteMaterial): HTMLElement {
  const have = st.staged ? Math.min(m.need, m.inBag + m.inReserves) : m.brought, done = have >= m.need;
  const where = done && !st.staged ? [] : [m.inBag ? `sac ${m.inBag}` : "", m.inReserves ? `${st.staged ? "réserves proches" : "réserves"} ${m.inReserves}` : "", m.onWay ? `en route ${m.onWay}` : ""].filter(Boolean);
  const name = nameOf(v.rules, m.id);
  if (!done && !where.length) where.push(st.staged ? "ni dans ton sac ni dans les réserves proches" : "aucune réserve n'en a");
  return h("div", { class: `i2-site-mat${done ? " done" : st.short.some((x) => x.id === m.id) ? " short" : ""}`, dataset: { item: m.id } },
    h("i", { attrs: { role: "img", "aria-label": name }, style: { "background-image": `url(${iconUrl(m.id)})` } }),
    h("span", {}, name, where.length ? h("small", {}, where.join(" · ")) : null),
    h("b", {}, `${have} / ${m.need}`));
}

/** The button of the bag, with what it gives, or why it gives nothing. No button once all is there. */
function give(v: Win, st: SiteStatus): HTMLElement[] {
  if (!st.staged && st.materials.every((m) => m.brought >= m.need)) return [note("Tous les matériaux sont sur place.")];
  const gift = siteGift(st), can = st.staged ? !st.short.length : gift.length > 0;
  const said = st.staged
    ? can ? "Payée d'un coup : ton sac d'abord, puis les réserves proches." : "Une étape se paie d'un coup : il faut tout, dans ton sac ou les réserves proches."
    : can ? `Tu donnes : ${gift.map((x) => amount(v.rules, x)).join(", ")}` : "Ton sac n'a rien de ce qui manque.";
  return [
    h("button", { type: "button", class: "i2-go i2-site-give", disabled: !can, dataset: { change: "site-bring" }, onclick: () => {
      v.on.act({ type: "siteBring", id: v.p.id });
      v.redraw();
    } }, st.staged ? "Payer l'étape" : "Donner du sac"),
    note(said),
  ];
}

function people(v: Win, st: SiteStatus): HTMLElement[] {
  if (st.helpers.length) return [title("Au travail"), ...st.helpers.map((x) => h("div", { class: "i2-site-who", dataset: { part: String(x.id) } }, h("b", {}, x.name), h("span", {}, helperDoes(v.rules, x))))];
  const said = peopleLine(v.rules, st), advice = adviceLine(st);
  if (!said) return [];
  return [title("Au travail"), h("p", { class: `i2-site-none${st.state === "ready" ? "" : " bad"}` }, said), ...(advice ? [note(advice)] : [])];
}

/** The order taken back, by the way every building is taken down: what was brought comes back. */
function cancel(v: Win, wait: Delayed): HTMLElement[] {
  const { s, rules, p, def, on } = v;
  if (!on.remove) return [];
  const no = dismantleWhy(s, rules, p), going = !!wait.waiting(), back = no ? [] : refundOf(s, rules, p);
  return [h("div", { class: "i2-site-down" },
    h("button", { type: "button", class: "i2-quiet", disabled: !!no || going, dataset: { down: "1" }, onclick: () => {
      wait.start(`Chantier annulé (${def.name})`, () => on.remove!(p.id));
      v.redraw();
    } }, "Annuler le chantier"),
    h("small", { class: no ? "why" : "" }, no ? say(rules, no.code, no.vars) : back.length ? `Rendu : ${back.map((x) => amount(rules, x)).join(", ")}` : "Rien à rendre"))];
}
