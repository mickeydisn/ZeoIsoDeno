/// <reference lib="dom" />
/** The game page: one of the five games is chosen, its place appears, and one plays in it; or an arena is built. What is won is kept (meta/progress.ts). */
import { winSite } from "./meta/won.ts";
import { definitionOf } from "@iso-game/page/definition.ts";
import { byId, readLocal, writeLocal } from "../../../../libs/web/dom.ts";
import { Controls } from "./controls.ts";
import { type Choice, TIMES } from "./meta/app.ts";
import { LEVEL_IDS, RELIEFS, SIZES } from "./meta/badges.ts";
import { type Outfit, Progress } from "./meta/progress.ts";
import { Noise } from "./noise.ts";
import type { Packed, Wanted } from "./pack.ts";
import { DungeonView, type Room } from "./scene.ts";
import { Ui } from "./ui.ts";
import { wheels } from "./wheel.ts";
import { Ahead, openingOf } from "./decks/ahead.ts";
import type { ArenaAsk, ArenaTold } from "./decks/arenaWorker.ts";
import type { ArenaSave } from "./decks/types.ts";
import { isThrown } from "./decks/daily.ts";
import type { Level } from "./beasts/hero.ts";
import { Heist } from "./city/heist.ts";
import { Contest } from "./grand/contest.ts";
import type { Track } from "./meta/progress.ts";
import { THIRD_SCALE } from "./shared/third.ts";
import type { Book } from "./haul/book.ts";
import { playSide } from "./others/play.ts";
import type { SideId, SideRun } from "./others/types.ts";

const KEY = "demo-dungeon:choice", CONFIG = "demo-dungeon:config";

function saved(): Choice {
  const s = readLocal(KEY);
  return { size: SIZES.find((z) => z.id === s.size)?.id ?? "small", relief: RELIEFS.find((r) => r.id === s.relief)?.id ?? "rough", level: LEVEL_IDS.find((l) => l === s.level) ?? "normal", time: TIMES.find((t) => t.id === s.time)?.id ?? "night", ...(s.third === true && { third: true as const }) };
}
const config = (more: Record<string, unknown>) => writeLocal(CONFIG, { ...readLocal(CONFIG), ...more });

const canvas = byId<HTMLCanvasElement>("world"), view = new DungeonView(canvas);
// until one is chosen: pixel art, and no effect
const definition = definitionOf(readLocal(CONFIG).definition ?? "extra");
const noise = new Noise(), progress = new Progress(localStorage, readLocal(CONFIG).all === true);
noise.on = readLocal(CONFIG).sound !== false;
view.define(definition.ratio, definition.palette);
view.effects = readLocal(CONFIG).effects === true;
view.fine = readLocal(CONFIG).fine !== false;
const { pitch, far } = (readLocal(CONFIG).sight ?? {}) as Record<string, unknown>;
if (typeof pitch === "number" && typeof far === "number") view.sight = { pitch, far };
let settles: ReturnType<typeof setTimeout> | undefined;
view.sighted = (sight) => (clearTimeout(settles), settles = setTimeout(() => config({ sight }), 400));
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
  arena: () => new Worker(new URL("./decks/arenaWorker.ts", import.meta.url), { type: "module" }),
};

/** The threads of the games apart (others/), named here for the same reason. */
const SIDE_MAKERS: Record<SideId, () => Worker> = {
  // (an arena grown as « Ma belle arène » grows it)
  foundry: MAKERS.arena,
  bigmap: MAKERS.arena,
  rempart: MAKERS.arena,
  foyers: MAKERS.arena,
  horde: () => new Worker(new URL("./horde/hordeWorker.ts", import.meta.url), { type: "module" }),
  metro: () => new Worker(new URL("./metro/metroWorker.ts", import.meta.url), { type: "module" }),
};
/** The game apart that is played: the picture of the others stands still meanwhile. */
let apart: SideRun | null = null;
function side(id: SideId, track: Track, arena?: ArenaSave, third = false): void {
  stop(), ahead.drop(), view.show(null), view.runs(false);
  apart = playSide(id, {
    track, arena, ...(third && { third: true as const }), definition: definitionOf(readLocal(CONFIG).definition ?? "extra"), effects: view.effects, fine: view.fine, sound: noise.on,
    tell: (e) => noise.tell(e), won: () => { if (arena && id === "horde") winSite("horde", arena); }, worker: SIDE_MAKERS[id],
    leave: () => (apart?.close(), apart = null, view.runs(true), ui.together()),
  });
}

/** What the button and the card take before one goes in: the bottom of a window that stands, the right of one that lies (styles/lying.css). */
const before = (): Room => innerWidth > innerHeight ? { top: 24, bottom: 24, right: Math.min(400, innerWidth * 0.46) } : { top: 90, bottom: Math.min(360, innerHeight * 0.45), right: 0 };
/** Ms from « Finir » to the photograph: the evening, the first fireworks. */
const FEAST = 3300, PHOTO = 320;

const ahead = new Ahead(MAKERS.arena);
const kitsAt = (id: string) => new URL(`api/deck/${id}.json`, document.baseURI).href;
/** A thread that grows an arena: asked to open it, with the decks it is drawn with; the one grown ahead if it is that very one. */
function grower(save: ArenaSave, told: (t: ArenaTold) => void, failed: (why: string) => void, played = false, whole = false): void {
  const open = openingOf(save, kitsAt, played, whole), had = ahead.take(open);
  const hears = (t: ArenaTold) => "built" in t ? ui.growth(t.built) : told(t);
  if (had) return maker = had.own, had.listen(hears, failed), void 0;
  const own = maker = MAKERS.arena();
  own.onerror = (e) => (console.error(e), failed(e.message));
  own.onmessage = ({ data }: MessageEvent<ArenaTold>) => hears(data);
  own.postMessage({ open } satisfies ArenaAsk);
}
/** The arena being built is opened. */
function arena(save: ArenaSave): void {
  stop(), ahead.drop();
  view.show(null);
  view.night = false, view.room = () => ui.arena?.room ?? before();
  grower(save, (data) => {
    if ("packed" in data) view.then(data.packed, "normal");
    ui.arena?.told(data);
  }, (why) => ui.arena?.failed(why));
}
/** « Les Mauvais Coups » in this arena: grown as for a night, and each time played from the same ground and seed. */
function city(save: ArenaSave, level: Level): void {
  stop();
  view.show(null);
  view.third = true, view.night = false, view.room = before;
  const failed = (why: string) => (stop(), ui.state("busy", `Rien n’a pu se construire : ${why}`));
  grower(save, (data) => {
    if ("blocks" in data) save.blocks = data.blocks;
    if (!("packed" in data)) return;
    // (a step on the way: it is only seen)
    if (data.packed.grows!.step < data.packed.grows!.wanted) return view.then(data.packed, level);
    // (its thread closes by itself, once the arena is kept)
    maker = null;
    save.shine = data.packed.arena!.shine;
    const p = data.packed, make = () => new Heist(p, level, save.seed, THIRD_SCALE);
    try {
      const first = make();
      ui.grownCity(make, first), view.then(p, level, first);
    } catch (e) {
      console.error(e), failed((e as Error).message);
    }
  }, failed, true, true);
}
/** The arena that is played: grown once, then its thread is stopped; each night starts from the same ground. */
function playArena(save: ArenaSave, track: Track): void {
  stop();
  view.show(null);
  const level: Level = track === "3d" ? "normal" : track, scale = track === "3d" ? THIRD_SCALE : 1;
  view.third = track === "3d";
  // (upright, the card with the rules takes the lower half)
  view.night = true, view.room = before;
  let book: Book | undefined;
  const failed = (why: string) => (stop(), ui.state("busy", `Rien n’a pu se construire : ${why}`));
  grower(save, (data) => {
    if ("book" in data) book = data.book;
    // (an arena that was thrown just now: it is known from here on)
    if ("blocks" in data) save.blocks = data.blocks;
    if (!("packed" in data)) return;
    // (a step on the way: it is only seen)
    if (data.packed.grows!.step < data.packed.grows!.wanted) return view.then(data.packed, level);
    // (its thread closes by itself, once the arena is kept)
    maker = null;
    save.shine = data.packed.arena!.shine;
    const p = data.packed, surprise = isThrown(save) || !!save.thrown, make = () => new Contest({ ...p, grid: { ...p.grid, level: p.grid.level.slice(), solid: p.grid.solid.slice() }, arena: { ...p.arena!, ...(surprise && { thrown: true as const }) } }, level, save.seed, book, scale);
    try {
      const first = make();
      ui.grown(make, first), view.then(p, level, first);
    } catch (e) {
      console.error(e), failed((e as Error).message);
    }
  }, failed, true, view.third);
}

const ui: Ui = new Ui(byId("ui"), {
  create({ id, game }, pick) {
    stop(), ahead.drop();
    view.show(null);
    view.third = !!pick.third, view.night = pick.time === "night" || game === "feast", view.room = before;
    maker = MAKERS[game]();
    const wanted: Wanted = { id, size: pick.size, relief: pick.relief, seed: pick.seed ?? 1 + Math.floor(Math.random() * 1e6), ...(pick.third && { whole: true }) };
    maker.onerror = (e) => (console.error(e), stop(), ui.state("busy", `Rien n’a pu se construire : ${e.message}`));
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
  hits: () => view.hits(),
  dash: () => (view.dash = true),
  spin: (way, nod) => view.spin(way, nod),
  arena,
  ask: (a) => maker?.postMessage(a),
  flag: (at) => view.flag(at),
  photo: () => view.photo(PHOTO),
  feast(then) {
    const of = maker, wait = (ready: () => boolean, next: () => void) => { if (maker === of) ready() ? next() : setTimeout(() => wait(ready, next), 100); };
    wait(() => view.still, () => (view.celebrate(), setTimeout(() => maker === of && then(view.photo(PHOTO)), FEAST)));
  },
  playArena,
  city,
  side,
  prepare: (save, whole = !!save.third) => ahead.prepare(openingOf(save, kitsAt, true, whole)),
  night: (c) => view.play(c),
  heist: (c) => view.play(c),
  fast: () => (view.fast = !view.fast),
  define: (d) => (view.define(d.ratio, d.palette), config({ definition: d.id })),
  sound: (on) => (noise.on = on, on ? noise.wake() : noise.rest(), config({ sound: on })),
  effects: (on) => (view.effects = on, config({ effects: on })),
  fine: (on) => (view.fine = on, config({ fine: on })),
  all: (on) => (config({ all: on }), dress(progress.outfit)),
  dress,
  tell: (e) => noise.tell(e),
}, progress, saved(), { definition, sound: noise.on, effects: view.effects, fine: view.fine });
view.shows = ({ grows }) => ui.grows(grows);
view.whole = { made: () => ui.made(), built: () => ui.built() };
view.raised = (seen) => {
  ui.arena?.seen(seen);
};
view.planted = (at) => ui.arena?.planted(at);
view.told = (fight) => ui.fight(fight);
view.spied = (watch, seen) => ui.spies(watch, view.fast, seen);
view.burnt = (blaze) => ui.burns(blaze);
view.hauled = (round, seen) => {
  for (const e of round.events.splice(0)) noise.tell(e);
  ui.hauls(round, seen);
};
view.marched = (parade, seen) => {
  for (const e of parade.events.splice(0)) if (e !== "feast") noise.tell(e);
  ui.marches(parade, seen);
};
view.fought = (c, seen) => ui.fought(c, seen);
view.prowled = (c, seen) => ui.prowled(c, seen);
view.found = () => ui.finds();
view.felt = (near, got) => ui.feels(near, got);
for (const e of ["pointerdown", "keydown"]) addEventListener(e, () => noise.wake(), { capture: true });
const controls = new Controls(view, canvas, ui.stick);
wheels(byId("ui"), (k) => view.zoomBy(k));
// the trial script (?trial only) reads the page from here
if (new URLSearchParams(location.search).has("trial")) (globalThis as unknown as Record<string, unknown>).trial = { view, ui, progress };
/** Put away, the page does nothing: no picture, no sound. */
const seen = (on: boolean) => (apart ? apart.seen(on) : view.runs(on), on || noise.rest());
document.addEventListener("visibilitychange", () => seen(!document.hidden));
addEventListener("pagehide", () => seen(false));
addEventListener("pageshow", () => seen(!document.hidden));
seen(!document.hidden);
