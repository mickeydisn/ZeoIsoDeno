/// <reference lib="dom" />
/**
 * Iso game 2: starts the land, its drawing (a worker), the game (gameIso.ts) and its menus (libs/web/gameUi/).
 * `?direct` in the address walks in without the title screen (for the browser trials).
 */
// first: the saves and settings of this game have their own prefix
import { iso2Store } from "./saveMenu/saves.ts";
import { checkCityConf, type CityConf } from "../../../../../libs/engine/generator/city/conf.ts";
import { parseMapFiles } from "../../../../../libs/engine/generator/map/conf.ts";
import { dryAt, dryPoint } from "../../../../../libs/engine/generator/map/lands/dryPoint.ts";
import { GameLand } from "../../../../../libs/engine/generator/map/land.ts";
import { landConf, MEADOW_LETTERS } from "../../../../../libs/engine/generator/map/lands/lands.ts";
import { landOf } from "../../../../../libs/engine/generator/map/lands/landOf.ts";
import type { PlantFiles } from "../../../../../libs/engine/generator/map/plants/plants.ts";
import type { MapConf, MapFiles } from "../../../../../libs/engine/generator/map/types.ts";
import { footprintSize } from "../../../../../libs/engine/generator/voxelBuilding/placeable/placeable.ts";
import { modelOf } from "../../../../../libs/engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { games } from "../../../../../libs/web/gameUi/games/games.ts";
import { setLand } from "../../../../../libs/web/gameUi/map/land.ts";
import { mountMenus } from "../../../../../libs/web/gameUi/menus/menus.ts";
import { landDrawer } from "../../../../../libs/web/gameUi/play/world/landDraw.ts";
import { listenWalk, typing } from "../../../../../libs/web/gameUi/play/input/walkKeys.ts";
import { actionOf, FIXED_KEYS, keyName, liveKeys } from "../../../../../libs/web/gameUi/games/settings.ts";
import { fetchJson } from "../../../../../libs/web/http.ts";
import { sound } from "../../../../../libs/web/gameUi/sound/sound.ts";
import { SceneClient } from "../../../../../iso-game/protocol/sceneClient.ts";
import { initTooltips } from "../page/hud/tooltip.ts";
import { h } from "../../../../../libs/web/dom.ts";
import { button } from "../../../../../libs/web/gameUi/kit/pieces.ts";
import { GameIso } from "./gameIso.ts";
import { canvasRatio, finerThan, isSquare } from "../../../../../iso-game/page/definition.ts";
import { FineChoice } from "./speed/fineChoice.ts";
import { listen } from "../../../../../libs/web/gameUi/events.ts";
import { listenWheel } from "./hand/zoomInput.ts";
import { Watch } from "../ui/hud/watch.ts";
import { SkyChoice } from "./scene/skyChoice.ts";
import { NiceEffects, SWITCH_KEY } from "./speed/niceEffects.ts";
import { Curtain } from "./scene/curtain.ts";
import { LandIso } from "./land/landIso.ts";
import { PerfMeter } from "./speed/perfMeter.ts";
import { leaveNote } from "./saveMenu/note.ts";
import { openTestWorld } from "./saveMenu/openWorld.ts";
import { saveMenu, takeUpLoaded } from "./saveMenu/saveMenu.ts";
import { SceneIso } from "./scene/sceneIso.ts";
import { StageIso } from "./scene/stageIso.ts";

/** The map the game is played on: the one of the 3D game, so a game opens in both. */
const MAP = "bois-vallee", MOUNTAINS = 5;

const host = document.getElementById("game")!, canvas = document.getElementById("world") as HTMLCanvasElement;
const store = iso2Store();

function showError(e: unknown): void {
  console.error(e);
  host.append(Object.assign(document.createElement("p"), { className: "scene-error ui", textContent: `Le monde n'a pas pu se charger : ${(e as Error).message}` }));
}

/** The wheel zooms round the player, or at the mouse once the map was pulled; the middle button pulls the map. */
function listenView(client: SceneClient): void {
  let pulled: { x: number; y: number } | null = null;
  listenWheel(canvas, client);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => e.button === 1 && (e.preventDefault(), pulled = { x: e.clientX, y: e.clientY }));
  document.addEventListener("pointermove", (e) => {
    if (!pulled) return;
    client.camera.drag(e.clientX - pulled.x, e.clientY - pulled.y);
    pulled = { x: e.clientX, y: e.clientY };
  });
  document.addEventListener("pointerup", (e) => e.button === 1 && (pulled = null));
}

async function start(): Promise<void> {
  await openTestWorld();
  const [plants, maps, towns] = await Promise.all([
    fetchJson<PlantFiles>("/asset-voxel-env/api/state", { cache: "no-store" }),
    fetchJson<{ configs: Record<string, Partial<MapFiles>> }>("/generator-map/api/state", { cache: "no-store" }),
    fetchJson<{ configs: Record<string, string> }>("/generator-city/api/state", { cache: "no-store" }),
  ]);
  const files: PlantFiles = { models: plants.models, sheets: plants.sheets };
  const read = parseMapFiles(maps.configs[MAP]), base = read.conf, checked = checkCityConf(JSON.parse(towns.configs[MAP]));
  if (read.problems.length || checked.problems.length) console.warn("Map:", read.problems, checked.problems);
  const camp = checked.conf, lands = games(store, MAP, base.world.seed);

  // ---------- the land and its drawing ----------

  /** The land of the game in progress; an older save has none and stays on the first map. */
  let conf = landConf(base, lands.current()), seed = conf.world.seed;
  const makeLand = (conf: MapConf, town: CityConf | null) => new LandIso(new GameLand(conf, files, { town, mountains: MOUNTAINS, earthworks: true }));
  let land = makeLand(conf, camp);
  const box = () => canvas.getBoundingClientRect();
  /** The definition is read by the worker once, at its start: the game is saved, and the page opens again on it. */
  const fine = new FineChoice(store, (d) => {
    if (jeu.session && !jeu.session.save()) return false;
    if (jeu.session) leaveNote({ free: jeu.free, message: `Définition des images : ${d.name}.` });
    location.reload();
    return true;
  });
  if (isSquare(fine.now, devicePixelRatio)) canvas.style.imageRendering = "pixelated";
  const client = new SceneClient({
    worker: new Worker(new URL("../../sceneWorker.ts", import.meta.url), { type: "module" }),
    canvas,
    levelAt: (x, y) => land.levelAt(x, y),
    start: { cartoon: true, game: { conf, files, town: camp }, pictures: { scale: fine.now.scale, palette: fine.now.palette } },
    on: { landed: () => stage.landed(), sheets: (m) => curtain.left(m.left), failed: (m) => showError(new Error(m.message)), missing: (m) => missing.add(m.label), effects: (m) => effects.told(m), stats: (m) => meter.hear(m) },
  });
  const missing = new Set<string>();
  const curtain = new Curtain(host);
  const effects = new NiceEffects(store, (wanted) => client.send("effects", wanted));
  const size = () => client.resize(innerWidth, innerHeight, canvasRatio(fine.now, devicePixelRatio), finerThan(fine.now, devicePixelRatio));
  addEventListener("resize", size);
  size();

  const scene = new SceneIso({ land, view: client, box, models: { modelOf: (def, n, age) => modelOf(def, n, age), size: footprintSize } });
  const sky = new SkyChoice(store, (s) => (scene.sky = s));
  scene.sky = sky.now;
  effects.onChange = () => (scene.tellHour = effects.on);
  effects.onChange();
  // before the game: its keys come first
  const watch = new Watch({
    client,
    game: () => jeu.session && jeu.rules ? { state: jeu.session.state, rules: jeu.rules } : null,
    act: (a) => void jeu.act(a),
    follow: (on) => {
      if (on && scene.mode === "satellite") stage.sky();
      if (on) scene.walk.release();
      const there = scene.follow(on && scene.mode === "player");
      client.camera.watch(there);
      return there;
    },
    goes: () => scene.mayorDrive.walk.body.goes,
    // the launch and the title have the camera for themselves
    followed: () => scene.following && scene.mode === "player" && !jeu.filming,
  });
  const jeu = new GameIso({ scene, client, host, canvas, store, worldId: () => `${MAP}-${seed}`, effects });
  const stage = new StageIso(scene, client, () => land, (mode, from) => (from === "free" && curtain.down(), jeu.onMode(mode)), { rows: () => [...effects.rows(), ...sky.rows(), ...fine.rows()], reset: () => effects.reset(), get keys() {
    return jeu.pageKeys();
  } });

  /** Another land under the game, in the page and in the worker. */
  const show = (next: MapConf, town: CityConf | null): void => {
    setLand(next);
    land = makeLand(next, town);
    scene.newLand(land);
    client.send("newLand", { game: { conf: next, files, town } });
    stage.newLand();
    if (scene.mode === "free") client.camera.lookAt(0.5, 0.5, land.levelAt(0, 0));
  };

  // ---------- the game ----------

  jeu.dry = (at) => dryPoint(at, (x, y) => dryAt(conf, x, y));
  // after the rocket, another world has its own map, drawn with the seed of its save
  jeu.onPlanet = (planet, planetSeed) => {
    const next = landOf(conf, planet ? { map: planet.map, conf: parseMapFiles(maps.configs[planet.map]).conf } : null, planetSeed, camp);
    show(next.conf, next.town);
  };
  // a new land of this game always has wheat and flax: without them there is neither cloth nor bread
  const drawn = landDrawer(base, () => new Worker(new URL("./land/landWorker.ts", import.meta.url), { type: "module" }), MEADOW_LETTERS);
  jeu.lands = {
    draw: drawn,
    taken: lands.taken,
    list: lands.list,
    erase: lands.erase,
    current: lands.current,
    freeCurrent: lands.freeCurrent,
    shown: () => seed,
    open(code, free) {
      jeu.landChanged();
      if (free) lands.chooseFree(code);
      else lands.choose(code);
      if (code !== seed) {
        conf = landConf(base, code);
        seed = code;
        show(conf, camp);
      }
      // a new game starts there (startSpot looks round it); a saved one puts the player back where he was
      const start = land.greenSpot({ x: 0.5, y: 0.5 });
      scene.walk.place(start.x, start.y);
    },
  };
  // the games saved before the lands had a list
  if (lands.taken(seed)) lands.choose(seed);
  setLand(conf);
  scene.walk.place(0.5, 0.5);
  client.camera.lookAt(0.5, 0.5, land.levelAt(0, 0));

  const enterGame = (): void => stage.loading().done ? stage.play() : void setTimeout(enterGame, 100);
  const menus = mountMenus(stage, jeu, host, enterGame, store, saveMenu(jeu, store));

  // ---------- the mouse and the keys ----------

  listenView(client);
  listenWalk(scene.walk, () => scene.mode === "player");
  const fromSky = button({ text: "Vue du ciel", icon: "view", key: keyName("ciel"), wide: true, press: () => (stage.sky(), fromSky.blur()) }), skyBox = h("div", { class: "sky ui", hidden: true }, fromSky);
  host.append(skyBox);
  setInterval(() => (skyBox.hidden = scene.mode === "free"), 250);
  host.append(watch.root);
  listen("zeoiso-mayor-follow", (on) => watch.set(on));
  document.addEventListener("keydown", (e) => {
    const back = scene.mode === "satellite" && e.code === FIXED_KEYS.close, sky = actionOf(liveKeys(), e) === "ciel" && !e.repeat && !typing(e) && scene.mode !== "free";
    if (!back && !sky) return;
    e.preventDefault();
    stage.sky();
  });
  document.addEventListener("keydown", (e) => {
    if (e.code !== SWITCH_KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e) || actionOf(liveKeys(), e)) return;
    effects.toggle();
  });
  initTooltips();

  const frame = scene.onFrame;
  scene.onFrame = (dt) => (frame(dt), jeu.hands());
  stage.onStep = () => jeu.watchLaunch();
  stage.holds = () => jeu.hasTool;
  stage.films = () => jeu.filming;
  for (const type of ["pointerdown", "pointerup", "keydown", "wheel"]) addEventListener(type, () => stage.touch(), { capture: true, passive: true });
  addEventListener("pointermove", () => stage.touch(true), { capture: true, passive: true });
  addEventListener("focus", () => stage.touch());
  document.addEventListener("visibilitychange", () => stage.show(!document.hidden));
  stage.start();
  if (document.hidden) stage.show(false);
  const meter = new PerfMeter({ stage, jeu, client });
  menus.start();
  void takeUpLoaded(jeu, menus, () => scene.mode);
  // for the browser trials
  Object.assign(globalThis, { __jeu: jeu, __iso: { scene, client, effects, stage, missing, sound, land: () => land } });
  document.body.dataset.ready = "1";
}

start().catch(showError);
