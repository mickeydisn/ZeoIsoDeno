/// <reference lib="dom" />
/**
 * Les fiches : un formulaire par sorte de ligne (objet, recette, bâtiment, recherche) et les réglages.
 * Chaque fiche rend { el, calc } : `el` est le formulaire (dessiné une fois), `calc` refait la boîte
 * « Calculé » à chaque frappe (le formulaire garde sa place, le curseur aussi).
 */
import { h } from "../../../../libs/web/dom.ts";
import type { Row, SectionId } from "../types.ts";
import type { Ctx } from "./context.ts";
import { itemName, shownSources } from "./context.ts";
import { checkField, extrasFold, field, numberField, selectField, textField } from "./fields.ts";
import { iconImg } from "./itemIcons.ts";
import { fr, num, ROLES, roleLabel, SETTINGS } from "./labels.ts";
import { itemSelect, stackEditor } from "./stackEditor.ts";

export interface Form {
  el: HTMLElement;
  calc: () => void;
}

/** Une pile « 3 × icône Bois » en ligne. */
export function stackLine(ctx: Ctx, stacks: Row[] | undefined): HTMLElement {
  const box = h("span", { class: "stack-line" });
  for (const s of stacks ?? []) {
    box.append(h("span", { class: "stack-chip", title: itemName(ctx, s.id) }, iconImg(String(s.id), 22), h("b", {}, `${s.n}`)));
  }
  if (!stacks?.length) box.append(h("span", { class: "hint" }, "rien"));
  return box;
}

const calcBox = () => h("div", { class: "calc" });
const row = (label: string, ...kids: (Node | string)[]) => h("div", { class: "calc-row" }, h("span", { class: "label" }, label), h("span", { class: "val" }, ...kids));

// ---------- objets ----------
function itemForm(ctx: Ctx, r: Row): Form {
  const box = calcBox();
  const calc = () => {
    const c = ctx.chain.items.find((i) => i.id === r.id);
    box.replaceChildren(
      row("Fait par", c?.sources.length ? shownSources(c.sources).map((s) => `${s.label} (${num(s.perMin)}/min)`).join(" · ") : "personne"),
      row("Sert à", c?.uses.length ? c.uses.map((u) => u.label).join(" · ") : "rien"),
    );
  };
  const tool = checkField(ctx, "C'est un outil (on l'a une fois, il ne prend pas de place)", !!r.tool, (on) => {
    if (on) r.tool = true;
    else delete r.tool;
  });
  const el = h("div", { class: "form" },
    field("Nom", textField(ctx, r, "name"), "Le nom que le joueur lit."),
    field("Identifiant", textField(ctx, r, "id", { readonly: true }), "Ne change plus après la création."),
    field("Taille d'une pile", numberField(ctx, r, "stack", { min: 1, max: 9999 }), "Combien tiennent dans une case du sac."),
    tool, h("div", { class: "sec" }, "Calculé"), box, extrasFold(ctx, r, ["id", "name", "stack", "tool"]));
  return { el, calc };
}

// ---------- recettes ----------
function recipeForm(ctx: Ctx, r: Row): Form {
  const box = calcBox();
  const tables = (ctx.usable.builds ?? []).filter((b: Row) => b.role === "table").map((b: Row): [string, string] => [b.id, b.name]);
  const calc = () => {
    const per = r.seconds > 0 ? (r.out?.n ?? 1) * 60 / r.seconds : 0;
    box.replaceChildren(row("Pièces par minute", `${fr(per)} ${itemName(ctx, r.out?.id)}`), row("Résumé", stackLine(ctx, r.in), " → ", stackLine(ctx, r.out ? [r.out] : [])));
  };
  const el = h("div", { class: "form" },
    field("Nom", textField(ctx, r, "name")),
    field("Identifiant", textField(ctx, r, "id", { readonly: true }), "Ne change plus après la création."),
    field("Où on la fabrique", selectField(ctx, r, "at", [["hand", "À la main, partout"], ...tables]), "À la main, ou près d'un établi."),
    h("div", { class: "sec" }, "Ingrédients"), stackEditor(ctx, r.in ??= []),
    h("div", { class: "sec" }, "Résultat"), stackEditor(ctx, [r.out ??= { id: ctx.usable.items?.[0]?.id ?? "", n: 1 }], { single: true }),
    field("Temps", numberField(ctx, r, "seconds", { min: 0.1, step: 0.5 }), "En secondes, pour en faire une."),
    h("div", { class: "sec" }, "Calculé"), box, extrasFold(ctx, r, ["id", "name", "at", "in", "out", "seconds"]));
  return { el, calc };
}

// ---------- bâtiments ----------
function buildForm(ctx: Ctx, r: Row): Form {
  const box = calcBox();
  const role = String(r.role ?? "other");
  const names = (list: string[]): [string, string][] => list.map((n) => [n, n]);
  const parts: (Node | null)[] = [
    field("Nom", textField(ctx, r, "name")),
    field("Identifiant", textField(ctx, r, "id", { readonly: true }), "Ne change plus après la création."),
    field("Rôle", selectField(ctx, r, "role", ROLES, { rerender: true }), "À quoi il sert dans le jeu."),
    field("Plan du bâtiment", selectField(ctx, r, "building", names(ctx.server.buildings)), "Sa forme (éditeur de bâtiments)."),
    field("Aspect", selectField(ctx, r, "look", names(ctx.server.looks)), "Ses couleurs et ses modèles."),
    h("div", { class: "field-row" },
      field("Âge", numberField(ctx, r, "age", { min: 1, max: 99 }), "Ouvert à partir de cet âge."),
      field("Pose", numberField(ctx, r, "seconds", { min: 0.5, step: 0.5 }), "Secondes de travail à la main.")),
    h("div", { class: "sec" }, "Coût"), stackEditor(ctx, r.cost ??= []),
  ];
  if (role === "home" || role === "house" || r.houses !== undefined) {
    parts.push(field("Places pour habitants", numberField(ctx, r, "houses", { min: 1, optional: true })));
  }
  if (role === "depot" || r.capacity !== undefined) {
    parts.push(field("Capacité", numberField(ctx, r, "capacity", { min: 1, optional: true }), "Combien de pièces au total."));
  }
  if (role === "post" || r.extractor) {
    const x = (r.extractor ??= { item: ctx.usable.items?.[0]?.id ?? "", perMin: 10, need: 4, radius: 5 });
    parts.push(
      h("div", { class: "sec" }, "Poste : ce qu'il récolte"),
      field("Objet", itemSelect(ctx, String(x.item), (id) => { x.item = id; ctx.changed(); }), "Ce que l'habitant rapporte."),
      h("div", { class: "field-row" },
        field("Débit", numberField(ctx, x, "perMin", { min: 0.1, step: 0.5 }), "Pièces par minute."),
        field("Plantes", numberField(ctx, x, "need", { min: 1 }), "Au moins autour."),
        field("Rayon", numberField(ctx, x, "radius", { min: 1 }), "En cases.")),
      field("Code du refus", textField(ctx, x, "fewCode"), "Le texte montré s'il manque des plantes."),
    );
  }
  if (r.workshop) {
    const w = r.workshop;
    parts.push(
      h("div", { class: "sec" }, "Atelier : ce qu'il transforme"),
      h("div", { class: "hint" }, "Entrées"), stackEditor(ctx, w.in ??= []),
      h("div", { class: "hint" }, "Sorties"), stackEditor(ctx, w.out ??= []),
      h("div", { class: "field-row" },
        field("Temps", numberField(ctx, w, "seconds", { min: 0.5, step: 0.5 }), "Secondes par tour."),
        field("Tas d'entrée", numberField(ctx, w, "inCap", { min: 1 })),
        field("Tas de sortie", numberField(ctx, w, "outCap", { min: 1 }))),
    );
  } else if (role === "other" || role === "table") {
    parts.push(h("button", {
      type: "button", class: "add-btn", onclick: () => {
        const first = ctx.usable.items?.[0]?.id ?? "";
        r.workshop = { in: [{ id: first, n: 1 }], out: [{ id: first, n: 1 }], seconds: 10, inCap: 12, outCap: 12 };
        ctx.rerender();
      },
    }, "＋ En faire un atelier"));
  }
  parts.push(
    h("div", { class: "field-row" },
      field("Nombre maximum", numberField(ctx, r, "max", { min: 1, optional: true }), "Vide : pas de limite."),
      field("Donne l'âge", numberField(ctx, r, "ageUp", { min: 1, optional: true }), "Quand il est bâti.")),
  );
  const calc = () => {
    const c = ctx.chain.builds.find((b) => b.id === r.id);
    const kids: HTMLElement[] = [];
    if (r.extractor) kids.push(row("Débit", `${num(r.extractor.perMin)} ${itemName(ctx, r.extractor.item)} par minute`));
    if (r.workshop) {
      for (const o of r.workshop.out ?? []) if (r.workshop.seconds > 0) kids.push(row("Fabrique", `${fr(o.n * 60 / r.workshop.seconds)} ${itemName(ctx, o.id)} par minute`));
      for (const s of r.workshop.in ?? []) if (r.workshop.seconds > 0) kids.push(row("Consomme", `${fr(s.n * 60 / r.workshop.seconds)} ${itemName(ctx, s.id)} par minute`));
    }
    for (const q of ctx.chain.ratios.filter((x) => x.workshop === r.id)) {
      kids.push(row("Il faut", `${fr(q.exact)} × ${q.supplier} (donc ${q.count})`));
    }
    kids.push(row("Rôle", roleLabel(role)));
    kids.push(row("Coût en matières brutes", stackLine(ctx, c?.raw)));
    box.replaceChildren(...kids);
  };
  parts.push(h("div", { class: "sec" }, "Calculé"), box, extrasFold(ctx, r, ["id", "name", "building", "look", "cost", "role", "age", "seconds", "houses", "capacity", "max", "ageUp", "extractor", "workshop"]));
  return { el: h("div", { class: "form" }, ...parts), calc };
}

// ---------- recherches ----------
function unlockForm(ctx: Ctx, r: Row): Form {
  const box = calcBox();
  const e = (r.effects ??= {});
  const builds: Row[] = ctx.usable.builds ?? [];
  const checks = h("div", { class: "checks" });
  for (const b of builds) {
    checks.append(checkField(ctx, b.name, (e.builds ?? []).includes(b.id), (on) => {
      const set = new Set<string>(e.builds ?? []);
      if (on) set.add(b.id);
      else set.delete(b.id);
      if (set.size) e.builds = [...set];
      else delete e.builds;
    }));
  }
  const calc = () => {
    const c = ctx.chain.unlocks.find((u) => u.id === r.id);
    box.replaceChildren(row("Coût en matières brutes", stackLine(ctx, c?.raw)));
  };
  const el = h("div", { class: "form" },
    field("Nom", textField(ctx, r, "name")),
    field("Identifiant", textField(ctx, r, "id", { readonly: true }), "Ne change plus après la création."),
    field("Explication", textField(ctx, r, "text", { area: true }), "Ce que le joueur lit."),
    h("div", { class: "sec" }, "Coût"), stackEditor(ctx, r.cost ??= []),
    field("Temps par pièce", numberField(ctx, r, "seconds", { min: 0.5, step: 0.5 }), "Secondes pour utiliser une pièce."),
    h("div", { class: "sec" }, "Ce que ça change"),
    h("div", { class: "field-row" },
      field("Charge des porteurs", numberField(ctx, e, "carry", { min: 1, optional: true })),
      field("Cases du sac", numberField(ctx, e, "bag", { min: 1, optional: true }))),
    h("div", { class: "hint" }, "Bâtiments qui s'ouvrent"), checks,
    h("div", { class: "sec" }, "Calculé"), box, extrasFold(ctx, r, ["id", "name", "text", "cost", "seconds", "effects"]));
  return { el, calc };
}

export function rowForm(section: SectionId, ctx: Ctx, r: Row): Form | null {
  switch (section) {
    case "items": return itemForm(ctx, r);
    case "recipes": return recipeForm(ctx, r);
    case "builds": return buildForm(ctx, r);
    case "unlocks": return unlockForm(ctx, r);
    default: return null;
  }
}

// ---------- réglages (au milieu de la page) ----------
export function settingsForm(ctx: Ctx): HTMLElement {
  const s = (ctx.doc.settings ??= {});
  const grid = h("div", { class: "settings-grid" });
  for (const d of SETTINGS) {
    grid.append(field(`${d.label} (${d.unit})`, numberField(ctx, s, d.key, { min: d.min, max: d.max, step: d.step }), d.help));
  }
  const names = h("input", { type: "text" }) as HTMLInputElement;
  names.value = (s.names ?? []).join(", ");
  names.addEventListener("input", () => {
    s.names = names.value.split(",").map((x) => x.trim()).filter(Boolean);
    ctx.changed();
  });
  grid.append(field("Prénoms des habitants", names, "Séparés par des virgules."));
  const known = ["names", ...SETTINGS.map((d) => d.key)];
  return h("div", { class: "settings" }, grid, extrasFold(ctx, s, known));
}
