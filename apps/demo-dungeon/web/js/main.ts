/// <reference lib="dom" />
/** The game page: one of the four games is chosen, its place appears, and one plays in it. What is won is kept (meta/progress.ts). */
import { definitionOf } from "@iso-game/page/definition.ts";
import { isPhone } from "@iso-engine/asset/tallSheet.ts";
import { byId, readLocal, writeLocal } from "../../../../libs/web/dom.ts";
import { Controls } from "./controls.ts";
import { type Choice, LEVEL_IDS, RELIEFS, SIZES, TIMES } from "./meta/app.ts";
import { type Outfit, Progress } from "./meta/progress.ts";
import { Noise } from "./noise.ts";
import type { Packed, Wanted } from "./pack.ts";
import { DungeonView } from "./scene.ts";
import { Ui } from "./ui.ts";

const KEY = "demo-dungeon:choice", CONFIG = "demo-dungeon:config";

function saved(): Choice {
  const s = readLocal(KEY);
  return { size: SIZES.find((z) => z.id === s.size)?.id ?? "small", relief: RELIEFS.find((r) => r.id === s.relief)?.id ?? "rough", level: LEVEL_IDS.find((l) => l === s.level) ?? "normal", time: TIMES.find((t) => t.id === s.time)?.id ?? "night" };
}
const config = (more: Record<string, unknown>) => writeLocal(CONFIG, { ...readLocal(CONFIG), ...more });

const canvas = byId<HTMLCanvasElement>("world"), view = new DungeonView(canvas);
// until one is chosen: light on a phone, the finest on a computer
const definition = definitionOf(readLocal(CONFIG).definition ?? (isPhone(navigator.userAgent, navigator.maxTouchPoints) ? "middle" : "fine"));
const noise = new Noise(), progress = new Progress(localStorage, readLocal(CONFIG).all === true);
noise.on = readLocal(CONFIG).sound !== false;
view.define(definition.ratio);
/** The clothes, by the parts of the body they cover. */
const dress = ({ top, legs, shoes }: Outfit) => view.dress({ ...(top && { orange: top, belly: top, sleeve: top, pad: top, padD: top, greyL: top, trim: top }), ...(legs && { grey: legs }), ...(shoes && { dark: shoes }) });
if (progress.outfit.top) dress(progress.outfit);
/** The thread that makes the place asked for last; an older one is stopped. */
let maker: Worker | null = null;
const stop = () => (maker?.terminate(), maker = null);
/** Each thread is named here in full: the server bundles it by that. */
const MAKERS = {
  dungeon: () => new Worker(new URL("./packWorker.ts", import.meta.url), { type: "module" }),
  mission: () => new Worker(new URL("./packWorker.ts", import.meta.url), { type: "module" }),
  fire: () => new Worker(new URL("./fire/quarterWorker.ts", import.meta.url), { type: "module" }),
  haul: () => new Worker(new URL("./haul/haulWorker.ts", import.meta.url), { type: "module" }),
};

const ui: Ui = new Ui(byId("ui"), {
  create({ id, game }, pick, seed) {
    stop();
    view.show(null);
    view.night = pick.time === "night";
    maker = MAKERS[game]();
    maker.onmessage = ({ data }: MessageEvent<Packed>) => {
      if (!data.grows || data.grows.step >= data.grows.wanted) stop();
      view.then(data, pick.level);
    };
    maker.onerror = (e) => (console.error(e), stop(), ui.state("busy", `Rien n’a pu se construire : ${e.message}`));
    const wanted: Wanted = { id, size: pick.size, relief: pick.relief, seed: seed ?? 1 + Math.floor(Math.random() * 1e6) };
    maker.postMessage({ ...wanted, ...(game === "fire" && { kits: new URL("api/kits", document.baseURI).href }), ...(game === "haul" && { from: new URL(`api/haul/${id}`, document.baseURI).href }) });
  },
  keep: (pick) => writeLocal(KEY, pick),
  start: () => (controls.rest(), view.enter()),
  skip: () => view.skip(),
  home: () => (stop(), view.show(null)),
  pause: (on) => (controls.rest(), view.paused = on),
  strike: (on) => (view.striking = on, on && (view.once = true)),
  dodge: () => view.duck(),
  wave: () => (view.wave = true),
  fast: () => (view.fast = !view.fast),
  define: (d) => (view.define(d.ratio), config({ definition: d.id })),
  sound: (on) => (noise.on = on, config({ sound: on })),
  all: (on) => (config({ all: on }), dress(progress.outfit)),
  dress,
  tell: (e) => noise.tell(e),
}, progress, saved(), { definition, sound: noise.on });
view.shows = ({ grows }) => ui.grows(grows);
view.whole = { made: () => ui.state("ready"), built: () => {} };
view.told = (fight) => ui.fight(fight);
view.spied = (watch) => ui.spies(watch, view.fast);
view.burnt = (blaze) => ui.burns(blaze);
view.hauled = (round, seen) => {
  for (const e of round.events.splice(0)) noise.tell(e);
  ui.hauls(round, seen);
};
view.found = () => ui.finds();
view.felt = (near, got) => ui.feels(near, got);
for (const e of ["pointerdown", "keydown"]) addEventListener(e, () => noise.wake(), { capture: true });
const controls = new Controls(view, canvas, ui.stick);
// the trial script (?trial only) reads the page from here
if (new URLSearchParams(location.search).has("trial")) (globalThis as unknown as Record<string, unknown>).trial = { view, ui, progress };
requestAnimationFrame(view.frame);
