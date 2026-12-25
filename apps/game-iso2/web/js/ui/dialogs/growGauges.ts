/// <reference lib="dom" />
/**
 * The head of the window of a growing building: who works (or who lives there, what is stored) and how large it is,
 * with the next level in one line.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { growCrew } from "@iso-engine/game/growing.ts";
import { capacityOf, levelBeds, sizeOf } from "@iso-engine/game/levels.ts";
import { growSize, levelOffer } from "@iso-engine/game/upgrade.ts";
import { bedsOf } from "@iso-engine/game/walking.ts";
import type { Stack, Why } from "@iso-engine/game/types.ts";
import { kindColor } from "../../../../../../libs/web/gameUi/growZones.ts";
import { gainText, levelWhy } from "../../../../../../libs/web/gameUi/build/levelText.ts";
import { costs, type GrowView, man, sumUnits } from "./growView.ts";

const title = (name: string, value: string) => h("div", { class: "i2-grow-title" }, h("span", {}, name), h("span", {}, value));

/** "Améliorer : ..." with its price; refused, it says why. */
function levelLine(v: GrowView, text: string, cost: Stack[], why: Why | null): HTMLElement[] {
  const no = why ? levelWhy(v.rules, why) : "";
  const others = v.s.placed.filter((q) => q.build === v.p.build && q.built && levelOffer(v.s, v.rules, q)?.why === null).length;
  return [
    h("button", { type: "button", class: "i2-grow-up", disabled: !!why, title: no, onclick: () => v.on.act({ type: "levelUp", id: v.p.id }) }, h("span", {}, `Améliorer : ${text}`), costs(v.rules, cost)),
    ...(others > 1 ? [h("button", { type: "button", class: "i2-grow-up", title: "Améliorer tous les bâtiments de ce genre qui le peuvent", onclick: () => v.on.act({ type: "levelUpAll", build: v.p.build }) }, `Tous (${others})`)] : []),
    ...(no ? [h("small", { class: "i2-grow-why" }, no)] : []),
  ];
}

/** The level of a house or a depot (a level of size is said under the size). */
function otherLevel(v: GrowView): HTMLElement[] {
  const offer = levelOffer(v.s, v.rules, v.p);
  if (!offer || offer.next.gain === "size") return [];
  const more = offer.next.bonus - levelBeds(v.def, v.p);
  return levelLine(v, offer.next.gain === "beds" ? `+${more} habitant${more > 1 ? "s" : ""}` : gainText(offer.next), offer.next.cost, offer.why);
}

function workers(v: GrowView): HTMLElement {
  const { used, total } = growCrew(v.s, v.rules, v.p.id);
  const at = v.parts.flatMap((q) => v.s.citizens.filter((z) => z.job === q.id && !z.stuck).map((z) =>
    man(kindColor(v.g, q.part!.kind), `${z.name} : ${v.g.kinds.find((k) => k.id === q.part!.kind)?.name ?? q.part!.kind}`)));
  return h("div", { class: "i2-grow-gauge" }, title("Travailleurs", `${used} / ${total}`),
    h("div", { class: "i2-grow-people" }, ...at, ...Array.from({ length: Math.max(0, total - at.length) }, () => man(null, "Libre"))));
}

function residents(v: GrowView): HTMLElement {
  const living = v.s.citizens.filter((z) => z.home === v.p.id), beds = bedsOf(v.s, v.rules, v.p);
  const work = (id: number | null) => v.rules.builds.find((b) => b.id === v.s.placed.find((q) => q.id === id)?.build)?.name ?? "Sans travail";
  return h("div", { class: "i2-grow-gauge" }, title("Habitants", `${living.length} / ${beds}`),
    h("div", { class: "i2-grow-people" }, ...living.map((z) => man("var(--i2-ink)", `${z.name} : ${work(z.job)}`)), ...Array.from({ length: Math.max(0, beds - living.length) }, () => man(null, "Lit libre"))),
    ...(living.length ? [h("small", {}, living.map((z) => z.name).join(", "))] : []));
}

function store(v: GrowView): HTMLElement {
  const full = v.p.store.reduce((n, x) => n + x.n, 0), max = capacityOf(v.def, v.p);
  return h("div", { class: "i2-grow-gauge" }, title("Réserve", `${full} / ${max}`),
    h("div", { class: "i2-grow-bar", attrs: { role: "progressbar", "aria-label": "Réserve" } }, h("i", { style: { width: `${max ? Math.min(100, full / max * 100) : 0}%` } })));
}

/** One segment for each unit it could ever have: done, ordered, free, and dim for what its level still blocks. */
function size(v: GrowView): HTMLElement {
  const done = sumUnits(v.p.grow!.done), ordered = sumUnits(v.units), cap = sizeOf(v.def, v.p), next = growSize(v.s, v.rules, v.p)?.next;
  return h("div", { class: "i2-grow-gauge" }, title("Taille", `${done}${ordered ? ` + ${ordered}` : ""} / ${cap}`),
    h("div", { class: "i2-grow-size" }, ...Array.from({ length: v.g.max }, (_, i) => h("i", { class: i < done ? "done" : i < done + ordered ? "ordered" : i >= cap ? "locked" : "" }))),
    ...(next ? levelLine(v, `jusqu'à ${next.max} parties`, next.cost, next.why) : []));
}

export function gauges(v: GrowView): HTMLElement {
  const houses = !!v.def.houses, depot = v.def.role === "depot";
  const works = v.parts.length > 0 || (!houses && !depot && v.g.kinds.some((k) => k.gives?.work));
  const first = [...(works ? [workers(v)] : []), ...(houses ? [residents(v)] : []), ...(depot ? [store(v)] : [])];
  const level = otherLevel(v);
  if (level.length) first.at(-1)?.append(...level);
  return h("div", { class: "i2-grow-gauges" }, ...first, size(v));
}
