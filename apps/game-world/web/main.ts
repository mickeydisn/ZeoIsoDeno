/// <reference lib="dom" />
/** World - browser entry point: the saves, the map of the one chosen (read only), its layers, search and card. */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { byId, h, isTyping, setStatusLine } from "../../../libs/web/dom.ts";
import { SavesClient } from "../../../libs/web/saves/client.ts";
import { mountSavesPanel } from "../../../libs/web/saves/panel.ts";
import type { Row } from "../../../libs/web/saves/rows.ts";
import { allSaves } from "./saves/allSaves.ts";
import { panelSource } from "./saves/panelSource.ts";
import { renderSaveList } from "./saves/saveList.ts";
import type { SaveSource } from "./saves/source.ts";
import { type Config, readConfig } from "./world/config.ts";
import { type Opened, openSave } from "./world/openSave.ts";
import { countTypes, entityAt, search } from "./world/query.ts";
import { gatherPlants, plantArea, plantEntity } from "./world/plants.ts";
import type { Entity, World } from "./world/model.ts";
import { MapView } from "./map/mapView.ts";
import { renderLegend } from "./ui/legend.ts";
import { renderCard } from "./ui/card.ts";

const status = byId("status"), tip = byId("tip"), where = byId("where"), results = byId<HTMLDivElement>("results");
const searchBox = byId<HTMLInputElement>("search"), planetSelect = byId<HTMLSelectElement>("planet");
let config: Config, saves: SaveSource[] = [], current = "", opened: Opened | null = null, world: World | null = null;
const client = new SavesClient();
let panel: ReturnType<typeof mountSavesPanel> | null = null;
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
  current = source.id;
  renderSaveList(byId("saveList"), saves, current, open);
  panel?.select(source.id.replace(/^save:/, ""));
  const mine = ++shown;
  opened = world = null;
  searchBox.value = "";
  results.hidden = true;
  map.show(null);
  legend();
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
    if (!source.id.startsWith("file:")) history.replaceState(null, "", `#${encodeURIComponent(source.id)}`);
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

byId<HTMLInputElement>("file").addEventListener("change", async (ev) => {
  const input = ev.target as HTMLInputElement, file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (file.size > 10_000_000) return setStatusLine(status, `${file.name} is too big to be a game save`, "error");
  const text = await file.text();
  await open({ id: `file:${file.name}`, game: "iso2", name: file.name, date: file.lastModified, facts: [], read: () => Promise.resolve({ kind: "game", text }) });
});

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

/** The file asked for, or the newest one (a browser that holds no game). */
async function fileSource(wanted: string): Promise<SaveSource | undefined> {
  try {
    const files = (await client.list()).saves.sort((a, b) => b.updated.localeCompare(a.updated));
    const file = wanted ? files.find((f) => `save:${f.id}` === wanted) : files[0];
    return file && panelSource({ game: file.game, file }, client);
  } catch (e) {
    console.warn("Save files not read", e);
  }
}

async function start(): Promise<void> {
  mountAppNav("game-world");
  config = await readConfig();
  panel = mountSavesPanel(byId("savePanel"), { onOpen: (row: Row) => void open(panelSource(row, client)) });
  const lists = await allSaves(localStorage, indexedDB, config.rules);
  // the games and worlds themselves are in the panel; the list keeps what it does not have
  saves = lists.saves.filter((s) => s.auto || s.game === "server" || s.id === "browser:ZeoIsoMapDB__iso2");
  renderSaveList(byId("saveList"), saves, current, open);
  setStatusLine(status, lists.problems.join(" · "), lists.problems.length ? "error" : undefined);
  const wanted = decodeURIComponent(location.hash.slice(1));
  const mine = lists.saves.find((s) => !s.auto && s.game !== "server");
  const first = lists.saves.find((s) => s.id === wanted) ??
    (wanted.startsWith("save:") ? await fileSource(wanted) : undefined) ??
    mine ?? await fileSource("") ?? lists.saves[0];
  if (first) await open(first);
  else empty(lists.problems.join(" · "));
}

start().catch((e) => fail(e, "The viewer could not start"));
