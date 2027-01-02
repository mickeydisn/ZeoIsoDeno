/// <reference lib="dom" />
/** L'éditeur d'une liste d'objets avec un nombre : [{ id, n }]. Sert aux coûts, aux ingrédients, aux résultats. */
import { h } from "../../../../libs/web/dom.ts";
import type { Row } from "../types.ts";
import type { Ctx } from "./context.ts";
import { iconImg } from "./itemIcons.ts";

/** Une liste déroulante d'objets. Un objet inconnu du fichier reste choisi, marqué « inconnu ». */
export function itemSelect(ctx: Ctx, value: string, onPick: (id: string) => void): HTMLSelectElement {
  const ids = ctx.usable.items?.map((i: Row) => i.id) ?? [];
  const sel = h("select", { attrs: { "aria-label": "Item" } });
  const opts = ids.includes(value) ? ids : [...ids, value];
  for (const id of opts) {
    const name = ctx.rules.items.find((i) => i.id === id)?.name ?? id;
    sel.append(h("option", { value: id, selected: id === value }, ids.includes(id) ? name : `${id} (unknown)`));
  }
  sel.addEventListener("change", () => onPick(sel.value));
  return sel;
}

/**
 * `list` est le tableau du document : il est modifié en place.
 * `attach` : the list is not in the document yet; puts it there before the first add.
 * `single` : une seule ligne (un résultat), sans boutons pour ajouter ou retirer.
 */
export function stackEditor(ctx: Ctx, list: Row[], opts: { addLabel?: string; single?: boolean; attach?: () => void } = {}): HTMLElement {
  const box = h("div", { class: "stack-editor" });
  list.forEach((s, i) => {
    const icon = h("span", { class: "stack-icon" }, iconImg(String(s.id)));
    const sel = itemSelect(ctx, String(s.id), (id) => {
      s.id = id;
      icon.replaceChildren(iconImg(id));
      ctx.changed();
    });
    const n = h("input", { type: "number", min: "1", step: "1", value: String(s.n), attrs: { "aria-label": "Count" } }) as HTMLInputElement;
    n.addEventListener("input", () => {
      const v = Number(n.value);
      if (Number.isFinite(v) && n.value !== "") {
        s.n = v;
        ctx.changed();
      }
    });
    const row = h("div", { class: "stack-row" }, icon, h("span", { class: "times" }, "×"), n, sel);
    if (!opts.single) {
      row.append(h("button", {
        type: "button", class: "danger icon-btn", title: "Remove this line", onclick: () => {
          list.splice(i, 1);
          ctx.rerender();
        },
      }, "✕"));
    }
    box.append(row);
  });
  if (!opts.single) {
    box.append(h("button", {
      type: "button", class: "add-btn", onclick: () => {
        const first = ctx.usable.items?.[0]?.id ?? "";
        opts.attach?.();
        list.push({ id: first, n: 1 });
        ctx.rerender();
      },
    }, `＋ ${opts.addLabel ?? "Add an item"}`));
  }
  return box;
}
