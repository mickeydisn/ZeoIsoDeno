/// <reference lib="dom" />
/**
 * The window of a building site (BuildingDialog), on one screen: how far it is, what it waits for, who comes and why
 * nobody does, what the bag can give, and the way to take the order back. It asks siteStatus.ts, as the tooltip does.
 */
import { siteGift, type SiteMaterial, type SiteStatus } from "@iso-engine/game/sites/siteStatus.ts";
import { say } from "@iso-engine/game/rules.ts";
import { dismantleWhy, refundOf } from "@iso-engine/game/sites/takeDown.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { adviceLine, amount, helperDoes, peopleLine } from "../../../../../../libs/web/gameUi/build/siteWords.ts";
import { itemPicture, square } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, bar, button, note, pickButton, say as line, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { siteText } from "../../../../../../libs/web/gameUi/play/screen/tips.ts";
import type { Delayed } from "../parts/delayed.ts";
import type { Win } from "../parts/win.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { bagFoot } from "../bag/bagFoot.ts";

export function siteBody(v: Win, st: SiteStatus, wait: Delayed): HTMLElement[] {
  const { rules, p, s } = v, n = Math.round(st.progress * 100);
  const head = st.stage ? `Chantier · étape ${st.stage.n} sur ${st.stage.of}` : "Chantier";
  return [
    title(head, h("b", {}, `${n} %`)),
    bar(st.progress, head),
    priority(v),
    ...(st.state === "fete" ? [note(siteText(rules, p, s))] : []),
    ...st.materials.map((m) => material(v, st, m)),
    ...give(v, st),
    ...bagFoot(v, { give: () => bring(v) }),
    ...people(v, st),
    ...cancel(v, wait),
  ];
}

/** The switch that puts this site before the others. */
function priority(v: Win): HTMLElement {
  const on = !!v.p.first;
  return pickButton({ class: on ? "on" : "", attrs: { "aria-pressed": String(on) }, dataset: { change: "site-first" }, onclick: () => {
    v.on.act({ type: "siteFirst", id: v.p.id, on: !on });
    v.redraw();
  } }, h("b", { class: on ? "gold" : "" }, on ? "★ Prioritaire : oui" : "☆ Priorité : non"), h("small", {}, "Les habitants libres viennent ici d'abord."));
}

/** One material: its picture and name, where there is some of it, and how much is there of what is needed. */
function material(v: Win, st: SiteStatus, m: SiteMaterial): HTMLElement {
  const have = st.staged ? Math.min(m.need, m.inBag + m.inReserves) : m.brought, done = have >= m.need;
  const where = done && !st.staged ? [] : [m.inBag ? `sac ${m.inBag}` : "", m.inReserves ? `${st.staged ? "réserves proches" : "réserves"} ${m.inReserves}` : "", m.onWay ? `en route ${m.onWay}` : ""].filter(Boolean);
  if (!done && !where.length) where.push(st.staged ? "ni dans ton sac ni dans les réserves proches" : "aucune réserve n'en a");
  const tone = done ? "ok" : st.short.some((x) => x.id === m.id) ? "bad" : "";
  const name = nameOf(v.rules, m.id);
  // a stage is paid at once: its squares move nothing one by one
  const picture = done || st.staged || !m.inBag ? itemPicture(m.id) : square({ id: m.id, title: `Donner ce qu'il manque : ${name}`, hint: "", move: "bag", holds: v.p.id, data: { give: m.id }, press: () => bring(v) });
  return line(name, where.join(" · "), { data: { item: m.id }, picture, actions: [h("b", { class: tone }, `${have} / ${m.need}`)] });
}

/** The button of the bag, with what it gives, or why it gives nothing. No button once all is there. */
function give(v: Win, st: SiteStatus): HTMLElement[] {
  if (!st.staged && st.materials.every((m) => m.brought >= m.need)) return [note("Tous les matériaux sont sur place.")];
  const gift = siteGift(st), can = st.staged ? !st.short.length : gift.length > 0;
  const said = st.staged
    ? can ? "Payée d'un coup : ton sac d'abord, puis les réserves proches." : "Une étape se paie d'un coup : il faut tout, dans ton sac ou les réserves proches."
    : can ? `Tu donnes : ${gift.map((x) => amount(v.rules, x)).join(", ")}` : "Ton sac n'a rien de ce qui manque.";
  return [
    button({ text: st.staged ? "Payer l'étape" : "Donner du sac", kind: "go", off: !can && said, data: { change: "site-bring" }, press: () => bring(v) }),
    note(said),
  ];
}

function bring(v: Win): void {
  v.on.act({ type: "siteBring", id: v.p.id });
  v.redraw();
}

function people(v: Win, st: SiteStatus): HTMLElement[] {
  if (st.helpers.length) return [title("Au travail"), ...st.helpers.map((x) => line([h("b", {}, x.name), h("small", {}, helperDoes(v.rules, x))], "", { data: { part: String(x.id) } }))];
  const said = peopleLine(v.rules, st), advice = adviceLine(st);
  if (!said) return [];
  return [title("Au travail"), note(said, st.state === "ready" ? "dim" : "bad"), ...(advice ? [note(advice)] : [])];
}

/** The order taken back, by the way every building is taken down: what was brought comes back. */
function cancel(v: Win, wait: Delayed): HTMLElement[] {
  const { s, rules, p, def, on } = v;
  if (!on.remove) return [];
  const no = dismantleWhy(s, rules, p), going = !!wait.waiting(), back = no ? [] : refundOf(s, rules, p);
  const why = no ? say(rules, no.code, no.vars) : "";
  return [apart(
    button({ text: "Annuler le chantier", kind: "no", off: why || going && "c'est en cours", data: { down: "1" }, press: () => {
      wait.start(`Chantier annulé (${def.name})`, () => on.remove!(p.id));
      v.redraw();
    } }),
    h("small", { class: no ? "bad" : "" }, why || (back.length ? `Rendu : ${back.map((x) => amount(rules, x)).join(", ")}` : "Rien à rendre")))];
}
