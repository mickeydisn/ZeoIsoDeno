/**
 * One block in detail, in a sheet at the side: how the town lays it, its shapes and tiles one by one with their roles,
 * and what the rules say of it.
 */
import { byId, h } from "../../../../libs/web/dom.ts";
import type { Shot } from "../../../../libs/web/gameUi/pictures/growPictures.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { assetDetail } from "../blocks/assets.ts";
import { thingSheet } from "../inventory/sheet.ts";
import { itemSheet } from "../items/detail.ts";
import { itemRef, linkRef, refView } from "../items/links.ts";
import { entriesOf } from "../items/page.ts";
import { seeIn, type SeeLink, thingLinks } from "../../../../libs/web/view/links.ts";
import { allTiles } from "../blocks/tiles.ts";
import { tileLayer } from "@iso-engine/generator/building/config/model.ts";
import type { Guide, GuideBlock } from "./guide.ts";
import { icon, sortIcon } from "./icons.ts";
import {
  bodyShape,
  captionOf,
  type Configs,
  type Cut,
  type Entry,
  entryLayout,
  isCut,
  isSlim,
  matesOf,
  PART_NAMES,
  placingOf,
  type Role,
  ROLES,
  type Scene,
  sceneOf,
  shapesFor,
  single,
  slimCut,
  SLIM_NAMES,
  slimShapes,
  slimTiles,
  SORTS,
  typeName,
} from "../blocks/inventory.ts";
import { phone, picture, sheetScale } from "../blocks/pictures.ts";
import { rolesFrame, view } from "../blocks/shots.ts";
import { asksOf, gainLines, opener, price } from "./ui.ts";
import { villagesOf } from "./villages.ts";
import { blockGains, branchOf, reachOf, roleOf } from "./words.ts";

/** `list`: the blocks the arrows go through, those of the page it was opened from. */
const sheet = { list: [] as string[], last: "" };
let g: Guide, entries: Entry[] = [], configs: Configs;
/** Told when another block is asked for (its id), or none. */
let go: (id: string) => void = () => {};

const dialog = () => byId<HTMLDialogElement>("detail");

/**
 * A picture of the detail, with its words. `shape`: large, one by row on a phone; `tile`: one tile, at its own smaller
 * scale; `little`: a block of one tile, in a low frame; `scene`: a piece of a quarter, the whole width.
 */
function figure(kind: "scene" | "shape" | "turn" | "little" | "tile", key: string, name: string, more: string, shot: () => Shot): HTMLElement {
  const box = h("div", { class: "pic wait", attrs: { role: "img", "aria-label": name } });
  const el = h("figure", {}, box, h("figcaption", {}, name, more ? h("span", {}, more) : null));
  const sheet = Math.min(720, document.documentElement.clientWidth) - (phone.matches ? 20 : 32), half = (sheet - 8) / 2 - 18;
  const [width, height] = kind === "scene"
    ? [sheet - 18, phone.matches ? 260 : 360]
    : kind === "tile"
    ? [86, 132]
    : kind === "little"
    ? [half, 150]
    : kind === "shape"
    ? [phone.matches ? sheet - 18 : half, phone.matches ? 220 : 280]
    : [half, phone.matches ? 190 : 280];
  const scale = sheetScale() * (kind === "tile" ? .6 : 1);
  picture(box, { key: `${key}:${scale}:${width}`, shot, scale, box: [width, height], urgent: true });
  return el;
}

function cutShot(layout: LayoutTile[], roles: ReadonlyMap<string, Role>): Shot {
  return { tiles: layout, tint: view.roles ? (t) => ROLES[roles.get(`${t.x},${t.y}`)!]?.color : undefined };
}

/** One picture of a cut block: its caption, the small line under it, what it draws. */
interface CutShot {
  id: string;
  name: string;
  sub: string;
  cut: () => Shot;
}

/** A cut block with its role colours: the shapes the game lays, then their tiles one by one. */
function rolesSections(e: Entry, title: string, shapes: CutShot[], tiles: CutShot[], roles: ReadonlySet<Role>): Node[] {
  const colored = view.roles ? "c" : "n";
  return rolesFrame(
    () => redrawn(() => renderDetail(e)),
    title,
    shapes.map((s) => figure("shape", `shape:${e.id}:${s.id}:${colored}`, s.name, s.sub, s.cut)),
    tiles.map((t) => figure("tile", `tile:${e.id}:${t.id}:${colored}`, t.name, t.sub, t.cut)),
    roles,
  );
}

/** Draws again where the sheet stands, the switch still in hand. */
function redrawn(draw: () => void) {
  const at = dialog().scrollTop;
  draw();
  dialog().scrollTop = at;
  byId("roles").focus({ preventScroll: true });
}

/** A cut shape: the shapes the game lays, then their tiles one by one. */
function cutSections(e: Entry): Node[] {
  const cfg = configs.get(e.quarter.config)!;
  const shapes = shapesFor(cfg, e.target).map((s) => ({ s, cut: bodyShape(cfg, e.target, s) })).filter((x): x is { s: typeof x.s; cut: Cut } => !!x.cut);
  const used: Cut["used"] = new Map(shapes.flatMap((x) => [...x.cut.used]));
  const tiles = [...used].sort(([, a], [, b]) => Object.keys(PART_NAMES).indexOf(a.part) - Object.keys(PART_NAMES).indexOf(b.part) || a.index - b.index);
  return rolesSections(
    e,
    e.sort === "passage" ? "Dans une maison" : "Les formes que le jeu pose",
    shapes.map(({ s, cut }) => ({ id: s.id, name: s.name, sub: "", cut: () => cutShot(cut.layout, cut.roles) })),
    tiles.map(([name, t]) => ({ id: name, name: ROLES[t.role].name, sub: `${PART_NAMES[t.part]} ${t.index + 1}`, cut: () => cutShot(single(cfg, name), new Map([["0,0", t.role]])) })),
    new Set(tiles.map(([, t]) => t.role)),
  );
}

/** A trade of a house two wide: small houses, its 8 tiles, and who may share its roof. */
function slimSections(e: Entry): Node[] {
  const cfg = configs.get(e.quarter.config)!, mates = matesOf(cfg, e.target);
  const nameOf = (t: string) => entries.find((x) => x.targets.includes(t) && x.used.includes(e.quarter))?.name ?? t;
  const shapes = slimShapes(cfg, e.target).flatMap((s) => {
    const cut = slimCut(cfg, s.cells), other = s.cells.find((c) => c.kind !== e.target)?.kind;
    return cut ? [{ id: s.id, name: s.name, sub: other ? `avec « ${nameOf(other)} »` : "", cut: () => cutShot(cut.layout, cut.roles) }] : [];
  });
  const tiles = slimTiles(e.target).map((t) => ({ id: t.name, name: ROLES[t.role].name, sub: SLIM_NAMES[t.part], cut: () => cutShot(single(cfg, t.name), new Map([["0,0", t.role]])) }));
  const list = (kinds: string[]) => kinds.length ? kinds.map(nameOf).join(", ") : "aucun autre métier";
  return [
    ...rolesSections(e, "Les formes que le jeu pose", shapes, tiles, new Set(slimTiles(e.target).map((t) => t.role))),
    h(
      "section",
      {},
      h("h3", {}, "Avec qui il partage une maison"),
      h("p", { class: "placing" }, `Oui (même toit) : ${list(mates.share)}.`),
      h("p", { class: "placing" }, `Non (autre toit) : ${list(mates.never)}.`),
    ),
  ];
}

function turnSection(e: Entry): Node[] {
  const little = e.size === "1 × 1";
  const names = ["De face", "Un quart de tour", "Demi-tour", "Trois quarts de tour"];
  const views = names.map((n, turn) => figure(little ? "little" : "turn", `turn:${e.id}:${turn}`, n, "", () => ({ tiles: entryLayout(configs, e, turn) })));
  return [h("section", {}, h("h3", {}, "Sous ses quatre tours"), h("div", { class: `shots${little ? " little" : ""}` }, ...views))];
}

/** Laid only when a detail opens, once a block. */
const scenes = new Map<string, Scene | null>();
const SCENE_TINT = "rgba(255,130,20,.55)";

/** How the town lays the block: the sentence, then a scene of the real generator with the block tinted. */
function placingSection(e: Entry): Node {
  if (e.label) return h("section", {}, h("h3", {}, "Comment on le pose"), h("p", { class: "placing" }, `${SORTS.lone.about}${e.twin ? ` (${e.twin})` : ""}.`));
  const cfg = configs.get(e.quarter.config)!;
  const nameOf = (t: string) => entries.find((x) => x.targets.includes(t) && x.used.includes(e.quarter))?.name ?? t;
  if (!scenes.has(e.id)) scenes.set(e.id, sceneOf(cfg, e.quarter, e.target));
  const scene = scenes.get(e.id);
  const shot = () => ({ tiles: scene!.layout, tint: (t: LayoutTile) => scene!.own.has(`${t.x},${t.y}`) ? SCENE_TINT : undefined });
  return h(
    "section",
    {},
    h("h3", {}, "Comment la ville le pose"),
    h("p", { class: "placing" }, placingOf(cfg, e, nameOf)),
    scene ? h("div", { class: "shots scene" }, figure("scene", `scene:${e.id}`, captionOf(cfg, e, scene, nameOf), "", shot)) : null,
  );
}


const section = (title: string, ...body: (Node | string | null)[]) => h("section", {}, h("h3", {}, title), ...body);

/** What the rules say of the block: what it does, what it asks for, what opens it, its price. */
function rulesSection(b: GuideBlock): Node {
  const row = (name: string, ...value: (Node | string | null)[]) => h("div", {}, h("dt", {}, name), h("dd", {}, ...value)), [sign, word] = roleOf(g, b), branch = branchOf(g, b);
  return section(
    "Ce qu’il fait",
    b.kind?.text ? h("p", { class: "placing" }, b.kind.text) : null,
    h(
      "dl",
      { class: "says" },
      row("Rôle", h("span", { class: "fx" }, icon(sign), word), branch ? h("small", {}, ` ${branch}`) : null),
      row("Donne", gainLines(g, blockGains(g, b))),
      row("Pour qui", reachOf(g, b)),
      row("Demande dans le quartier", asksOf(g, b)),
      row("Débloqué par", opener(g, b)),
      row("Prix", price(g, b.kind?.cost ?? b.work?.cost ?? [])),
    ),
  );
}

function facts(e: Entry): HTMLElement {
  const fact = (name: string, value: (Node | string)[], wide = false) => h("div", { class: wide ? "wide" : "" }, h("dt", {}, name), h("dd", {}, ...value));
  const uses = [...new Set(e.used.map((q) => q.type))].map((type) => {
    const ages = e.used.filter((q) => q.type === type).map((q) => q.age);
    return h("span", {}, icon(type), `${typeName(type)} : âge${ages.length > 1 ? "s" : ""} ${ages.join(", ")}`);
  });
  return h(
    "dl",
    { class: "sizes" },
    fact("Type de bloc", [h("span", {}, sortIcon(e.sort), SORTS[e.sort].name), h("small", {}, SORTS[e.sort].about)], true),
    e.twin ? fact("Même nom qu’un autre bloc", [e.twin], true) : null,
    fact("Taille", [e.size]),
    e.label ? null : fact("Hauteur", [e.height === null ? "—" : `${e.height.toLocaleString("fr-FR")} étage${e.height > 1 ? "s" : ""}`]),
    e.label ? null : fact("Tuiles", [String(e.tiles.length)]),
    fact("Utilisé par", uses, true),
    fact(e.label ? "Nom dans les règles" : "Nom dans la config", [h("code", {}, `${e.label ? "" : `${e.quarter.config} / `}${e.target}`)], true),
  );
}

/** The building-config files as written: the kit of each tile. */
let files: Record<string, { layers?: Record<string, { kit3d?: { kit: string } }> } | undefined> = {};
export const useKits = (all: Record<string, unknown>) => void (files = all as typeof files);

/** The objects the block asks, makes or is paid with: each opens its sheet of the inventory. */
function itemsSection(b: GuideBlock): Node | null {
  const mine = (list: Parameters<typeof linkRef>[1][]) => list.some((l) => (l.kind === "build" || l.kind === "recipe") && linkRef(g, l).open === b.id);
  const cost = new Set((b.kind?.cost ?? b.work?.cost ?? []).map((s) => s.id));
  const part = (title: string, ids: string[]) => ids.length ? [h("h4", {}, title), h("div", { class: "refs wrap" }, ...ids.map((id) => refView(itemRef(g, id), go)))] : [];
  const all = entriesOf(g);
  const parts = [
    ...part("Fabrique", all.filter((e) => mine(e.made)).map((e) => e.id)),
    ...part("Utilise", all.filter((e) => !cost.has(e.id) && mine(e.used)).map((e) => e.id)),
    ...part("Coûte", all.filter((e) => cost.has(e.id)).map((e) => e.id)),
  ];
  return parts.length ? section("Objets", ...parts) : null;
}

/** The other apps that show this block. */
function elsewhere(e: Entry): Node | null {
  if (e.label) return seeIn([["Voxel Building", thingLinks.voxel(e.label.replace(/^bld_/, ""))]]);
  const name = e.quarter.config, layers = files[name]?.layers ?? {}, cfg = configs.get(name), mine = new Set(e.tiles);
  const tiles = cfg ? allTiles(cfg).filter((t) => mine.has(t.name!)).map(tileLayer) : [];
  const kits = [...new Set(tiles.flatMap((t) => layers[t]?.kit3d?.kit ?? []))];
  return seeIn([
    ["Building Config (le quartier)", thingLinks.config(name)],
    ["Voxel Building (le quartier)", thingLinks.wave(name)],
    ...kits.map((k): SeeLink => [`Kit ${k}`, thingLinks.kit(k)]),
  ]);
}

/** The block or the drawing an address names. */
const found = (id: string): { id: string; name: string; b?: GuideBlock; e?: Entry } | undefined => {
  const b = g.blocks.find((x) => x.id === id), e = b?.entry ?? entries.find((x) => x.id === id);
  return b || e ? { id, name: b?.name ?? e!.name, b, e } : undefined;
};

function drawing(e: Entry): Node[] {
  const cfg = configs.get(e.quarter.config);
  return [placingSection(e), ...e.label || !cfg ? turnSection(e) : isSlim(cfg, e.target) ? slimSections(e) : isCut(cfg, e.target) ? cutSections(e) : turnSection(e), facts(e)];
}

/** Only the drawings, for the switch of the roles. */
function renderDetail(e: Entry) {
  byId("d-drawing").replaceChildren(...drawing(e));
}

/** A piece of an exchange building or of a dungeon. */
const asset = (id: string) => assetDetail(id, (people) => villagesOf(g).find((v) => v.id === people)?.name ?? people);

function render(id: string) {
  const piece = asset(id) ?? itemSheet(g, id, go) ?? thingSheet(g, id, go), x = piece ? undefined : found(id)!, at = sheet.list.indexOf(id);
  const button = (name: string, label: string, run: () => void, off = false) => h("button", { type: "button", title: label, id: `d-${name}`, disabled: off, onclick: run, attrs: { "aria-label": label } }, icon(name));
  dialog().replaceChildren(
    h(
      "div",
      { class: "sheet-head" },
      button("prev", "Précédent", () => go(sheet.list[at - 1]), at <= 0),
      button("next", "Suivant", () => go(sheet.list[at + 1]), at < 0 || at >= sheet.list.length - 1),
      h("h2", { id: "detail-name" }, piece?.name ?? x!.name),
      button("close", "Fermer", () => go("")),
    ),
    piece ? h("div", { class: "sheet-body" }, ...piece.body(() => redrawn(() => render(id)))) : h("div", { class: "sheet-body" }, ...[x!.b ? rulesSection(x!.b) : h("p", { class: "placing" }, "Un dessin qu’aucune règle ne pose à lui seul : le départ d’un quartier, un second dessin d’un bloc, ou un dessin en réserve."), x!.b ? itemsSection(x!.b) : null, x!.e ? elsewhere(x!.e) : null, h("div", { id: "d-drawing" }, ...x!.e ? drawing(x!.e) : [])].filter((n) => n !== null)),
  );
}

/** Shows the block of this id, or closes ("", or a block that is gone). */
export function showDetail(id: string): void {
  const box = dialog(), was = sheet.last;
  if (!id || !found(id) && !asset(id) && !itemSheet(g, id, go) && !thingSheet(g, id, go)) {
    sheet.last = "";
    if (box.open) box.close();
    if (was) document.querySelector<HTMLElement>(`[data-block="${CSS.escape(was)}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (id === was && box.open) return;
  // the arrows follow the page, in its order; another block opened from the sheet itself is not on it
  if (!box.open) sheet.list = [...new Set([...document.querySelectorAll<HTMLElement>("main [data-block]")].filter((x) => x.offsetParent).map((x) => x.dataset.block!))];
  sheet.last = id;
  const by = document.activeElement?.id;
  render(id);
  if (!box.open) box.showModal();
  box.scrollTop = 0;
  const same = by === "d-prev" || by === "d-next" ? byId<HTMLButtonElement>(by) : null;
  (same && !same.disabled ? same : byId("d-close")).focus();
}

/** The game it reads, and who changes the address. */
export function useDetail(guide: Guide, ask: (id: string) => void): void {
  g = guide, entries = guide.entries, configs = guide.configs, go = ask, sheet.last = "";
  scenes.clear();
}

/** The keys and the clicks of the sheet, once. */
export function mountDetail(): void {
  dialog().addEventListener("cancel", (e) => (e.preventDefault(), go("")));
  // the backdrop is the dialog itself
  dialog().addEventListener("click", (e) => {
    if (e.target === dialog() && e.clientX < dialog().getBoundingClientRect().left) go("");
  });
  addEventListener("keydown", (e) => {
    if (!dialog().open || (e.target as Element).closest("input")) return;
    if (e.key === "ArrowLeft") byId("d-prev").click();
    if (e.key === "ArrowRight") byId("d-next").click();
  });
}
