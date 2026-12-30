/// <reference lib="dom" />
/** Under the tree: what the colours and marks mean, and the filters by what a research is. */
import { h } from "../../dom.ts";
import { choices, key } from "../kit/pieces.ts";
import { GIVES, type Mark, MARKS } from "./kinds.ts";
import { givesSign, sign } from "./parts.ts";

export function legend(filter: (k: Mark) => void): { el: HTMLElement; lit(only: Mark | null): void } {
  const filters = choices(MARKS.map(([id, label]) => ({ id, label, title: `Ne montrer que : ${label}` })), null, filter, "brings");
  const keys = [...filters.children] as HTMLElement[];
  keys.forEach((b, i) => b.append(sign(MARKS[i][0] === "quarter" ? null : MARKS[i][0] as Exclude<Mark, "quarter">, MARKS[i][0] === "quarter")));
  return {
    el: h("div", { class: "ui-row wrap kn-legend" },
      key([["var(--known-hi)", "Connue"], ["var(--blue)", "En cours"], ["var(--gold)", "À lancer"], ["var(--off)", "Bloquée"]]),
      h("div", { class: "ui-key" }, ...GIVES.map(([g, text]) => h("span", {}, givesSign(g), text))),
      key([["var(--gold)", "Il faut avant"], ["var(--blue)", "Ça mène à"]]),
      filters),
    lit(only) {
      for (const b of keys) {
        const on = b.dataset.brings === only;
        b.className = on ? "on" : "";
        b.setAttribute("aria-pressed", String(on));
      }
    },
  };
}
