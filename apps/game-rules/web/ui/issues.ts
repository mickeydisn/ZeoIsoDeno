/// <reference lib="dom" />
/** La boîte « À corriger » (erreurs qui bloquent) et « À regarder » (avertissements). */
import { h } from "../../../../libs/web/dom.ts";
import type { BalanceIssue } from "../../../../libs/engine/game/chain.ts";
import { frenchProblem } from "../../problemsFr.ts";
import type { Doc, SectionId } from "../types.ts";

export interface Where {
  section: SectionId;
  index?: number;
}

/** De quelle fiche parle un problème de checkRules ? (`builds[3].cost` -> Bâtiments, ligne 3) */
export function locate(problem: string, doc: Doc): Where {
  const m = problem.match(/^(items|recipes|builds|unlocks|harvest|objectives|ages)\[(\d+)\]/);
  if (m) return { section: m[1] as SectionId, index: Number(m[2]) };
  if (problem.startsWith("settings")) return { section: "settings" };
  if (problem.startsWith("texts")) return { section: "texts" };
  const o = problem.match(/^(item|build|recipe|unlock) (\S+?)[:\s]/);
  if (o) {
    const section = ({ item: "items", build: "builds", recipe: "recipes", unlock: "unlocks" } as const)[o[1] as "item"];
    const i = (doc[section] ?? []).findIndex((r: { id: string }) => r.id === o[2]);
    return { section, index: i >= 0 ? i : undefined };
  }
  if (problem.startsWith("objective")) return { section: "objectives" };
  if (problem.startsWith("age")) return { section: "ages" };
  return { section: "all" };
}

/** Où ouvrir un avertissement de balanceIssues. */
export function locateIssue(i: BalanceIssue, doc: Doc): Where {
  const idx = (doc[i.section] ?? []).findIndex((r: { id: string }) => r.id === i.id);
  return { section: i.section, index: idx >= 0 ? idx : undefined };
}

export function renderIssues(box: HTMLElement, o: { problems: string[]; warnings: BalanceIssue[]; jsonError: string; doc: Doc; problemDoc: Doc; go: (w: Where, doc: Doc) => void }): void {
  const count = o.problems.length + (o.jsonError ? 1 : 0);
  box.querySelector("#issueCount")!.textContent = `${count} à corriger · ${o.warnings.length} à regarder`;
  box.querySelector("#issueCount")!.classList.toggle("has-errors", count > 0);
  const list = box.querySelector("#issueList")!;
  list.replaceChildren();
  if (o.jsonError) list.append(h("li", { class: "err" }, h("span", { class: "tag" }, "À corriger"), `JSON pas valide : ${o.jsonError}`));
  for (const p of o.problems) {
    list.append(h("li", { class: "err" },
      h("button", { type: "button", class: "link", onclick: () => o.go(locate(p, o.problemDoc), o.problemDoc) }, h("span", { class: "tag" }, "À corriger"), frenchProblem(p, o.problemDoc))));
  }
  for (const w of o.warnings) {
    list.append(h("li", { class: "warn" },
      h("button", { type: "button", class: "link", onclick: () => o.go(locateIssue(w, o.doc), o.doc) }, h("span", { class: "tag" }, "À regarder"), w.text)));
  }
  if (!list.children.length) list.append(h("li", { class: "ok" }, "Tout est bon : rien à corriger."));
}
