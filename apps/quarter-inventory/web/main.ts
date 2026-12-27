/** Inventaire des quartiers: filters, a grid of every block, and one block in detail; computed in the page (inventory.ts). */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { byId, h } from "../../../libs/web/dom.ts";
import { fetchJson } from "../../../libs/web/http.ts";
import { growConfigs } from "../../../libs/web/growConfigs.ts";
import { layoutPictures, type Shot } from "../../../libs/web/gameUi/growPictures.ts";
import { readRules } from "../../../libs/web/gameUi/play/loadPlay.ts";
import { ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import {
  bodyShape,
  cardLayout,
  catalog,
  type Configs,
  type Cut,
  type Entry,
  type Gift,
  isCut,
  PART_NAMES,
  quartersOf,
  type Role,
  ROLES,
  sheetsOf,
  shapesFor,
  single,
  GROUPS,
  OLD_SORTS,
  type Sort,
  SORTS,
  turnedLayout,
  typeName,
} from "./inventory.ts";

/* ------------------------------------------------------------- icons */

/** Line icons on a 24 px grid: of the quarters, the sorts and the gifts. */
const ICONS: Record<string, string> = {
  home: "M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6",
  research: "M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14",
  craft: "M14 4l6 6-3 3-6-6zM11 9l-8 8 3 3 8-8",
  store: "M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9",
  harvest: "M5 21L19 7M14 4c5 0 7 3 6 8-2-3-4-4-7-4z",
  farm: "M12 21V8M12 8c-3 0-5-2-5-5 3 0 5 2 5 5zm0 0c3 0 5-2 5-5-3 0-5 2-5 5zm0 7c-3 0-5-2-5-5 3 0 5 2 5 5zm0 0c3 0 5-2 5-5-3 0-5 2-5 5z",
  house: "M4 20V10l8-6 8 6v10zM12 11v6M9 14h6",
  trade: "M3 11l9-7 9 7M5 10v10h14V10M9 17l6-6",
  body: "M4 4h7v9h9v7H4z",
  passage: "M3 20V5h18v15h-6v-6a3 3 0 0 0-6 0v6z",
  lean: "M4 20V4h7v16zM11 20v-9h9v9z",
  alone: "M7 7h10v10H7z",
  head: "M4 6h9l6 6-6 6H4z",
  grow: "M3 13h8v8H3zM13 13h8v8h-8zM8 3h8v8H8z",
  yard: "M3 20h18M5 20V8M12 20V8M19 20V8M3 11h18M3 16h18",
  thing: "M12 3l2.6 5.6 6 .7-4.4 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.4 9.3l6-.7z",
  court: "M4 4h16v16H4zM9 9h6v6H9z",
  beds: "M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3H10v6M5 11a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  room: "M4 4h16v5H4zM5 9v11h14V9M10 13h4",
  hands: "M7 12V6a1.5 1.5 0 0 1 3 0v5V4a1.5 1.5 0 0 1 3 0v7V5a1.5 1.5 0 0 1 3 0v8l2-2a1.5 1.5 0 0 1 2 2l-5 7a5 5 0 0 1-8-3z",
  porters: "M11 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 9l-2 6 4 6M11 15l-4 6M8 12l5-3 4 4M4 6h4v4H4z",
  work: "M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3",
  grove: "M12 3l6 8h-3l4 6H5l4-6H6zM12 17v4",
  seats: "M7 3v9h11M7 12v9M18 12v9M7 16h11",
  garden: "M12 21v-9M12 12c0-4-3-7-8-7 0 4 3 7 8 7zm0 2c0-4 3-7 8-7 0 4-3 7-8 7z",
  study: "M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14M16 16l5 5",
  link: "M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4",
  decor: "M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z",
  close: "M5 5l14 14M19 5L5 19",
  prev: "M15 4l-8 8 8 8",
  next: "M9 4l8 8-8 8",
};

function icon(name: string): SVGSVGElement {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "i");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", ICONS[name] ?? ICONS.decor);
  svg.append(path);
  return svg;
}

/* ------------------------------------------- pictures, made when near */

const phone = matchMedia("(max-width: 700px)");
/** CSS px for one px of the sheets, in the grid and in the detail: one for all, so sizes compare. */
const gridScale = () => phone.matches ? .27 : .4;
const sheetScale = () => phone.matches ? .4 : .6;
const density = () => Math.min(2, devicePixelRatio || 1);

interface Want {
  key: string;
  shot: () => Shot;
  /** CSS px for one sheet px. */
  scale: number;
  /** The room it has, CSS px. */
  box: [number, number];
  urgent: boolean;
}
interface Pic {
  url: string;
  w: number;
  h: number;
  reduced: boolean;
}
const made = new Map<string, Pic | null>();
const wants = new WeakMap<Element, Want>();
const near = new Set<HTMLElement>();
let busy = false;

const watcher = new IntersectionObserver((entries) => {
  for (const e of entries) {
    const el = e.target as HTMLElement;
    if (e.isIntersecting) near.add(el);
    else near.delete(el);
  }
  void work();
}, { rootMargin: "600px 0px" });

function fill(el: HTMLElement, pic: Pic | null) {
  const box = el.classList.contains("pic") ? el : el.querySelector<HTMLElement>(".pic")!;
  box.classList.remove("wait");
  if (!pic) return void box.classList.add("failed");
  box.classList.toggle("reduced", pic.reduced);
  box.replaceChildren(h("img", { src: pic.url, alt: "", width: pic.w, height: pic.h, decoding: "async" }));
  watcher.unobserve(el);
  near.delete(el);
}

/** Its picture at the size it is shown, not larger: what is kept stays small. */
async function keep(url: string, want: Want, rendered: number): Promise<Pic> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const w = img.naturalWidth * want.scale / rendered, hi = img.naturalHeight * want.scale / rendered;
  const k = Math.min(1, want.box[0] / w, want.box[1] / hi), out = { w: Math.round(w * k), h: Math.round(hi * k), reduced: k < .97 };
  const px = Math.round(out.w * density());
  if (px >= img.naturalWidth * .9) return { url, ...out };
  const small = h("canvas", { width: px, height: Math.round(out.h * density()) });
  small.getContext("2d")!.drawImage(img, 0, 0, small.width, small.height);
  return { url: small.toDataURL(), ...out };
}

/** The nearest to the middle of the window first, a few at a time: their sheets are opened once, then let go. */
async function work(): Promise<void> {
  if (busy) return;
  busy = true;
  while (near.size) {
    for (const el of near) if (!el.isConnected) near.delete(el);
    const middle = innerHeight / 2;
    const order = [...near].map((el) => {
      const r = el.getBoundingClientRect(), want = wants.get(el)!;
      return { el, want, far: want.urgent ? -1e9 + r.top : Math.abs(r.top + r.height / 2 - middle) };
    }).sort((a, b) => a.far - b.far);
    if (!order.length) break;
    const scale = order[0].want.scale, rendered = scale * density();
    const batch = order.filter((j) => j.want.scale === scale).slice(0, 6);
    const todo = batch.filter((j) => !made.has(j.want.key));
    try {
      const urls = await layoutPictures(todo.map((j) => j.want.shot()), { scale: rendered, square: false });
      for (const [i, j] of todo.entries()) made.set(j.want.key, urls[i] ? await keep(urls[i]!, j.want, rendered) : null);
    } catch (e) {
      console.error("Pictures not made:", e);
    }
    for (const j of batch) {
      fill(j.el, made.get(j.want.key) ?? null);
      near.delete(j.el);
    }
    await new Promise((r) => setTimeout(r, 0));
  }
  busy = false;
}

/** Puts a picture in `el` (its `.pic`, or itself): at once when made, else when it comes near the window. */
function picture(el: HTMLElement, want: Want) {
  const pic = made.get(want.key);
  if (pic !== undefined) return fill(el, pic);
  wants.set(el, want);
  watcher.observe(el);
}

/* ------------------------------------------------------------- choices */

type Facet = "quartier" | "age" | "sorte";
const FACETS: Record<Facet, { name: string; all: string; of: (e: Entry) => string[]; label: (v: string) => string; icon?: boolean }> = {
  quartier: { name: "Quartier", all: "Tous", of: (e) => [...new Set(e.used.map((q) => q.type))], label: typeName, icon: true },
  age: { name: "Âge", all: "Tous", of: (e) => [String(e.age)], label: (v) => v },
  sorte: { name: "Sorte", all: "Toutes", of: (e) => [e.sort], label: (v) => SORTS[v as Sort].name, icon: true },
};
const facets = Object.keys(FACETS) as Facet[];

const state = { chosen: { quartier: new Set<string>(), age: new Set<string>(), sorte: new Set<string>() }, search: "", block: "", roles: true };

let entries: Entry[] = [], configs: Configs, shown: Entry[] = [];

function readUrl() {
  const p = new URLSearchParams(location.search), first = !facets.some((f) => p.has(f));
  for (const f of facets) {
    const v = first ? { quartier: "home", age: "", sorte: "body" }[f] : p.get(f) ?? "";
    const words = v.split(",").filter((x) => x && x !== "tous");
    // an address of before may hold a sort that is gone
    state.chosen[f] = new Set(f === "sorte" ? words.flatMap((x) => x in SORTS ? [x as Sort] : OLD_SORTS[x] ?? []) : words);
  }
  state.search = p.get("q") ?? "";
  state.block = p.get("bloc") ?? "";
  state.roles = p.get("roles") !== "0";
}

function address(block: string): string {
  const p = new URLSearchParams();
  for (const f of facets) p.set(f, [...state.chosen[f]].join(",") || "tous");
  if (state.search) p.set("q", state.search);
  if (block) p.set("bloc", block);
  if (!state.roles) p.set("roles", "0");
  return `?${String(p).replaceAll("%2C", ",")}`;
}
const remember = () => history.replaceState(history.state, "", address(state.block));

const plain = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Does a block pass the search and the choices, but that of `but`? */
function passes(e: Entry, but?: Facet): boolean {
  const q = plain(state.search.trim());
  if (q && !plain(`${e.name} ${e.target}`).includes(q)) return false;
  return facets.every((f) => f === but || !state.chosen[f].size || FACETS[f].of(e).some((v) => state.chosen[f].has(v)));
}

const chips = new Map<string, { el: HTMLButtonElement; count: HTMLElement }>();
/** The chips of the groups of sorts, with the sorts of each that have a block. */
const groupChips: { el: HTMLButtonElement; count: HTMLElement; sorts: Sort[] }[] = [];

function buildFilters() {
  const rows = facets.map((f) => {
    const facet = FACETS[f];
    const present = new Set(entries.flatMap(facet.of));
    const order = f === "sorte" ? Object.keys(SORTS) : f === "age" ? [...present].sort() : ["home", "research", "craft", "store", "harvest", "farm", "house"];
    const values = [...order.filter((v) => present.has(v)), ...[...present].filter((v) => !order.includes(v))];
    const chip = (v: string) => {
      const count = h("b", {});
      const el = h("button", {
        type: "button",
        class: "chip",
        onclick: () => {
          const set = state.chosen[f];
          if (!v) set.clear();
          else if (!set.delete(v)) set.add(v);
          changed();
        },
      }, v && facet.icon ? icon(v) : null, v ? facet.label(v) : facet.all, count);
      if (f === "age" && v) el.setAttribute("aria-label", `Âge ${v}`);
      if (f === "sorte" && v) el.title = SORTS[v as Sort].about;
      chips.set(`${f}:${v}`, { el, count });
      return el;
    };
    const group = (g: (typeof GROUPS)[number]) => {
      const sorts = g.sorts.filter((s) => present.has(s)), count = h("b", {});
      const el = h("button", {
        type: "button",
        class: "chip group",
        title: `Toutes les sortes : ${g.name}`,
        onclick: () => {
          const set = state.chosen.sorte, all = sorts.every((s) => set.has(s));
          for (const s of sorts) all ? set.delete(s) : set.add(s);
          changed();
        },
      }, g.name, count);
      groupChips.push({ el, count, sorts });
      return h("div", { class: "chips", attrs: { role: "group", "aria-label": g.name } }, el, ...sorts.map(chip));
    };
    const list = f === "sorte"
      ? h("div", { class: "groups" }, h("div", { class: "chips" }, chip("")), ...GROUPS.map(group))
      : h("div", { class: "chips", attrs: { role: "group", "aria-labelledby": `facet-${f}` } }, chip(""), ...values.map(chip));
    return h("div", { class: "facet" }, h("h2", { id: `facet-${f}` }, facet.name), list);
  });
  byId("filters").replaceChildren(...rows, h("div", { class: "done" }, h("button", { type: "button", class: "primary", id: "done", onclick: () => openFilters(false) })));
}

function openFilters(open: boolean) {
  document.documentElement.style.setProperty("--top", `${document.querySelector(".top")!.getBoundingClientRect().bottom}px`);
  byId("filters").classList.toggle("open", open);
  byId("open-filters").setAttribute("aria-expanded", String(open));
}

const blocks = (n: number) => `${n} bloc${n > 1 ? "s" : ""}`;

function update() {
  for (const f of facets) {
    const rest = entries.filter((e) => passes(e, f));
    for (const [k, { el, count }] of chips) {
      if (!k.startsWith(`${f}:`)) continue;
      const v = k.slice(f.length + 1), n = v ? rest.filter((e) => FACETS[f].of(e).includes(v)).length : rest.length;
      count.textContent = String(n);
      el.classList.toggle("empty-choice", !n);
      el.setAttribute("aria-pressed", String(v ? state.chosen[f].has(v) : !state.chosen[f].size));
    }
  }
  const others = entries.filter((e) => passes(e, "sorte"));
  for (const { el, count, sorts } of groupChips) {
    const n = others.filter((e) => sorts.includes(e.sort)).length;
    count.textContent = String(n);
    el.classList.toggle("empty-choice", !n);
    el.setAttribute("aria-pressed", String(sorts.every((s) => state.chosen.sorte.has(s))));
  }
  const chosen = [...state.chosen.sorte] as Sort[];
  byId("about").textContent = chosen.length === 1 ? `${SORTS[chosen[0]].name} — ${SORTS[chosen[0]].about}.` : "";
  shown = entries.filter((e) => passes(e));
  byId("grid").classList.toggle("little", shown.every((e) => e.size === "1 × 1"));
  byId("grid").replaceChildren(...shown.map(card));
  byId("nothing").hidden = shown.length > 0;
  byId("status").textContent = blocks(shown.length);
  byId("done").textContent = `Voir ${blocks(shown.length)}`;
  byId("active").textContent = facets.map((f) => {
    const set = state.chosen[f];
    if (!set.size) return f === "age" ? "Tous les âges" : f === "sorte" ? "Toutes les sortes" : "Tous les quartiers";
    const group = f === "sorte" && GROUPS.find((g) => groupChips.some((c) => c.sorts.length === set.size && c.sorts.every((s) => set.has(s) && g.sorts.includes(s))));
    return group ? group.name : (f === "age" ? "Âge " : "") + [...set].map(FACETS[f].label).join(", ");
  }).join(" · ");
}

function changed() {
  remember();
  update();
  // a new list is read from its top
  const top = byId("grid").getBoundingClientRect().top + scrollY - 140;
  if (scrollY > top && !byId("filters").classList.contains("open")) scrollTo(0, 0);
}

/* ---------------------------------------------------------------- grid */

const cards = new Map<string, HTMLElement>();

function card(e: Entry): HTMLElement {
  let el = cards.get(e.id);
  const quarter = [...new Set(e.used.map((q) => typeName(q.type)))];
  if (!el) {
    el = h(
      "button",
      { type: "button", class: "card", dataset: { id: e.id }, onclick: () => open(e.id), attrs: { "aria-label": `${e.name}, âge ${e.age}, ${quarter.join(", ")}, ${SORTS[e.sort].name}${e.twin ? `, ${e.twin}` : ""}` } },
      h("span", { class: "pic wait" }),
      h("span", { class: "name", title: e.name }, e.name),
      h("span", { class: "meta", title: `${SORTS[e.sort].name} : ${SORTS[e.sort].about}` }, `Âge ${e.age} · ${quarter[0]}${quarter.length > 1 ? ` +${quarter.length - 1}` : ""}`, icon(e.sort)),
      e.twin ? h("span", { class: "meta twin", title: e.twin }, e.twin) : null,
    );
    cards.set(e.id, el);
  }
  if (!el.querySelector("img")) {
    const column = phone.matches ? (document.documentElement.clientWidth - 28) / 2 - 14 : 214;
    picture(el, {
      key: `card:${e.id}:${gridScale()}`,
      shot: () => ({ tiles: cardLayout(configs.get(e.quarter.config)!, e.quarter, e) }),
      scale: gridScale(),
      box: [column, phone.matches ? 156 : 208],
      urgent: false,
    });
  }
  return el;
}

/* -------------------------------------------------------------- detail */

const dialog = () => byId<HTMLDialogElement>("detail");

/**
 * A picture of the detail, with its words. `shape`: large, one by row on a phone; `tile`: one tile, at its own smaller
 * scale; `little`: a block of one tile, in a low frame.
 */
function figure(kind: "shape" | "turn" | "little" | "tile", key: string, name: string, more: string, shot: () => Shot): HTMLElement {
  const box = h("div", { class: "pic wait", attrs: { role: "img", "aria-label": name } });
  const el = h("figure", {}, box, h("figcaption", {}, name, more ? h("span", {}, more) : null));
  const sheet = Math.min(720, document.documentElement.clientWidth) - (phone.matches ? 20 : 32), half = (sheet - 8) / 2 - 18;
  const [width, height] = kind === "tile"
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
  return { tiles: layout, tint: state.roles ? (t) => ROLES[roles.get(`${t.x},${t.y}`)!]?.color : undefined };
}

/** A cut shape: the shapes the game lays, then their tiles one by one. */
function cutSections(e: Entry): Node[] {
  const cfg = configs.get(e.quarter.config)!, colored = state.roles ? "c" : "n";
  const shapes = shapesFor(cfg, e.target).map((s) => ({ s, cut: bodyShape(cfg, e.target, s) })).filter((x): x is { s: typeof x.s; cut: Cut } => !!x.cut);
  const used: Cut["used"] = new Map(shapes.flatMap((x) => [...x.cut.used]));
  const tiles = [...used].sort(([, a], [, b]) => Object.keys(PART_NAMES).indexOf(a.part) - Object.keys(PART_NAMES).indexOf(b.part) || a.index - b.index);
  const roles = new Set(tiles.map(([, t]) => t.role));
  const legend = h("div", { class: "legend" }, ...(Object.keys(ROLES) as Role[]).filter((r) => roles.has(r)).map((r) => h("span", {}, h("i", { style: { background: ROLES[r].color } }), ROLES[r].name)));
  legend.hidden = !state.roles;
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
          checked: state.roles,
          attrs: { role: "switch" },
          onchange: (ev: Event) => {
            state.roles = (ev.target as HTMLInputElement).checked;
            remember();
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
      h("h3", {}, e.sort === "passage" ? "Dans une maison" : "Les formes que le jeu pose"),
      h("div", { class: "shots shapes" }, ...shapes.map(({ s, cut }) => figure("shape", `shape:${e.id}:${s.id}:${colored}`, s.name, "", () => cutShot(cut.layout, cut.roles)))),
    ),
    h(
      "section",
      {},
      h("h3", {}, `Les tuiles, une par une (${used.size})`),
      h(
        "div",
        { class: "shots tiles" },
        ...tiles.map(([name, t]) =>
          figure("tile", `tile:${e.id}:${name}:${colored}`, ROLES[t.role].name, `${PART_NAMES[t.part]} ${t.index + 1}`, () => cutShot(single(cfg, name), new Map([["0,0", t.role]])))
        ),
      ),
    ),
  ];
}

function turnSection(e: Entry): Node[] {
  const cfg = configs.get(e.quarter.config)!, little = e.size === "1 × 1";
  const names = ["De face", "Un quart de tour", "Demi-tour", "Trois quarts de tour"];
  const views = names.map((n, turn) => figure(little ? "little" : "turn", `turn:${e.id}:${turn}`, n, "", () => ({ tiles: turnedLayout(cfg, e.quarter, e, turn) })));
  return [h("section", {}, h("h3", {}, "Sous ses quatre tours"), h("div", { class: `shots${little ? " little" : ""}` }, ...views))];
}

function facts(e: Entry): HTMLElement {
  const fact = (name: string, value: (Node | string)[], wide = false) => h("div", { class: wide ? "wide" : "" }, h("dt", {}, name), h("dd", {}, ...value));
  const gift = (g: Gift) => h("span", {}, icon(g.what), g.text);
  const uses = [...new Set(e.used.map((q) => q.type))].map((type) => {
    const ages = e.used.filter((q) => q.type === type).map((q) => q.age);
    return h("span", {}, icon(type), `${typeName(type)} : âge${ages.length > 1 ? "s" : ""} ${ages.join(", ")}`);
  });
  return h(
    "dl",
    { class: "facts" },
    fact("Sorte", [h("span", { title: SORTS[e.sort].about }, icon(e.sort), SORTS[e.sort].name), h("small", {}, SORTS[e.sort].about)], true),
    e.twin ? fact("Même nom qu’un autre bloc", [e.twin], true) : null,
    fact("Donne", e.gives.length ? e.gives.map(gift) : ["rien"]),
    fact("Taille", [e.size]),
    fact("Hauteur", [e.height === null ? "—" : `${e.height.toLocaleString("fr-FR")} étage${e.height > 1 ? "s" : ""}`]),
    fact("Tuiles", [String(e.tiles.length)]),
    fact("Âge", [String(e.age)]),
    fact("Utilisé par", uses, true),
    fact("Nom dans la config", [h("code", {}, e.target)], true),
  );
}

function renderDetail(e: Entry) {
  const list = shown.some((x) => x.id === e.id) ? shown : entries, at = list.findIndex((x) => x.id === e.id);
  const button = (name: string, label: string, run: () => void, off = false) => h("button", { type: "button", title: label, id: `d-${name}`, disabled: off, onclick: run, attrs: { "aria-label": label } }, icon(name));
  const go = (by: number) => () => {
    state.block = list[at + by].id;
    remember();
    renderDetail(list[at + by]);
    dialog().scrollTop = 0;
    const same = byId<HTMLButtonElement>(by < 0 ? "d-prev" : "d-next");
    (same.disabled ? byId("d-close") : same).focus();
  };
  dialog().replaceChildren(
    h(
      "div",
      { class: "sheet-head" },
      button("prev", "Bloc précédent", go(-1), at <= 0),
      button("next", "Bloc suivant", go(1), at >= list.length - 1),
      h("h2", { id: "detail-name" }, e.name),
      button("close", "Fermer", close),
    ),
    h("div", { class: "sheet-body" }, ...isCut(configs.get(e.quarter.config)!, e.target) ? cutSections(e) : turnSection(e), facts(e)),
  );
}

/** The detail as the address says it. */
function follow() {
  const e = entries.find((x) => x.id === state.block), box = dialog();
  if (!e) {
    if (box.open) box.close();
    if (box.firstChild) {
      box.replaceChildren();
      cards.get(last)?.focus({ preventScroll: true });
    }
    return;
  }
  last = e.id;
  renderDetail(e);
  if (!box.open) {
    box.showModal();
    box.scrollTop = 0;
    byId("d-close").focus();
  }
}
let last = "", leaving = false;

function open(id: string) {
  state.block = id;
  history.pushState({ detail: true }, "", address(id));
  follow();
}

/** Closing is going back, when the detail was opened from the list. */
function close() {
  // once: Escape may both cancel and close the dialog
  if (leaving) return;
  if (history.state?.detail) return leaving = true, history.back();
  state.block = "";
  remember();
  follow();
}

/* ---------------------------------------------------------------- start */

async function start() {
  mountAppNav("quarter-inventory");
  readUrl();
  const rules = await readRules();
  configs = await growConfigs(...quartersOf(rules).map((q) => q.config));
  entries = catalog(quartersOf(rules).filter((q) => configs.has(q.config)), configs);

  const search = byId<HTMLInputElement>("search");
  search.value = state.search;
  search.addEventListener("input", () => (state.search = search.value, changed()));
  buildFilters();
  update();
  follow();

  byId("open-filters").addEventListener("click", () => {
    if (phone.matches) openFilters(!byId("filters").classList.contains("open"));
    else scrollTo({ top: 0, behavior: "smooth" });
  });
  addEventListener("scroll", () => document.body.classList.toggle("scrolled", scrollY > byId("filters").offsetHeight), { passive: true });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") openFilters(false);
    if (!dialog().open || (e.target as Element).closest("input")) return;
    if (e.key === "ArrowLeft") byId("d-prev").click();
    if (e.key === "ArrowRight") byId("d-next").click();
  });
  dialog().addEventListener("cancel", (e) => (e.preventDefault(), close()));
  dialog().addEventListener("close", () => {
    if (state.block) close();
  });
  dialog().addEventListener("click", (e) => {
    // the backdrop is the dialog itself
    if (e.target === dialog() && e.clientX < dialog().getBoundingClientRect().left) close();
  });
  addEventListener("popstate", () => {
    leaving = false;
    const before = address("");
    readUrl();
    search.value = state.search;
    if (address("") !== before) update();
    follow();
  });
  phone.addEventListener("change", () => (openFilters(false), cards.clear(), update()));

  const numbers = byId<HTMLDetailsElement>("numbers");
  numbers.addEventListener("toggle", async () => {
    const line = numbers.querySelector("p")!;
    if (!numbers.open || line.textContent) return;
    line.textContent = "…";
    const groups = await fetchJson<Parameters<typeof sheetsOf>[2]>(ASSET_CONFIG_URL, { cache: "no-store" });
    const n = (v: number) => v.toLocaleString("fr-FR");
    line.textContent = `${n(entries.length)} blocs · ${n(entries.reduce((t, e) => t + e.tiles.length, 0))} tuiles · ${n(sheetsOf(entries, configs, groups))} planches d’images`;
  });
}

void start().catch((e) => {
  byId("status").textContent = "Erreur";
  byId("nothing").hidden = false;
  byId("nothing").textContent = `Impossible de lire le jeu : ${(e as Error).message}`;
  console.error(e);
});
