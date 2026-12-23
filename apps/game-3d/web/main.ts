/// <reference lib="dom" />
/**
 * The game in 3D: starts the world, the game (gameView.ts) and its menus (libs/web/gameUi/), in the whole window.
 * How the world looks is set in the 3D Render page (apps/game-world3d) and read here.
 * `?direct` in the address walks in without the title screen (for the browser trials).
 */
import { dryAt, dryPoint } from "@iso-engine/generator/map/dryPoint.ts";
import { byId } from "../../../libs/web/dom.ts";
import { setEdit } from "@iso-game/3d/buildingEdits.ts";
import { checkEdit } from "@iso-engine/generator/voxelBuilding/edits.ts";
import { fetchJson } from "../../../libs/web/http.ts";
import { useBuildModels } from "../../../libs/web/gameUi/buildIcons.ts";
import { hasWebGL, showProblem, watchCrashes } from "../../../libs/web/gameUi/start/errorScreen.ts";
import { mountMenus } from "../../../libs/web/gameUi/menus.ts";
import { actionOf, ARROWS, FIXED_KEYS, liveKeys, PLAYER_CODE } from "../../../libs/web/gameUi/settings.ts";
import { readActors, writeActors } from "@iso-game/3d/actorSave.ts";
import { checkRenderConf, DEFAULT_RENDER, defaultRenderConf } from "../../../libs/3d/renderConf.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { setLand } from "../../../libs/web/gameUi/map/land.ts";
import type { MapFiles } from "@iso-engine/generator/map/types.ts";
import { loadModels } from "@iso-game/3d/loadModels.ts";
import { applyGround } from "@iso-game/3d/render.ts";
import { Scene3D } from "@iso-game/3d/scene.ts";
import { buildPhoto } from "./buildPhoto.ts";
import { GameView } from "./gameView.ts";
import { stage3d } from "./stage3d.ts";
import { loadKit } from "../../../libs/3d/character/people/kit.ts";
import { modelOf } from "./works.ts";
import { landOf } from "./landOf.ts";
import { landDrawer } from "./landDraw.ts";
import { games } from "../../../libs/web/gameUi/games.ts";
import { gameStore } from "../../../libs/web/gameUi/packedStore.ts";
import { landConf } from "@iso-engine/generator/map/lands.ts";

// the people are made ready behind the title screen
loadKit().catch(() => {});

/** The map the game is played on, and its size in chunks. */
const MAP = "bois-vallee", CHUNKS = 16;
/** The animals that wander, and their size in tiles. */
const ANIMALS = { count: 20, size: 0.6 };

const host = byId("scene");
const store = gameStore();
watchCrashes();
if (!hasWebGL()) {
  showProblem("webgl");
  throw new Error("WebGL 2 is not available");
}
const scene = new Scene3D(host);
const world = scene.world;
let render = defaultRenderConf();
let seed = "";

useBuildModels({ has: (def) => modelOf(def) !== null, photo: buildPhoto });
const jeu = new GameView(scene, host, () => `${MAP}-${seed}`);
const menus = mountMenus(stage3d(scene, () => render), jeu, host, enterGame);
scene.onMode = (mode) => jeu.onMode(mode);
world.onError = (msg) => console.error(msg);

/** Walks in as soon as the centre of the world is drawn. */
function enterGame(): void {
  if (!world.ready || !world.centre) return void setTimeout(enterGame, 200);
  scene.play();
}

// ---------- the inhabitants and the satellite view ----------

const actorsKey = () => `zeoiso-actors-${MAP}-${seed}`;
function keepActors(): void {
  if (!seed || !world.ready) return;
  try {
    store.setItem(actorsKey(), writeActors(scene.actors.places()));
  } catch (e) {
    console.warn("Game: the inhabitants' places are not kept", e);
  }
}
window.addEventListener("pagehide", keepActors);
setInterval(keepActors, 30_000);

/** The satellite view, from the button or its key; the same again (or Escape) comes back. */
const satellite = () => scene.mode === "satellite" ? scene.backToPlayer() : scene.toSatellite();
const button = Object.assign(document.createElement("button"), { className: "satellite-button", type: "button", textContent: "Vue du ciel", hidden: true });
button.addEventListener("click", () => (satellite(), button.blur()));
host.append(button);
setInterval(() => (button.hidden = scene.mode === "free"), 250);

// ---------- the keys that walk ----------

const typing = (e: KeyboardEvent) => !!(e.target as HTMLElement).closest?.("input[type=text], select, textarea");

/** The code the player walks with, from the key pressed (the arrows always walk). */
const walkKey = (e: KeyboardEvent): string | undefined => ARROWS.includes(e.code) ? e.code : PLAYER_CODE[actionOf(liveKeys(), e) ?? ""];

window.addEventListener("keyup", (e) => {
  const code = walkKey(e);
  if (code) scene.player.key(code, false);
});
window.addEventListener("blur", () => scene.player.release());
window.addEventListener("keydown", (e) => {
  if (scene.mode === "satellite" && e.code === FIXED_KEYS.close) {
    e.preventDefault();
    scene.backToPlayer();
    return;
  }
  if (actionOf(liveKeys(), e) === "ciel" && !e.repeat && !typing(e) && scene.mode !== "free") {
    e.preventDefault();
    satellite();
    return;
  }
  const code = scene.mode === "player" && !typing(e) ? walkKey(e) : undefined;
  if (!code) return;
  e.preventDefault();
  scene.player.key(code, true);
});

// ---------- the world ----------

/** The colours and materials set in Voxel Building; without them, the buildings as written. */
async function loadBuildingEdits(): Promise<void> {
  try {
    const all = await fetchJson<Record<string, unknown>>("./api/building-edits", { cache: "no-store" });
    for (const [id, edit] of Object.entries(all)) setEdit(id, checkEdit(edit).conf);
  } catch (e) {
    console.warn("Building edits not loaded.", e);
  }
}

/** The look of the render; without the file, the default one. */
async function loadRender(): Promise<void> {
  try {
    const { configs } = await fetchJson<{ configs: Record<string, unknown> }>("/game-world3d/api/state", { cache: "no-store" });
    render = checkRenderConf(configs[DEFAULT_RENDER]).conf;
  } catch (e) {
    console.warn("3D render config not loaded, using the default one.", e);
  }
}

try {
  const [towns, { configs }] = await Promise.all([
    loadModels(world),
    fetchJson<{ configs: Record<string, Partial<MapFiles>> }>("/game-world/api/state", { cache: "no-store" }),
    loadRender(),
    loadBuildingEdits(),
  ]);
  const base = parseMapFiles(configs[MAP]).conf;
  const lands = games(store, MAP, base.world.seed);
  // the land of the game in progress; an older save has none and stays on the first map
  let conf = landConf(base, lands.current());
  jeu.dry = (at) => dryPoint(at, (x, y) => dryAt(conf, x, y));
  // after the rocket, another world has its own map, drawn with the seed of its save
  jeu.onPlanet = (planet, planetSeed) => {
    const land = landOf(conf, planet ? { map: planet.map, conf: parseMapFiles(configs[planet.map]).conf } : null, planetSeed, towns[MAP] ?? null);
    setLand(land.conf);
    if (world.voxel) world.voxel.town = land.town;
    scene.start(land.conf, CHUNKS, land.city);
    applyGround(scene, render);
  };
  /** Where the view looks at the start: a new land is seen from there. */
  const home = scene.viewPoint.clone();
  jeu.lands = {
    draw: landDrawer(base),
    taken: lands.taken,
    list: lands.list,
    erase: lands.erase,
    current: lands.current,
    freeCurrent: lands.freeCurrent,
    shown: () => seed,
    open(code, free) {
      // the game shown is saved with its people before its land goes
      keepActors();
      jeu.landChanged();
      if (free) lands.chooseFree(code);
      else lands.choose(code);
      if (code !== seed) {
        conf = landConf(base, code);
        seed = code;
        setLand(conf);
        if (world.voxel) world.voxel.town = towns[MAP] ?? null;
        scene.start(conf, CHUNKS, true);
        scene.actors.restore(readActors(store.getItem(actorsKey())));
        applyGround(scene, render);
      }
      scene.pan(home.x - scene.viewPoint.x, home.z - scene.viewPoint.z);
    },
  };
  seed = conf.world.seed;
  // the games saved before the lands had a list
  if (lands.taken(seed)) lands.choose(seed);
  setLand(conf);
  if (world.voxel) world.voxel.town = towns[MAP] ?? null;
  scene.actors.size = ANIMALS.size;
  scene.actors.count = ANIMALS.count;
  scene.start(conf, CHUNKS, true);
  scene.actors.restore(readActors(store.getItem(actorsKey())));
  applyGround(scene, render);
  menus.start();
} catch (e) {
  console.error(e);
  host.append(Object.assign(document.createElement("p"), { className: "scene-error", textContent: `Le monde n'a pas pu se charger : ${(e as Error).message}` }));
}
