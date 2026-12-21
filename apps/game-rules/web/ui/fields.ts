/// <reference lib="dom" />
/** Les champs de formulaire liés au document : on tape, le document change, rien d'autre n'est touché. */
import { h } from "../../../../libs/web/dom.ts";
import type { Row } from "../types.ts";
import type { Ctx } from "./context.ts";

/** Une ligne de formulaire : un titre, le champ, une aide courte. */
export function field(label: string, control: HTMLElement, help = ""): HTMLElement {
  return h("label", { class: "field" }, h("span", { class: "label" }, label), control, help ? h("span", { class: "hint" }, help) : null);
}

export function textField(ctx: Ctx, obj: Row, key: string, o: { readonly?: boolean; area?: boolean } = {}): HTMLElement {
  const el = (o.area ? h("textarea", { rows: 3 }) : h("input", { type: "text" })) as HTMLInputElement;
  el.value = String(obj[key] ?? "");
  el.readOnly = !!o.readonly;
  el.spellcheck = false;
  el.addEventListener("input", () => {
    obj[key] = el.value;
    ctx.changed();
  });
  return el;
}

/** Un nombre. `optional` : vide = le champ disparaît du fichier. */
export function numberField(ctx: Ctx, obj: Row, key: string, o: { min?: number; max?: number; step?: number; optional?: boolean } = {}): HTMLInputElement {
  const el = h("input", { type: "number", step: String(o.step ?? 1), inputMode: "decimal" }) as HTMLInputElement;
  if (o.min !== undefined) el.min = String(o.min);
  if (o.max !== undefined) el.max = String(o.max);
  el.value = obj[key] === undefined || obj[key] === null ? "" : String(obj[key]);
  el.addEventListener("input", () => {
    if (el.value === "") {
      if (o.optional) {
        delete obj[key];
        ctx.changed();
      }
      return;
    }
    const v = Number(el.value);
    if (Number.isFinite(v)) {
      obj[key] = v;
      ctx.changed();
    }
  });
  return el;
}

/** Une liste déroulante. Une valeur qui n'est pas dans la liste est gardée, marquée « inconnu ». */
export function selectField(ctx: Ctx, obj: Row, key: string, options: [string, string][], o: { rerender?: boolean; blank?: string } = {}): HTMLSelectElement {
  const sel = h("select") as HTMLSelectElement;
  const cur = obj[key] === undefined ? "" : String(obj[key]);
  if (o.blank !== undefined) sel.append(h("option", { value: "" }, o.blank));
  const known = options.some(([v]) => v === cur);
  if (!known && cur !== "") sel.append(h("option", { value: cur }, `${cur} (inconnu)`));
  for (const [v, label] of options) sel.append(h("option", { value: v }, label));
  sel.value = cur;
  sel.addEventListener("change", () => {
    if (sel.value === "" && o.blank !== undefined) delete obj[key];
    else obj[key] = sel.value;
    if (o.rerender) ctx.rerender();
    else ctx.changed();
  });
  return sel;
}

export function checkField(ctx: Ctx, label: string, checked: boolean, onSet: (on: boolean) => void): HTMLElement {
  const box = h("input", { type: "checkbox", checked }) as HTMLInputElement;
  box.addEventListener("change", () => {
    onSet(box.checked);
    ctx.changed();
  });
  return h("label", { class: "check" }, box, label);
}

/**
 * Le pli « Autres champs (JSON) » : tout ce que la ligne a en plus des champs connus de la page.
 * Rien n'est effacé ; on peut les modifier ici.
 */
export function extrasFold(ctx: Ctx, row: Row, known: string[]): HTMLElement {
  const pick = () => Object.fromEntries(Object.entries(row).filter(([k]) => !known.includes(k)));
  const extras = pick();
  const area = h("textarea", { rows: 4, spellcheck: false, class: "mono" }) as HTMLTextAreaElement;
  area.value = JSON.stringify(extras, null, 2);
  const msg = h("p", { class: "hint" }, Object.keys(extras).length ? "Des champs que cette page ne connaît pas : ils sont gardés." : "Rien en plus pour l'instant.");
  area.addEventListener("input", () => {
    try {
      const v = JSON.parse(area.value || "{}");
      if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("il faut un objet { ... }");
      for (const k of Object.keys(pick())) delete row[k];
      for (const [k, val] of Object.entries(v)) if (!known.includes(k)) row[k] = val;
      msg.textContent = "Champs en plus enregistrés dans la fiche.";
      msg.classList.remove("bad");
      ctx.changed();
    } catch (e) {
      msg.textContent = `JSON pas valide : ${(e as Error).message}`;
      msg.classList.add("bad");
    }
  });
  const fold = h("details", { class: "fold" }, h("summary", {}, "Autres champs (JSON)", Object.keys(extras).length ? h("span", { class: "count" }, String(Object.keys(extras).length)) : null), area, msg);
  if (Object.keys(extras).length) fold.open = true;
  return fold;
}
