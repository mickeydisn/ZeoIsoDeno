/// <reference lib="dom" />
/**
 * The part of a research building's window about research: the one running and why it waits, and the way to the next
 * age. It draws the two pure models (engine/game/researchWait.ts, ageGoal.ts) with the lines of a building's window.
 */
import { ageGoal, type AgeGoal, type NeededItem, type NeededResearch } from "@iso-engine/game/ageGoal.ts";
import { researchWait, type ResearchWait } from "@iso-engine/game/researchWait.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../dom.ts";

/** The research window, on this research (menus.ts listens). */
export const showResearch = (id?: string): void => void globalThis.dispatchEvent(new CustomEvent("zeoiso-research", { detail: id }));

const low = (t: string) => t.toLowerCase();
const time = (s: number) => s < 60 ? `${s} s` : `${Math.ceil(s / 60)} min`;

/** What to say of the research running, and whether something is to be done. */
export function waitText(w: ResearchWait): { text: string; bad: boolean } {
  const what = low(w.colours.find((c) => c.id === w.item)!.name), bad = (text: string) => ({ text, bad: true });
  switch (w.code) {
    case "runs": {
      const who = w.school === "work" ? "" : w.school === "empty" ? " Personne à l'étude : tu enseignes seul, depuis ton sac." : " Pas de lieu de savoir : tu enseignes depuis ton sac.";
      return { text: `Elle avance : encore ${time(w.seconds!)}.${who}`, bad: false };
    }
    case "coming": return { text: `Les porteurs apportent : ${what}.`, bad: false };
    case "to_come": return { text: `Les porteurs vont apporter : ${what}.`, bad: false };
    case "none": return bad(`Nulle part : ${what} (il en faut ${w.n}). Fabrique-en.`);
    case "no_school": return bad(`Pas de lieu de savoir. À prendre dans ton sac : ${what}. Tu enseignes toi-même.`);
    case "nobody": return bad("Personne à l'étude : mets-y quelqu'un.");
    case "off": return bad("L'étude est arrêtée : rallume-la.");
    case "no_carrier": return bad("Aucun porteur : pose un relais relié au lieu de savoir.");
    case "no_path_school": return bad("Aucun porteur n'arrive au lieu de savoir : pose un relais relié à lui.");
    case "no_path_source": return bad(`Trace un chemin de la réserve au lieu de savoir : ${what}.`);
  }
}

/** A bar with its words, as the pace of a building's window. */
const bar = (text: string, have: number, need: number) =>
  h("div", { class: "pace" }, h("div", { class: "fill" }, h("i", { style: { width: `${need ? Math.round(Math.min(1, have / need) * 100) : 100}%` } })), h("b", {}, text));

/** For each colour: used of needed, and where the rest lies. */
export const colourRows = (w: ResearchWait): HTMLElement[] => w.colours.map((c) =>
  h("div", { class: "research-colour" },
    bar(`${c.name} ${c.used} / ${c.need}`, c.used, c.need),
    h("p", { class: "bx-line" }, `Études ${c.school} · sac ${c.bag} · réserves ${c.depot}`)));

const link = (id: string, text: string, data: string) =>
  h("button", { type: "button", class: "bx-change", dataset: { [data]: id }, onclick: () => showResearch(id) }, text);

function current(s: GameState, rules: Rules): HTMLElement[] {
  const w = researchWait(s, rules), head = h("h3", {}, "Recherche en cours");
  if (!w) return [head, h("p", { class: "bx-line" }, "Rien pour l'instant."), h("button", { type: "button", class: "bx-change", dataset: { research: "" }, onclick: () => showResearch() }, "Choisir une recherche")];
  const { text, bad } = waitText(w);
  return [head, link(w.unlock, w.name, "research"), ...colourRows(w), h("p", { class: `bx-line research-wait${bad ? " bad" : ""}` }, text)];
}

/** Where a research on the way to the monument stands. */
function researchLine(r: NeededResearch): string {
  if (r.state === "running") return "en cours";
  if (r.state === "line") return `en file (${r.line})`;
  if (r.state === "startable") return "à lancer";
  const why = r.why!;
  return "age" in why ? `âge ${why.age}` : "auto" in why ? "vient toute seule" : `après : ${why.needs.join(", ")}`;
}

/** Where a missing material comes from. */
export function fromText(i: NeededItem): string {
  const f = i.from;
  const source = !f ? "" : f.kind === "made" ? f.name : f.kind === "recipe" ? `à fabriquer : ${f.name}` : f.kind === "bag" ? "à fabriquer dans ton sac" : "à ramasser";
  return [source, i.far ? `${i.far} en réserve trop loin` : ""].filter(Boolean).join(" · ");
}

/** Why the button is off, or what to know before pressing it. */
export function placeText(g: AgeGoal): string {
  const m = g.monument, why = m.place.why;
  if (m.state === "done") return `Monument bâti : ${m.name}.`;
  if (m.stage) return `Monument posé : étape ${m.stage.n} / ${m.stage.of}, ${Math.floor(m.stage.progress * 100)} %.${m.stage.waiting ? " Il attend ses matériaux." : " Bâtis-le."}`;
  if (why?.code === "closed") return "Fais d'abord la recherche qui l'ouvre.";
  if (why?.code === "near") return `Pose d'abord : ${m.near!.name}.`;
  if (why?.code === "bag") return `Pour le poser, dans ton sac : ${why.item} ${why.have} / ${why.need}.`;
  return m.near ? `À poser près de : ${m.near.name} (${m.near.radius} cases au plus).` : "";
}

/** The way to the next age in one line: what is ready of its researches and materials, or where the monument is. */
export function goalLine(g: AgeGoal): string {
  const ready = g.researches.filter((r) => r.state === "done").length + g.resources.filter((i) => i.have >= i.need).length;
  const m = g.monument, state = m.stage ? `posé, étape ${m.stage.n} / ${m.stage.of}` : m.state === "done" ? "bâti" : `${ready} / ${g.researches.length + g.resources.length} prêts`;
  return `${g.age === null ? "La fusée" : `Âge ${g.age}`} : ${m.name}, ${state}`;
}

/** The full part, under its title. */
export function goalRows(s: GameState, rules: Rules, g: AgeGoal, place: (build: string) => void): HTMLElement[] {
  const m = g.monument, done = g.researches.filter((r) => r.state === "done").length, todo = g.researches.filter((r) => r.state !== "done");
  return [
    h("p", { class: "bx-line" }, g.name.replace(" : ", " · ")),
    h("p", { class: "bx-line" }, `Monument à bâtir : ${m.name}`),
    ...(todo.length ? [h("p", { class: "bx-line" }, `Recherches : ${done} / ${g.researches.length}`), ...todo.map((r) => link(r.id, `${r.name} · ${researchLine(r)}`, "research"))] : []),
    ...g.resources.map((i) => bar(`${i.name} ${i.have} / ${i.need}`, i.have, i.need)),
    ...g.resources.filter((i) => i.have < i.need && fromText(i)).map((i) => h("p", { class: "bx-line" }, `${i.name} : ${fromText(i)}`)),
    h("p", { class: "bx-line" }, placeText(g)),
    ...(m.stage || m.state === "done" ? [] : [h("button", { type: "button", class: "bx-change", dataset: { monument: m.id }, disabled: !m.place.ok, title: m.place.ok ? "" : placeText(g), onclick: () => place(m.id) }, "Poser le monument")]),
  ];
}

export const goalTitle = (g: AgeGoal): string => g.age === null ? "La fin du voyage" : "Vers l'âge suivant";

function nextAge(s: GameState, rules: Rules, place: (build: string) => void): HTMLElement[] {
  const g = ageGoal(s, rules);
  return g ? [h("h3", {}, goalTitle(g)), ...goalRows(s, rules, g, place)] : [];
}

/** Both parts, for any building that teaches; `place` starts placing a build, as the build menu does. */
export const researchPanel = (s: GameState, rules: Rules, place: (build: string) => void): HTMLElement =>
  h("div", { class: "research-panel" }, ...current(s, rules), ...nextAge(s, rules, place));
