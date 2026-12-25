/// <reference lib="dom" />
/** The strips of the other tabs: paths, bag, researches, quests, town, map, settings ("view"). Each shows the essential and opens its dialog. */
import { offeredPlans, openOrders } from "@iso-engine/game/objectives.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { COATS, groundItem, type GroundTool, needsTool } from "@iso-engine/game/terraform.ts";
import type { GameState, PathKind, Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { KIND_NAME, openKinds } from "../../../../../../libs/web/gameUi/build/pathKinds.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { mapData, MARK_NAME } from "../../../../../../libs/web/gameUi/map/mapData.ts";
import { questsOf } from "../../../../../../libs/web/gameUi/quests.ts";
import { ageOf, cardStatus, nextUseful, runningProgress } from "../../../../../../libs/web/gameUi/researchTree.ts";
import { sortBag } from "../../../../../../libs/web/gameUi/bagLogic.ts";
import { buildPicture, picturesStamp } from "../buildPictures.ts";
import { icon, type IconName, picture } from "../icons.ts";
import type { ShellHost } from "../types.ts";
import type { StripDef } from "../shell/strip.ts";
import { bar, bigButton, card, missing, price } from "./card.ts";

/** What the tabs open besides their strip. */
export interface Openers {
  bag(): void;
  research(): void;
  journal(): void;
  /** A window of gameUi, by id; the buttons of those the game has opened. */
  windows(): { id: string; label: string; icon: IconName; on: boolean }[];
  toggle(id: string): void;
  help(): void;
  /** What the town makes and uses per minute. */
  flows(): void;
  /** The orders of the capsule. */
  orders(): void;
}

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

/** The canal, and the height of the bridges to come. */
function waterCards(s: GameState, rules: Rules, shell: ShellHost, tool: string | null): HTMLElement[] {
  const { canal, highBridge: tall } = rules.settings, out: HTMLElement[] = [];
  if (canal && shell.pickPath && s.age >= canal.age) {
    const lacks = missing(s, rules, canal.cost);
    out.push(card({
      id: "canal",
      name: "Canal",
      picture: icon("canal"),
      under: h("span", { class: "i2-each" }, price(s, rules, canal.cost), h("small", {}, "la case")),
      poor: !!lacks,
      title: lacks ? `Canal. ${lacks}` : "Canal : pars de l'eau et tire. Les chemins croisés passent sur un pont",
      on: tool === "path" && shell.pathKind?.() === "canal",
      press: () => shell.pickPath!("canal"),
    }));
  }
  if (tall && shell.raiseBridges && (!tall.needs || s.unlocks.includes(tall.needs))) {
    const high = !!shell.highBridge?.();
    out.push(card({
      id: "bridge",
      name: high ? "Pont haut" : "Pont bas",
      picture: icon("bridge"),
      under: high ? h("span", { class: "i2-each" }, price(s, rules, tall.cost), h("small", {}, "la case en plus")) : h("small", {}, "les bateaux ne passent pas"),
      title: high ? "Pont haut : les bateaux passent dessous. Clique pour un pont bas" : "Pont bas : il arrête les bateaux. Clique pour un pont haut",
      on: high,
      press: () => shell.raiseBridges!(!high),
    }));
  }
  return out;
}

export const pathStrip: StripDef = {
  id: "path",
  stamp: ({ s, shell }) => [s.age, s.unlocks.length, s.inventory.slots, shell.pathKind?.(), shell.highBridge?.()],
  body: ({ s, rules, on, shell, tool }) => [
    ...openKinds(rules, s.age, s.unlocks).map((kind) => {
      const def = rules.settings.pathKinds[kind], cost = [...(def.item ? [{ id: def.item, n: def.n ?? 1 }] : []), ...(def.also ?? [])], lacks = missing(s, rules, cost);
      return card({
        id: kind,
        name: KIND_NAME[kind],
        picture: pathPicture(kind),
        under: cost.length ? h("span", { class: "i2-each" }, price(s, rules, cost), h("small", {}, "la case")) : price(s, rules, cost),
        poor: !!lacks,
        title: lacks ? `${KIND_NAME[kind]}. ${lacks}` : `${KIND_NAME[kind]} : glisse sur le sol pour tracer`,
        on: tool === "path" && (shell.pathKind?.() ?? "earth") === kind,
        press: () => (shell.pickPath ? shell.pickPath(kind) : on.path()),
      });
    }),
    ...waterCards(s, rules, shell, tool),
  ],
};

const GROUND_CARDS: [GroundTool, string, IconName, string][] = [
  ["raise", "Élever", "ground_raise", "Monte le sol d'une marche"],
  ["lower", "Creuser", "ground_lower", "Descend le sol d'une marche"],
  ["flatten", "Aplanir", "ground_flatten", "Met à la hauteur de la case où le geste commence"],
  ["smooth", "Lisser", "ground_smooth", "Adoucit les marches"],
  ["paint", "Peindre", "ground_paint", "Change l'allure du sol, sans rien changer d'autre"],
];

/** The ground tools, the paints with the brush for painting, and its size. */
export const groundStrip: StripDef = {
  id: "ground",
  stamp: ({ s, shell }) => [s.tools, s.unlocks.length, shell.ground?.()],
  body: ({ s, rules, shell }, again) => {
    const now = shell.ground?.();
    if (!now) return [];
    const cards = GROUND_CARDS.map(([tool, name, pic, what]) => {
      const has = !!groundItem(s, rules, tool);
      return card({ id: tool, name, picture: icon(pic), title: `${name} : ${what}`, on: now.tool === tool, ...(has ? {} : { closed: `Fabrique : ${needsTool(rules, tool)}` }), press: () => (shell.pickGround?.(tool), again()) });
    });
    const paints = now.tool !== "paint" ? [] : [...COATS.map((c) => ({ id: c.id as number, name: c.name as string, color: c.color as string })), { id: 0, name: "Gomme", color: "" }].map((c) => {
      const swatch = h("span", { class: "i2-ico" });
      swatch.innerHTML = c.id ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 27 L24 15 L44 27 L24 39 Z" fill="${c.color}" stroke="#26262b" stroke-width="2.6" stroke-linejoin="round"/>${c.id === 2 ? '<path d="M17 27h.1M24 22h.1M31 28h.1M23 32h.1" stroke="#fff2a8" stroke-width="4.5" stroke-linecap="round"/>' : ""}</svg>` : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 32 L26 10 L40 22 L24 40 L16 40 Z" fill="#f2a5a0" stroke="#26262b" stroke-width="2.6" stroke-linejoin="round"/><path d="M16 22 L31 34" stroke="#26262b" stroke-width="2.6"/></svg>`;
      return card({ id: `coat${c.id}`, name: c.name, picture: swatch, on: now.coat === c.id, press: () => (shell.pickCoat?.(c.id), again()) });
    });
    const wider = rules.unlocks.filter((u) => u.effects.brush && !s.unlocks.includes(u.id) && u.effects.brush > now.max)[0];
    const size = card({
      id: "size",
      name: `Brosse ${now.size} × ${now.size}`,
      picture: icon("plus"),
      under: now.max > 1 ? "Clique : autre taille" : wider ? `Recherche : ${wider.name}` : "",
      title: "Taille de la brosse : Maj + molette, ou + et -",
      press: () => {
        // round the sizes: up, then back to one
        if (now.size < now.max) shell.resizeBrush?.(1);
        else for (let n = now.max; n > 1; n -= 2) shell.resizeBrush?.(-1);
        again();
      },
    });
    return [...cards, ...paints, size];
  },
};

export const bagStrip = (open: Openers): StripDef => ({
  id: "bag",
  stamp: ({ s }) => [s.inventory, s.tools],
  lead: () => [bigButton("bag", "bag", "Ouvrir", open.bag)],
  body: ({ s, rules }) => {
    const all = sortBag(s.inventory, rules).slots, ids = [...new Set(all.map((x) => x.id))];
    if (!ids.length) return [h("p", { class: "i2-empty" }, "Ton sac est vide. Tiens le clic sur un arbre ou une pierre pour récolter.")];
    return ids.map((id) => card({ id, name: nameOf(rules, id), picture: picture(iconUrl(id)), under: h("span", { class: "i2-count" }, `× ${count(s.inventory, id)}`), press: open.bag }));
  },
});

/** A research shows the first building it opens, else the flask. */
function knowPicture(rules: Rules, u: UnlockDef | undefined, age: number): HTMLElement {
  const def = rules.builds.find((b) => u?.effects.builds?.includes(b.id));
  return def ? picture(buildPicture(def, Math.max(def.age, age))) : icon("know");
}

export const knowStrip = (open: Openers): StripDef => ({
  id: "know",
  stamp: ({ s }) => [s.unlocks.length, s.age, s.inventory.slots, s.research && Math.floor(s.research.acc / 2), s.research?.fed, picturesStamp()],
  lead: () => [bigButton("know", "know", "Tout voir", open.research)],
  body: ({ s, rules, say, on }) => {
    const run = runningProgress(s, rules), next = nextUseful(s, rules, say);
    const list = rules.unlocks.filter((u) => u.id !== run?.id && !u.auto && ageOf(rules, u) <= s.age && cardStatus(s, rules, u, say).kind === "possible");
    list.sort((a, b) => Number(b === next) - Number(a === next));
    const now = run && card({ id: run.id, name: run.name, picture: knowPicture(rules, rules.unlocks.find((u) => u.id === run.id), s.age), on: true, under: h("span", { class: "i2-run" }, bar(run.progress), h("small", {}, `${run.fed} / ${run.need}`)), title: `Recherche en cours : ${run.name}`, press: open.research });
    if (!now && !list.length) return [h("p", { class: "i2-empty" }, "Rien à chercher pour l'instant : fais grandir ton village.")];
    return [now, ...list.map((u) => {
      const lacks = missing(s, rules, u.cost);
      return card({ id: u.id, name: u.name, picture: knowPicture(rules, u, s.age), under: price(s, rules, u.cost), poor: !!lacks, title: lacks ? `${u.name}. ${lacks}` : `Chercher : ${u.name}`, press: () => on.research(u.id) });
    })].filter((x): x is HTMLElement => !!x);
  },
});

const LINE_ICON: Record<string, IconName> = { minute: "quest", long: "go", phase: "town", grow: "build" };

export const questStrip = (open: Openers): StripDef => ({
  id: "quest",
  stamp: ({ s, rules }) => questsOf(s, rules).filter((q) => q.state === "now").map((q) => [q.id, q.have]),
  lead: () => [bigButton("quest", "quest", "Journal", open.journal), ...open.windows().filter((w) => w.id === "book").map((w) => bigButton("book", "book", "Livre", () => open.toggle("book"), w.on))],
  body: ({ s, rules }) => {
    const now = questsOf(s, rules).filter((q) => q.state === "now");
    if (!now.length) return [h("p", { class: "i2-empty" }, "Toutes les quêtes sont faites.")];
    return now.map((q) => h("button", { type: "button", class: "i2-card wide", dataset: { card: q.id }, attrs: { title: q.text }, onclick: open.journal },
      icon(LINE_ICON[q.line] ?? "quest"), h("span", { class: "i2-wide-text" }, h("b", {}, q.text), h("span", { class: "i2-run" }, bar(q.need ? q.have / q.need : 0), h("small", {}, `${Math.floor(q.have)} / ${q.need}`)))));
  },
});

/** The capsule asks for something, or a plan is to be chosen. */
const hasOrders = (s: GameState, rules: Rules): boolean => !!s.order || openOrders(s, rules).length > 0 || offeredPlans(s, rules).length > 0;

export const townStrip = (open: Openers): StripDef => ({
  id: "town",
  stamp: ({ s, rules }) => [s.citizens.length, s.citizens.filter((z) => z.job === null).length, open.windows(), hasOrders(s, rules)],
  body: ({ s, rules }) => {
    const free = s.citizens.filter((z) => z.job === null).length;
    return [
      h("div", { class: "i2-card wide still" }, icon("people"), h("span", { class: "i2-wide-text" }, h("b", {}, `${s.citizens.length} habitant${s.citizens.length > 1 ? "s" : ""}`), h("small", {}, free ? `${free} sans travail` : "Tout le monde travaille"))),
      ...open.windows().filter((w) => w.id !== "book" && w.id !== "map").map((w) => card({ id: w.id, name: w.label, picture: icon(w.icon), on: w.on, press: () => open.toggle(w.id) })),
      card({ id: "flows", name: "Production", picture: icon("chart"), press: open.flows }),
      hasOrders(s, rules) ? card({ id: "orders", name: "Commandes", picture: icon("order"), press: open.orders }) : null,
    ].filter((x): x is HTMLElement => !!x);
  },
});

const MARK_ICON: Record<string, IconName> = { part: "gear", ruin: "town", cave: "go", village: "people" };

export const mapStrip = (open: Openers): StripDef => ({
  id: "map",
  stamp: ({ s, rules }) => [mapData(s, rules).marks.map((m) => [m.id, m.found]), open.windows().find((w) => w.id === "map")?.on],
  lead: () => open.windows().filter((w) => w.id === "map").map((w) => bigButton("map", "map", "Ouvrir", () => open.toggle("map"), w.on)),
  body: ({ s, rules, shell }) => {
    const marks = mapData(s, rules).marks;
    if (!marks.length) return [h("p", { class: "i2-empty" }, "Marche loin du camp : ce que tu trouves s'ajoute ici.")];
    return marks.map((m) => card({ id: m.id, name: m.name, picture: icon(MARK_ICON[m.kind] ?? "go"), under: m.found ? "Déjà trouvé" : MARK_NAME[m.kind], press: () => shell.look?.(m.x, m.y) }));
  },
});

export const viewStrip = (open: Openers): StripDef => ({
  id: "view",
  stamp: ({ shell }) => shell.effects?.on(),
  body: ({ shell }) => {
    const one = (id: string, name: IconName, label: string, press?: () => void) => press ? card({ id, name: label, picture: icon(name), press }) : null;
    return [
      one("near", "plus", "Plus près", shell.zoom && (() => shell.zoom!(1))),
      one("far", "minus", "Plus loin", shell.zoom && (() => shell.zoom!(-1))),
      shell.effects ? card({ id: "effects", name: "Beaux effets", picture: icon("effects"), on: shell.effects.on(), under: shell.effects.on() ? "Allumés" : "Éteints", press: shell.effects.toggle }) : null,
      one("menu", "pause", "Pause", shell.menu),
      one("options", "gear", "Options", shell.options),
      one("help", "help", "Touches", open.help),
      one("create", "create", "Créer", shell.create),
    ].filter((x): x is HTMLElement => !!x);
  },
});
