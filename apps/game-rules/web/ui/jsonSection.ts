/// <reference lib="dom" />
/**
 * Une partie en zone de texte JSON (Cueillette, Objectifs, Âges, Textes, tout le fichier).
 * Le texte est contrôlé à chaque frappe : s'il est faux, le document ne bouge pas et on le dit.
 */
import { h } from "../../../../libs/web/dom.ts";

export function jsonSection(o: {
  title: string;
  hint: string;
  get: () => unknown;
  /** Reçoit le JSON lu. */
  set: (v: unknown) => void;
  /** Dit à la page si le texte est faux (« » : il est bon). */
  onError: (message: string) => void;
}): HTMLElement {
  const area = h("textarea", { class: "json-area mono", spellcheck: false, "aria-label": o.title }) as HTMLTextAreaElement;
  area.value = JSON.stringify(o.get(), null, 2);
  const msg = h("p", { class: "json-msg hint" }, "Le texte est contrôlé à chaque frappe.");
  area.addEventListener("input", () => {
    try {
      const v = JSON.parse(area.value);
      o.onError("");
      msg.textContent = "JSON valide.";
      msg.classList.remove("bad");
      o.set(v);
    } catch (e) {
      o.onError((e as Error).message);
      msg.textContent = `JSON pas valide : ${(e as Error).message}`;
      msg.classList.add("bad");
    }
  });
  return h("div", { class: "json-section" }, h("p", { class: "hint" }, o.hint), area, msg);
}
