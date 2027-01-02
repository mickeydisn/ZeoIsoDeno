/** The tests: one button each, one at a time, with their progress, a stop button and the past results. */
import { h } from "../../../libs/web/dom.ts";
import { button, select } from "../../../libs/web/ui/controls.ts";
import type { RunInfo } from "../analysis/types.ts";
import type { Kind } from "../server/runs.ts";
import { quiet, title } from "./ui.ts";

export interface TestsState {
  kinds: Record<string, Kind>;
  running: RunInfo | null;
  history: RunInfo[];
}

const amounts: Record<string, number> = {};
const STATUS: Record<RunInfo["status"], string> = { "en cours": "alerte", ok: "ok", "à regarder": "alerte", erreur: "erreur", "arrêté": "quiet" };
const ERRORS = /\berror\b|erreur|refused|BLOQU|DIFF[ÉE]RENT|stuck at|Uncaught/i;

function output(r: RunInfo): Node {
  const errors = r.tail.filter((l) => ERRORS.test(l));
  return h("div", null,
    errors.length ? h("pre", { class: "erreur" }, errors.join("\n")) : "",
    h("pre", null, r.tail.join("\n") || "(rien encore)"), h("p", { class: "quiet" }, h("code", null, r.command)));
}

export function testsPage(t: TestsState, gameName: string, start: (kind: string, amount: number) => void, stop: () => void): Node[] {
  const busy = !!t.running;
  const out: Node[] = [h("h1", null, "Tests et simulations"), quiet(`Un seul à la fois, dans un processus à part, en priorité basse. Les tests sur une partie jouent une copie en mémoire. Partie choisie : ${gameName || "aucune"}.`)];
  if (t.running) out.push(title("En cours"), h("div", { class: "row" }, h("strong", null, t.running.title), h("span", null, `${t.running.seconds} s`), button("Arrêter", stop, { class: "danger solid" })), output(t.running));
  out.push(title("Lancer"), h("div", { class: "cards" }, ...Object.entries(t.kinds).map(([id, k]) => {
    const amount = amounts[id] ??= k.amounts?.[0] ?? 0;
    return h("div", { class: "card" }, h("b", null, k.title), h("p", { class: "quiet" }, k.text), h("div", { class: "row" },
      k.amounts ? select(k.amounts.map((n) => ({ value: String(n), label: `${n} ${k.unit}` })), String(amount), (v) => amounts[id] = Number(v)) : "",
      button("Lancer", () => start(id, amounts[id]), { class: "primary", disabled: busy || (k.needsSave && !gameName) })));
  })));
  out.push(title("Résultats gardés"), ...t.history.length ? t.history.map((r) => h("details", { dataset: { run: r.id } },
    h("summary", null, h("span", { class: STATUS[r.status] }, `${r.status} `), `${r.title}${r.save ? ` · ${r.save}` : ""} · ${r.started.slice(0, 16).replace("T", " ")} · ${r.seconds} s`), output(r))) : [quiet("Aucun test lancé.")]);
  return out;
}
