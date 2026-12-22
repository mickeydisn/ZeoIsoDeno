/// <reference lib="dom" />
/**
 * Monde 3D - browser entry point: pick a map config, change its seed and world
 * settings, see the terrain in 3D, save it as a world of the World app.
 */
import { actionOf, ARROWS, FIXED_KEYS, liveKeys, PLAYER_CODE } from "./game/settings.ts";
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { byId, setStatusLine } from "../../../libs/web/dom.ts";
import { fetchJson, jsonBody } from "../../../libs/web/http.ts";
import { formatMapFiles, parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import type { MapConf, MapFiles } from "@iso-engine/generator/map/types.ts";
import type { WorldInfo, WorldState } from "@iso-engine/world/types.ts";
import { type Mode, Scene3D } from "./scene.ts";
import { SPECIES_NAMES } from "./actors.ts";
import type { View } from "./player.ts";
import { CHUNK, type GroundMode } from "./chunks.ts";
import { Flora, type VoxelEnvFiles } from "./flora.ts";
import { checkKit, checkLook } from "@iso-engine/asset/voxelBuilding/conf.ts";
import { checkModel } from "@iso-engine/asset/voxelEnv/conf.ts";
import { checkCityConf, type CityConf } from "@iso-engine/generator/city/conf.ts";
import type { VoxelData } from "./buildings.ts";
import { GameView } from "./game/gameView.ts";
import { mountMenus } from "./game/menus.ts";

const API = "/game-world/api";
/** The Voxel Environment's models and sheets: the items' 3D models. */
const VOXEL_API = "/asset-voxel-env/api";
/** The Voxel Building's looks and kits: the city's real buildings. */
const BUILDING_API = "/asset-voxel-building/api";
/** The City Config Editor's cities: the town's roads and building types. */
const CITY_API = "/generator-city/api";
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
/** The game of the world (rules, screen, harvest); it starts when the player walks in. */
const jeu = new GameView(scene, byId("scene"), () => `${select("config").value}-${conf?.world.seed}`);
/** Title, pause, settings, research window (game/menus.ts). */
const menus = mountMenus(scene, jeu, byId("scene"), () => enterGame());

/** The Voxel Building files (texts) as the worker's data; a bad file is left out. */
function voxelData(files: { looks: Record<string, string>; kits: Record<string, string>; envModels: Record<string, string>; buildings: Record<string, string> }): VoxelData {
  const d: VoxelData = { looks: {}, kits: {}, envModels: {}, buildings: {} };
  const each = (texts: Record<string, string>, put: (name: string, v: unknown) => void) => {
    for (const [name, text] of Object.entries(texts)) {
      try {
        put(name, JSON.parse(text));
      } catch {
        console.warn(`3D buildings: ${name} unreadable`);
      }
    }
  };
  each(files.kits, (n, v) => {
    const r = checkKit(v);
    if (!r.problems.length) d.kits[n] = r.conf;
  });
  each(files.envModels, (n, v) => {
    const r = checkModel(v);
    if (!r.problems.length) d.envModels[n] = r.conf;
  });
  each(files.buildings, (n, v) => (d.buildings[n] = v as VoxelData["buildings"][string]));
  // every look but the template (default), whose kits are all there
  each(files.looks, (n, v) => {
    const r = checkLook(v);
    const kits = [...Object.values(r.conf.layers), ...Object.values(r.conf.tiles)].map((l) => l.kit).filter(Boolean);
    if (n !== "default" && !r.problems.length && kits.every((k) => d.kits[k!])) d.looks[n] = r.conf;
  });
  return d;
}

const towns: Record<string, CityConf> = {};

/** Reads the City Config Editor's cities into the "Town" menu. */
async function loadTowns(): Promise<void> {
  const { configs } = await fetchJson<{ configs: Record<string, string> }>(`${CITY_API}/state`, { cache: "no-store" });
  for (const [name, text] of Object.entries(configs)) {
    const r = checkCityConf(JSON.parse(text));
    if (!r.problems.length) towns[name] = r.conf;
  }
}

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
  jeu.worldChanged();
  scene.start(conf, Number(select("size").value), input("city").checked);
  draw();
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

/** Redraw only: the heights shown, mountains taller, plants (no new generation). */
function draw(): void {
  byId("mountainsOut").textContent = `× ${input("mountains").value}`;
  world.redraw(Number(input("height").value), input("items").checked, Number(input("mountains").value));
}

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
select("detail").addEventListener("change", () => (world.budget = Number(select("detail").value)));
world.budget = Number(select("detail").value);
byId("btnSat").addEventListener("click", () => (scene.mode === "player" ? scene.toSatellite() : scene.satellite()));
byId("btnHome").addEventListener("click", () => (scene.mode === "free" ? scene.home() : scene.leave()));
input("city").addEventListener("change", generate);
select("town").addEventListener("change", generate);
input("height").addEventListener("input", draw);
input("mountains").addEventListener("input", draw);
input("items").addEventListener("change", draw);
input("spin").addEventListener("change", () => (scene.spin = input("spin").checked));

// ---------- ground and effects ----------

const num = (id: string) => Number(input(id).value);

select("ground").addEventListener("change", () => world.setMode(select("ground").value as GroundMode));

/** Reads the "Effects" section: what is on, its options shown, their values. */
function setEffects(): void {
  const on = (id: string, opts: string) => {
    const v = input(id).checked;
    byId(opts).hidden = !v;
    return v;
  };
  const shadow = on("fxShadow", "optShadow"), ao = on("fxAo", "optAo"), grade = on("fxGrade", "optGrade");
  scene.effects.setShadowOptions({ quality: Number(select("shadowQuality").value), height: num("sunHeight"), turn: num("sunTurn") });
  scene.shadows = shadow;
  world.setOcclusion(ao ? num("aoStrength") : 0, num("aoReach"));
  scene.effects.grading = grade;
  scene.effects.setGrade({ saturation: num("saturation"), contrast: num("contrast"), warmth: num("warmth"), vignette: num("vignette") });
  byId("sunHeightOut").textContent = `${num("sunHeight")}°`;
  byId("sunTurnOut").textContent = `${num("sunTurn")}°`;
  byId("aoStrengthOut").textContent = num("aoStrength").toFixed(2);
  byId("aoReachOut").textContent = `${num("aoReach")} tiles`;
  for (const id of ["saturation", "contrast", "warmth", "vignette"]) byId(`${id}Out`).textContent = num(id).toFixed(2);
  // what moves and the ground's grain: uniforms only, nothing is redrawn (the mist is made again)
  world.setWind(on("fxWind", "optWind") ? num("wind") : 0);
  world.setMist(input("fxMist").checked);
  world.setGroundGrain(on("fxGrain", "optGrain") ? num("grain") : 0);
  byId("windOut").textContent = `× ${num("wind").toFixed(1)}`;
  byId("grainOut").textContent = num("grain").toFixed(2);
}
for (const id of ["fxShadow", "fxAo", "fxGrade", "shadowQuality", "fxWind", "fxMist", "fxGrain"]) byId(id).addEventListener("change", setEffects);
for (const id of ["sunHeight", "sunTurn", "saturation", "contrast", "warmth", "vignette", "wind", "grain"]) input(id).addEventListener("input", setEffects);
// the occlusion redraws every chunk: only when the slider is let go
for (const id of ["aoStrength", "aoReach"]) input(id).addEventListener("change", setEffects);
setEffects();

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

// ---------- tabs and player ----------

/** The left menu's tabs: "World" (the world's settings) and "Player" (the character the user drives). */
for (const [tab, panel] of [["tabWorld", "panelWorld"], ["tabPlayer", "panelPlayer"]]) {
  byId(tab).addEventListener("click", () => {
    for (const [t, p] of [["tabWorld", "panelWorld"], ["tabPlayer", "panelPlayer"]]) {
      byId(t).setAttribute("aria-selected", String(t === tab));
      byId(p).hidden = p !== panel;
    }
  });
}

const player = scene.player;
select("pSpecies").replaceChildren(...SPECIES_NAMES.map((n) => new Option(n, n)));
select("pSpecies").value = player.opts.species;
select("pSpecies").addEventListener("change", () => player.setSpecies(select("pSpecies").value));
byId("btnPRandom").addEventListener("click", () => {
  select("pSpecies").value = SPECIES_NAMES[Math.floor(Math.random() * SPECIES_NAMES.length)];
  player.setSpecies(select("pSpecies").value);
});
select("pView").addEventListener("change", () => player.setView(select("pView").value as View));

/** Reads the "Player" sliders. */
function setPlayer(): void {
  const o = player.opts;
  player.setSize(num("pSize"));
  o.fov = num("pFov");
  o.sensitivity = num("pSens");
  o.far = num("pFar");
  o.speed = num("pSpeed");
  o.run = num("pRun");
  o.jump = num("pJump");
  o.step = num("pStep");
  byId("pSizeOut").textContent = num("pSize").toFixed(2);
  byId("pFovOut").textContent = `${o.fov}°`;
  byId("pSensOut").textContent = String(o.sensitivity);
  byId("pFarOut").textContent = `${o.far} × size`;
  byId("pSpeedOut").textContent = `${o.speed} tiles / s`;
  byId("pRunOut").textContent = `× ${o.run.toFixed(1)}`;
  byId("pJumpOut").textContent = `${o.jump.toFixed(1)} × size`;
  byId("pStepOut").textContent = `${o.step.toFixed(1)} × size`;
}
for (const id of ["pSize", "pFov", "pSens", "pFar", "pSpeed", "pRun", "pJump", "pStep"]) input(id).addEventListener("input", setPlayer);
setPlayer();

byId("btnPlay").addEventListener("click", () => scene.play());
byId("btnLeave").addEventListener("click", () => scene.leave());
scene.onMode = (mode: Mode) => {
  byId("btnPlay").hidden = mode !== "free";
  byId("btnLeave").hidden = mode === "free";
  select("pView").value = player.view;
  jeu.onMode(mode);
  // the keys go to the scene, not to the button just clicked
  (document.activeElement as HTMLElement | null)?.blur();
};

const typing = (e: KeyboardEvent) => !!(e.target as HTMLElement).closest?.("input[type=text], select, textarea");

/** The code the player walks with, from the key pressed (the arrows always walk). */
const walkKey = (e: KeyboardEvent): string | undefined => ARROWS.includes(e.code) ? e.code : PLAYER_CODE[actionOf(liveKeys(), e) ?? ""];

window.addEventListener("keyup", (e) => {
  const code = walkKey(e);
  if (code) player.key(code, false);
});
window.addEventListener("blur", () => player.release());

window.addEventListener("keydown", (e) => {
  if (scene.mode === "satellite" && e.code === FIXED_KEYS.close) {
    e.preventDefault();
    scene.backToPlayer();
    return;
  }
  if (scene.mode === "player") {
    if (typing(e)) return;
    // the game alone (?jeu) keeps the game view all the time, as in Factorio; the editor can still change it
    if (actionOf(liveKeys(), e) === "vue" && !e.repeat && !GAME_ONLY) {
      // top (the game) -> 3rd person -> 1st person -> top
      player.setView(player.view === "top" ? "third" : player.view === "third" ? "first" : "top");
      select("pView").value = player.view;
    }
    const code = walkKey(e);
    if (code) {
      e.preventDefault();
      player.key(code, true);
    }
    return;
  }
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

/** `?jeu` in the address: the game alone, in the whole window, without the editor around it. */
const GAME_ONLY = new URLSearchParams(location.search).has("jeu");
document.documentElement.classList.toggle("jeu-seul", GAME_ONLY);

/** Walks in as soon as the centre of the world is drawn. */
function enterGame(): void {
  if (!world.ready || !world.centre) return void setTimeout(enterGame, 200);
  scene.play();
  setTimeout(() => document.documentElement.classList.add("jeu-pret"), 450);
}

mountAppNav("game-world3d");
mountHelpToggle("game-world3d");
rememberSections("game-world3d");

try {
  // the items' models; without them the items stay cones
  try {
    const flora = new Flora(await fetchJson<VoxelEnvFiles>(`${VOXEL_API}/state`, { cache: "no-store" }));
    world.setFlora(flora);
    if (flora.problems.length) console.warn("Vegetation:", flora.problems);
  } catch (e) {
    console.warn("Vegetation: Voxel Environment models not loaded, using cones instead.", e);
  }
  // the city's real buildings; without them the city has blocks
  try {
    world.voxel = voxelData(await fetchJson(`${BUILDING_API}/state`, { cache: "no-store" }));
  } catch (e) {
    console.warn("3D buildings: Voxel Building looks not loaded, using blocks instead.", e);
  }
  // the cities of the editor; without them only the default one
  try {
    await loadTowns();
  } catch (e) {
    console.warn("Towns: City Config Editor not loaded, using the default city.", e);
  }
  select("town").replaceChildren(...[DEFAULT_TOWN, ...Object.keys(towns).filter((n) => n !== DEFAULT_TOWN)].map((n) => new Option(n, n)));
  await refresh();
  const names = Object.keys(state.configs);
  select("config").replaceChildren(...names.map((n) => new Option(n, n)));
  const first = names.includes(DEFAULT_CONFIG) ? DEFAULT_CONFIG : names.includes("default") ? "default" : names[0];
  select("config").value = first;
  townOf(first);
  load(state.configs[first]);
  menus.start();
} catch (e) {
  status((e as Error).message, true);
}
