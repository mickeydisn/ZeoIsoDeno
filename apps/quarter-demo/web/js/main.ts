/// <reference lib="dom" />
/** The demonstrator of the growing quarters: reads the rules and the map of the game, then puts together the scene, the menus and the fingers. */
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import type { PlantFiles } from "@iso-engine/generator/map/plants.ts";
import type { MapFiles } from "@iso-engine/generator/map/types.ts";
import { byId, readLocal, writeLocal } from "../../../../libs/web/dom.ts";
import { readRules } from "../../../../libs/web/gameUi/play/loadPlay.ts";
import type { Store } from "../../../../libs/web/gameUi/session.ts";
import { fetchJson } from "../../../../libs/web/http.ts";
import { Demo } from "./demo.ts";
import { type Ground, groundConf, GROUNDS } from "./ground.ts";
import { DemoScene } from "./scene.ts";
import { Touch } from "./touch.ts";
import { Ui } from "./ui.ts";

/** The map of the game: its meadow is the ground here. */
const MAP = "bois-vallee", GROUND_KEY = "quarter-demo:ground";

/** The browser's store under a prefix of its own: the games of the game are never seen nor written. */
const store: Store = {
  getItem: (k) => localStorage.getItem(`quarter-demo:${k}`),
  setItem: (k, v) => localStorage.setItem(`quarter-demo:${k}`, v),
  removeItem: (k) => localStorage.removeItem(`quarter-demo:${k}`),
};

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
  const base = parseMapFiles(maps.configs[MAP]).conf, saved = readLocal(GROUND_KEY).ground;
  let ground: Ground = GROUNDS.find((g) => g.id === saved)?.id ?? "flat";
  let demo: Demo;

  const scene = new DemoScene(canvas, groundConf(base, ground), { models: plants.models, sheets: plants.sheets }, {
    landed: () => loading.classList.add("gone"),
    sheets: () => {},
    failed: (m) => failed(m),
    stats: (m) => (globalThis as unknown as { demoStats: unknown }).demoStats = m,
  });

  const flag = (on: boolean) => {
    if (on && demo.open !== null) scene.flag.take(demo.open);
    else scene.flag.drop();
    ui.flagged(on);
  };
  const ui = new Ui(byId("ui"), {
    frame: () => scene.frameOn(demo.quarters(), () => ui.free()),
    flag,
    restart: () => (demo.restart(), scene.frameOn([], () => ui.free())),
    ground: (g) => {
      ground = g;
      writeLocal(GROUND_KEY, { ground: g });
      flag(false);
      scene.newGround(groundConf(base, g));
      open();
    },
  });

  /** The game of the ground shown: the one saved, or an empty one. */
  function open(): void {
    demo = new Demo({ rules, view: scene.land.view, world: ground, store, grow: scene.grow });
    let last = -1;
    const mine = demo;
    demo.onChange = () => {
      if (mine !== demo) return;
      scene.sync();
      ui.draw();
      // a quarter that opens comes above its sheet, and stays whole in sight while it grows
      const p = demo.quarter(demo.open), now = p?.grow!.grown.length ? p.id : -1;
      if (now !== last) setTimeout(() => mine === demo && p && demo.open === p.id && scene.frameOn([p], () => ui.free(), 1.2), 60);
      else setTimeout(() => mine === demo && scene.follow(), 60);
      last = now;
    };
    scene.show(demo);
    ui.show(demo, ground);
    demo.settle();
    scene.frameOn(demo.quarters(), () => ui.free());
    // the first houses are read a moment later: seen whole then
    if (demo.quarters().length) setTimeout(() => mine === demo && demo.open === null && scene.frameOn(demo.quarters(), () => ui.free()), 1200);
  }
  open();

  const touch = new Touch(scene.client.camera, () => scene.client.window, () => scene.held(), (x, y) => {
    const tile = scene.tileAt(x, y);
    if (demo.hand) return void (tile && demo.aim(tile));
    if (scene.flag.waiting !== null) {
      if (tile) scene.flag.put(tile), ui.flagged(false);
      return;
    }
    demo.open = scene.quarterAt(x, y);
    demo.onChange();
  });
  canvas.addEventListener("pointerdown", (e) => (canvas.setPointerCapture(e.pointerId), scene.touched(), touch.down(e.pointerId, e.clientX, e.clientY, e.timeStamp)));
  canvas.addEventListener("pointermove", (e) => (touch.move(e.pointerId, e.clientX, e.clientY)));
  canvas.addEventListener("pointerup", (e) => touch.up(e.pointerId, e.timeStamp));
  canvas.addEventListener("pointercancel", (e) => touch.cancel(e.pointerId));
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    touch.wheel(-(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY) / 100, e.clientX, e.clientY);
  }, { passive: false });
  // Safari zooms the page on its own gesture
  document.addEventListener("gesturestart", (e) => e.preventDefault());

  if (new URLSearchParams(location.search).has("stats")) scene.client.send("stats", { on: true });
  requestAnimationFrame(scene.frame);
}

start().catch(failed);
