/// <reference lib="dom" />
/** The game page: one of the six games is chosen, its place appears, and one plays in it. What is won is kept (meta/progress.ts). */
import { definitionOf } from "@iso-game/page/definition.ts";
import { isPhone } from "@iso-engine/asset/tallSheet.ts";
import { byId, readLocal, writeLocal } from "../../../../libs/web/dom.ts";
import { Controls } from "./controls.ts";
import { type Choice, TIMES } from "./meta/app.ts";
import { LEVEL_IDS, RELIEFS, SIZES } from "./meta/badges.ts";
import { type Outfit, Progress } from "./meta/progress.ts";
import { Noise } from "./noise.ts";
import type { Packed, Wanted } from "./pack.ts";
import { DungeonView } from "./scene.ts";
import { Ui } from "./ui.ts";
import type { TownAsk, TownTold } from "./town/townWorker.ts";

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
  feast: () => new Worker(new URL("./feast/feastWorker.ts", import.meta.url), { type: "module" }),
  town: () => new Worker(new URL("./town/townWorker.ts", import.meta.url), { type: "module" }),
};

/** The tile of the flag of a town; blocks still on their way. */
let flag: { x: number; y: number } | null = null, coming = 0;
/** Ms from the last block to the photograph: the evening, the first fireworks. */
const FEAST = 3300;

const ui: Ui = new Ui(byId("ui"), {
  create({ id, game }, pick, seed) {
    stop();
    view.show(null);
    view.night = pick.time === "night" || game === "feast";
    maker = MAKERS[game]();
    const wanted: Wanted = { id, size: pick.size, relief: pick.relief, seed: seed ?? 1 + Math.floor(Math.random() * 1e6) };
    maker.onerror = (e) => (console.error(e), stop(), ui.state("busy", `Rien n’a pu se construire : ${e.message}`));
    if (game === "town") {
      flag = null, coming = 0;
      maker.onmessage = ({ data }: MessageEvent<TownTold>) => {
        if ("book" in data) ui.rules(data.book, wanted.seed);
        else if ("shot" in data) ui.shot(data.id, data.shot);
        else if ("refused" in data) coming--, ui.refused(data.refused);
        else coming = Math.max(0, coming - 1), view.then(data.packed, pick.level);
      };
      return maker.postMessage({ open: { ...wanted, from: new URL(`api/town/${id}.json`, document.baseURI).href } } satisfies TownAsk);
    }
    maker.onmessage = ({ data }: MessageEvent<Packed>) => {
      if (!data.grows || data.grows.step >= data.grows.wanted) stop();
      view.then(data, pick.level);
    };
    maker.postMessage({ ...wanted, ...(game === "fire" && { kits: new URL("api/kits.json", document.baseURI).href }), ...((game === "haul" || game === "feast") && { from: new URL(`api/${game}/${id}.json`, document.baseURI).href }) });
  },
  keep: (pick) => writeLocal(KEY, pick),
  start: () => (controls.rest(), view.enter()),
  skip: () => view.skip(),
  home: () => (stop(), view.show(null)),
  pause: (on) => (controls.rest(), view.paused = on),
  strike: (on) => (view.striking = on, on && (view.once = true)),
  dodge: () => view.duck(),
  wave: () => (view.wave = true),
  build: (add) => (coming++, maker?.postMessage({ add, ...(flag ? { toward: [flag.x, flag.y] } : {}) } satisfies TownAsk)),
  feast(then) {
    const of = maker, wait = (ready: () => boolean, next: () => void) => { if (maker === of) ready() ? next() : setTimeout(() => wait(ready, next), 100); };
    // (the last block may still be on its way)
    wait(() => !coming && view.still, () => (view.celebrate(), setTimeout(() => maker === of && then(view.photo(480)), FEAST)));
  },
  fast: () => (view.fast = !view.fast),
  define: (d) => (view.define(d.ratio), config({ definition: d.id })),
  sound: (on) => (noise.on = on, config({ sound: on })),
  all: (on) => (config({ all: on }), dress(progress.outfit)),
  dress,
  tell: (e) => noise.tell(e),
}, progress, saved(), { definition, sound: noise.on });
view.shows = ({ grows }) => ui.grows(grows);
view.whole = { made: () => ui.made(), built: () => {} };
view.raised = () => (view.room.bottom = ui.deep, ui.raises());
view.planted = (at) => {
  // (once more on it: it is taken away)
  flag = flag && Math.hypot(at.x - flag.x, at.y - flag.y) < 2 ? null : at;
  view.flag(flag), noise.tell("put");
};
view.told = (fight) => ui.fight(fight);
view.spied = (watch) => ui.spies(watch, view.fast);
view.burnt = (blaze) => ui.burns(blaze);
view.hauled = (round, seen) => {
  for (const e of round.events.splice(0)) noise.tell(e);
  ui.hauls(round, seen);
};
view.marched = (parade, seen) => {
  for (const e of parade.events.splice(0)) if (e !== "feast") noise.tell(e);
  ui.marches(parade, seen);
};
view.found = () => ui.finds();
view.felt = (near, got) => ui.feels(near, got);
for (const e of ["pointerdown", "keydown"]) addEventListener(e, () => noise.wake(), { capture: true });
const controls = new Controls(view, canvas, ui.stick);
// the trial script (?trial only) reads the page from here
if (new URLSearchParams(location.search).has("trial")) (globalThis as unknown as Record<string, unknown>).trial = { view, ui, progress };
requestAnimationFrame(view.frame);
