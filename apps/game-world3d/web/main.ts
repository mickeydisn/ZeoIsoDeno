/// <reference lib="dom" />
/**
 * 3D Render - browser entry point: see a map in 3D with a free camera, set how it is drawn (ground, light, effects)
 * and save that look for the 3D game (apps/game-3d). The map's settings can be saved as a world of the World app.
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { byId, setStatusLine } from "../../../libs/web/dom.ts";
import { fetchJson, jsonBody } from "../../../libs/web/http.ts";
import { checkRenderConf, DEFAULT_RENDER, defaultRenderConf, type RenderConf } from "../../../libs/3d/renderConf.ts";
import type { CityConf } from "@iso-engine/generator/city/conf.ts";
import { formatMapFiles, parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import type { MapConf, MapFiles } from "@iso-engine/generator/map/types.ts";
import type { WorldInfo, WorldState } from "@iso-engine/world/types.ts";
import { CHUNK } from "@iso-game/3d/chunks.ts";
import { loadModels } from "@iso-game/3d/loadModels.ts";
import { applyEffects, applyGround } from "@iso-game/3d/render.ts";
import { Scene3D } from "@iso-game/3d/scene.ts";

const API = "/game-world/api";
/** The render configs (iso-config/3d-render). */
const RENDER_API = "/game-world3d/api";
/** The town of the engine's own settings, with every building. */
const DEFAULT_TOWN = "default";
/** The map config shown first. */
const DEFAULT_CONFIG = "bois-vallee";

interface ServerState {
  worlds: WorldInfo[];
  configs: Record<string, Partial<MapFiles>>;
}

const input = (id: string) => byId<HTMLInputElement>(id);
const select = (id: string) => byId<HTMLSelectElement>(id);
const status = (msg: string, error = false) => setStatusLine(byId("status"), msg, error ? "error" : undefined);

const scene = new Scene3D(byId("scene"));
const world = scene.world;
let state: ServerState = { worlds: [], configs: {} };
let conf: MapConf;
let baseFreq = 1;
let lastError = "";
/** The look shown now (Display and Effects), and the saved ones. */
let look: RenderConf = defaultRenderConf();
let looks: Record<string, unknown> = {};
let towns: Record<string, CityConf> = {};

/** The map's own town, when a city has its name; else the default one. */
function townOf(map: string): void {
  select("town").value = towns[map] ? map : DEFAULT_TOWN;
}

/** A new world with the current settings: every chunk is generated again. */
function generate(): void {
  if (!conf) return;
  const town = select("town").value;
  if (world.voxel) world.voxel.town = town === DEFAULT_TOWN ? null : towns[town] ?? null;
  lastError = "";
  scene.start(conf, Number(select("size").value), input("city").checked);
  applyGround(scene, look);
}

world.onError = (msg) => {
  lastError = msg;
  status(msg, true);
};

/** Loading progress, twice a second. */
setInterval(() => {
  if (!conf || lastError) return;
  const p = world.progress();
  const tiles = world.side * world.grain;
  const grain = world.grain > 1 ? `, grain 1 case sur ${world.grain}` : "";
  const town = world.city ? `, city: ${world.city.roads} roads, ${world.city.buildings} buildings (${world.city.real} in 3D)` : "";
  const load = p.ready < p.total || p.busy ? ` : ${p.ready} / ${p.total} chunks ready…` : ` : ${p.total} chunks`;
  const pl = world.plantStats();
  const plants = pl.tris ? `, vegetation ${(pl.tris / 1e6).toFixed(2)} M triangles (${pl.full} detailed chunks, ${pl.proxy} simplified)` : "";
  status(`Seed "${conf.world.seed}", ${tiles} × ${tiles} tiles${grain}${load}${town}${plants}`);
}, 500);

function showLabels(): void {
  byId("freqOut").textContent = `× ${(2 ** -Number(input("freq").value)).toFixed(2)} frequency`;
  byId("waterOut").textContent = input("water").value;
  byId("mountOut").textContent = input("mount").value;
}

/** Takes a config's files as the new starting point. */
function load(files: Partial<MapFiles>): void {
  conf = parseMapFiles(files).conf;
  baseFreq = conf.world.frequencyScale;
  input("seed").value = conf.world.seed;
  input("freq").value = "0";
  input("water").value = String(conf.world.waterLvl);
  input("mount").value = String(conf.world.mountLvl);
  showLabels();
  generate();
}

function readControls(): void {
  conf.world.seed = input("seed").value;
  // right = bigger relief = lower frequency
  conf.world.frequencyScale = baseFreq * 2 ** -Number(input("freq").value);
  conf.world.waterLvl = Number(input("water").value);
  conf.world.mountLvl = Number(input("mount").value);
  showLabels();
  generate();
}

async function refresh(): Promise<void> {
  state = await fetchJson<ServerState>(`${API}/state`, { cache: "no-store" });
  select("worlds").replaceChildren(
    new Option("Reload a world…", ""),
    ...state.worlds.map((w) => new Option(w.name, w.name)),
  );
}

for (const id of ["seed", "freq", "water", "mount"]) input(id).addEventListener("change", readControls);
for (const id of ["freq", "water", "mount"]) input(id).addEventListener("input", showLabels);
select("size").addEventListener("change", generate);
byId("btnSat").addEventListener("click", () => scene.satellite());
byId("btnHome").addEventListener("click", () => scene.home());
input("city").addEventListener("change", generate);
select("town").addEventListener("change", generate);
input("spin").addEventListener("change", () => (scene.spin = input("spin").checked));

// ---------- the look: ground and effects ----------

/** Each control of the look: its element, where its value is in the config, and how its value is written beside it. */
const LOOK: { id: string; path: string; out?: string; text?: (v: number) => string }[] = [
  { id: "ground", path: "ground" },
  { id: "detail", path: "detail" },
  { id: "height", path: "height" },
  { id: "mountains", path: "mountains", out: "mountainsOut", text: (v) => `× ${v}` },
  { id: "items", path: "plants" },
  { id: "fxWind", path: "wind.on" },
  { id: "wind", path: "wind.strength", out: "windOut", text: (v) => `× ${v.toFixed(1)}` },
  { id: "fxMist", path: "mist.on" },
  { id: "fxWeather", path: "weather.on" },
  { id: "fxLights", path: "lights.on" },
  { id: "fxGrain", path: "grain.on" },
  { id: "grain", path: "grain.strength", out: "grainOut" },
  { id: "fxShadow", path: "shadow.on" },
  { id: "shadowQuality", path: "shadow.quality" },
  { id: "sunHeight", path: "shadow.sunHeight", out: "sunHeightOut", text: (v) => `${v}°` },
  { id: "sunTurn", path: "shadow.sunTurn", out: "sunTurnOut", text: (v) => `${v}°` },
  { id: "fxAo", path: "occlusion.on" },
  { id: "aoStrength", path: "occlusion.strength", out: "aoStrengthOut" },
  { id: "aoReach", path: "occlusion.reach", out: "aoReachOut", text: (v) => `${v} tiles` },
  { id: "fxGrade", path: "grading.on" },
  ...["saturation", "contrast", "warmth", "vignette"].map((id) => ({ id, path: `grading.${id}`, out: `${id}Out` })),
];
/** The options of an effect, shown only when it is on. */
const OPTIONS: Record<string, string> = { fxWind: "optWind", fxGrain: "optGrain", fxShadow: "optShadow", fxAo: "optAo", fxGrade: "optGrade" };
/** What needs the ground to be drawn again; the occlusion does too, so it waits for the slider to be let go. */
const GROUND = ["ground", "height", "mountains", "items"], ON_RELEASE = ["aoStrength", "aoReach"];

type Value = string | number | boolean;
/** The object and the key a path leads to. */
function spot(conf: RenderConf, path: string): [Record<string, Value>, string] {
  const [a, b] = path.split(".");
  const o = conf as unknown as Record<string, Value | Record<string, Value>>;
  return b ? [o[a] as Record<string, Value>, b] : [o as Record<string, Value>, a];
}

/** Writes the numbers beside the sliders and shows the options of what is on. */
function showLook(): void {
  for (const { path, out, text } of LOOK) {
    if (!out) continue;
    const [o, k] = spot(look, path);
    byId(out).textContent = text ? text(o[k] as number) : (o[k] as number).toFixed(2);
  }
  for (const [id, opts] of Object.entries(OPTIONS)) byId(opts).hidden = !input(id).checked;
}

/** Takes a saved look: the controls, then the scene. */
function setLook(raw: unknown): void {
  const r = checkRenderConf(raw);
  if (r.problems.length) console.warn("3D render config:", r.problems);
  look = r.conf;
  for (const { id, path } of LOOK) {
    const [o, k] = spot(look, path), el = byId<HTMLInputElement | HTMLSelectElement>(id);
    if (typeof o[k] === "boolean") (el as HTMLInputElement).checked = o[k] as boolean;
    else el.value = String(o[k]);
  }
  showLook();
  applyGround(scene, look);
  applyEffects(scene, look);
}

for (const { id, path } of LOOK) {
  const el = byId<HTMLInputElement | HTMLSelectElement>(id);
  const slides = (el as HTMLInputElement).type === "range" && !ON_RELEASE.includes(id);
  el.addEventListener(slides ? "input" : "change", () => {
    const [o, k] = spot(look, path);
    o[k] = typeof o[k] === "boolean" ? (el as HTMLInputElement).checked : typeof o[k] === "number" ? Number(el.value) : el.value;
    showLook();
    if (GROUND.includes(id)) applyGround(scene, look);
    else applyEffects(scene, look);
  });
}

/** Reads the saved looks into the menu, and shows `name`. */
async function loadLooks(name = DEFAULT_RENDER): Promise<void> {
  looks = (await fetchJson<{ configs: Record<string, unknown> }>(`${RENDER_API}/state`, { cache: "no-store" })).configs;
  select("render").replaceChildren(...[...new Set([DEFAULT_RENDER, ...Object.keys(looks)])].map((n) => new Option(n, n)));
  select("render").value = name;
  setLook(looks[name] ?? defaultRenderConf());
}
select("render").addEventListener("change", () => setLook(looks[select("render").value] ?? defaultRenderConf()));
byId("btnRenderReset").addEventListener("click", () => loadLooks(select("render").value).catch((e) => status((e as Error).message, true)));
byId("btnRender").addEventListener("click", async () => {
  const name = select("render").value;
  try {
    await fetchJson(`${RENDER_API}/render/${encodeURIComponent(name)}`, jsonBody("PUT", look));
    looks[name] = structuredClone(look);
    status(`Render "${name}" saved: the 3D game uses it when it starts.`);
  } catch (e) {
    status((e as Error).message, true);
  }
});

function setActors(): void {
  scene.actors.size = Number(input("actorSize").value);
  scene.actors.count = Number(input("actorCount").value);
  byId("actorOut").textContent = input("actorCount").value;
  byId("actorSizeOut").textContent = input("actorSize").value;
}
input("actorCount").addEventListener("input", setActors);
input("actorSize").addEventListener("input", setActors);
byId("btnActors").addEventListener("click", () => scene.actors.shuffle());
setActors();
select("config").addEventListener("change", () => {
  townOf(select("config").value);
  load(state.configs[select("config").value]);
});

byId("btnRandom").addEventListener("click", () => {
  input("seed").value = Math.random().toString(36).slice(2, 10);
  scene.home();
  readControls();
});

select("worlds").addEventListener("change", async () => {
  const name = select("worlds").value;
  if (!name) return;
  try {
    const world = await fetchJson<WorldState>(`${API}/worlds/${encodeURIComponent(name)}`, { cache: "no-store" });
    load(world.files);
  } catch (e) {
    status((e as Error).message, true);
  }
});

byId("saveForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = input("name").value.trim();
  try {
    await fetchJson(
      `${API}/worlds/${encodeURIComponent(name)}`,
      jsonBody("PUT", { mapConfig: select("config").value, description: input("desc").value, files: formatMapFiles(conf) }),
    );
    await refresh();
    status(`World "${name}" saved.`);
  } catch (error) {
    status((error as Error).message, true);
  }
});

// ---------- the camera ----------

window.addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).closest("input, select, textarea")) return;
  const move: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  const d = move[e.key];
  if (!d) return;
  e.preventDefault();
  scene.pan(d[0] * CHUNK, d[1] * CHUNK);
});

mountAppNav("game-world3d");
mountHelpToggle("game-world3d");
rememberSections("game-world3d");

try {
  towns = await loadModels(world);
  select("town").replaceChildren(...[DEFAULT_TOWN, ...Object.keys(towns).filter((n) => n !== DEFAULT_TOWN)].map((n) => new Option(n, n)));
  await Promise.all([refresh(), loadLooks()]);
  const names = Object.keys(state.configs);
  select("config").replaceChildren(...names.map((n) => new Option(n, n)));
  const first = names.includes(DEFAULT_CONFIG) ? DEFAULT_CONFIG : names.includes("default") ? "default" : names[0];
  select("config").value = first;
  townOf(first);
  load(state.configs[first]);
} catch (e) {
  status((e as Error).message, true);
}
