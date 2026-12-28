/// <reference lib="dom" />
/**
 * The state of the current age. Compact in the research window: one line, the steps and the one thing to do now. In
 * full (over the tree, in a research building's tab, in the town window): what is still missing, one line each, what is
 * done as a count.
 */
import { ageGoal } from "@iso-engine/game/ageGoal.ts";
import { monumentsOf, nameOf, unlockOf } from "@iso-engine/game/rules.ts";
import type { AgeGoal } from "@iso-engine/game/ageGoal.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { iconUrl } from "../../itemIcons.ts";
import { type Act, type AgeView, ageView, makerOf, monumentSays, researchSays } from "./ageModel.ts";
import { button, pic } from "./parts.ts";
import { buildUrl, unlockPicture } from "./pictures.ts";
import { fromText, placeText, showMonument } from "./text.ts";

export interface AgeActions {
  /** Shows a research. */
  open(id: string): void;
  build(id: string): void;
  /** The game's actions; without it, a research is chosen in the window. */
  send?(action: Action): void;
  /** The compact strip: shows the whole of it. */
  detail?(): void;
  /** A research already on the screen beside it: it is not said twice. */
  shown?: string;
}

function run(on: AgeActions, a: Act): void {
  if (a.do === "build") on.build(a.id);
  else if (a.do === "monument") showMonument(a.id);
  else if (a.do === "open" || !on.send) on.open(a.id);
  else on.send({ type: a.do === "start" ? "research" : "study", unlock: a.id });
}

const act = (on: AgeActions, a: Act): HTMLElement => {
  const b = !on.send && (a.do === "start" || a.do === "study") ? { ...a, do: "open" as const, label: "Voir" } : a;
  return button(b.label, () => run(on, b), b.do === "open" ? "" : "sv-go", { act: b.do, id: b.id, k: `sv:act:${b.id}` });
};

const buildPic = (rules: Rules, id: string): string => {
  const b = rules.builds.find((x) => x.id === id);
  return b ? buildUrl(b) : iconUrl("ui_build");
};

/** One bar for all the steps of the age, and how many are done. */
function progress(v: AgeView): HTMLElement[] {
  const done = v.steps.filter((c) => c === "on").length;
  return [
    h("span", { class: "sv-bar sv-steps" }, h("i", { style: { width: `${Math.round(done / v.steps.length * 100)}%` } })),
    h("b", { class: "sv-count" }, `${done} / ${v.steps.length}`),
  ];
}

const title = (v: AgeView) => v.title.replace("→ Âge ", "→ ");

function compact(v: AgeView, on: AgeActions): HTMLElement {
  const n = v.next;
  return h("section", { class: "sv sv-age sv-strip" },
    h("button", { type: "button", class: "sv-title", title: `${v.name} : voir le détail`, dataset: { detail: "1" }, onclick: () => on.detail?.() }, h("b", {}, title(v)), ...progress(v)),
    h("span", { class: `sv-todo ${n.bad ? "sv-bad" : ""}`, title: n.sub }, n.title),
    // the panel beside already has this button
    n.act && n.act.id !== on.shown ? act(on, n.act) : null);
}

/** A thing still to do: its picture, its name, a few words, and a button when it can be done from here. */
function row(url: string, name: string, note: string, doing: HTMLElement | null, open?: () => void, cls = "", data: Record<string, string> = {}): HTMLElement {
  const inside = [pic(url), h("span", { class: "sv-t" }, h("b", {}, name), note ? h("small", {}, note) : null)];
  return h("div", { class: `sv-row ${cls}`, dataset: data },
    open ? h("button", { type: "button", class: "sv-open", dataset: { k: `sv:row:${name}`, ...data }, onclick: open }, ...inside) : h("span", { class: "sv-open" }, ...inside),
    doing);
}

const stateWord = ({ monument: m }: AgeGoal): string => m.state === "done" ? "Bâti" : m.stage ? "En chantier" : m.state === "closed" ? "Fermé" : m.place.ok ? m.block ? "À commander" : "Prêt à poser" : "À préparer";

function monumentRow(s: GameState, rules: Rules, g: AgeGoal, on: AgeActions): HTMLElement {
  const m = g.monument;
  // a block of a quarter: its stage and what it misses, and the way there
  if (m.block && m.state !== "done" && m.state !== "closed") {
    const see = m.block.id === undefined ? null : button("Voir", () => showMonument(m.id), "sv-go", { monument: m.id, k: `sv:monument:${m.id}` });
    return row(buildPic(rules, m.id), m.name, monumentSays(s, rules, g), see);
  }
  // nothing to press while it cannot be placed: the line says why
  const place = m.stage || m.state === "done" || !m.place.ok ? null : button("Poser le monument", () => on.build(m.id), "sv-go", { monument: m.id, k: `sv:monument:${m.id}` });
  // closed: the row leads to the research that opens it
  const gate = m.state === "closed" ? rules.unlocks.find((u) => u.effects.builds?.includes(m.id)) : undefined;
  return row(buildPic(rules, m.id), m.name, m.state === "done" ? "Bâti." : placeText(g), place, gate ? () => on.open(gate.id) : undefined, place ? "sv-can" : "", gate ? { research: gate.id } : {});
}

function full(s: GameState, rules: Rules, v: AgeView, on: AgeActions): HTMLElement {
  const g = v.goal, m = g.monument;
  const todo = g.researches.filter((r) => r.state !== "done" && r.id !== on.shown);
  const now = todo.filter((r) => r.state !== "waiting"), later = todo.length - now.length;
  const researches = now.map((r) => {
    const u = unlockOf(rules, r.id)!;
    const a: Act | null = r.state === "startable" ? (s.research ? { do: "study", id: r.id, label: "Ensuite" } : { do: "start", id: r.id, label: "Chercher" }) : null;
    return row(unlockPicture(rules, u), r.name, r.state === "startable" ? "" : researchSays(r), a ? act(on, a) : null, () => on.open(r.id), a ? "sv-can" : "", { research: r.id });
  });
  const goods = g.resources.filter((i) => i.have < i.need).map((i) => {
    const maker = makerOf(s, rules, i);
    return row(iconUrl(i.id), `${nameOf(rules, i.id)} ${i.have} / ${i.need}`, fromText(i), maker && maker.act.id !== on.shown ? act(on, maker.act) : null, undefined, maker?.act.do === "build" ? "sv-can" : "", { from: i.id });
  });
  // an age may ask several monuments, in any order: each has its row and its state
  const monuments = [g, ...monumentsOf(rules, s.age + 1).filter((b) => b.id !== m.id).map((b) => ageGoal(s, rules, b)!)].sort((a, b) => a.monument.id.localeCompare(b.monument.id));
  const rows = monuments.map((one) => monumentRow(s, rules, one, on));
  const states = monuments.length > 1 ? monuments.map((one) => `${one.monument.name} : ${stateWord(one).toLowerCase()}`).join(" · ") : `Monument : ${v.monument.toLowerCase()}`;
  return h("section", { class: "sv sv-age sv-age-full" },
    h("div", { class: "sv-top" }, h("h3", { class: "sv-h2" }, title(v)), h("small", {}, v.name)),
    h("div", { class: "sv-top" }, ...progress(v)),
    h("p", { class: "sv-says" }, `Recherches ${v.researches.done} / ${v.researches.all} · Ressources ${v.resources.met} / ${v.resources.all} · ${states}`),
    h("div", { class: "sv-list" }, ...researches, later ? h("p", { class: "sv-says" }, later === 1 ? "Puis 1 autre recherche." : `Puis ${later} autres recherches.`) : null, ...goods, ...rows));
}

export function ageProgress(s: GameState, rules: Rules, variant: "compact" | "full", on: AgeActions): HTMLElement {
  const v = ageView(s, rules);
  if (!v) return h("section", { class: `sv sv-age ${variant === "compact" ? "sv-strip" : "sv-age-full"}` }, h("p", {}, "Le dernier âge est atteint."));
  return variant === "compact" ? compact(v, on) : full(s, rules, v, on);
}
