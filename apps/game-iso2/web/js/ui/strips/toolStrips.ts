/// <reference lib="dom" />
/**
 * The bars of the two tools that draw on the ground: "Chemins" (which path, how it is drawn, undo) and "Terrain" (which
 * tool, its colour, its size, undo). Titled groups, as in "Bâtir". They show the tool in hand and ask; the page does.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { COATS, groundItem, type GroundTool } from "@iso-engine/game/terraform.ts";
import { GROUND_SETS } from "@iso-engine/game/groundSets.ts";
import type { GameState, PathKind, Rules } from "@iso-engine/game/types.ts";
import { KIND_NAME, openKinds } from "../../../../../../libs/web/gameUi/build/pathKinds.ts";
import { icon, type IconName } from "../icons.ts";
import type { StripDef } from "../shell/strip.ts";
import type { HandButton, StripView } from "../types.ts";
import { card, missing, price } from "./card.ts";

/** The colours of a tile of each path, light side then dark side: drawn, never a photo. */
const GROUND: Record<PathKind, [string, string, string]> = {
  earth: ["#d8ad6b", "#b98a49", ""],
  planks: ["#c98a4b", "#8d5529", "M14 29.500 L32 19.500 M20 33 L38 23"],
  gravel: ["#c9c4ba", "#98948b", "M18 26 L18.100 26 M26 30 L26.100 30 M30 24 L30.100 24 M23 22 L23.100 22"],
  stone: ["#b9bec4", "#868d95", "M14 24 L34 34 M24 18 L14 30 M34 24 L24 36"],
  flagstone: ["#d9d3c4", "#a8a292", "M14 24 L34 36 M34 24 L14 36"],
  asphalt: ["#6a6e76", "#44474e", "M15 34 L33 23"],
  rail: ["#c9b48c", "#97835d", "M11 33 L31 20.500 M17 38 L37 25.500"],
  erail: ["#a9cbe0", "#6d95ad", "M11 33 L31 20.500 M17 38 L37 25.500"],
  strap: ["#b9773f", "#80502a", "M13 35 L35 22"],
  belt: ["#7d8794", "#525b66", "M16 29 L23 28 L22 33 M26 23 L33 22 L32 27"],
};

function pathPicture(kind: PathKind): HTMLElement {
  const [top, side, lines] = GROUND[kind], box = h("span", { class: "i2-ico" }), edge = 'stroke="#26262b" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';
  box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true"><path d="M3 29 L24 42 L45 29 L45 34 L24 47 L3 34 Z" fill="${side}" ${edge}/><path d="M3 29 L24 16 L45 29 L24 42 Z" fill="${top}" ${edge}/><path d="${lines || "M22 29 L22.100 29"}" fill="none" stroke="#26262b" stroke-opacity=".6" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  return box;
}

const group = (id: string, label: string, ...body: (HTMLElement | null)[]) =>
  h("section", { class: "i2-bgroup", dataset: { group: id } }, h("h3", { class: "i2-bhead" }, label), ...body.filter((e): e is HTMLElement => !!e));

/** A switch or a gesture of a group. Grey: it says why when pointed at. */
function op(b: HandButton, again: () => void): HTMLElement {
  const title = [b.off ? `${b.label} : ${b.off}` : b.label, b.key ? `(${b.key})` : ""].join(" ").trim();
  return h("button", {
    type: "button",
    class: `i2-op${b.on ? " on" : ""}${b.off ? " off" : ""}`,
    dataset: { hand: b.id },
    attrs: { title, "aria-pressed": String(!!b.on), ...(b.off ? { "aria-disabled": "true" } : {}) },
    onclick: () => !b.off && (b.press(), again()),
  }, icon(b.icon), h("small", {}, b.label));
}

/** What the buttons of the page say now: the bar is drawn again when it changes. */
const said = (list: HandButton[] = []) => list.map((b) => [b.id, b.label, b.on, b.off]);

export const pathStrip: StripDef = {
  id: "path",
  stamp: ({ s, shell }) => [s.age, s.unlocks.length, s.inventory.slots, shell.pathKind?.(), said(shell.ways?.()), said(shell.edits?.())],
  body: ({ s, rules, shell, tool }, again) => {
    const now = tool === "path" ? shell.pathKind?.() : null, { canal } = rules.settings;
    const pick = (kind: PathKind | "canal") => () => (shell.pickPath?.(kind), again());
    const kinds = openKinds(rules, s.age, s.unlocks).map((kind) => {
      const def = rules.settings.pathKinds[kind], cost = [...(def.item ? [{ id: def.item, n: def.n ?? 1 }] : []), ...(def.also ?? [])], lacks = missing(s, rules, cost);
      return card({
        id: kind,
        name: KIND_NAME[kind],
        picture: pathPicture(kind),
        under: price(s, rules, cost),
        poor: !!lacks,
        title: `${KIND_NAME[kind]}, prix d'une case. ${lacks || "Tiens le clic et glisse. Un meilleur chemin remplace celui qu'il recouvre"}`,
        on: now === kind,
        press: pick(kind),
      });
    });
    if (canal && s.age >= canal.age) {
      const lacks = missing(s, rules, canal.cost);
      kinds.push(card({ id: "canal", name: "Canal", picture: icon("canal"), under: price(s, rules, canal.cost), poor: !!lacks, title: lacks ? `Canal, prix d'une case. ${lacks}` : "Canal : pars de l'eau et tire. Les chemins croisés passent sur un pont", on: now === "canal", press: pick("canal") }));
    }
    return [
      group("kinds", "Type de chemin", h("div", { class: "i2-bline" }, ...kinds)),
      group("draw", "Tracer", h("div", { class: "i2-ops" }, ...(shell.ways?.() ?? []).map((b) => op(b, again)))),
      group("edit", "Modifier", h("div", { class: "i2-ops edit" }, ...(shell.edits?.() ?? []).map((b) => op(b, again)))),
    ];
  },
};

const GROUND_CARDS: [GroundTool, string, IconName, string][] = [
  ["raise", "Élever", "ground_raise", "Monte le sol d'une marche"],
  ["lower", "Creuser", "ground_lower", "Descend le sol d'une marche"],
  ["flatten", "Aplanir", "ground_flatten", "Met à la hauteur de la case où le geste commence"],
  ["smooth", "Lisser", "ground_smooth", "Adoucit les marches"],
  ["paint", "Peindre", "ground_paint", "Change l'allure du sol, sans rien changer d'autre"],
];

/** A tile of ground in this paint; 0: the rubber. */
function swatch(coat: number, color: string): HTMLElement {
  const box = h("span", { class: "i2-ico" }), edge = 'stroke="#26262b" stroke-width="2.6" stroke-linejoin="round"';
  box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true">${coat
    ? `<path d="M3 25 L24 12 L45 25 L24 38 Z" fill="${color}" ${edge}/>${coat === 2 ? '<path d="M16 25h.1M24 20h.1M32 26h.1M23 31h.1" stroke="#fff2a8" stroke-width="4.5" stroke-linecap="round"/>' : ""}`
    : `<path d="M8 32 L26 10 L40 22 L24 40 L16 40 Z" fill="#f2a5a0" ${edge}/><path d="M16 22 L31 34" ${edge}/>`}</svg>`;
  return box;
}

/** − n × n +, and what gives a wider brush when this one is the widest known. */
function brush({ s, rules, shell }: StripView, now: { size: number; max: number }, again: () => void): HTMLElement {
  const step = (by: 1 | -1) => () => (shell.resizeBrush?.(by), again());
  const wider = rules.unlocks.find((u) => (u.effects.brush ?? 0) > now.max && !s.unlocks.includes(u.id));
  const side = (by: 1 | -1, id: string, label: string, off: string | undefined) =>
    h("button", { type: "button", class: `i2-step-brush${off ? " off" : ""}`, dataset: { hand: id }, attrs: { title: off ? `${label} : ${off}` : `${label} (${by > 0 ? "+" : "-"}, ou Maj + molette)`, "aria-label": label }, onclick: () => !off && step(by)() }, icon(by > 0 ? "plus" : "minus"));
  return group("size", "Taille",
    h("div", { class: "i2-brush" },
      side(-1, "smaller", "Plus petit", now.size > 1 ? undefined : "la plus petite brosse"),
      h("b", {}, `${now.size} × ${now.size}`),
      side(1, "bigger", "Plus grand", now.size < now.max ? undefined : wider ? `recherche « ${wider.name} »` : "la plus large brosse")),
    h("small", { class: "i2-note" }, "Clic droit : l'inverse"));
}

/** What this work still asks for: the research that gives or teaches its tool, else the tool to make in the bag; null: it is owned. */
export function groundLack(s: Pick<GameState, "tools" | "unlocks">, rules: Rules, tool: GroundTool): { why: string; research?: string } | null {
  if (groundItem(s, rules, tool)) return null;
  // the first tool that does it: the better ones come later
  const item = rules.items.find((i) => i.ground?.includes(tool)), recipe = rules.recipes.find((r) => r.out.id === item?.id);
  const way = rules.unlocks.find((u) => (u.id === recipe?.needs || u.effects.tools?.includes(item?.id ?? "")) && !s.unlocks.includes(u.id));
  return way ? { why: `Savoir : ${way.name}`, research: way.id } : { why: `À fabriquer : ${item?.name ?? tool}` };
}

export const groundStrip: StripDef = {
  id: "ground",
  stamp: ({ s, shell }) => [s.tools, s.unlocks.length, shell.ground?.(), said(shell.edits?.())],
  body: (v, again) => {
    const { s, rules, shell } = v, now = shell.ground?.();
    if (!now) return [];
    const tools = GROUND_CARDS.map(([tool, name, pic, what]) => {
      const lack = groundLack(s, rules, tool);
      const ask = () => void (lack?.research ? globalThis.dispatchEvent(new CustomEvent("zeoiso-research", { detail: lack.research })) : v.makeTool?.());
      return card({ id: tool, name, picture: icon(pic), title: `${name} : ${what}`, on: now.tool === tool, ...(lack ? { closed: lack.why, ask } : {}), press: () => (shell.pickGround?.(tool), again()) });
    });
    // the set shown is that of the colour in hand: the plain grounds, else one outpost's or dungeon's shades
    const set = COATS.find((c) => c.id === now.coat)?.set;
    const palettes = now.tool !== "paint" ? null : group("palette", "Palette", h("select", {
      class: "i2-palette",
      onchange: (e: Event) => {
        const picked = (e.target as HTMLSelectElement).value || undefined;
        shell.pickCoat?.(COATS.find((c) => c.set === picked)!.id), again();
      },
    }, ...[{ id: "", name: "Sols" }, ...GROUND_SETS].map((p) => h("option", { value: p.id, selected: p.id === (set ?? "") }, p.name))));
    const paints = now.tool !== "paint" ? null : group("colour", "Couleur", h("div", { class: "i2-paints" }, ...[...COATS.filter((c) => c.set === set), { id: 0, name: "Gomme", color: "" }].map((c) => {
      const made = card({ id: `coat${c.id}`, name: c.name, picture: swatch(c.id, c.color), on: now.coat === c.id, press: () => (shell.pickCoat?.(c.id), again()) });
      made.className += " paint";
      return made;
    })));
    return [
      group("tool", "Outil", h("div", { class: "i2-bline" }, ...tools)),
      palettes,
      paints,
      brush(v, now, again),
      group("edit", "Modifier", h("div", { class: "i2-ops" }, ...(shell.edits?.() ?? []).map((b) => op(b, again)))),
    ];
  },
};
