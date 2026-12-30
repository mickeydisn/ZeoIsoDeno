/// <reference lib="dom" />
/** The demonstrator of the growing quarters: reads the rules and the map of the game, then puts together the scene, the menus and the fingers. The saved choice is the ground, family and age; the quarter itself is in the store. */
import { isPhone } from "@iso-engine/asset/tallSheet.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import type { PlantFiles } from "@iso-engine/generator/map/plants.ts";
import type { MapFiles } from "@iso-engine/generator/map/types.ts";
import { byId, readLocal, writeLocal } from "../../../../libs/web/dom.ts";
import { readRules } from "../../../../libs/web/gameUi/play/loadPlay.ts";
import type { Store } from "../../../../libs/web/gameUi/session.ts";
import { fetchJson } from "../../../../libs/web/http.ts";
import { wheelDelta } from "../../../../libs/web/isoPointer.ts";
import { type Definition, definitionOf } from "@iso-game/page/definition.ts";
import { usePictures } from "../../../../libs/web/gameUi/growPictures.ts";
import { Demo } from "./demo.ts";
import { AGES, FAMILIES } from "./catalog.ts";
import { type Ground, groundConf, GROUNDS } from "./ground.ts";
import { Meter } from "./meter.ts";
import { Preload } from "./preload.ts";
import { DemoScene } from "./scene.ts";
import { Touch } from "./touch.ts";
import { type Choice, Ui } from "./ui.ts";
import { tempo } from "./tempo.ts";

/** The map of the game: its meadow is the ground here. The one world of the demonstrator. The keys keep the old name of the app: what is saved stays. */
const MAP = "bois-vallee", KEY = "quarter-demo:ground", CONFIG = "quarter-demo:config", WORLD = "one";

/** The browser's store under a prefix of its own: the games of the game are never seen nor written. */
const store: Store = {
  getItem: (k) => localStorage.getItem(`quarter-demo:${k}`),
  setItem: (k, v) => localStorage.setItem(`quarter-demo:${k}`, v),
  removeItem: (k) => localStorage.removeItem(`quarter-demo:${k}`),
};

/** The choice saved, when it is one of those offered; else the first ones. */
function saved(): Choice {
  const s = readLocal(KEY);
  const ground = GROUNDS.find((g) => g.id === s.ground)?.id ?? "flat";
  const family = FAMILIES.find((f) => f.id === s.family)?.id ?? "craft";
  const age = AGES.includes(s.age as number) ? (s.age as number) : AGES.at(-1)!;
  return { ground, family, age };
}

const canvas = byId<HTMLCanvasElement>("world"), loading = document.createElement("div");
loading.className = "loading";
loading.textContent = "Le terrain se prépare…";
document.body.append(loading);
const failed = (e: unknown) => {
  console.error(e);
  loading.className = "loading";
  loading.textContent = `La démonstration n’a pas pu se charger : ${e instanceof Error ? e.message : e}`;
};

async function start(): Promise<void> {
  const [rules, plants, maps] = await Promise.all([
    readRules(),
    fetchJson<PlantFiles>("/asset-voxel-env/api/state", { cache: "no-store" }),
    fetchJson<{ configs: Record<string, Partial<MapFiles>> }>("/generator-map/api/state", { cache: "no-store" }),
  ]);
  const base = parseMapFiles(maps.configs[MAP]).conf, first = saved();
  let ground: Ground = first.ground;
  let demo!: Demo; // set by enter(), before any panel reads it

  // until one is chosen: the lightest on a phone, smooth there; a middle one on a computer
  const definition = definitionOf(readLocal(CONFIG).definition ?? (isPhone(navigator.userAgent, navigator.maxTouchPoints) ? "mini" : "middle"));
  usePictures(definition.scale);
  const meter = new URLSearchParams(location.search).has("stats") ? new Meter(document.body) : null;
  const scene = new DemoScene(canvas, groundConf(base, ground), { models: plants.models, sheets: plants.sheets }, {
    landed: () => loading.classList.add("gone"),
    sheets: () => {},
    preloaded: (m) => preload.told(m),
    failed: (m) => failed(m),
    stats: (m) => meter?.hear(m),
  }, definition);
  const preload: Preload = new Preload(document.body, scene.client, () => demo.settle(), (config) => ui.faces.get(config) ?? new Set());
  /** The pictures of the quarter that stands are all brought ahead. */
  const bring = () => {
    const p = demo.town, config = p && demo.def(p.build).grows!.config;
    if (p) void preload.start(config!, demo.kinds(p).map((k) => k.target), ground === "slope");
  };

  const ui = new Ui(byId("ui"), scene, {
    create: (pick) => create(pick),
    // the pictures are made at the start: the page is loaded again, the quarter is in the store
    define: (d: Definition) => (writeLocal(CONFIG, { definition: d.id }), location.reload()),
    left: () => (fresh = true, preload.stop()),
    // after the menus are drawn again: their part of the window is read by the frame
    reframe: () => setTimeout(() => scene.refit(), 60),
  }, first, definition);
  scene.onFrame = () => (ui.placeCut(), ui.markZoom());
  addEventListener("resize", () => setTimeout(() => scene.refit(), 60));
  // the trial script (?trial only): the parts are read from the page
  if (new URLSearchParams(location.search).has("trial")) (globalThis as unknown as Record<string, unknown>).trial = { scene, ui, get demo() { return demo; } };

  /** A new quarter is being placed: its menus open once it stands (the placing is answered by the generator, after this call). */
  let opening = false;
  /** The next quarter to stand chooses the zoom; one made again keeps it. */
  let fresh = true;

  /** The game of the one quarter: the old one is closed, the new one reads what the store keeps. */
  function enter(): void {
    demo?.close();
    const mine = demo = new Demo({ rules, view: scene.land.view, world: WORLD, store, grow: scene.grow, pause: (go) => setTimeout(go, mine.town ? tempo(mine.size(mine.town)).wait * 1000 : 0), hold: () => preload.holding });
    let last = -1;
    // the quarter is centred again when it appears, and when its random pieces are all in place
    let centre = true;
    mine.onChange = () => {
      if (mine !== demo) return;
      if (opening && mine.town) opening = false, ui.home(false), bring();
      scene.sync();
      ui.draw();
      // a quarter that stands comes above the menus, and stays whole in sight while it grows
      const p = mine.town, now = p?.grow!.grown.length ? p.id : -1;
      if (p && mine.lucky(p.id) > 0) centre = true;
      const settled = !!p && mine.lucky(p.id) === 0 && mine.size(p).coming === 0 && !mine.busy(p.id);
      if (centre && settled) centre = false, setTimeout(() => mine === demo && scene.refit(), 60);
      else if (now !== last) setTimeout(() => {
        if (mine !== demo || !p) return;
        scene.frameOn([p], () => ui.free(), fresh ? "new" : "keep");
        fresh = false;
      }, 60);
      else setTimeout(() => mine === demo && scene.follow(), 60);
      last = now;
    };
    // the one quarter of the world is the one open
    mine.open = mine.town?.id ?? null;
    scene.show(mine);
    ui.use(mine);
  }

  /** A new quarter replaces the one open; the random pieces of the old one are stopped by the home panel. */
  function create(pick: Choice): void {
    writeLocal(KEY, { ground: pick.ground, family: pick.family, age: pick.age });
    if (pick.ground !== ground) ground = pick.ground, scene.newGround(groundConf(base, ground));
    enter();
    const def = demo.quarterOf(pick.family, pick.age);
    opening = true;
    if (def) demo.create(def.id, { age: pick.age });
    ui.home(!demo.town);
    if (demo.town || fresh) scene.frameOn(demo.quarters(), () => ui.free(), fresh ? "new" : "keep");
  }

  // the world saved is shown straight away; without one, the home panel
  enter();
  ui.home(!demo.town);
  bring();
  scene.frameOn(demo.quarters(), () => ui.free());
  fresh = !demo.town;

  const touch = new Touch(scene.client.camera, () => scene.client.window, () => scene.held(), (x, y) => ui.tap(scene.pieceAt(x, y)), !!scene.steps);
  canvas.addEventListener("pointerdown", (e) => (canvas.setPointerCapture(e.pointerId), scene.touched(), touch.down(e.pointerId, e.clientX, e.clientY, e.timeStamp)));
  canvas.addEventListener("pointermove", (e) => (touch.move(e.pointerId, e.clientX, e.clientY)));
  canvas.addEventListener("pointerup", (e) => touch.up(e.pointerId, e.timeStamp));
  canvas.addEventListener("pointercancel", (e) => touch.cancel(e.pointerId));
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    touch.wheel(-wheelDelta(e) / 100, e.clientX, e.clientY);
  }, { passive: false });
  // Safari zooms the page on its own gesture
  document.addEventListener("gesturestart", (e) => e.preventDefault());

  if (meter) scene.client.send("stats", { on: true });
  requestAnimationFrame(scene.frame);
}

start().catch(failed);
