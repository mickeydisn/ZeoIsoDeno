/// <reference lib="dom" />
/**
 * Les fiches : un formulaire par sorte de ligne (objet, recette, bâtiment, recherche) et les réglages.
 * Chaque fiche rend { el, calc } : `el` est le formulaire (dessiné une fois), `calc` refait la boîte
 * « Calculé » à chaque frappe (le formulaire garde sa place, le curseur aussi).
 */
import { h } from "../../../../libs/web/dom.ts";
import { DWELLERS } from "../../../../libs/engine/game/types.ts";
import type { Row, SectionId } from "../types.ts";
import type { Ctx } from "./context.ts";
import { itemName, shownSources } from "./context.ts";
import { checkField, field, numberField, selectField, textField } from "./fields.ts";
import { iconImg } from "./itemIcons.ts";
import { fixed, num, SETTINGS } from "./labels.ts";
import { choicesAt, roleLabel } from "./schema.ts";
import { moreFields, objectFields } from "./valueEditor.ts";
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
  if (!stacks?.length) box.append(h("span", { class: "hint" }, "nothing"));
  return box;
}

const calcBox = () => h("div", { class: "calc" });
const row = (label: string, ...kids: (Node | string)[]) => h("div", { class: "calc-row" }, h("span", { class: "label" }, label), h("span", { class: "val" }, ...kids));

/** The list `obj[key]`, put in the document only when a line is added. */
function lazyStacks(ctx: Ctx, obj: Row, key: string): HTMLElement {
  const list: Row[] = obj[key] ?? [];
  return stackEditor(ctx, list, { attach: () => (obj[key] ??= list) });
}

/** The output of a recipe, put in the document only when it is changed. */
function outputEditor(ctx: Ctx, r: Row): HTMLElement {
  const out: Row = r.out ?? { id: ctx.usable.items?.[0]?.id ?? "", n: 1 };
  return stackEditor({ ...ctx, changed: () => (r.out ??= out, ctx.changed()) }, [out], { single: true });
}

// ---------- objets ----------
function itemForm(ctx: Ctx, r: Row): Form {
  const box = calcBox();
  const calc = () => {
    const c = ctx.chain.items.find((i) => i.id === r.id);
    box.replaceChildren(
      row("Made by", c?.sources.length ? shownSources(c.sources).map((s) => `${s.label} (${num(s.perMin)}/min)`).join(" · ") : "nobody"),
      row("Used for", c?.uses.length ? c.uses.map((u) => u.label).join(" · ") : "nothing"),
    );
  };
  const tool = checkField(ctx, "It is a tool (owned once, takes no room)", !!r.tool, (on) => {
    if (on) r.tool = true;
    else delete r.tool;
  });
  const el = h("div", { class: "form" },
    field("Name", textField(ctx, r, "name"), "The name the player reads (French)."),
    field("Id", textField(ctx, r, "id", { readonly: true }), "Cannot change after creation."),
    field("Stack size", numberField(ctx, r, "stack", { min: 1, max: 9999 }), "How many fit in one bag slot."),
    tool, h("div", { class: "sec" }, "Computed"), box, moreFields(ctx, r, ["id", "name", "stack", "tool"], ["items", "[]"]));
  return { el, calc };
}

// ---------- recettes ----------
function recipeForm(ctx: Ctx, r: Row): Form {
  const box = calcBox();
  const tables = (ctx.usable.builds ?? []).filter((b: Row) => b.role === "table").map((b: Row): [string, string] => [b.id, b.name]);
  const calc = () => {
    const per = r.seconds > 0 ? (r.out?.n ?? 1) * 60 / r.seconds : 0;
    box.replaceChildren(row("Pieces per minute", `${fixed(per)} ${itemName(ctx, r.out?.id)}`), row("Summary", stackLine(ctx, r.in), " → ", stackLine(ctx, r.out ? [r.out] : [])));
  };
  const el = h("div", { class: "form" },
    field("Name", textField(ctx, r, "name")),
    field("Id", textField(ctx, r, "id", { readonly: true }), "Cannot change after creation."),
    field("Where it is made", selectField(ctx, r, "at", [["hand", "By hand, anywhere"], ...tables]), "By hand, or near a workbench."),
    h("div", { class: "sec" }, "Ingredients"), lazyStacks(ctx, r, "in"),
    h("div", { class: "sec" }, "Output"), outputEditor(ctx, r),
    field("Time", numberField(ctx, r, "seconds", { min: 0.1, step: 0.5 }), "Seconds to make one."),
    h("div", { class: "sec" }, "Computed"), box, moreFields(ctx, r, ["id", "name", "at", "in", "out", "seconds"], ["recipes", "[]"]));
  return { el, calc };
}

// ---------- bâtiments ----------
/** What a kind does: the building it works as, and what a further unit adds to it. */
function workParts(ctx: Ctx, k: Row): Node[] {
  const work: Row | undefined = k.gives?.work;
  const builds = (ctx.usable.builds ?? []).filter((b: Row) => !b.grows).map((b: Row): [string, string] => [b.id, b.name]);
  if (!work) return [h("button", { type: "button", class: "add-btn", onclick: () => ((k.gives ??= {}).work = { build: builds[0]?.[0] ?? "" }, ctx.rerender()) }, "＋ Make it work as a building")];
  return [
    field("Works as", selectField(ctx, work, "build", builds)),
    h("div", { class: "field-row" },
      field("Reach", numberField(ctx, work, "radius", { min: 0, optional: true }), "Tiles more per further part."),
      field("Worked", numberField(ctx, work, "worked", { min: 0.05, step: 0.05, optional: true }), "Craft table only: workers run it at this share of the hand speed."),
      h("button", { type: "button", class: "add-btn", onclick: () => (delete k.gives.work, ctx.rerender()) }, "No work")),
  ];
}

/** A growing building: its limits, then each kind of part with what it costs. */
function growsParts(ctx: Ctx, g: Row): Node[] {
  const kinds: Row[] = g.kinds ?? [];
  const unlocks = (ctx.usable.unlocks ?? []).map((u: Row): [string, string] => [u.id, u.name]);
  return [
    h("div", { class: "sec" }, "Growth: parts the player orders"),
    h("div", { class: "field-row" },
      field("Shape", textField(ctx, g, "config"), "Config of the building editor."),
      field("Most parts", numberField(ctx, g, "max", { min: 1 })),
      field("Reach", numberField(ctx, g, "reach", { min: 1 }), "In tiles from the start.")),
    ...kinds.flatMap((k) => [
      h("div", { class: "hint" }, `Part: ${k.name}`),
      field("Name", textField(ctx, k, "name")),
      lazyStacks(ctx, k, "cost"),
      h("div", { class: "field-row" },
        field("Time", numberField(ctx, k, "seconds", { min: 0.5, step: 0.5 }), "Seconds to grow."),
        field("Waits for", selectField(ctx, k, "unlock", unlocks, { blank: "Nothing" }))),
      h("div", { class: "field-row" },
        field("Dearer", numberField(ctx, k, "dearer", { min: 0, step: 0.05, optional: true }), "Added to the price per further part (0.15 = +15 %).")),
      ...workParts(ctx, k),
      moreFields(ctx, k, ["name", "cost", "seconds", "unlock", "dearer"], ["builds", "[]", "grows", "kinds", "[]"]),
    ]),
    h("div", { class: "sec" }, "Tiers: how many of each part, up to a size"),
    h("div", { class: "hint" }, "0: not at this size. Empty: no limit. The last tier must reach the most parts."),
    ...(g.tiers ?? []).map((t: Row, i: number) =>
      h("div", { class: "field-row" },
        field("Up to", numberField(ctx, t, "upTo", { min: 1 }), "Parts in all."),
        ...kinds.map((k) => field(String(k.name), numberField(ctx, t.most ??= {}, String(k.id), { min: 0, optional: true }))),
        field("Working", numberField(ctx, t, "working", { min: 0, optional: true }), "Parts that work, together."),
        h("button", { type: "button", class: "add-btn", onclick: () => (g.tiers.splice(i, 1), g.tiers.length || delete g.tiers, ctx.rerender()) }, "Remove"))
    ),
    h("button", { type: "button", class: "add-btn", onclick: () => ((g.tiers ??= []).push({ upTo: g.max, most: {} }), ctx.rerender()) }, "＋ Add a tier"),
    moreFields(ctx, g, ["config", "max", "reach", "tiers", "kinds"], ["builds", "[]", "grows"]),
  ];
}

function buildForm(ctx: Ctx, r: Row): Form {
  const box = calcBox();
  const role = String(r.role ?? "other");
  const names = (list: string[]): [string, string][] => list.map((n) => [n, n]);
  const parts: (Node | null)[] = [
    field("Name", textField(ctx, r, "name")),
    field("Id", textField(ctx, r, "id", { readonly: true }), "Cannot change after creation."),
    field("Role", selectField(ctx, r, "role", choicesAt(ctx.game, ["builds", "[]", "role"], "role")!, { rerender: true }), "What it is for in the game."),
    field("Building plan", selectField(ctx, r, "building", names(ctx.server.buildings)), "Its shape (building editor)."),
    field("Look", selectField(ctx, r, "look", names(ctx.server.looks)), "Its colours and models."),
    h("div", { class: "field-row" },
      field("Age", numberField(ctx, r, "age", { min: 1, max: 99 }), "Open from this age."),
      field("Placing", numberField(ctx, r, "seconds", { min: 0.5, step: 0.5 }), "Seconds of work by hand.")),
    h("div", { class: "sec" }, "Cost"), lazyStacks(ctx, r, "cost"),
  ];
  if (role === "home" || role === "house" || r.houses !== undefined) {
    parts.push(field("Beds", numberField(ctx, r, "houses", { min: 1, optional: true })));
    parts.push(h("div", { class: "field-row" },
      field("Who lives there", selectField(ctx, r, "dweller", DWELLERS.map((k): [string, string] => [k, k[0].toUpperCase() + k.slice(1)]), { blank: "Villager (default)" }), "In its own beds. The parts that give beds say theirs under Growth, Parts, Gives."),
      field("Age of the home", numberField(ctx, r, "dwellerAge", { min: 1, max: 99, optional: true }), "Its people are faster at trades of that age. Empty: the age above.")));
  }
  if (role === "depot" || r.capacity !== undefined) {
    parts.push(field("Capacity", numberField(ctx, r, "capacity", { min: 1, optional: true }), "Total number of pieces."));
    parts.push(field("Stores age", numberField(ctx, r, "storeAge", { min: 1, optional: true }), "Items of this age only. Empty: any item."));
  }
  if (role === "post" && !r.extractor) {
    parts.push(h("button", {
      type: "button", class: "add-btn", onclick: () => {
        r.extractor = { item: ctx.usable.items?.[0]?.id ?? "", perMin: 10, need: 4, radius: 5 };
        ctx.rerender();
      },
    }, "＋ Set what it harvests"));
  } else if (r.extractor) {
    const x = r.extractor;
    parts.push(
      h("div", { class: "sec" }, "Post: what it harvests"),
      field("Item", itemSelect(ctx, String(x.item), (id) => { x.item = id; ctx.changed(); }), "What the citizen brings back."),
      h("div", { class: "field-row" },
        field("Rate", numberField(ctx, x, "perMin", { min: 0.1, step: 0.5 }), "Pieces per minute."),
        field("Plants", numberField(ctx, x, "need", { min: 1 }), "At least around."),
        field("Radius", numberField(ctx, x, "radius", { min: 1 }), "In tiles.")),
      field("Refusal code", textField(ctx, x, "fewCode"), "The text shown when plants are missing."),
      moreFields(ctx, x, ["item", "perMin", "need", "radius", "fewCode"], ["builds", "[]", "extractor"]),
    );
  }
  if (r.workshop) {
    const w = r.workshop;
    parts.push(
      h("div", { class: "sec" }, "Workshop: what it transforms"),
      h("div", { class: "hint" }, "Inputs"), lazyStacks(ctx, w, "in"),
      h("div", { class: "hint" }, "Outputs"), lazyStacks(ctx, w, "out"),
      h("div", { class: "field-row" },
        field("Time", numberField(ctx, w, "seconds", { min: 0.5, step: 0.5 }), "Seconds per cycle."),
        field("Input heap", numberField(ctx, w, "inCap", { min: 1 })),
        field("Output heap", numberField(ctx, w, "outCap", { min: 1 }))),
      moreFields(ctx, w, ["in", "out", "seconds", "inCap", "outCap"], ["builds", "[]", "workshop"]),
    );
  } else if (role === "other" || role === "table") {
    parts.push(h("button", {
      type: "button", class: "add-btn", onclick: () => {
        const first = ctx.usable.items?.[0]?.id ?? "";
        r.workshop = { in: [{ id: first, n: 1 }], out: [{ id: first, n: 1 }], seconds: 10, inCap: 12, outCap: 12 };
        ctx.rerender();
      },
    }, "＋ Make it a workshop"));
  }
  if (r.grows) parts.push(...growsParts(ctx, r.grows));
  parts.push(
    h("div", { class: "field-row" },
      field("Maximum number", numberField(ctx, r, "max", { min: 1, optional: true }), "Empty: no limit."),
      field("Gives age", numberField(ctx, r, "ageUp", { min: 1, optional: true }), "Once built.")),
  );
  const calc = () => {
    const c = ctx.chain.builds.find((b) => b.id === r.id);
    const kids: HTMLElement[] = [];
    if (r.extractor) kids.push(row("Rate", `${num(r.extractor.perMin)} ${itemName(ctx, r.extractor.item)} per minute`));
    if (r.workshop) {
      for (const o of r.workshop.out ?? []) if (r.workshop.seconds > 0) kids.push(row("Makes", `${fixed(o.n * 60 / r.workshop.seconds)} ${itemName(ctx, o.id)} per minute`));
      for (const s of r.workshop.in ?? []) if (r.workshop.seconds > 0) kids.push(row("Uses", `${fixed(s.n * 60 / r.workshop.seconds)} ${itemName(ctx, s.id)} per minute`));
    }
    for (const q of ctx.chain.ratios.filter((x) => x.workshop === r.id)) {
      kids.push(row("Needs", `${fixed(q.exact)} × ${q.supplier} (so ${q.count})`));
    }
    kids.push(row("Role", roleLabel(role)));
    kids.push(row("Cost in raw materials", stackLine(ctx, c?.raw)));
    box.replaceChildren(...kids);
  };
  parts.push(h("div", { class: "sec" }, "Computed"), box, moreFields(ctx, r, ["id", "name", "building", "look", "cost", "role", "age", "seconds", "houses", "dweller", "dwellerAge", "capacity", "storeAge", "max", "ageUp", "extractor", "workshop", "grows"], ["builds", "[]"]));
  return { el: h("div", { class: "form" }, ...parts), calc };
}

// ---------- recherches ----------
function unlockForm(ctx: Ctx, r: Row): Form {
  const box = calcBox();
  // `effects` is only written once something is set in it
  const e: Row = r.effects ?? {};
  const attach = () => {
    if (!r.effects && Object.keys(e).length) r.effects = e;
  };
  const ectx: Ctx = { ...ctx, changed: () => (attach(), ctx.changed()), rerender: () => (attach(), ctx.rerender()) };
  const builds: Row[] = ctx.usable.builds ?? [];
  const checks = h("div", { class: "checks" });
  for (const b of builds) {
    checks.append(checkField(ectx, b.name, (e.builds ?? []).includes(b.id), (on) => {
      const set = new Set<string>(e.builds ?? []);
      if (on) set.add(b.id);
      else set.delete(b.id);
      if (set.size) e.builds = [...set];
      else delete e.builds;
    }));
  }
  const calc = () => {
    const c = ctx.chain.unlocks.find((u) => u.id === r.id);
    box.replaceChildren(row("Cost in raw materials", stackLine(ctx, c?.raw)));
  };
  const el = h("div", { class: "form" },
    field("Name", textField(ctx, r, "name")),
    field("Id", textField(ctx, r, "id", { readonly: true }), "Cannot change after creation."),
    field("Explanation", textField(ctx, r, "text", { area: true }), "What the player reads (French)."),
    h("div", { class: "sec" }, "Cost"), lazyStacks(ctx, r, "cost"),
    field("Time per piece", numberField(ctx, r, "seconds", { min: 0.5, step: 0.5 }), "Seconds to use one piece."),
    h("div", { class: "sec" }, "What it changes"),
    h("div", { class: "field-row" },
      field("Carrier load", numberField(ectx, e, "carry", { min: 1, optional: true })),
      field("Bag slots", numberField(ectx, e, "bag", { min: 1, optional: true }))),
    h("div", { class: "hint" }, "Buildings it opens"), checks,
    objectFields(ectx, e, ["unlocks", "[]", "effects"], { skip: ["carry", "bag", "builds"] }),
    h("div", { class: "sec" }, "Computed"), box, moreFields(ctx, r, ["id", "name", "text", "cost", "seconds", "effects"], ["unlocks", "[]"]));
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
  grid.append(field("Citizen names", names, "Separated by commas."));
  const transport = checkField(ctx, "Oui", s.townTransport === true, (on) => { s.townTransport = on; });
  grid.append(field("Transport entre les villes", transport, "Off: no second town nor link; old saves keep theirs, frozen."));
  const known = ["names", "townTransport", ...SETTINGS.map((d) => d.key)];
  return h("div", { class: "settings" }, grid, moreFields(ctx, s, known, ["settings"]));
}
