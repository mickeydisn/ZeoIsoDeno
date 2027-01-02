/// <reference lib="dom" />
/**
 * The bars of the two tools that draw on the ground: "Chemins" (which path, how it is drawn, undo) and "Terrain" (which
 * tool, its colour, its size, undo). They show the tool in hand and ask; the page does.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { COATS, groundItem } from "@iso-engine/game/land/terraform.ts";
import { GROUND_SETS } from "@iso-engine/game/land/groundSets.ts";
import { tileCost } from "@iso-engine/game/roads/roads.ts";
import { brushResearch, toolResearch } from "@iso-engine/game/rules/lookup.ts";
import type { GameState, PathKind, Rules } from "@iso-engine/game/types.ts";
import { KIND_NAME, openKinds } from "../../../../../../libs/web/gameUi/build/pathKinds.ts";
import { missing, price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon, type IconName } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { button, row, selectField } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { swatch } from "../../../../../../libs/web/gameUi/kit/swatch.ts";
import { tile } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import type { StripDef } from "../shell/strip.ts";
import type { StripView } from "../types.ts";
import { group, handButtons, line, saidBy, undoRedo } from "./pieces.ts";
import type { GroundTool } from "@iso-engine/game/work/toolKinds.ts";
import { emit } from "../../../../../../libs/web/gameUi/events.ts";

/** The colour of each path: drawn, never a photo. */
const GROUND: Record<PathKind, string> = {
  earth: "#d8ad6b", planks: "#c98a4b", gravel: "#c9c4ba", stone: "#b9bec4", flagstone: "#d9d3c4",
  asphalt: "#6a6e76", rail: "#c9b48c", strap: "#b9773f", belt: "#7d8794",
};

export const pathStrip: StripDef = {
  id: "path",
  stamp: ({ s, shell }) => [s.age, s.unlocks.length, s.inventory.slots, shell.pathKind?.(), saidBy(shell.ways?.()), saidBy(shell.edits?.())],
  says: ({ shell }) => shell.pathKind?.() === "wire" ? "Tiens le clic et glisse le long des routes. La ligne porte le courant d'un quartier à l'autre." : "Tiens le clic et glisse. Un meilleur chemin remplace celui qu'il recouvre.",
  body: ({ s, rules, shell, tool }, again) => {
    const now = tool === "path" ? shell.pathKind?.() : null;
    const kinds = openKinds(rules, s.age, s.unlocks).map((id) => {
      const name = KIND_NAME[id], cost = tileCost(rules.settings.pathKinds[id]);
      return tile({ name, picture: swatch(GROUND[id]), cost: price(rules, cost, { s }), data: { card: id }, on: now === id, title: `${name}, prix d'une case. ${missing(s, rules, cost) || "Un meilleur chemin remplace celui qu'il recouvre"}`, press: () => (shell.pickPath?.(id), again()) });
    });
    // a tool is one at a time; an option is a switch, "Copier un chemin" among them
    const ways = shell.ways?.() ?? [], edits = shell.edits?.() ?? [], tools = ["draw", "upgrade", "erase"];
    // the electric line, once it is known
    const current = rules.settings.current;
    const wire = !current || !s.unlocks.includes(current.needs) ? [] : [group("current", "Courant", [line(tile({
      name: "Ligne électrique", picture: icon("line"), cost: price(rules, current.line, { s }), data: { card: "wire" }, on: now === "wire",
      title: `Ligne électrique, prix d'une case. ${missing(s, rules, current.line) || "Elle court au-dessus des routes"}`, press: () => (shell.pickWire?.(), again()),
    }))])];
    const options = [...ways.filter((b) => !tools.includes(b.id)), ...edits.filter((b) => b.id === "copy")];
    return [
      group("kinds", "Type de chemin", [line(...kinds)], true),
      ...wire,
      group("tool", "Outil", [handButtons(ways.filter((b) => tools.includes(b.id)), again)]),
      ...(options.length ? [group("options", "Options", [handButtons(options, again)])] : []),
      undoRedo(edits, again),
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

/** − n × n +, and what gives a wider brush when this one is the widest known. */
function brush({ s, rules, shell }: StripView, now: { size: number; max: number }, again: () => void): HTMLElement {
  const wider = brushResearch(s, rules, now.max);
  const side = (by: 1 | -1, id: string, label: string, off: string | false) =>
    button({ text: by > 0 ? "+" : "−", title: label, off, key: `${by > 0 ? "+" : "-"}, ou Maj + molette`, data: { hand: id }, attrs: { "aria-label": label }, press: () => (shell.resizeBrush?.(by), again()) });
  return group("size", "Taille", [row(
    side(-1, "smaller", "Plus petit", now.size <= 1 && "la plus petite brosse"),
    h("b", { class: "ui-num" }, `${now.size} × ${now.size}`),
    side(1, "bigger", "Plus grand", now.size >= now.max && (wider ? `recherche « ${wider.name} »` : "la plus large brosse")))]);
}

/** What this work still asks for: the research that gives or teaches its tool, else the tool to make in the bag; null: it is owned. */
export function groundLack(s: Pick<GameState, "tools" | "unlocks">, rules: Rules, tool: GroundTool): { why: string; research?: string } | null {
  if (groundItem(s, rules, tool)) return null;
  // the first tool that does it: the better ones come later
  const item = rules.items.find((i) => i.ground?.includes(tool)), way = toolResearch(s, rules, item?.id);
  return way ? { why: `Savoir : ${way.name}`, research: way.id } : { why: `À fabriquer : ${item?.name ?? tool}` };
}

export const groundStrip: StripDef = {
  id: "ground",
  stamp: ({ s, shell }) => [s.tools, s.unlocks.length, shell.ground?.(), saidBy(shell.edits?.())],
  says: ({ shell }) => {
    const what = GROUND_CARDS.find((c) => c[0] === shell.ground?.()?.tool)?.[3];
    return `${what ? `${what}. ` : ""}Clic droit : l'inverse.`;
  },
  body: (v, again) => {
    const { s, rules, shell } = v, now = shell.ground?.();
    if (!now) return [];
    const tools = GROUND_CARDS.map(([tool, name, pic, what]) => {
      const lack = groundLack(s, rules, tool);
      const press = () => {
        if (!lack) return shell.pickGround?.(tool), again();
        lack.research ? emit("zeoiso-research", lack.research) : v.makeTool?.();
      };
      return tile({ name, picture: icon(pic), data: { card: tool }, title: `${name} : ${what}`, on: now.tool === tool, shut: lack?.why, press });
    });
    const paint = (id: number, name: string, picture: HTMLElement) =>
      tile({ name, picture, data: { card: `coat${id}` }, on: now.coat === id, press: () => (shell.pickCoat?.(id), again()) });
    // the set shown is that of the colour in hand: the plain grounds, else one outpost's or dungeon's shades
    const set = COATS.find((c) => c.id === now.coat)?.set;
    const palette = () => selectField({
      attrs: { "aria-label": "Palette" },
      onchange: (e: Event) => {
        const picked = (e.target as HTMLSelectElement).value || undefined;
        shell.pickCoat?.(COATS.find((c) => c.set === picked)!.id), again();
      },
    }, ...[{ id: "", name: "Sols" }, ...GROUND_SETS].map((p) => h("option", { value: p.id, selected: p.id === (set ?? "") }, p.name)));
    return [
      group("tool", "Outil", [line(...tools)]),
      ...(now.tool !== "paint" ? [] : [group("colour", row("Couleur", palette()), [line(
        ...COATS.filter((c) => c.set === set).map((c) => paint(c.id, c.name, swatch(c.color))),
        paint(0, "Gomme", icon("erase")))], true)]),
      brush(v, now, again),
      undoRedo(shell.edits?.(), again),
    ];
  },
};
