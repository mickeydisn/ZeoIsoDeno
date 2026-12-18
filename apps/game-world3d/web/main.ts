/// <reference lib="dom" />
/**
 * Monde 3D - browser entry point: pick a map config, change its seed and world
 * settings, see the terrain in 3D, save it as a world of the World app.
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { byId, setStatusLine } from "../../../libs/web/dom.ts";
import { fetchJson, jsonBody } from "../../../libs/web/http.ts";
import { formatMapFiles, parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import type { MapConf, MapFiles, MapRegion } from "@iso-engine/generator/map/types.ts";
import type { WorldInfo, WorldState } from "@iso-engine/world/types.ts";
import { Scene3D } from "./scene.ts";
import type { CityInfo } from "./city.ts";

const API = "/game-world/api";
const SIZE = 192;

interface ServerState {
  worlds: WorldInfo[];
  configs: Record<string, Partial<MapFiles>>;
}

const input = (id: string) => byId<HTMLInputElement>(id);
const select = (id: string) => byId<HTMLSelectElement>(id);
const status = (msg: string, error = false) => setStatusLine(byId("status"), msg, error ? "error" : undefined);

const scene = new Scene3D(byId("scene"));
const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });

let state: ServerState = { worlds: [], configs: {} };
let conf: MapConf;
let baseFreq = 1;
/** Centre of the shown area, in world tiles. */
const centre = { x: 0, y: 0 };
let region: MapRegion | null = null;
let city: CityInfo | null = null;
let seq = 0, busy = false, again = false;

/** Asks the worker for the terrain; changes made meanwhile are sent once it answers. */
function generate(): void {
  if (!conf) return;
  if (busy) {
    again = true;
    return;
  }
  busy = true;
  const step = Number(select("step").value);
  status("Génération du terrain…");
  worker.postMessage({
    id: ++seq,
    conf,
    req: { x: centre.x - (SIZE * step) / 2, y: centre.y - (SIZE * step) / 2, size: SIZE, step },
    city: input("city").checked,
  });
}

worker.onmessage = (ev: MessageEvent<{ id: number; region?: MapRegion; city?: CityInfo | null; error?: string }>) => {
  busy = false;
  if (ev.data.region) {
    region = ev.data.region;
    city = ev.data.city ?? null;
    draw();
    const town = city ? `, ville : ${city.roads} routes, ${city.buildings} bâtiments (${Math.round(city.ms)} ms)` : "";
    status(`Graine « ${conf.world.seed} », centre ${centre.x}, ${centre.y} (${Math.round(region.ms)} ms)${town}`);
  } else status(ev.data.error ?? "Erreur de génération", true);
  if (again) {
    again = false;
    generate();
  }
};
worker.onerror = (e) => status(`Erreur du générateur : ${e.message}`, true);

function draw(): void {
  if (!region) return;
  scene.show(region, Number(input("height").value), input("items").checked, conf.world.waterLvl, city?.building ?? null);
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
select("step").addEventListener("change", generate);
input("city").addEventListener("change", generate);
input("height").addEventListener("input", draw);
input("items").addEventListener("change", draw);
input("spin").addEventListener("change", () => (scene.spin = input("spin").checked));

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
  centre.x = centre.y = 0;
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
  const jump = 48 * Number(select("step").value);
  centre.x += d[0] * jump;
  centre.y += d[1] * jump;
  generate();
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
