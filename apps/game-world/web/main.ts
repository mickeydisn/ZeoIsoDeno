/// <reference lib="dom" />
/** World - browser entry point: the saves, the map of the one chosen (read only), its layers, search and card. */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { byId, h, isTyping, setStatusLine } from "../../../libs/web/dom.ts";
import { lineIcon } from "../../../libs/web/icons.ts";
import type { Entry } from "../../../libs/web/saves/entries.ts";
import { mountSavesPanel, type SavesPanel } from "../../../libs/web/saves/panel.ts";
import { allSaves } from "./saves/allSaves.ts";
import { panelSource } from "./saves/panelSource.ts";
import type { SaveSource } from "./saves/source.ts";
import { type Config, readConfig } from "./world/config.ts";
import { type Opened, openSave } from "./world/openSave.ts";
import { countTypes, entityAt, search } from "./world/query.ts";
import { gatherPlants, plantArea, plantEntity } from "./world/plants.ts";
import type { Entity, World } from "./world/model.ts";
import { MapView } from "./map/mapView.ts";
import { renderLegend } from "./ui/legend.ts";
import { renderCard } from "./ui/card.ts";
import { renderMapSection } from "./ui/mapSection.ts";

const status = byId("status"), tip = byId("tip"), where = byId("where"), results = byId<HTMLDivElement>("results");
const searchBox = byId<HTMLInputElement>("search"), planetSelect = byId<HTMLSelectElement>("planet");
let config: Config, opened: Opened | null = null, world: World | null = null;
let panel: SavesPanel | null = null;
/** Goes up at each world shown: slow work for an older one is dropped. */
let shown = 0;

const map = new MapView(byId<HTMLCanvasElement>("map"), {
  hover(at) {
    if (!at || !world) {
      tip.hidden = true;
      return;
    }
    const e = under(at.x, at.y);
    where.textContent = `${Math.floor(at.x)}, ${Math.floor(at.y)}`;
    tip.hidden = !e;
    if (!e) return;
    tip.textContent = e.name === e.typeName ? e.name : `${e.name} · ${e.typeName}`;
    tip.style.left = `${Math.min(at.sx + 14, byId("map").clientWidth - tip.offsetWidth - 4)}px`;
    tip.style.top = `${at.sy + 16}px`;
  },
  click: (at) => select(under(at.x, at.y)),
  moved: () => {},
});

const visible = (e: Entity) => !map.look.hidden.has(e.layer) && !map.look.hidden.has(`${e.layer}/${e.type}`);

/** The thing under a point; a plant of the land too, even outside the area counted. */
function under(x: number, y: number): Entity | null {
  if (!world) return null;
  const found = entityAt(world.entities, x, y, visible, map.camera.ppt);
  if (found || map.camera.ppt < 4 || map.look.hidden.has("plants")) return found;
  const tx = Math.floor(x), ty = Math.floor(y), p = world.terrain.plantAt(tx, ty);
  return p && plantEntity(config, p, tx, ty);
}

function select(e: Entity | null): void {
  map.look.selected = e;
  renderCard(byId("card"), e, () => select(null));
  if (e) keepInSight(e);
  map.redraw();
}

/** Moves the map when the card just opened lies over the thing it tells about. */
function keepInSight(e: Entity): void {
  const card = byId("card"), p = map.screenOf(e.x + e.w / 2, e.y + e.h / 2), room = 24;
  const left = card.offsetLeft, top = card.offsetTop;
  if (p.x < left - room || p.x > left + card.offsetWidth + room || p.y < top - room || p.y > top + card.offsetHeight + room) return;
  // a card as wide as the map is docked at its foot, a narrow one is on its right
  if (card.offsetWidth > byId("map").clientWidth * 0.7) map.pan(0, p.y - top / 2);
  else map.pan(p.x - left / 2, 0);
}

function legend(counting = false): void {
  if (!world) return byId("legend").replaceChildren();
  const b = world.bounds, a = plantArea(b);
  const note = counting ? "Counting the plants…" : `Plants are counted over ${a.x1 - a.x0} x ${a.y1 - a.y0} tiles around what was built.`;
  renderLegend(byId("legend"), countTypes(world), map.look, () => map.redraw(), note);
}

async function showWorld(planet: string): Promise<void> {
  const mine = ++shown;
  setStatusLine(status, "Drawing the world…");
  await new Promise((r) => setTimeout(r, 20));
  if (mine !== shown || !opened) return;
  const next = opened.world(planet);
  world = next;
  renderMapSection(byId("mapInfo"), opened.map(planet), config.maps);
  map.show(next);
  select(null);
  legend(true);
  setStatusLine(status, "");
  const plants = await gatherPlants(config, next.terrain, next.bounds, () => mine !== shown);
  if (mine !== shown) return;
  if (!next.entities.some((e) => e.layer === "plants")) for (const p of plants) next.entities.push(p);
  legend();
  find();
}

function fail(e: unknown, what: string): void {
  console.warn(e);
  setStatusLine(status, `${what}: ${(e as Error).message}`, "error");
}

async function open(source: SaveSource): Promise<void> {
  panel?.select(source.id);
  const mine = ++shown;
  opened = world = null;
  searchBox.value = "";
  results.hidden = true;
  map.show(null);
  legend();
  renderMapSection(byId("mapInfo"), null, config.maps);
  select(null);
  byId("empty").hidden = true;
  setStatusLine(status, `Opening ${source.name}…`);
  try {
    const next = await openSave(source, config);
    if (mine !== shown) return;
    opened = next;
    byId("planetField").hidden = next.planets.length < 2;
    planetSelect.replaceChildren(...next.planets.map((p) => h("option", { value: p.id }, p.name)));
    document.title = `${source.name} · World`;
    history.replaceState(null, "", `#${encodeURIComponent(source.id)}`);
    await showWorld(next.planets[0].id);
  } catch (e) {
    fail(e, `${source.name} not opened`);
  }
}

// ---------- search ----------

function find(): void {
  const found = world ? search(world.entities, searchBox.value) : [];
  results.hidden = !searchBox.value.trim();
  results.replaceChildren(
    ...found.map((e) => h("button", { type: "button", onclick: () => goTo(e) }, h("span", null, e.name), h("small", null, `${Math.floor(e.x)}, ${Math.floor(e.y)}`))),
    found.length ? h("span") : h("p", { class: "hint" }, "Nothing found."),
  );
}

function goTo(e: Entity): void {
  results.hidden = true;
  map.look.hidden.delete(e.layer);
  map.set({ x: e.x + e.w / 2, y: e.y + e.h / 2, ppt: Math.max(map.camera.ppt, 22) });
  select(e);
  legend();
}

searchBox.addEventListener("input", find);
searchBox.addEventListener("focus", find);
searchBox.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter") results.querySelector("button")?.click();
  if (ev.key === "Escape") results.hidden = true;
});
document.addEventListener("pointerdown", (ev) => {
  if (!(ev.target as Element).closest(".search")) results.hidden = true;
});

// ---------- controls ----------

planetSelect.addEventListener("change", () => void showWorld(planetSelect.value).catch((e) => fail(e, "World not drawn")));
byId("zoomIn").addEventListener("click", () => map.zoom(1.5));
byId("zoomOut").addEventListener("click", () => map.zoom(1 / 1.5));
byId("zoomFit").addEventListener("click", () => map.fitTo());
document.addEventListener("keydown", (ev) => {
  if (isTyping() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const step = ev.shiftKey ? 240 : 80;
  const keys: Record<string, () => void> = {
    ArrowLeft: () => map.pan(-step, 0),
    ArrowRight: () => map.pan(step, 0),
    ArrowUp: () => map.pan(0, -step),
    ArrowDown: () => map.pan(0, step),
    "+": () => map.zoom(1.5),
    "=": () => map.zoom(1.5),
    "-": () => map.zoom(1 / 1.5),
    f: () => map.fitTo(),
    Escape: () => select(null),
  };
  const run = keys[ev.key];
  if (run) run(), ev.preventDefault();
});

const space = document.querySelector(".world-space")!, fold = byId<HTMLButtonElement>("foldSaves");
fold.append(lineIcon("panel"));
fold.addEventListener("click", () => fold.setAttribute("aria-expanded", String(!space.classList.toggle("saves-closed"))));

// ---------- start ----------

function empty(problem: string): void {
  const box = byId("empty");
  box.hidden = false;
  box.replaceChildren(
    h("h2", null, "No saved world yet"),
    h("p", null, "Play a game, then come back: its save shows here. Saves belong to this browser and this address."),
    h("a", { class: "btn primary", href: "/game-iso2/" }, "Play Iso game 2"),
    h("a", { class: "btn", href: "/game-iso/indexIso.html" }, "Play Iso game"),
  );
  if (problem) setStatusLine(status, problem, "error");
}

/** The server's older worlds and the world of the creation tool: rows that can only be looked at. */
function viewEntry(s: SaveSource): Entry {
  const server = s.game === "server";
  return {
    key: s.id,
    table: server ? "server" : "iso2",
    game: server ? "iso1" : "iso2",
    kind: "view",
    name: s.name,
    date: s.date ?? undefined,
    sync: "",
    notes: s.facts,
  };
}

async function start(): Promise<void> {
  mountAppNav("game-world");
  config = await readConfig();
  const lists = await allSaves(localStorage, indexedDB, config.rules);
  // the games themselves are read by the panel
  const others = new Map(lists.saves.filter((s) => s.game === "server" || s.id === "browser:ZeoIsoMapDB__iso2").map((s) => [s.id, s]));
  const source = (e: Entry) => others.get(e.key) ?? panelSource(e);
  panel = mountSavesPanel(byId("savePanel"), { detail: byId("saveInfo"), views: [...others.values()].map(viewEntry), onOpen: (e) => void open(source(e)) });
  const entries = await panel.ready;
  if (lists.problems.length) setStatusLine(status, lists.problems.join(" · "), "error");
  else setStatusLine(status, "");
  const wanted = decodeURIComponent(location.hash.slice(1));
  const first = entries.find((e) => e.key === wanted) ?? entries.find((e) => e.key === wanted.replace(/^save:/, "file:")) ??
    entries.find((e) => e.kind === "play") ?? entries.find((e) => e.kind !== "view") ?? entries[0];
  if (first) await open(source(first));
  else empty(lists.problems.join(" · "));
}

start().catch((e) => fail(e, "The viewer could not start"));
