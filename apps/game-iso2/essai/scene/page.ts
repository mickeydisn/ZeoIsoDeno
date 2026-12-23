/**
 * The page of the trial: `?town=<blocks per side>&walkers=<n>`, or `?case=depth` (people and wagons around each
 * footprint). Everything is on `globalThis.trial` for the script (measure.ts, pictures.ts).
 */
import { SceneClient } from "@iso-game/protocol/sceneClient.ts";
import type { SceneChange, SceneSprite } from "@iso-game/protocol/scene.ts";
import type { SceneStats } from "@iso-game/protocol/sceneMessages.ts";
import { isoPointer } from "../../../../libs/web/isoPointer.ts";
import { defaultMapConf } from "@iso-engine/generator/map/conf.ts";
import { GeneratorSource } from "@iso-engine/generator/map/source.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { realVillage } from "./village.ts";
import { LEVEL, moveGoods, town, walkers, walkOn } from "./town.ts";

const q = new URLSearchParams(location.search), canvas = document.querySelector("canvas")!, info = document.querySelector("#info")!;

/** Tiles whose level the trial chose itself; elsewhere the page has no land of its own: the town's level. */
const levels = new Map<string, number>();
const stats: SceneStats[] = [], missing: string[] = [], failures: string[] = [];

const scene = new SceneClient({
  worker: new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  canvas,
  start: { cartoon: q.get("cartoon") !== "0" },
  levelAt: (x, y) => levels.get(`${x},${y}`) ?? LEVEL,
  on: {
    stats: (s) => {
      stats.push(s);
      info.textContent = JSON.stringify(s).replaceAll(",", "\n").replace(/[{}"]/g, "").replace("action:stats\n", "");
    },
    missing: (m) => missing.push(m.label),
    failed: (m) => failures.push(m.message),
  },
});
const size = () => scene.resize(innerWidth, innerHeight, devicePixelRatio);
addEventListener("resize", size);
size();

/** The land flat and bare around the trial. */
function flat(from: number, to: number) {
  const hide: [number, number][] = [], level: { x: number; y: number; level: number }[] = [];
  for (let x = from; x <= to; x++) for (let y = from; y <= to; y++) hide.push([x, y]), level.push({ x, y, level: LEVEL });
  scene.changeLand({ hide, level });
}

/** Around the flat land, a slope down or up to the real one. */
function slopeAround(from: number, to: number, wide = 9) {
  const source = new GeneratorSource();
  source.setConf(defaultMapConf());
  const map = new MapStore(source);
  const level: { x: number; y: number; level: number }[] = [], out = (v: number) => Math.max(from - v, v - to, 0);
  for (let x = from - wide; x <= to + wide; x++) {
    for (let y = from - wide; y <= to + wide; y++) {
      const part = Math.min(1, Math.hypot(out(x), out(y)) / wide);
      level.push({ x, y, level: LEVEL + (map.getTile(x, y).lvl - LEVEL) * part });
    }
  }
  scene.changeLand({ level });
}

function raise(x: number, y: number, level: number) {
  levels.set(`${x},${y}`, level);
  scene.changeLand({ level: [{ x, y, level }] });
}

const player: SceneSprite = { kind: "sprite", id: "player", label: "bld_man_red", x: 0, y: 0, w: 1, h: 1, dir: "NE" };
scene.player = "player";
const LEG = 1000;
if (q.get("case") === "real") {
  slopeAround(-9, 9);
  flat(-9, 9);
  scene.change({ put: [player, ...realVillage()] });
} else if (q.get("case") === "depth") {
  flat(-14, 14);
  scene.change({ put: [player] });
} else if (q.has("town")) {
  const t = town(Number(q.get("town"))), people = walkers(Number(q.get("walkers") ?? 0), t.from, t.to);
  scene.changeLand({ hide: t.hidden, level: t.levels });
  scene.change({ put: [player, ...t.things], items: { labels: ["bld_good_wood", "bld_good_iron", "bld_good_copper"], at: moveGoods(t.goods) } });
  document.body.dataset.town = JSON.stringify({ buildings: t.buildings, goods: t.goods.length / 5, walkers: people.length });
  const step = () => scene.change({ put: people.map((w) => walkOn(w, LEG, t.from, t.to)) });
  step();
  setInterval(step, LEG);
  setInterval(() => scene.change({ items: { labels: ["bld_good_wood", "bld_good_iron", "bld_good_copper"], at: moveGoods(t.goods) } }), LEG);
} else scene.change({ put: [player] });

const events: string[] = [];
isoPointer(canvas, {
  zoom: (f, sx, sy, soft) => soft ? scene.camera.zoomBy(f, { sx, sy }) : scene.camera.pinch(f, { sx, sy }, scene.window),
  pan: (dx, dy) => scene.camera.drag(dx, dy),
  hover: (sx, sy) => {
    const p = scene.pick(sx, sy);
    scene.change(p.tile ? { put: [{ kind: "mark", id: "hover", shape: "tiles", tiles: [[p.tile.x, p.tile.y]], color: "#ffffff" }] } : { drop: ["hover"] });
  },
  tap: (sx, sy) => events.push(`tap ${JSON.stringify(scene.pick(sx, sy))}`),
  cancel: () => (events.push("cancel"), scene.camera.back()),
  drawsLines: () => q.has("line"),
  line: (a, b, state) => state !== "moving" && events.push(`line ${state} ${JSON.stringify([scene.pick(...a).tile, scene.pick(...b).tile])}`),
});

let last = performance.now();
const frame = (now: number) => {
  scene.update(Math.min(0.1, (now - last) / 1000), now);
  last = now;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
scene.ready.then(() => document.body.dataset.ready = "1", () => document.body.dataset.ready = "failed");

Object.assign(globalThis, { trial: { scene, stats, missing, failures, events, levels, raise, change: (c: SceneChange) => scene.change(c) } });
