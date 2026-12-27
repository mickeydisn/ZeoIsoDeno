/** Inventaire des quartiers: every block of a growing quarter, computed in the page (inventory.ts). */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { byId, h } from "../../../libs/web/dom.ts";
import { fetchJson } from "../../../libs/web/http.ts";
import { growConfigs } from "../../../libs/web/growConfigs.ts";
import { layoutPictures, type Shot } from "../../../libs/web/gameUi/growPictures.ts";
import { readRules } from "../../../libs/web/gameUi/play/loadPlay.ts";
import { ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import {
  type Block,
  blockLayout,
  blocksOfQuarter,
  bodyShape,
  type Configs,
  type Cut,
  laidRole,
  moduleShape,
  PART_NAMES,
  type Quarter,
  quartersOf,
  type Role,
  ROLES,
  sheetsOf,
  shapesFor,
  single,
  SORT_NAMES,
  type Sort,
  typeName,
} from "./inventory.ts";

type Groups = Parameters<typeof sheetsOf>[2];

const url = new URLSearchParams(location.search);
const state = {
  type: url.get("type") ?? "home",
  age: Number(url.get("age") ?? 4),
  sort: url.get("sorte") ?? "",
  search: url.get("q") ?? "",
  block: url.get("bloc") ?? "",
  roles: url.get("roles") !== "0",
};

let quarters: Quarter[] = [], configs: Configs, groups: Groups = [];
let quarter: Quarter, cfg: BuildingConfig, blocks: Block[] = [];

/* ------------------------------------------- pictures, made when seen */

interface Want {
  key: string;
  shot: () => Shot;
  scale?: number;
  square: boolean;
}
const made = new Map<string, string | null>();
const wants = new WeakMap<Element, Want>();
let queue: { el: HTMLElement; want: Want }[] = [], busy = false;

const seen = new IntersectionObserver((entries) => {
  for (const e of entries) {
    const want = wants.get(e.target);
    if (!e.isIntersecting || !want) continue;
    seen.unobserve(e.target);
    queue.push({ el: e.target as HTMLElement, want });
  }
  void work();
}, { rootMargin: "300px" });

function show(el: HTMLElement, src: string | null | undefined, alt: string) {
  if (!el.isConnected) return;
  el.replaceWith(src ? h("img", { src, alt }) : h("p", { class: "note missing" }, "Pas d’image"));
}

/** A few pictures at a time: their sheets are opened once, then let go. */
async function work(): Promise<void> {
  if (busy) return;
  busy = true;
  while (queue.length) {
    queue = queue.filter((j) => j.el.isConnected);
    const first = queue[0];
    if (!first) break;
    const batch = queue.filter((j) => j.want.scale === first.want.scale && j.want.square === first.want.square).slice(0, 8);
    queue = queue.filter((j) => !batch.includes(j));
    const todo = batch.filter((j) => !made.has(j.want.key));
    let urls: (string | null)[] = [];
    try {
      urls = await layoutPictures(todo.map((j) => j.want.shot()), { scale: first.want.scale, square: first.want.square });
    } catch (e) {
      console.error("Pictures not made:", e);
    }
    todo.forEach((j, i) => made.set(j.want.key, urls[i] ?? null));
    for (const j of batch) show(j.el, made.get(j.want.key), j.el.dataset.alt ?? "");
  }
  busy = false;
}

/** A place for a picture, drawn when it comes into view. */
function picture(key: string, alt: string, shot: () => Shot, scale?: number, square = false): HTMLElement {
  const full = `${quarter.config}:${key}`;
  if (made.get(full)) return h("img", { src: made.get(full)!, alt });
  const el = h("span", { class: "wait", attrs: { "data-alt": alt } });
  wants.set(el, { key: full, shot, scale, square });
  seen.observe(el);
  return el;
}

/** A shape or a tile, its tiles coloured by role when asked. */
function cutShot(layout: LayoutTile[], roles: ReadonlyMap<string, Role>): Shot {
  const on = state.roles;
  return { tiles: layout, tint: on ? (t) => ROLES[roles.get(`${t.x},${t.y}`)!]?.color : undefined };
}
const colored = () => state.roles ? "c" : "n";

/* ------------------------------------------------------------ the cut */

const canCut = (b: Block) => b.sort === "body" || b.sort === "module" || b.sort === "passage" || (b.sort !== "court" && b.tiles.length > 1);

function tileFigure(name: string, role: Role, more: string): HTMLElement {
  const layout = () => single(cfg, name);
  return h(
    "figure",
    { class: "tile" },
    picture(`tile:${name}:${colored()}`, name, () => cutShot(layout(), new Map([["0,0", role]])), 0.5),
    h("figcaption", {}, ROLES[role].name, h("span", {}, more)),
  );
}

function legend(roles: Iterable<Role>): HTMLElement {
  const all = new Set(roles);
  return h("div", { class: "legend" }, ...(Object.keys(ROLES) as Role[]).filter((r) => all.has(r)).map((r) => {
    const dot = h("i", {});
    dot.style.background = ROLES[r].color;
    return h("span", {}, dot, ROLES[r].name);
  }));
}

const tilesInRow = (cut: Cut["used"]) =>
  [...cut].sort(([, a], [, b]) => a.part.localeCompare(b.part) || a.index - b.index).map(([name, t]) => ({ name, ...t }));

/** The tiles one by one, part by part, then the shapes put together from them. */
function bodyCut(b: Block): Node[] {
  const shapes = shapesFor(cfg, b.target).map((s) => ({ s, cut: bodyShape(cfg, b.target, s) })).filter((x): x is { s: typeof x.s; cut: Cut } => !!x.cut);
  if (!shapes.length) return [h("p", { class: "note" }, "La config n’a pas toutes les tuiles de cette forme.")];
  const used: Cut["used"] = new Map(shapes.flatMap((x) => [...x.cut.used]));
  const parts = [...new Set(tilesInRow(used).map((t) => t.part))];
  // a tile of another kind (a way through borrows the rows of its roof)
  const other = (name: string) => b.tiles.includes(name) ? "" : ` (${name})`;
  return [
    legend([...used.values()].map((t) => t.role)),
    h("h3", {}, "Les tuiles, une par une"),
    h("p", { class: "note" }, `${used.size} tuiles posées par les formes ci-dessous (${b.tiles.length} tuiles à ce nom dans la config).`),
    ...parts.flatMap((part) => [
      h("h3", {}, `Morceau « ${PART_NAMES[part]} »`),
      h("div", { class: "row" }, ...tilesInRow(used).filter((t) => t.part === part).map((t) => tileFigure(t.name, t.role, `rangée ${Math.floor(t.index / 3) + 1}, colonne ${t.index % 3 + 1}${other(t.name)}`))),
    ]),
    h("h3", {}, "Les formes assemblées (comme le jeu les pose)"),
    h("div", { class: "row" }, ...shapes.map(({ s, cut }) =>
      h(
        "figure",
        { class: "shape" },
        picture(`shape:${b.target}:${s.id}:${colored()}`, s.name, () => cutShot(cut.layout, cut.roles), 0.45),
        h("figcaption", {}, s.name),
      )
    )),
  ];
}

/** The five parts of a 3x3 module; its tiles on demand. */
function moduleCut(b: Block): Node[] {
  const parts = Object.keys(PART_NAMES).map((part) => ({ part, cut: moduleShape(cfg, b.target, part) })).filter((x) => x.cut) as { part: string; cut: Cut }[];
  const tiles = h("div", { class: "row" });
  return [
    legend(parts.flatMap((p) => [...p.cut.roles.values()])),
    h("div", { class: "row" }, ...parts.map(({ part, cut }) =>
      h(
        "figure",
        { class: "shape" },
        picture(`module:${b.target}:${part}:${colored()}`, PART_NAMES[part], () => cutShot(cut.layout, cut.roles), 0.4),
        h("figcaption", {}, PART_NAMES[part]),
        h("button", {
          type: "button",
          onclick: () => tiles.replaceChildren(...tilesInRow(cut.used).map((t) => tileFigure(t.name, t.role, `${PART_NAMES[part]}, case ${t.index + 1}`))),
        }, "Ses 9 tuiles"),
      )
    )),
    tiles,
  ];
}

function laidCut(b: Block): Node[] {
  const tiles = b.tiles.map((name) => ({ name, role: laidRole(cfg, name) }));
  return [
    legend(tiles.map((t) => t.role)),
    h("div", { class: "row" }, ...tiles.map((t) => tileFigure(t.name, t.role, t.name))),
  ];
}

function renderCut() {
  // the cut shapes first, then the halls
  const first: Sort[] = ["body", "module", "passage", "hall"];
  const rank = (b: Block) => first.includes(b.sort) ? first.indexOf(b.sort) : first.length;
  const list = blocks.filter(canCut).sort((a, b) => rank(a) - rank(b));
  const at = list.find((b) => b.target === state.block) ?? list[0];
  const box = byId("cut");
  if (!at) return void box.replaceChildren();
  // buttons for the halls (the others are opened from their card)
  const halls = list.filter((b) => b === at || b.sort === "body" || b.sort === "module" || b.sort === "passage" || b.sort === "hall");
  const chips = h("div", { class: "chips" }, ...halls.map((b) =>
    h("button", {
      type: "button",
      attrs: { "aria-pressed": String(b === at), title: SORT_NAMES[b.sort] },
      onclick: () => {
        state.block = b.target;
        remember();
        renderCut();
      },
    }, b.sort === "body" ? `${b.name} (forme découpée)` : b.name)
  ));
  const body = at.sort === "body" ? bodyCut(at) : at.sort === "module" || at.sort === "passage" ? moduleCut(at) : laidCut(at);
  box.replaceChildren(h("h2", {}, `Découpe : ${at.name}`), chips, ...body);
}

/* ------------------------------------------------------ the blocks */

function card(b: Block): HTMLElement {
  const own = b.age >= quarter.age;
  const rows: [string, string, string?][] = [
    ["Sorte", SORT_NAMES[b.sort]],
    ["Taille", b.size],
    ["Hauteur", b.height === null ? "—" : `${b.height.toLocaleString("fr-FR")} niveau${b.height > 1 ? "x" : ""}`],
    ["Âge", own ? `âge ${b.age}, le sien` : `repris de l’âge ${b.age}`, own ? "" : "old"],
    ["Donne", b.gives],
    ["Tuiles", String(b.tiles.length)],
  ];
  return h(
    "figure",
    { class: "card" },
    picture(`block:${b.target}`, b.name, () => ({ tiles: blockLayout(cfg, quarter, b) }), undefined, true),
    h("h3", {}, b.name),
    h("code", {}, b.target),
    h("dl", {}, ...rows.flatMap(([k, v, c]) => [h("dt", {}, k), h("dd", { class: c ?? "" }, v)])),
    canCut(b)
      ? h("button", {
        type: "button",
        onclick: () => {
          state.block = b.target;
          remember();
          renderCut();
          byId("cut").scrollIntoView({ behavior: "smooth" });
        },
      }, "Voir la découpe")
      : null,
  );
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function renderBlocks() {
  const q = plain(state.search.trim());
  const list = blocks.filter((b) => (!state.sort || b.sort === state.sort) && (!q || plain(`${b.name} ${b.target}`).includes(q)))
    .sort((a, b) => b.age - a.age);
  byId("blocks").replaceChildren(
    h("h2", {}, `Les blocs (${list.length})`),
    list.length ? h("div", { class: "grid" }, ...list.map(card)) : h("p", { class: "note" }, "Aucun bloc avec ce choix."),
  );
}

function renderNumbers() {
  const number = (n: number, label: string) => h("div", { class: "number" }, h("b", {}, n.toLocaleString("fr-FR")), h("span", {}, label));
  const sorts = (Object.keys(SORT_NAMES) as Sort[]).map((s) => [s, blocks.filter((b) => b.sort === s).length] as const).filter(([, n]) => n);
  byId("numbers").replaceChildren(
    h("h2", {}, `${quarter.name}, âge ${quarter.age}`),
    h(
      "div",
      { class: "numbers" },
      number(blocks.length, "blocs"),
      number(blocks.reduce((n, b) => n + b.tiles.length, 0), "tuiles"),
      ...sorts.map(([s, n]) => number(n, SORT_NAMES[s])),
      number(blocks.filter((b) => b.age < quarter.age).length, "repris d’un âge d’avant"),
      number(sheetsOf(cfg, blocks, groups), "planches d’images"),
    ),
  );
}

/* ------------------------------------------------------- the choices */

function remember() {
  const p = new URLSearchParams({ type: state.type, age: String(state.age) });
  if (state.sort) p.set("sorte", state.sort);
  if (state.search) p.set("q", state.search);
  if (state.block) p.set("bloc", state.block);
  if (!state.roles) p.set("roles", "0");
  history.replaceState(null, "", `?${p}`);
}

const options = (id: string, list: [string, string][], value: string) => {
  const select = byId<HTMLSelectElement>(id);
  select.replaceChildren(...list.map(([v, text]) => h("option", { value: v }, text)));
  select.value = value;
};

/** Another quarter: its blocks are computed again, its pictures asked as they are seen. */
function open() {
  const types = [...new Set(quarters.map((q) => q.type))];
  if (!types.includes(state.type)) state.type = types[0];
  const mine = quarters.filter((q) => q.type === state.type);
  quarter = mine.find((q) => q.age === state.age) ?? mine[mine.length - 1];
  state.age = quarter.age;
  cfg = configs.get(quarter.config)!;
  blocks = blocksOfQuarter(quarter, quarters, configs);
  queue = [];
  made.clear();
  options("type", types.map((t) => [t, typeName(t)]), state.type);
  options("age", mine.map((q) => [String(q.age), `${q.age} — ${q.name}`]), String(state.age));
  const sorts = [...new Set(blocks.map((b) => b.sort))];
  if (!sorts.includes(state.sort as Sort)) state.sort = "";
  options("sort", [["", "Toutes"], ...sorts.map((s): [string, string] => [s, SORT_NAMES[s]])], state.sort);
  remember();
  renderNumbers();
  renderCut();
  renderBlocks();
  byId("status").textContent = blocks.length ? "" : "Aucun bloc pour ce quartier.";
}

async function start() {
  mountAppNav("quarter-inventory");
  const read = readRules().then(async (rules) => [rules, await growConfigs(...quartersOf(rules).map((q) => q.config))] as const);
  const [[rules, all], assets] = await Promise.all([read, fetchJson<Groups>(ASSET_CONFIG_URL, { cache: "no-store" })]).catch((e) => {
    byId("status").textContent = `Impossible de lire le jeu : ${(e as Error).message}`;
    throw e;
  });
  configs = all;
  groups = assets;
  quarters = quartersOf(rules).filter((q) => configs.has(q.config));
  const on = (id: string, event: string, run: (el: HTMLInputElement) => void) => byId(id).addEventListener(event, (e) => run(e.target as HTMLInputElement));
  byId<HTMLInputElement>("search").value = state.search;
  byId<HTMLInputElement>("roles").checked = state.roles;
  on("type", "change", (el) => (state.type = el.value, state.block = "", open()));
  on("age", "change", (el) => (state.age = +el.value, state.block = "", open()));
  on("sort", "change", (el) => (state.sort = el.value, remember(), renderBlocks()));
  on("search", "input", (el) => (state.search = el.value, remember(), renderBlocks()));
  on("roles", "change", (el) => (state.roles = el.checked, remember(), renderCut()));
  open();
}

void start();
