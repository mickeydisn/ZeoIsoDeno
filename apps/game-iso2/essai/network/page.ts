/** The page of the trial: the state of /state.json played by the rules, and the network drawn from it. `?x=&y=&zoom=&hill&freeze` and `&folk=200&night&season=&rain=&snow=&fog=` */
import { SceneClient } from "@iso-game/protocol/sceneClient.ts";
import type { SceneStats } from "@iso-game/protocol/sceneMessages.ts";
import { checkRules } from "../../../../libs/engine/game/rules.ts";
import { reduce } from "../../../../libs/engine/game/state.ts";
import type { GameState } from "../../../../libs/engine/game/types.ts";
import { DrawList } from "../../../../iso-game/page/drawList.ts";
import { NetworkScene, TRAIN_PICTURES } from "../../web/js/play/network/network.ts";
import { buildingThings } from "../../web/js/play/stateThings.ts";
import { BASE, natural, water } from "./land.ts";
import { People } from "../../web/js/play/people.ts";
import { smokeThings } from "../../web/js/play/folk.ts";
import { crowd, hourOf } from "./folk.ts";

const q = new URLSearchParams(location.search), canvas = document.querySelector("canvas")!, info = document.querySelector("#info")!;
const rules = checkRules(await (await fetch("/rules.json")).json()).rules;
let state = await (await fetch("/state.json")).json() as GameState;

const stats: SceneStats[] = [], missing: string[] = [], failures: string[] = [];
const level = (x: number, y: number) => BASE + (state.earth?.[`${x},${y}`] ?? natural(x, y));
const scene = new SceneClient({
  worker: new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  canvas,
  start: { cartoon: true },
  levelAt: level,
  on: {
    stats: (s) => (stats.push(s), info.textContent = `${s.fps} fps, ${s.drawn} drawn`),
    missing: (m) => missing.push(m.label),
    failed: (m) => failures.push(m.message),
  },
});
const size = () => scene.resize(innerWidth, innerHeight, devicePixelRatio);
addEventListener("resize", size);
size();
scene.preload(TRAIN_PICTURES);

// the land of the trial over the real one: flat grass, the river, the earth the rules have moved
const hide: [number, number][] = [], levels: { x: number; y: number; level: number }[] = [], paint: { x: number; y: number; color: [number, number, number] }[] = [];
for (let x = -36; x <= 40; x++) {
  for (let y = -32; y <= 44; y++) {
    hide.push([x, y]), levels.push({ x, y, level: level(x, y) });
    paint.push({ x, y, color: water(x, y) ? [63, 147, 198] : (x + y) % 2 ? [126, 174, 75] : [122, 169, 72] });
  }
}
scene.changeLand({ hide, level: levels, paint });

const net = new NetworkScene({ level: (x, y) => BASE + natural(x, y), water }), list = new DrawList();
const shifted = (s: GameState): GameState => ({ ...s, earth: Object.fromEntries(Object.entries(s.earth ?? {}).map(([k, v]) => [k, v + BASE])) });
scene.camera.follow(Number(q.get("x") ?? 6), Number(q.get("y") ?? 7), BASE);
scene.camera.zoomTo(Number(q.get("zoom") ?? 1));

// `hill`: play on until the third car of the first train climbs the hill
if (q.has("hill")) {
  const probe = new NetworkScene({ level: natural, water }), id = `net:train:${state.rail!.trains[0].id}:2`;
  for (let i = 0; i < 3000; i++) {
    const car = probe.update(state, rules, i * 100).groups["net:moving"].find((t) => t.id === id) as { x: number; y: number } | undefined;
    if (car && car.x > 3 && car.x < 5 && Math.abs(car.y - 8) < 0.1) break;
    state = reduce(state, { type: "tick", dt: 0.1 }, rules).state;
  }
}

let drawn = shifted(state), last = performance.now(), due = 0, sends = 0, sent = 0, spent = 0, frames = 0;
list.set("buildings", buildingThings(drawn, rules));
// the folk and the weather asked for
const night = q.has("night"), folk = q.has("folk") ? crowd(rules, Number(q.get("folk")), night) : undefined, people = new People();
const clock = folk ? hourOf(rules, state, night) : 0;
const weather = { season: q.has("season") ? Number(q.get("season")) : undefined, rain: Number(q.get("rain") ?? 0), snow: Number(q.get("snow") ?? 0), fog: Number(q.get("fog") ?? 0) };
scene.change({ mood: { kind: "mood", night: night ? 0.7 : 0, lights: night ? [{ x: 3.5, y: 3.5, r: 4 }] : [], ...weather } });
let age = 0, step = 1;
const stepFolk = (dt: number, now: number) => {
  if (!folk) return;
  age += dt;
  if ((step += dt) < 0.25) return;
  step = 0;
  folk.walk(age);
  const shown = { ...drawn, time: clock, citizens: folk.citizens, placed: [...drawn.placed, ...folk.placed] };
  list.set("people", people.things(shown, rules, now, () => false));
  list.set("smoke", smokeThings({ ...shown, placed: folk.placed }, rules));
};

const frame = (now: number) => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!q.has("freeze") && (due += dt) >= 0.1) {
    state = reduce(state, { type: "tick", dt: due }, rules).state;
    drawn = shifted(state), due = 0;
    list.set("buildings", buildingThings(drawn, rules));
  }
  stepFolk(dt, now);
  const start = performance.now();
  const { groups, items } = net.update(drawn, rules, now);
  for (const [owner, things] of Object.entries(groups)) list.set(owner, things);
  const change = list.flush();
  spent += performance.now() - start, frames++;
  if (change) scene.change(change), sends++, sent += change.put?.length ?? 0;
  if (items) scene.change({ items });
  scene.update(dt, now);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
scene.ready.then(() => document.body.dataset.ready = "1", () => document.body.dataset.ready = "failed");

const report = () => ({
  trains: state.rail?.trains.length,
  moving: state.rail?.trains.filter((t) => t.speed > 0).length,
  goods: state.belts?.reduce((n, b) => n + (b.line?.length ?? 0), 0),
  pageMs: Math.round((spent / Math.max(1, frames)) * 100) / 100,
  sends: Math.round((sends / Math.max(1, frames)) * 100) / 100,
  putPerFrame: Math.round((sent / Math.max(1, frames)) * 10) / 10,
});
Object.assign(globalThis, { trial: { scene, stats, missing, failures, report } });
