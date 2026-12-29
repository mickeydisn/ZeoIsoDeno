/// <reference lib="dom" />
/** The demonstrator of the dungeons: one is chosen, it appears, and one walks in it. Only the choice is kept. */
import { type Definition, definitionOf } from "@iso-game/page/definition.ts";
import { isPhone } from "@iso-engine/asset/tallSheet.ts";
import { byId, readLocal, writeLocal } from "../../../../libs/web/dom.ts";
import { Controls } from "./controls.ts";
import type { Packed, Wanted } from "./pack.ts";
import { DungeonView } from "./scene.ts";
import { type Choice, IDS, LEVEL_IDS, RELIEFS, SIZES, Ui } from "./ui.ts";

const KEY = "demo-dungeon:choice", CONFIG = "demo-dungeon:config";

function saved(): Choice {
  const s = readLocal(KEY);
  return { id: IDS.find((id) => id === s.id) ?? IDS[0], size: SIZES.find((z) => z.id === s.size)?.id ?? "small", relief: RELIEFS.find((r) => r.id === s.relief)?.id ?? "rough", level: LEVEL_IDS.find((l) => l === s.level) ?? "normal" };
}

const canvas = byId<HTMLCanvasElement>("world"), view = new DungeonView(canvas);
// until one is chosen: light on a phone, the finest on a computer
const definition = definitionOf(readLocal(CONFIG).definition ?? (isPhone(navigator.userAgent, navigator.maxTouchPoints) ? "middle" : "fine"));
view.define(definition.ratio);
/** The thread that makes the dungeon asked for last; an older one is stopped. */
let maker: Worker | null = null;
const stop = () => (maker?.terminate(), maker = null);

const ui: Ui = new Ui(byId("ui"), {
  create(pick) {
    writeLocal(KEY, pick);
    stop();
    view.show(null);
    maker = new Worker(new URL("./packWorker.ts", import.meta.url), { type: "module" });
    maker.onmessage = (e: MessageEvent<Packed>) => (stop(), view.show(e.data, pick.level), ui.state("ready"));
    maker.onerror = (e) => (console.error(e), stop(), ui.state("busy", `Le donjon n’a pas pu se construire : ${e.message}`));
    const wanted: Wanted = { id: pick.id, size: pick.size, relief: pick.relief, seed: 1 + Math.floor(Math.random() * 1e6) };
    maker.postMessage(wanted);
  },
  start: () => (controls.rest(), view.enter()),
  home: () => (stop(), view.show(null)),
  strike: (on) => (view.striking = on, on && (view.once = true)),
  define: (d: Definition) => (view.define(d.ratio), writeLocal(CONFIG, { definition: d.id })),
}, saved(), definition);
view.told = (fight) => ui.fight(fight);
const controls = new Controls(view, canvas, ui.stick);
// the trial script (?trial only) reads the page from here
if (new URLSearchParams(location.search).has("trial")) (globalThis as unknown as Record<string, unknown>).trial = { view, ui };
requestAnimationFrame(view.frame);
