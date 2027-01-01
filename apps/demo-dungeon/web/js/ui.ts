/**
 * What lies over the picture: the menus (meta/app.ts) until a place is chosen, then the place while it is built, what
 * each of the five games shows while it is played, the pause and the end; or an arena being built (decks/build.ts).
 */
import { type Boost, BOOSTS } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import { BOOST_TIME } from "./beasts/hero.ts";
import type { OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { POSTS } from "./stealth/guards.ts";
import { BOOST_NAMES, boostName } from "./beasts/names.ts";
import type { DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import type { Packed } from "./pack.ts";
import type { Fight } from "./scene.ts";
import { third } from "./shared/third.ts";
import { Watchers } from "./stealth/watchers.ts";
import type { Watch } from "./stealth/watch.ts";
import { type Blaze, KEEP, ROW, timesOf } from "./fire/blaze.ts";
import { type GiftId, giftName, GIFTS } from "./fire/gifts.ts";
import { HaulPanel, type Seen } from "./haul/panel.ts";
import { type Round, timesOf as timesOfRow } from "./haul/round.ts";
import { FeastPanel } from "./feast/panel.ts";
import { GIFTS as GIFTS_OF_FEAST, type Parade } from "./feast/parade.ts";
import { h } from "../../../../libs/web/dom.ts";
import { endCard, glyph, points } from "./ending.ts";
import { howTo, howToCity, howToGrand } from "./howto.ts";
import type { Level } from "./beasts/hero.ts";
import { isThrown, ownOf } from "./decks/daily.ts";
import { winSite } from "./meta/won.ts";
import { lacksOf } from "./decks/rights.ts";
import { cityCard } from "./city/ending.ts";
import type { Heist, HeistEvent } from "./city/heist.ts";
import { CityPanel } from "./city/panel.ts";
import type { Contest } from "./grand/contest.ts";
import { nightCard, saysOfEnd } from "./grand/ending.ts";
import { GrandPanel } from "./grand/panel.ts";
import type { Event } from "./noise.ts";
import { worldOf } from "./meta/worlds.ts";
import { App, type AppActions, type Choice, type Settings } from "./meta/app.ts";
import type { Place, PlayedId } from "./meta/places.ts";
import { dayOf, type Progress, type Track, WORTH } from "./meta/progress.ts";
import { type Goal, Tally } from "./meta/tally.ts";
import { Arenas } from "./meta/arenas.ts";
import { type BuildActs, Building } from "./decks/build.ts";
import type { ArenaSave } from "./decks/types.ts";
import type { SideId } from "./others/types.ts";
import { type FindId, FINDS } from "./shared/finds.ts";
import { signEl } from "./shared/signs.ts";
import { announce, itemBadge, itemHeld, seenNamed } from "./items/view.ts";


export interface UiActions extends Omit<AppActions, "play" | "build">, Omit<BuildActs, "out" | "play" | "tell"> {
  /** The night that is played from now on. */
  night(c: Contest): void;
  /** The same of the town of « Les Mauvais Coups ». */
  heist(c: Heist): void;
  create(place: Place, pick: Choice): void;
  /** The player goes before the gate: the first time, or again. */
  start(): void;
  /** The rest of the appearing is not waited for. */
  skip(): void;
  home(): void;
  /** All stands still, or goes on. */
  pause(on: boolean): void;
  /** The dash of « Les Mauvais Coups ». */
  dash(): void;
  /** The button of the blow is held, or let go. */
  strike(on: boolean): void;
  dodge(): void;
  wave(): void;
  /** Seen from behind: strikes if somebody is near; whether it does. */
  hits(): boolean;
  /** The view behind the player turns: -1 (left) to 1; 0: no more. `nod`: it looks a little up (-1) or down. */
  spin(way: number, nod: number): void;
  /** An arena is opened: the thread that grows it starts. */
  arena(save: ArenaSave): void;
  /** A mission goes faster, or as usual again. */
  fast(): void;
}
/** The arena that is played; `make`: a night of it, once it is grown. */
interface Great { save: ArenaSave; level: Track; make: (() => Contest) | null; contest: Contest | null; fell: number }
/** The town of « Les Mauvais Coups » that is played. */
interface Slips { save: ArenaSave; level: Level; make: (() => Heist) | null; heist: Heist | null; fell: number }
const CITY_HEARD: Record<HeistEvent, Event> = { take: "take", store: "gift", lock: "seal", tap: "found", miss: "snap", knock: "hit", throw: "dodge", fire: "make", seen: "seen", wanted: "low", calm: "saved", arrest: "lost", robbed: "grump", smoke: "blast", dash: "dodge", hide: "back", step: "wish", power: "prize", dare: "star", open: "arrive", coup: "arrive", victory: "won", defeat: "lost", spot: "spot", shout: "grump", tense: "low", eased: "saved" };
/** What of a night is heard, in the sounds there are. */
const HEARD: Record<string, Event | null> = { thing: "done", fire: "seen", ruin: "blast", cleansed: "seal", taken: "loot", hide: "grump", lock: "seal", prize: "loot", arrive: "seen", open: "won", brought: "won", victory: "won", defeat: "lost", won: null, lost: null, feast: null, done: null };
/** Runs of a game for which it says how one walks. */
const TAUGHT = 2;
const touch = () => matchMedia("(hover: none)").matches;
const KEYS: Record<PlayedId, string> = { dungeon: "Espace : frapper · Maj : esquiver", mission: "Maj : s’accroupir · Espace : lancer l’outil · F : accélérer", fire: "Espace : arroser · E : grande vague", haul: "Espace : prendre et poser", feast: "tu n’as qu’à courir" };
/** Why a fire is lost. */
const LOSSES: Record<Exclude<Blaze["dead"], "">, [string, string]> = {
  fell: ["Trop de fumée", "Garde tes distances : le jet va loin."],
  burnt: ["Le quartier a brûlé", `Plus de ${Math.round((1 - KEEP) * 100)} % des bâtiments sont en cendres.`],
  people: ["Trop de disparus", "Réponds plus vite aux appels au secours."],
  rocket: ["La fusée a explosé", "Quand elle prend feu, elle passe avant tout le reste."],
};
/** What each seal is. */
const ASKS: Record<Fight["seals"][number]["kind"], string> = { camp: "camp", altar: "autel", elite: "élite", run: "lumière", torches: "braseros", load: "colis" };
const round = (look: string, sign: string, says: string) => h("button", { type: "button", class: `blow ${look}`, attrs: { "aria-label": says } }, glyph(sign));
/** A small fact at the top, the same in all the games: a sign and what is counted. */
const fact = (sign: string, ...says: HTMLElement[]) => h("span", { class: "fact" }, glyph(sign), ...says);
const meter = (look: string, says: string, bar: HTMLElement) => h("div", { class: `life ${look}`, attrs: { role: "meter", "aria-label": says } }, bar);

/** The thumb on the blow, seen from behind: px before the view turns, px more to the full speed, ms a blow lasts at most. */
const SLIDES = { from: 10, over: 50 };
/** Ms a press lasts before what is held starts (water): sooner it is a tap, or the start of a drag that only turns. */
const HOLDS = 160;
/** Ms in which a second touch of « Finir le terrain » is not one of « C’est parti ». */
const TWICE = 350;

export class Ui {
  private app: App;
  private world = h("div", { class: "world" });
  private name = h("b", {});
  private sub = h("small", {});
  private title = h("div", { class: "title" }, this.name, this.sub);
  private stop = h("button", { type: "button", class: "sq back", attrs: { "aria-label": "Pause" }, onclick: () => this.walks ? this.pause(true) : this.leave() });
  /** The three goals as they stand, and how near the relic is. */
  private stars = h("div", { class: "goals", attrs: { "aria-hidden": "true" } });
  private gem = h("div", { class: "scent", attrs: { role: "img", "aria-label": "Relique" } }, glyph("gem"), glyph("gem"));
  private points = h("b", {});
  private times = h("span", { class: "times" });
  private score = h("div", { class: "score", attrs: { "aria-label": "Points" } }, this.points, this.times);
  /** The points shown: they run after the true ones. */
  private counted = 0;
  private shout = h("div", { class: "shout" });
  /** Of a fight: the life of the player and its boosts, the bar of the boss, the blow. */
  private lifeBar = h("i", {});
  private boosts = (Object.keys(BOOST_NAMES) as Boost[]).filter((id) => id !== "life").map((id) => ({ id, el: h("span", { class: "boost" }, h("em", {}, BOOST_NAMES[id]), h("i", {})) }));
  private hero = h("div", { class: "hero" }, h("div", { class: "boosts" }, ...this.boosts.map((b) => b.el)), meter("", "Vie", this.lifeBar));
  private bossName = h("span", {});
  private bossBar = h("i", {});
  private boss = h("div", { class: "boss" }, this.bossName, h("div", { class: "life" }, this.bossBar));
  private count = h("div", { class: "count" });
  private blow = round("", "sword", "Frapper");
  private roll = round("roll", "roll", "Esquiver");
  /** The edges of the screen, red when the player is struck. */
  private hurt = h("div", { class: "hurt" });
  /** Of a mission: its lives, what is taken, whether one is in the light. */
  private lives = h("span", { class: "lives" });
  private taken = h("span", {});
  private shade = h("span", {});
  private spy = h("div", { class: "facts" }, fact("heart", this.lives), fact("box", this.taken), fact("eye", this.shade));
  private alert = h("div", { class: "alert" });
  private stone = round("", "stone", "Lancer");
  /** 3D: the guards one does not see, at the edge of the screen. */
  private watchers = new Watchers();
  private low = round("roll", "sneak", "S’accroupir");
  private quick = h("button", { type: "button", class: "sq quick", attrs: { "aria-label": "Accélérer" } }, glyph("fast"));
  /** Of a fire: its lives and what is saved, the wind, the water, what one holds for a while. */
  private hearts = h("span", { class: "lives" });
  private kept = h("span", {});
  private saved = h("span", {});
  private wind = h("i", { class: "wind", attrs: { role: "img", "aria-label": "Le vent" } });
  private fire = h("div", { class: "facts" }, fact("heart", this.hearts), fact("house", this.kept), fact("people", this.saved), h("span", { class: "fact" }, this.wind));
  private news = h("div", { class: "alert news" });
  private water = h("i", {});
  private held = h("div", { class: "boosts" });
  private power = h("i", {});
  private tank = h("div", { class: "hero tank" }, this.held, meter("", "Eau", this.water), meter("power", "Grande vague", this.power));
  private jet = round("jet", "drop", "Arroser");
  private wave = round("wave", "wave", "Grande vague");
  private haul: HaulPanel;
  private feast = new FeastPanel();
  private hud: GrandPanel;
  private great: Great | null = null;
  private slips: Slips | null = null;
  private cityHud: CityPanel;
  private nights = 0;
  /** Of a feast: what was said last. */
  private heard = { news: -9, prize: -9, found: -9, got: -9 };
  /** The arena being built, while one is. */
  private building: Building;
  private arenas = new Arenas(localStorage);
  /** Of a fight: the seals and the time. */
  private broken = h("span", {});
  private spent = h("span", {});
  private bout = h("div", { class: "facts" }, fact("seal", this.broken), fact("timer", this.spent));
  /** What each game shows while it is played; and what all do. */
  private shown: Record<PlayedId, HTMLElement[]>;
  private common = [this.stars, this.gem, this.shout];

  private busy = h("p", { class: "busy", attrs: { role: "status" } }, h("span", { class: "spin" }), h("span", {}));
  private hint = h("p", { class: "busy hint" });
  private brief = h("div", { class: "brief" });
  private go = h("button", { type: "button", class: "main go", onclick: () => this.rising ? this.finishes() : performance.now() - this.finished > TWICE && this.start() });
  private ask = h("button", { type: "button", class: "sq", attrs: { "aria-label": "Comment jouer" }, onclick: () => (this.brief.hidden = !this.brief.hidden, this.fill(true)) }, glyph("help"));
  /** The place is all made and still appears: the button shows all of it at once, then it is the one to go in. */
  private rising = false;
  private finished = 0;
  private ready = h("div", { class: "ready" }, this.brief, h("div", { class: "row" }, this.ask, this.go));
  private rest = h("div", { class: "veil", hidden: true });
  private end = h("div", { class: "veil end", hidden: true });
  /** Where the finger was put down, and where it is. */
  readonly stick = h("div", { class: "stick" }, h("i", {}));

  private place!: Place;
  private pick!: Choice;
  private tally = new Tally();
  private relic = false;
  private walks = false;
  /** The game apart that is played (others/): it has its own keys. */
  private apart: SideId | null = null;
  /** Seen from behind: the action button is read again every 150 ms, to look off when nothing can be done. */
  private idle: ReturnType<typeof setInterval> | undefined;
  private seen: string | null = null;
  private told = { record: false, stars: "", got: 0, found: 0 };
  private wait: ReturnType<typeof setTimeout> | undefined;

  constructor(host: HTMLElement, private act: UiActions, private progress: Progress, pick: Choice, settings: Settings) {
    this.app = new App(progress, this.arenas, pick, settings, { ...act, playArena: (save, level) => this.enters(save, level), city: (save, level) => this.slipsIn(save, level), side: (id, track, arena, third) => (arena && isThrown(arena) && this.arenas.played(arena), this.apart = id, this.app.hide(), act.side(id, track, arena, third)), play: (place, pick) => this.create(place, pick), build: (save) => this.builds(save) });
    this.building = new Building(this.arenas, progress, {
      ask: act.ask, flag: act.flag, photo: act.photo, feast: act.feast, tell: act.tell,
      out: (says) => (this.act.home(), this.building.panel.el.hidden = true, this.world.hidden = true, this.app.show("mine"), says ? this.app.toast(says) : undefined),
      play: (save) => (this.act.home(), this.building.panel.el.hidden = true, this.world.hidden = true, this.app.show("mine"), this.app.night(save)),
    });
    this.haul = new HaulPanel(act.strike);
    this.hud = new GrandPanel(act.strike, act.dodge, (e, el) => this.leads(e, el));
    this.cityHud = new CityPanel({ press: act.strike, leads: (e, el) => this.leads(e, el), rest: () => act.pause(false), done: () => this.drains(), dash: () => act.dash() });
    this.shown = { dungeon: [this.bout, this.hero, this.boss, this.count, this.blow, this.roll, this.score], mission: [this.watchers.el, this.spy, this.alert, this.stone, this.low, this.quick, this.score], fire: [this.fire, this.news, this.tank, this.jet, this.wave, this.score], haul: [this.haul.el, this.haul.facts, this.haul.task, this.blow, this.score], feast: [this.feast.el, this.feast.facts, this.feast.task, this.blow, this.score] };
    // one line at the top: the pause, the points, how it stands; and one at the bottom: what to do now
    const top = h("div", { class: "top-line" }, this.stop, this.score, this.bout, this.spy, this.fire, this.haul.facts, this.feast.facts, ...this.hud.top, ...this.cityHud.top, this.gem, this.stars);
    const now = h("div", { class: "now-line" }, this.count, this.alert, this.news, this.haul.task, this.feast.task), placed = [...top.children, ...now.children];
    this.world.append(this.hurt, this.hud.el, this.cityHud.el, top, now, this.title, ...[...new Set(Object.values(this.shown).flat()), ...this.common].filter((el) => !placed.includes(el)), this.busy, this.hint, this.ready, this.rest, this.end, this.building.panel.el);
    this.building.panel.el.hidden = true;
    for (const el of [this.blow, this.jet]) {
      el.addEventListener("pointerdown", (e) => this.pick.third && !this.great && !this.slips ? this.leads(e, el) : act.strike(true));
      for (const off of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(off, () => act.strike(false));
    }
    // (a phone makes no click of a second finger: while one thumb leads the player, the other one still holds the game)
    document.addEventListener("pointerup", (e) => {
      if (e.pointerType !== "touch" || e.isPrimary) return;
      const b = (e.target as Element).closest?.("button");
      if (b?.contains(document.elementFromPoint(e.clientX, e.clientY))) b.click();
    });
    for (const el of [this.roll, this.low]) el.addEventListener("pointerdown", () => act.dodge());
    this.wave.addEventListener("pointerdown", () => act.wave());
    this.quick.addEventListener("pointerdown", () => act.fast());
    this.stone.addEventListener("pointerdown", (e) => this.pick.third && !this.great && !this.slips ? this.leads(e, this.stone) : (act.strike(true), act.strike(false)));
    document.addEventListener("keydown", (e) => this.press(e));
    // the phone is put away, another page is looked at: the game waits
    document.addEventListener("visibilitychange", () => document.hidden && this.walks && this.pause(true));
    this.stick.hidden = this.world.hidden = true;
    host.append(this.stick, this.world, this.app.el);
    this.app.show();
  }

  /** Seen from behind, the thumb on the blow leads the view: drawn aside it turns, the faster the farther, as long as it is held; up or down it looks a little higher or lower, until it is let go. A tap (no drag) does the action, if it can be done now. */
  private leads(down: PointerEvent, el: HTMLElement): void {
    const off = new AbortController(), { signal } = off, of = (e: PointerEvent) => e.pointerId === down.pointerId;
    let turned = false, held = false;
    const holds = setTimeout(() => {
      const a = third.action;
      if (!turned && a?.hold && a.can()) held = true, a.hold(true);
    }, HOLDS);
    const turns = (x: number, y: number) => (this.act.spin(x && Math.sign(x) * (0.2 + 0.8 * Math.abs(x)), y), el.style.setProperty("--x", `${x * 16}px`), el.style.setProperty("--y", `${y * 16}px`));
    // -1 to 1, nothing for a thumb that trembles
    const share = (d: number) => Math.sign(d) * Math.max(0, Math.min(1, (Math.abs(d) - SLIDES.from) / SLIDES.over));
    el.setPointerCapture(down.pointerId);
    el.addEventListener("pointermove", (e) => {
      if (!of(e)) return;
      const x = share(e.clientX - down.clientX), y = share(e.clientY - down.clientY);
      turned ||= !!(x || y);
      if (turned) turns(x, y);
    }, { signal });
    el.addEventListener("pointerup", (e) => {
      if (of(e) && !turned && !held) this.act.hits();
    }, { signal });
    el.addEventListener("lostpointercapture", (e) => {
      if (!of(e)) return;
      clearTimeout(holds), off.abort(), turns(0, 0);
      if (held) third.action?.hold?.(false);
    }, { signal });
  }

  /** The place chosen is made, in another way each time. */
  private create(place: Place, pick: Choice): void {
    this.great = this.slips = null, this.hud.hidden = this.cityHud.hidden = true;
    this.place = place, this.pick = pick, this.haul.third = !!pick.third;
    this.app.hide(), this.world.hidden = false, this.world.dataset.kind = place.game, this.world.toggleAttribute("data-behind", !!pick.third);
    if (place.game === "dungeon") for (const { id, el } of this.boosts) {
      const seen = this.armed(id, place.id as DungeonId);
      el.replaceChildren(itemBadge(seen), h("em", {}, seen.name), el.lastElementChild!);
    }
    if (place.game === "mission") {
      const { sign, name } = POSTS[place.id as OutpostPeople].tool;
      this.stone.replaceChildren(h("span", { class: "tool" }, signEl(name) ?? sign), h("small", {}, name)), this.stone.setAttribute("aria-label", `Lancer : ${name}`);
    }
    this.name.textContent = place.name, this.sub.textContent = `Âge ${place.age}${pick.third ? " · 3D" : pick.world ? ` · Monde ${pick.world}` : ""}`;
    this.stop.hidden = this.title.hidden = false;
    this.state("busy", "Construction…");
    for (const el of [this.blow, this.jet, this.stone]) el.classList.remove("idle");
    this.watchers.clear();
    // (the feast puts its own sign on the button of the blow)
    this.seen = null, this.blow.replaceChildren(glyph("sword")), this.blow.setAttribute("aria-label", "Frapper");
    clearInterval(this.idle), this.idle = pick.third ? setInterval(() => this.tick(), 150) : undefined;
    this.act.create(place, pick);
  }
  /** The action button of a 3D game: its glyph and label, and off-looking while nothing can be done. */
  private tick(): void {
    const a = third.action, el = this.place.game === "fire" ? this.jet : this.place.game === "mission" ? this.stone : this.blow;
    // (no glyph: the button keeps its own sign, the tool of a mission)
    if (a && !a.icon) el.setAttribute("aria-label", a.label);
    else if (a && `${a.icon} ${a.label}` !== this.seen) this.seen = `${a.icon} ${a.label}`, el.replaceChildren(glyph(a.icon)), el.setAttribute("aria-label", a.label);
    el.classList.toggle("idle", !a?.can());
  }
  /** Out of the place, back on the path it is on. */
  private leave(): void {
    this.act.home(), this.walks = false, this.world.hidden = true;
    clearInterval(this.idle), this.idle = undefined;
    this.hud.close(), this.hud.hidden = true;
    const from = this.slips ? "city" : this.great ? "arena" : null;
    this.cityHud.hidden = true;
    this.great = this.slips = null;
    this.app.show(from ?? this.place.game);
  }

  /** A game apart is over: its card again. */
  together(): void {
    this.apart = null, this.app.show();
  }

  // ---- « Les Mauvais Coups » (city/), always in 3D
  private slipsIn(save: ArenaSave, level: Level): void {
    if (isThrown(save)) this.arenas.played(save);
    this.great = null, this.slips = { save, level, make: null, heist: null, fell: 0 };
    this.app.hide(), this.world.hidden = false, this.world.dataset.kind = "city", this.world.toggleAttribute("data-behind", true), this.cityHud.third = true;
    this.name.textContent = save.name, this.sub.textContent = "Les Mauvais Coups · 3D";
    this.stop.hidden = this.title.hidden = false;
    this.state("busy", "Construction…");
    this.act.city(save, level);
  }
  /** The town is grown: `first` is the one that is shown. */
  grownCity(make: () => Heist, first: Heist): void {
    if (this.slips) this.slips.make = make, this.slips.heist = first, this.arenas.built(this.slips.save);
  }
  private slinks(slips: Slips): void {
    if (!slips.make) return;
    this.act.tell("start"), this.act.skip();
    const c = slips.heist && !slips.heist.time ? slips.heist : slips.make();
    slips.heist = c, slips.fell = 0;
    this.act.heist(c);
    this.state("walk");
    this.cityHud.open(c);
    this.act.start();
    clearTimeout(this.wait);
    if (this.nights > 0) return;
    this.hint.textContent = touch() ? "À gauche : marcher · à droite : agir, tourner" : "Flèches ou ZQSD : marcher · Espace : agir · Maj : courir · K : bondir", this.hint.hidden = false;
    this.wait = setTimeout(() => (this.hint.hidden = true), 6000);
  }
  /** What the town just did: its sounds. */
  private hears(c: Heist): void {
    for (const e of new Set(c.events)) this.act.tell(CITY_HEARD[e]);
    // (a take of a long combo sounds higher)
    if (c.events.includes("take") && c.combo >= 2) this.act.tell("done");
    this.beats(c);
  }
  /** The heart: quicker with the tension and as a gauge fills over whoever looks. */
  private heart = 0;
  private beats(c: Heist): void {
    const hot = c.over || c.choice || c.reading ? 0 : Math.max(c.hero.held, ...c.actors.map((a) => a.gauge));
    if (c.over || !c.mood && hot < 0.05) return;
    if (c.time < this.heart && this.heart - c.time < 2) return;
    this.heart = c.time + Math.max(0.4, 1.35 - 0.22 * c.mood - 0.45 * hot), this.act.tell("beat");
  }
  /** After the pick of a power, between two steps: what it did is heard and shown, and no finger is held any more. */
  private drains(): void {
    const c = this.slips?.heist;
    if (!c) return;
    this.act.pause(false);
    this.hears(c), this.cityHud.show(c);
    c.events.length = c.messages.length = 0;
  }
  /** One picture of the town. */
  prowled(c: Heist, seen: (x: number, y: number, z: number) => [number, number]): void {
    const { slips } = this;
    if (!slips || !this.end.hidden) return;
    this.hears(c);
    this.cityHud.show(c, seen);
    this.hurt.style.opacity = String(c.over ? 0 : c.events.includes("arrest") || c.events.includes("robbed") ? 1 : c.hero.held * 0.7);
    if (!c.over) return;
    slips.fell ||= performance.now();
    if (performance.now() - slips.fell > 1500) this.counts(slips, c);
  }
  private counts({ save, level }: Slips, c: Heist): void {
    const sum = c.sum(), was = this.progress.cityRuns(save.id)[level]?.score ?? 0, from = this.progress.kept.xp;
    const { best } = this.progress.cityNight(save.id, level, { score: sum.score, stars: sum.stars, won: sum.won });
    if (sum.won) winSite("city", save);
    this.nights++;
    this.end.dataset.game = "arena";
    this.end.replaceChildren(cityCard({ sum, dares: c.dares, was, record: best, xp: { from, to: this.progress.kept.xp } }, { tell: this.act.tell, again: () => this.start(), menu: () => this.leave() }));
    this.over();
  }

  // ---- « La Grande Arène » (grand/)
  private enters(save: ArenaSave, level: Track): void {
    if (isThrown(save)) this.arenas.played(save);
    this.slips = null, this.cityHud.hidden = true;
    this.great = { save, level, make: null, contest: null, fell: 0 };
    this.app.hide(), this.world.hidden = false, this.world.dataset.kind = "grand", this.world.toggleAttribute("data-behind", level === "3d"), this.hud.third = level === "3d";
    this.name.textContent = save.name, this.sub.textContent = level === "3d" ? "La Grande Arène · 3D" : "La Grande Arène";
    this.stop.hidden = this.title.hidden = false;
    this.state("busy", "Construction…");
    this.act.playArena(save, level);
  }
  /** It is grown: `first` is the night that is shown. */
  grown(make: () => Contest, first: Contest): void {
    if (this.great) this.great.make = make, this.great.contest = first, this.arenas.built(this.great.save);
  }
  private begins(great: Great): void {
    if (!great.make) return;
    this.act.tell("start"), this.act.skip();
    const c = great.contest && !great.contest.time ? great.contest : great.make();
    great.contest = c, great.fell = 0;
    this.act.night(c);
    this.state("walk");
    this.act.start();
    // (all stands still while the goals are read)
    this.act.pause(true);
    this.hud.open(c, () => {
      this.act.pause(!this.rest.hidden);
      if (great.level !== "3d" || this.nights > 0) return;
      this.hint.textContent = touch() ? "À gauche : courir · bouton : touche pour agir, glisse pour tourner" : "Flèches ou ZQSD : courir · souris tirée : tourner · Espace : agir", this.hint.hidden = false;
      clearTimeout(this.wait), this.wait = setTimeout(() => (this.hint.hidden = true), 5000);
    });
  }
  /** One picture of a night. */
  fought(c: Contest, seen: (x: number, y: number, z: number) => [number, number]): void {
    const { great } = this;
    if (!great || !this.end.hidden) return;
    for (const e of c.events) {
      const sound = e in HEARD ? HEARD[e] : e as Event;
      if (sound) this.act.tell(sound);
    }
    this.hud.show(c, seen);
    this.hurt.style.opacity = String(c.over ? 0 : Math.max(0, 1 - c.arena.hero.struck / 0.6, c.hero.life < 0.3 ? 0.3 : 0));
    // (the end is seen before the card comes)
    if (!c.over) return;
    great.fell ||= performance.now();
    if (performance.now() - great.fell > 1500) this.dawns(great, c);
  }
  private dawns({ save, level }: Great, c: Contest): void {
    const sum = c.sum(), was = save.best[level] ?? 0, record = this.arenas.best(save.id, level, sum.score, sum.won);
    if (sum.won) winSite("arena", save);
    const gains = this.progress.night(sum.won, level === "3d" ? "normal" : level, dayOf(new Date()), isThrown(save));
    // (the arena that is kept has the record; the one at hand too)
    if (record) save.best = { ...save.best, [level]: sum.score };
    this.nights++;
    this.end.dataset.game = "arena";
    this.end.replaceChildren(nightCard({ sum, says: saysOfEnd(sum, c.hero.life, c.clock), was, record, xp: gains, trophies: gains.trophies }, {
      tell: this.act.tell, again: () => this.start(), mine: () => this.leave(),
      // (a thrown arena is one's own to change if its decks were won on its ground too)
      ...(isThrown(save) && lacksOf(ownOf(save, [], 0), this.progress).length ? {} : { change: () => (this.leave(), this.builds(isThrown(save) ? ownOf(save, this.arenas.list(), Date.now()) : save)) }), changes: isThrown(save) ? "La garder et la changer" : "Changer l’arène",
    }));
    this.over();
  }
  /** The card is there: nothing else is pressed. */
  private over(): void {
    for (const el of [...Object.values(this.shown).flat(), ...this.common, this.stop, this.hint]) el.hidden = true;
    this.hud.hidden = this.cityHud.hidden = true;
    this.walks = false, this.hurt.style.opacity = "0", this.end.hidden = false;
    // (a finger that still strikes presses no button of the card)
    this.end.classList.add("fresh"), setTimeout(() => this.end.classList.remove("fresh"), 500);
  }
  private start(): void {
    if (this.great) return this.begins(this.great);
    if (this.slips) return this.slinks(this.slips);
    this.act.tell("start"), this.act.skip();
    this.tally = new Tally(this.place.rank), this.relic = false, this.counted = 0, this.told = { record: false, stars: "", got: 0, found: 0 }, this.heard = { news: -9, prize: -9, found: -9, got: -9 };
    this.shout.replaceChildren();
    this.state("walk");
    clearTimeout(this.wait);
    if (this.progress.of(this.place.id).plays < TAUGHT) {
      this.hint.textContent = touch() ? this.pick.third ? this.place.game === "fire" ? "À gauche : courir · goutte : tiens pour arroser, glisse pour tourner" : this.place.game === "feast" ? "À gauche : courir · tambour : glisse pour tourner" : this.place.game === "mission" ? "À gauche : courir · outil : touche pour lancer, glisse pour tourner" : this.place.game === "haul" ? "À gauche : courir · bouton : touche pour prendre ou poser, glisse pour tourner" : "À gauche : courir · épée : touche près d’un ennemi pour frapper, glisse pour tourner" : "Glisse ton doigt pour courir" : `Flèches ou ZQSD : courir · ${this.pick.third ? "souris tirée : tourner · molette : zoom · " : ""}${KEYS[this.place.game]}`;
      this.hint.hidden = false, this.wait = setTimeout(() => (this.hint.hidden = true), 5000);
    }
    this.act.start();
  }
  /** All the place is made: one may go in. */
  made(): void {
    // (an arena being built is played from nowhere)
    if (this.arena || this.walks || !this.end.hidden) return;
    this.state("ready");
  }

  // ---- an arena being built (decks/build.ts)
  private builds(save: ArenaSave): void {
    this.great = this.slips = null, this.hud.hidden = this.cityHud.hidden = true;
    this.app.hide(), this.world.hidden = false, this.world.dataset.kind = "arena";
    for (const el of [...Object.values(this.shown).flat(), ...this.common, this.busy, this.hint, this.ready, this.rest, this.end, this.stop, this.title]) el.hidden = true;
    this.walks = false, this.building.panel.el.hidden = false;
    this.building.open(save), this.act.arena(save);
  }
  /** The arena, if one is being built. */
  get arena(): Building | null {
    return this.building.panel.el.hidden ? null : this.building;
  }

  /** The step that begins to appear. */
  grows(at?: Packed["grows"]): void {
    this.busy.hidden = true;
    if (at?.wanted) this.sub.textContent = `${"●".repeat(at.step + 1)}${"○".repeat(at.wanted - at.step)}`;
  }
  private finishes(): void {
    this.finished = performance.now(), this.act.tell("tap"), this.act.skip();
  }
  /** All of it stands: one may go in. */
  built(): void {
    this.rises(false);
  }
  private rises(on: boolean): void {
    this.rising = on, this.go.classList.toggle("whole", on);
    this.go.replaceChildren(glyph(on ? "fast" : "play"), h("span", {}, on ? "Finir le terrain" : "C’est parti"));
  }
  /** How far what is being made stands, 0 to 1. */
  growth(share: number): void {
    this.busy.lastElementChild!.textContent = `Construction… ${Math.round(share * 100)} %`;
  }
  /** `busy`: it is being made; `ready`: one may go in, though it still appears; `walk`: somebody is in it. */
  state(s: "busy" | "ready" | "walk", says = ""): void {
    this.walks = s === "walk";
    this.busy.hidden = s !== "busy", this.busy.lastElementChild!.textContent = says;
    this.hint.hidden = this.rest.hidden = this.end.hidden = true;
    this.title.hidden = this.walks, this.ready.hidden = s !== "ready";
    this.stop.replaceChildren(glyph(this.walks ? "pause" : "close")), this.stop.hidden = false, this.stop.setAttribute("aria-label", this.walks ? "Pause" : "Quitter");
    for (const el of [...Object.values(this.shown).flat(), ...this.common]) el.hidden = true;
    this.hud.hidden = !(this.walks && this.great), this.cityHud.hidden = !(this.walks && this.slips);
    if (this.walks && !this.great && !this.slips) for (const el of [...this.shown[this.place.game], ...this.common]) el.hidden = el === this.blow && (this.place.game === "feast" || this.place.game === "haul") && !this.pick.third;
    this.boss.hidden = true, this.hurt.style.opacity = "0";
    if (s !== "walk") this.world.querySelector(":scope > .item-spot")?.remove(), this.holds([]), this.bore = { life: 1, boosts: {} }, this.said = "";
    if (s === "ready") {
      this.rises(true);
      this.brief.hidden = this.great || this.slips ? this.nights > 0 : this.progress.plays(this.place.game) > 0, this.fill(false);
    }
    // the keys are for the player: none of them presses the button again
    this.go.blur();
  }
  private fill(all: boolean): void {
    this.brief.replaceChildren(this.slips ? howToCity() : this.great ? howToGrand() : howTo(this.place, this.pick, all));
  }

  /** The pause: what is still to be done, and the ways out. */
  private pause(on: boolean): void {
    if (!this.walks || !this.end.hidden || on === !this.rest.hidden) return;
    this.act.pause(on), this.act.tell("tap");
    this.rest.hidden = !on;
    if (!on) return;
    const button = (look: string, sign: string, says: string, press: () => void) => h("button", { type: "button", class: look, onclick: press }, glyph(sign), h("span", {}, says));
    const town = this.slips?.heist;
    const goals = town
      ? [{ state: "", says: "À l’abri", now: `${points(town.banked)} / ${points(town.goalMoney)}` }, ...town.dares.map((d) => ({ state: d.done ? "sure" : "", says: d.says, now: d.done || d.need === 1 ? "" : `${Math.floor(d.have)}/${d.need}` }))]
      : this.great?.contest
      ? this.great.contest.goals.map((g) => ({ state: g.done ? "sure" : "", says: g.says, now: `${g.got}/${g.need}` }))
      : this.tally.goals;
    this.rest.replaceChildren(h("section", { class: "sheet rises", attrs: { role: "dialog", "aria-label": "Pause" } },
      h("div", { class: "head" }, h("h1", {}, "Pause")),
      h("ul", { class: "asks" }, ...goals.map((g) => h("li", { class: g.state }, glyph(g.state === "lost" ? "close" : "star"), h("span", {}, g.says), h("small", {}, g.now)))),
      button("main go", "play", "Reprendre", () => this.pause(false)),
      h("div", { class: "row" }, button("", "redo", "Recommencer", () => this.start()), button("", "house", "Quitter", () => this.leave())),
      h("details", {}, h("summary", {}, "Comment jouer"), this.slips ? howToCity() : this.great ? howToGrand() : howTo(this.place, this.pick, true))));
  }

  /** Large words in the middle, for a moment. */
  private shouts(look: string, big: string | Node[], small = ""): void {
    const el = h("div", { class: look }, h("b", {}, ...(Array.isArray(big) ? big : [big])), ...(small ? [h("span", {}, small)] : []));
    this.shout.replaceChildren(el), el.addEventListener("animationend", () => el.remove());
  }
  /** The relic of the place is taken. */
  finds(): void {
    this.relic = true, this.act.tell("relic");
    this.shouts("great", "Relique trouvée !", this.progress.kept.relics.includes(this.place.id) ? "Tu l’avais déjà" : "Elle est à toi");
  }
  /** How near it is, 0 to 1. */
  feels(near: number, got: boolean): void {
    this.gem.classList.toggle("got", got), this.gem.classList.toggle("hot", !got && near > 0.6);
    this.gem.style.setProperty("--near", `${Math.round((1 - near) * 100)}%`);
  }

  /** What all the games show: the points, the stars as they stand, the record that falls. */
  private keeps(times = 0, fades = 0): void {
    const { tally } = this, now = Math.round(tally.score * WORTH[this.pick.level]), best = this.progress.of(this.place.id).best[0]?.score ?? 0;
    for (const s of tally.sounds.splice(0)) this.act.tell(s);
    this.counted = now < this.counted ? now : Math.min(now, this.counted + Math.max(1, Math.ceil((now - this.counted) * 0.14)));
    this.points.textContent = points(this.counted), this.score.classList.toggle("up", this.counted < now);
    this.times.hidden = times < 2, this.times.textContent = `×${times}`, this.times.style.opacity = String(1 - 0.65 * fades), this.times.classList.toggle("top", times > 2);
    const stand = tally.goals.map((g) => g.state).join();
    if (stand !== this.told.stars) this.told.stars = stand, this.stars.replaceChildren(...tally.goals.map((g) => h("i", { class: `glyph star ${g.state}` })));
    if (best && now > best && !this.told.record && this.end.hidden) this.told.record = true, this.shouts("great", "Nouveau record !"), this.act.tell("prize");
  }

  /** A boost of the dungeon, as a thing of the games. */
  private armed(id: Boost, dungeon: DungeonId) {
    const name = boostName(id, dungeon);
    return seenNamed(name, id === "armor" ? "ward" : id === "life" || id === "speed" || id === "damage" ? "bonus" : "weapon");
  }
  /** What the fight had in hand at the last picture. */
  private bore = { life: 1, boosts: {} as Partial<Record<Boost, number>> };
  /** What one just took is told: a boost that begins, or life that comes back at once. */
  private took(life: number, boosts: Record<Boost, number>): void {
    if (this.great || this.slips) return;
    const id = (Object.keys(boosts) as Boost[]).find((b) => boosts[b] > (this.bore.boosts[b] ?? 0) + 0.5) ?? (life > this.bore.life + 0.12 ? "life" : undefined);
    if (id && this.tally.time > 0.5) announce(this.world, this.armed(id, this.place.id as DungeonId));
    this.bore = { life, boosts: { ...boosts } };
  }

  /** The bars, the boosts and the end, as the fight is now. */
  fight({ life, boosts, boss, over, struck, weapon, dodge, charge, seals, arena }: Fight): void {
    if (!this.end.hidden) return;
    this.tally.dungeon(arena, this.pick.size), this.keeps(), this.took(life, boosts);
    this.lifeBar.style.width = `${life * 100}%`;
    this.hero.classList.toggle("hit", struck < 0.15), this.hero.classList.toggle("low", life < 0.3);
    this.hurt.style.opacity = String(Math.max(0, 1 - struck / 0.6, life < 0.3 && !over ? 0.35 : 0));
    this.blow.style.boxShadow = weapon === "sword" ? "" : `0 0 0 4px ${BOOSTS[weapon]}`;
    this.blow.style.background = charge > 0.2 ? `conic-gradient(#ffe14d ${charge * 360}deg, var(--panel) 0)` : "";
    this.roll.style.opacity = dodge < 1 ? "0.45" : "";
    const shut = seals.filter((s) => !s.done), altar = shut.find((s) => s.kind === "altar" && s.share > 0), run = shut.find((s) => s.kind === "run" && s.waves > 0), load = shut.find((s) => s.kind === "load" && s.waves > 0), lit = shut.find((s) => s.kind === "torches" && s.share > 0);
    this.broken.textContent = `${seals.length - shut.length}/${seals.length}`, this.spent.textContent = `${Math.floor(this.tally.time / 60)}:${String(Math.floor(this.tally.time % 60)).padStart(2, "0")}`;
    this.count.textContent = over || boss ? "" : run ? `Cours vers la lumière ! ${run.waves}/${run.spots.length} · ${Math.ceil(run.left)} s` : altar ? `Tiens l’autel : ${Math.floor(altar.share * 100)} %` : load ? "Porte le colis au cercle : pas d’esquive" : lit ? `Braseros : ${Math.round(lit.share * lit.spots.length)}/${lit.spots.length}` : shut.length ? `Sceaux à briser : ${shut.map((s) => ASKS[s.kind]).join(", ")}` : "Va battre le boss !";
    for (const { id, el } of this.boosts) {
      el.hidden = boosts[id] <= 0;
      (el.lastElementChild as HTMLElement).style.cssText = `width: ${boosts[id] / BOOST_TIME[id] * 100}%; background: ${BOOSTS[id]}`;
    }
    this.boss.hidden = !boss;
    if (boss) this.bossName.textContent = boss.name, this.bossBar.style.width = `${boss.life * 100}%`, this.boss.classList.toggle("wild", boss.wild), this.boss.classList.toggle("hit", boss.struck < 0.12);
    // (the fall is seen before the card comes)
    if (!over) this.fell = performance.now();
    else if (performance.now() - this.fell > 1200) this.ends(over === "won", over === "won" ? "Boss vaincu !" : "Tu es tombé", over === "won" ? "Le donjon est à toi." : "Esquive quand le sol s’allume.");
  }
  /** When the fight was last open. */
  private fell = 0;

  /** What was picked up in the mission, already told. */
  private had = new Set<object>();

  /** What holds for a while in a mission, a delivery, a feast: badges in the line at the top. */
  private helds = h("span", { class: "item-helds" });
  private holding = "";
  private holds(list: { name: string; left?: number }[]): void {
    const key = list.map((o) => `${o.name} ${o.left ?? ""}`).join();
    if (key === this.holding) return;
    this.holding = key;
    this.helds.replaceChildren(...list.map((o) => itemHeld(seenNamed(o.name), o.left ? `${o.left} s` : undefined)));
  }
  /** Of what is found on the ground: those held, with their seconds. */
  private keptFinds(held: Record<FindId, number>): { name: string; left?: number }[] {
    return (Object.keys(FINDS) as FindId[]).filter((id) => held[id] > 0 && id !== "hourglass").map((id) => ({ name: FINDS[id].name, ...(FINDS[id].lasts && { left: Math.ceil(held[id]) }) }));
  }

  /** The same of a mission. */
  spies(w: Watch, fast: boolean, seen: Seen): void {
    if (!this.end.hidden) return;
    if (this.pick.third) this.watchers.show(w, seen);
    this.tally.mission(w), this.keeps();
    const hero = w.hero!, got = w.loot.filter((l) => l.got >= 1).length, all = got === w.loot.length, { mood } = w;
    this.lives.textContent = String(Math.max(0, hero.lives));
    this.taken.textContent = `${got}/${w.loot.length}`;
    this.shade.textContent = !w.night ? "Plein jour" : hero.lit ? "En lumière" : "Dans l’ombre";
    this.shade.classList.toggle("lit", hero.lit);
    this.low.classList.toggle("on", hero.sneaks);
    this.quick.classList.toggle("on", fast), this.quick.setAttribute("aria-pressed", String(fast));
    this.stone.style.opacity = hero.cool > 0 ? "0.45" : "";
    if (got > this.told.got && !w.won) this.shouts(all ? "great" : "next", all ? "Tout est pris !" : `${got} / ${w.loot.length}`, all ? "File à la porte" : "Ils se méfient, ils accélèrent");
    this.told.got = got;
    const found = w.finds.filter((f) => f.got), last = found.find((f) => !this.had.has(f));
    if (last && found.length > this.told.found) announce(this.world, seenNamed(FINDS[last.id].name, "bonus", FINDS[last.id].says));
    this.spy.append(this.helds), this.holds(this.keptFinds(w.held));
    this.told.found = found.length, this.had = new Set(found);
    this.alert.className = `alert ${mood}`;
    this.alert.textContent = mood === "alarm" ? "Repéré ! Cache-toi" : mood === "curious" ? "On te cherche…" : all ? "Tout est pris : ressors par la porte" : "";
    this.hurt.style.opacity = String(Math.max(0, 1 - hero.struck / 0.6, mood === "alarm" ? 0.25 : 0));
    if (w.won || w.dead) this.ends(w.won, w.dead ? "Capturé" : w.alarms ? "Mission réussie !" : "Fantôme !", w.dead ? "Observe les rondes : elles sont toujours les mêmes." : w.alarms ? "Tu ressors avec tout." : "Personne ne t’a vu.");
  }

  /** The same of a fire. */
  burns(b: Blaze): void {
    if (!this.end.hidden) return;
    const hero = b.hero!, { news, folk } = b, safe = folk.filter((f) => f.state === "safe").length, lost = folk.filter((f) => f.state === "lost").length, calls = folk.filter((f) => f.state === "calls").length;
    this.tally.fire(b), this.keeps(hero.row < ROW && hero.combo > 1 ? timesOf(hero.combo) : 0, hero.row / ROW);
    this.hearts.textContent = String(Math.max(0, hero.lives));
    this.kept.textContent = `${Math.round(b.kept * 100)} %`, this.kept.classList.toggle("bad", b.kept < KEEP + 0.15);
    this.saved.textContent = calls ? `${calls} à sauver` : String(safe), this.saved.classList.toggle("lit", calls > 0);
    // (the way it blows, turned as the ground is on the screen)
    const wx = Math.cos(b.wind.angle), wy = Math.sin(b.wind.angle);
    this.wind.style.transform = `rotate(${Math.atan2(-(wx + wy) * 0.5, wx - wy)}rad) scale(${0.55 + 0.45 * b.wind.force})`;
    this.water.style.width = `${hero.water / hero.holds * 100}%`;
    this.tank.classList.toggle("low", hero.water / hero.holds < 0.25), this.tank.classList.toggle("wide", hero.holds > 1);
    this.power.style.width = `${hero.power * 100}%`, this.wave.hidden = hero.power < 1;
    this.jet.style.opacity = hero.water <= 0 ? "0.45" : "";
    const on = (Object.keys(hero.held) as GiftId[]).filter((id) => hero.held[id]! > 0), list = on.map((id) => `${GIFTS[id].name} ${Math.ceil(hero.held[id]!)} s`);
    if (b.got && b.got.at > this.heard.got) this.heard.got = b.got.at, announce(this.world, seenNamed(GIFTS[b.got.id].name, "bonus", `${giftName(b.got.id, b.conf.age)} : ${GIFTS[b.got.id].says}`));
    else if (b.time < 0.1) this.heard.got = -9;
    if (list.join() !== this.said) {
      this.said = list.join();
      this.held.replaceChildren(...on.map((id) => itemHeld(seenNamed(GIFTS[id].name), `${Math.ceil(hero.held[id]!)} s`)));
    }
    this.news.className = `alert news ${news.left > 0 ? news.bad ? "alarm" : "curious" : ""}`;
    this.news.textContent = news.left > 0 ? touch() ? news.text.replace("touche E", "appuie") : news.text : b.later.length ? `Encore ${b.later.length} départ${b.later.length > 1 ? "s" : ""} de feu` : "Éteins les dernières flammes !";
    this.hurt.style.opacity = String(Math.max(0, 1 - hero.life - 0.15));
    if (b.won || b.dead) this.ends(b.won, b.dead ? LOSSES[b.dead][0] : "Feu éteint !", b.dead ? LOSSES[b.dead][1] : lost || calls ? "Le quartier est sauvé, pas tout le monde." : "Tout le monde est sauvé.");
  }
  private said = "";

  /** The same of the deliveries. */
  hauls(r: Round, seen: Seen): void {
    if (!this.end.hidden) return;
    this.tally.haul(r), this.keeps(timesOfRow(r.row)), this.haul.show(r, seen);
    if (r.picked && r.picked.at > this.heard.found) this.heard.found = r.picked.at, announce(this.world, seenNamed(FINDS[r.picked.id].name, "bonus", FINDS[r.picked.id].says));
    else if (r.time < 0.1) this.heard.found = -9;
    this.haul.facts.append(this.helds), this.holds(this.keptFinds(r.held));
    this.hurt.style.opacity = String(r.won || r.lost ? 0 : r.clock < 10 ? 0.25 + 0.2 * Math.sin(r.time * 8) : 0);
    // (the last one is seen to be whole before the card comes)
    if (!(r.won || r.lost) || (r.won && r.time - r.prize.at < 1.6)) return;
    this.ends(r.won, r.won ? "Tout est livré !" : "Temps écoulé", r.won ? r.slow ? "La journée est sauvée." : "Pas un colis en retard." : "Suis les flèches sans t’arrêter : livrer rend du temps.");
  }

  /** The same of the feast. */
  marches(p: Parade, seen: Seen): void {
    if (!this.end.hidden) return;
    this.tally.feast(p), this.keeps(), this.feast.show(p, WORTH[this.pick.level], seen);
    if (p.got && p.got.at > this.heard.got) this.heard.got = p.got.at, announce(this.world, seenNamed(GIFTS_OF_FEAST[p.got.id].name, "bonus", GIFTS_OF_FEAST[p.got.id].says));
    else if (p.time < 0.1) this.heard.got = -9;
    this.feast.facts.append(this.helds), this.holds((["music", "chain", "lull", "lamps", "decoy"] as const).filter((id) => p.held[id] > 0).map((id) => ({ name: GIFTS_OF_FEAST[id].name, left: Math.ceil(p.held[id]) })));
    if (p.prize.at > this.heard.prize) this.heard.prize = p.prize.at, this.shouts("great", p.prize.n > 1 ? `${p.prize.n} invités !` : "Un invité !", `+${points(p.prize.points * WORTH[this.pick.level])}${p.prize.twice ? "  gâteau ×2" : ""}`);
    else if (p.news.at > this.heard.news) this.heard.news = p.news.at, this.shouts(p.news.bad ? "next bad" : "next", p.news.big, p.news.small);
    this.hurt.style.opacity = String(p.over ? 0 : p.clock < 10 ? 0.25 + 0.2 * Math.sin(p.time * 8) : 0);
    // (the fireworks first)
    if (!p.over) this.fell = performance.now();
    else if (performance.now() - this.fell > (p.won ? 2600 : 900)) this.ends(p.won, p.won ? p.guests === p.all ? "Tout le quartier danse !" : "Quelle fête !" : "Le jour se lève", p.won ? `${p.guests} invités, dont ${p.biggest} d’un seul coup.` : p.line.length > 3 ? "Ta file n’est pas rentrée à temps : reviens au feu plus tôt." : `Il manquait ${p.goal - p.guests} invité${p.goal - p.guests > 1 ? "s" : ""}.`);
  }

  /** The end of the game, whatever the game: what it brought is kept, and its card shown. */
  private ends(won: boolean, name: string, says: string): void {
    const { tally, place, pick, progress } = this, day = dayOf(new Date());
    // what was asked and was still open when it ended was not reached
    const goals: Goal[] = tally.goals.map((g) => ({ ...g, state: won && g.state === "sure" ? "sure" : "lost" }));
    const gains = progress.add({ place: place.id, level: pick.level, third: pick.third, size: pick.size, relief: pick.relief, world: pick.world, won, goals: goals.map((g) => g.state === "sure"), score: tally.score, time: tally.time, relic: this.relic, counts: tally.counts }, day);
    const n = progress.nextWorld(place.id), onward = () => (this.act.home(), this.walks = false, this.create(place, { ...pick, ...worldOf(place.id, n), world: n }));
    this.end.dataset.game = place.game;
    if (place.game !== "haul") this.act.tell(won ? "won" : "lost");
    this.end.replaceChildren(endCard({ won, name, says, goals, gains }, { tell: this.act.tell, again: () => this.start(), menu: () => this.leave(), next: n === pick.world ? null : onward }));
    this.over();
  }

  /** Escape goes one step back, or holds the game; Enter does what the green button does; at the end R plays again. */
  private press(e: KeyboardEvent): void {
    if (this.apart || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const here = !this.world.hidden, over = here && !this.end.hidden, waits = here && !this.rest.hidden;
    if (e.code === "Enter" && document.activeElement instanceof HTMLButtonElement) return;
    if (this.arena) {
      if (e.code === "Escape") this.arena.back(), e.preventDefault();
      return;
    }
    // (the notebook of « Les Mauvais Coups »: C opens it, Escape closes it first)
    if (this.slips && this.walks && !waits && (e.code === "KeyC" || e.code === "Escape" && this.cityHud.reading)) this.cityHud.reads(!this.cityHud.reading);
    else if (e.code === "Escape") {
      if (this.walks) this.pause(!waits);
      else if (here) this.leave();
      else if (!this.app.back()) return;
    } else if (this.slips && !waits && /^Digit[123]$/.test(e.code)) this.cityHud.key(+e.code.slice(5) - 1);
    else if (e.code === "KeyR" && over) this.start();
    else if (e.code === "Enter" && waits) this.pause(false);
    else if (e.code === "Enter" && over) this.end.querySelector<HTMLButtonElement>("button.main")?.click();
    else if (e.code === "Enter" && here && !this.ready.hidden) this.go.click();
    else return;
    e.preventDefault();
  }
}
