/// <reference lib="dom" />
/**
 * Monde 3D - browser entry point: pick a map config, change its seed and world
 * settings, see the terrain in 3D, save it as a world of the World app.
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { byId, setStatusLine } from "../../../libs/web/dom.ts";
import { fetchJson, jsonBody } from "../../../libs/web/http.ts";
import { formatMapFiles, parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import type { MapConf, MapFiles } from "@iso-engine/generator/map/types.ts";
import type { WorldInfo, WorldState } from "@iso-engine/world/types.ts";
import { Scene3D } from "./scene.ts";
import { CHUNK, type GroundMode } from "./chunks.ts";

const API = "/game-world/api";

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

/** A new world with the current settings: every chunk is generated again. */
function generate(): void {
  if (!conf) return;
  lastError = "";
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
  const town = world.city ? `, ville : ${world.city.roads} routes, ${world.city.buildings} bâtiments` : "";
  const load = p.ready < p.total || p.busy ? ` : ${p.ready} / ${p.total} chunks prêts…` : ` : ${p.total} chunks`;
  status(`Graine « ${conf.world.seed} », ${tiles} × ${tiles} cases${grain}${load}${town}`);
}, 500);

/** Redraw only: the heights shown, mountains taller, plants (no new generation). */
function draw(): void {
  byId("mountainsOut").textContent = `× ${input("mountains").value}`;
  world.redraw(Number(input("height").value), input("items").checked, Number(input("mountains").value));
}

function showLabels(): void {
  byId("freqOut").textContent = `× ${(2 ** -Number(input("freq").value)).toFixed(2)} fréquence`;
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
    new Option("Choisir…", ""),
    ...state.worlds.map((w) => new Option(w.name, w.name)),
  );
}

for (const id of ["seed", "freq", "water", "mount"]) input(id).addEventListener("change", readControls);
for (const id of ["freq", "water", "mount"]) input(id).addEventListener("input", showLabels);
select("size").addEventListener("change", generate);
select("detail").addEventListener("change", () => (world.budget = Number(select("detail").value)));
world.budget = Number(select("detail").value);
byId("btnSat").addEventListener("click", () => scene.satellite());
byId("btnHome").addEventListener("click", () => scene.home());
input("city").addEventListener("change", generate);
input("height").addEventListener("input", draw);
input("mountains").addEventListener("input", draw);
input("items").addEventListener("change", draw);
input("spin").addEventListener("change", () => (scene.spin = input("spin").checked));

// ---------- ground and effects ----------

const num = (id: string) => Number(input(id).value);

select("ground").addEventListener("change", () => world.setMode(select("ground").value as GroundMode));

/** Reads the "Effets" section: what is on, its options shown, their values. */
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
  byId("aoReachOut").textContent = `${num("aoReach")} cases`;
  for (const id of ["saturation", "contrast", "warmth", "vignette"]) byId(`${id}Out`).textContent = num(id).toFixed(2);
}
for (const id of ["fxShadow", "fxAo", "fxGrade", "shadowQuality"]) byId(id).addEventListener("change", setEffects);
for (const id of ["sunHeight", "sunTurn", "saturation", "contrast", "warmth", "vignette"]) input(id).addEventListener("input", setEffects);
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
select("config").addEventListener("change", () => load(state.configs[select("config").value]));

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
    status(`Monde « ${name} » enregistré.`);
  } catch (error) {
    status((error as Error).message, true);
  }
});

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

try {
  await refresh();
  const names = Object.keys(state.configs);
  select("config").replaceChildren(...names.map((n) => new Option(n, n)));
  const first = names.includes("default") ? "default" : names[0];
  select("config").value = first;
  load(state.configs[first]);
} catch (e) {
  status((e as Error).message, true);
}
