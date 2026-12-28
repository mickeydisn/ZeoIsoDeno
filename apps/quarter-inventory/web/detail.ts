/**
 * One block in detail, in a sheet at the side: how the town lays it, its shapes and tiles one by one with their roles,
 * and what the rules say of it.
 */
import { byId, h } from "../../../libs/web/dom.ts";
import type { Shot } from "../../../libs/web/gameUi/growPictures.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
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
} from "./inventory.ts";
import { phone, picture, sheetScale } from "./pictures.ts";
import { asksOf, gainLines, opener, price } from "./ui.ts";
import { blockGains, branchOf, reachOf, roleOf } from "./words.ts";

/** `list`: the blocks the arrows go through, those of the page it was opened from. */
const view = { roles: true, list: [] as string[], last: "" };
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
  const legend = h("div", { class: "legend" }, ...(Object.keys(ROLES) as Role[]).filter((r) => roles.has(r)).map((r) => h("span", {}, h("i", { style: { background: ROLES[r].color } }), ROLES[r].name)));
  legend.hidden = !view.roles;
  return [
    h(
      "div",
      {},
      h(
        "label",
        { class: "roles-switch" },
        h("input", {
          type: "checkbox",
          id: "roles",
          checked: view.roles,
          attrs: { role: "switch" },
          onchange: (ev: Event) => {
            view.roles = (ev.target as HTMLInputElement).checked;
            const at = dialog().scrollTop;
            renderDetail(e);
            dialog().scrollTop = at;
            byId("roles").focus({ preventScroll: true });
          },
        }),
        "Colorer les rôles",
      ),
      legend,
    ),
    h(
      "section",
      {},
      h("h3", {}, title),
      h("div", { class: "shots shapes" }, ...shapes.map((s) => figure("shape", `shape:${e.id}:${s.id}:${colored}`, s.name, s.sub, s.cut))),
    ),
    h(
      "section",
      {},
      h("h3", {}, `Les tuiles, une par une (${tiles.length})`),
      h(
        "div",
        { class: "shots tiles" },
        ...tiles.map((t) => figure("tile", `tile:${e.id}:${t.id}:${colored}`, t.name, t.sub, t.cut)),
      ),
    ),
  ];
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

function render(id: string) {
  const x = found(id)!, at = view.list.indexOf(id);
  const button = (name: string, label: string, run: () => void, off = false) => h("button", { type: "button", title: label, id: `d-${name}`, disabled: off, onclick: run, attrs: { "aria-label": label } }, icon(name));
  dialog().replaceChildren(
    h(
      "div",
      { class: "sheet-head" },
      button("prev", "Bloc précédent", () => go(view.list[at - 1]), at <= 0),
      button("next", "Bloc suivant", () => go(view.list[at + 1]), at < 0 || at >= view.list.length - 1),
      h("h2", { id: "detail-name" }, x.name),
      button("close", "Fermer", () => go("")),
    ),
    h("div", { class: "sheet-body" }, x.b ? rulesSection(x.b) : h("p", { class: "placing" }, "Un dessin qu’aucune règle ne pose à lui seul : le départ d’un quartier, un second dessin d’un bloc, ou un dessin en réserve."), h("div", { id: "d-drawing" }, ...x.e ? drawing(x.e) : [])),
  );
}

/** Shows the block of this id, or closes ("", or a block that is gone). */
export function showDetail(id: string): void {
  const box = dialog(), was = view.last;
  if (!id || !found(id)) {
    view.last = "";
    if (box.open) box.close();
    if (was) document.querySelector<HTMLElement>(`[data-block="${CSS.escape(was)}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (id === was && box.open) return;
  // the arrows follow the page, in its order; another block opened from the sheet itself is not on it
  if (!box.open) view.list = [...new Set([...document.querySelectorAll<HTMLElement>("main [data-block]")].filter((x) => x.offsetParent).map((x) => x.dataset.block!))];
  view.last = id;
  const by = document.activeElement?.id;
  render(id);
  if (!box.open) box.showModal();
  box.scrollTop = 0;
  const same = by === "d-prev" || by === "d-next" ? byId<HTMLButtonElement>(by) : null;
  (same && !same.disabled ? same : byId("d-close")).focus();
}

/** The game it reads, and who changes the address. */
export function useDetail(guide: Guide, ask: (id: string) => void): void {
  g = guide, entries = guide.entries, configs = guide.configs, go = ask, view.last = "";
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
