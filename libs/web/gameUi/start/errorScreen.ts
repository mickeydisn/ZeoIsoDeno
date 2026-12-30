/// <reference lib="dom" />
/** A clear screen when something is wrong: what happened, reload, and keep the save in a file. */
import { h } from "../../dom.ts";
import { gameStore, type KeyedStore } from "../games/packedStore.ts";
import { body, foot, head, sheet } from "../menus/pieces.ts";
import { button, note } from "../kit/pieces.ts";

export type ProblemKind = "webgl" | "save" | "crash" | "full" | "tabs";

export const PROBLEMS: Record<ProblemKind, { title: string; text: string }> = {
  webgl: { title: "La 3D ne démarre pas", text: "Ton navigateur ou ta carte graphique ne permet pas WebGL 2. Essaie un navigateur récent (Edge, Chrome, Firefox) et vérifie que l'accélération graphique est activée." },
  save: { title: "Sauvegarde abîmée", text: "La partie gardée dans ce navigateur ne peut pas être lue. Elle n'est pas effacée : garde-la dans un fichier avant de commencer une nouvelle partie." },
  full: { title: "La partie n'est pas enregistrée", text: "Le navigateur n'a plus de place. Ta dernière sauvegarde est intacte. Garde la partie dans un fichier, ou efface une vieille partie dans « Mes parties »." },
  tabs: { title: "Jeu ouvert deux fois", text: "Cette partie a été enregistrée dans un autre onglet. Ferme-le, ou recharge ici pour reprendre sa partie." },
  crash: { title: "Le jeu a rencontré un problème", text: "Recharge la page pour reprendre. Ta partie est gardée dans ce navigateur." },
};

/** True when the browser can draw the 3D world. */
export interface ProblemAction {
  label: string;
  run(): void;
}

/** The text of every save of the games kept (normal and set aside), for the export file. */
export function savesText(store: KeyedStore): string {
  const out: Record<string, string> = {};
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith("zeoiso-partie")) out[key] = store.getItem(key) ?? "";
  }
  return JSON.stringify(out, null, 1);
}

export function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = h("a", { href: url, attrs: { download: name } }) as HTMLAnchorElement;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Shows the screen over everything; one at a time. "crash" and "save" can be closed to go on. */
export function showProblem(kind: ProblemKind, detail = "", host: HTMLElement = document.body, store: KeyedStore = gameStore(), actions: ProblemAction[] = []): HTMLElement {
  const old = host.querySelector<HTMLElement>("[data-problem]");
  if (old) return old;
  const p = PROBLEMS[kind];
  const layer = h("div", { class: "ui layer veil problem", dataset: { problem: kind }, attrs: { role: "alertdialog", "aria-label": p.title } });
  layer.append(sheet("", head(p.title),
    body(note(p.text, ""), detail ? h("pre", {}, detail.slice(0, 400)) : null),
    foot(
      ...actions.map((a) => button({ text: a.label, press: () => (layer.remove(), a.run()) })),
      button({ text: "Recharger", press: () => location.reload() }),
      kind === "webgl" || kind === "full" || kind === "tabs" ? null : button({ text: "Exporter la sauvegarde", press: () => download("zeoiso-sauvegardes.json", savesText(store)) }),
      kind === "webgl" ? null : button({ text: "Continuer", kind: "go", press: () => layer.remove() }))));
  host.append(layer);
  return layer;
}
