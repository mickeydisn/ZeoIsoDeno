/**
 * What lies over the picture: the menus (meta/app.ts) until a place is chosen, then the place while it is built, what
 * each of the six games shows while it is played, the pause and the end.
 */
import { type Boost, BOOSTS } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import { BOOST_TIME } from "./beasts/hero.ts";
import type { Packed } from "./pack.ts";
import type { Fight } from "./scene.ts";
import type { Watch } from "./stealth/watch.ts";
import { type Blaze, KEEP, ROW, timesOf } from "./fire/blaze.ts";
import { type GiftId, giftName, GIFTS } from "./fire/gifts.ts";
import { HaulPanel, type Seen } from "./haul/panel.ts";
import { type Round, timesOf as timesOfRow } from "./haul/round.ts";
import { FeastPanel } from "./feast/panel.ts";
import type { Parade } from "./feast/parade.ts";
import { h } from "../../../../libs/web/dom.ts";
import { endCard, glyph, points } from "./ending.ts";
import { howTo } from "./howto.ts";
import { App, type AppActions, type Choice, type Settings } from "./meta/app.ts";
import type { Place } from "./meta/places.ts";
import { dailyOf, dayOf, type Progress, WORTH } from "./meta/progress.ts";
import { type Goal, Tally } from "./meta/tally.ts";
import type { Event } from "./noise.ts";
import { Album } from "./meta/album.ts";
import type { TownBook } from "./town/book.ts";
import { postcard, rowsEl, rowsOf, TownPanel } from "./town/panel.ts";
import type { Shot } from "./town/shots.ts";
import { Town } from "./town/town.ts";
import type { TownId } from "./town/towns.ts";
import { plural } from "./shared/plural.ts";

const BOOST_NAMES: Record<Exclude<Boost, "life">, string> = { speed: "Vitesse", damage: "Dégâts", armor: "Armure", lance: "Lance", staff: "Bâton", hammer: "Marteau", boomerang: "Boomerang", fan: "Couteaux", dagger: "Dague", chain: "Foudre", bomb: "Bombes", frost: "Givre" };

export interface UiActions extends Omit<AppActions, "play"> {
  /** `seed`: of the map of the day; none: another one each time. */
  create(place: Place, pick: Choice, seed?: number): void;
  /** The player goes before the gate: the first time, or again. */
  start(): void;
  /** The rest of the appearing is not waited for. */
  skip(): void;
  home(): void;
  /** All stands still, or goes on. */
  pause(on: boolean): void;
  /** The button of the blow is held, or let go. */
  strike(on: boolean): void;
  dodge(): void;
  wave(): void;
  /** Blocks are to be built in the town, by what the engine grows. */
  build(targets: string[]): void;
  /** The town is done: its feast, then its photograph. */
  feast(then: (photo: string) => void): void;
  /** A mission goes faster, or as usual again. */
  fast(): void;
}
/** Runs of a game for which it says how one walks. */
const TAUGHT = 2;
const touch = () => matchMedia("(hover: none)").matches;
const KEYS: Record<Place["game"], string> = { dungeon: "Espace : frapper · Maj : esquiver", mission: "Maj : s’accroupir · Espace : caillou · F : accélérer", fire: "Espace : arroser · E : grande vague", haul: "Espace : prendre et poser", feast: "tu n’as qu’à courir", town: "1, 2, 3 : choisir une carte · A : d’autres cartes" };
/** Why a fire is lost. */
const LOSSES: Record<Exclude<Blaze["dead"], "">, [string, string]> = {
  fell: ["Trop de fumée", "Garde tes distances : le jet va loin."],
  burnt: ["Le quartier a brûlé", `Plus de ${Math.round((1 - KEEP) * 100)} % des bâtiments sont en cendres.`],
  people: ["Trop de disparus", "Réponds plus vite aux colonnes orange."],
  rocket: ["La fusée a explosé", "Quand elle prend feu, elle passe avant tout le reste."],
};
/** What each seal is. */
const ASKS: Record<Fight["seals"][number]["kind"], string> = { camp: "camp", altar: "autel", elite: "élite", run: "lumière" };
const round = (look: string, sign: string, says: string) => h("button", { type: "button", class: `blow ${look}`, attrs: { "aria-label": says } }, glyph(sign));
const short = (n: number) => `Il manquait ${points(n)} ${plural(n, "point")}.`;
/** A small fact at the top, the same in all the games: a sign and what is counted. */
const fact = (sign: string, ...says: HTMLElement[]) => h("span", { class: "fact" }, glyph(sign), ...says);
const meter = (look: string, says: string, bar: HTMLElement) => h("div", { class: `life ${look}`, attrs: { role: "meter", "aria-label": says } }, bar);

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
  private boosts = (Object.keys(BOOST_NAMES) as (keyof typeof BOOST_NAMES)[]).map((id) => ({ id, el: h("span", { class: "boost" }, BOOST_NAMES[id], h("i", {})) }));
  private hero = h("div", { class: "hero" }, h("div", { class: "boosts" }, ...this.boosts.map((b) => b.el)), meter("", "Vie", this.lifeBar));
  private bossName = h("span", {});
  private bossBar = h("i", {});
  private boss = h("div", { class: "boss" }, this.bossName, h("div", { class: "life" }, this.bossBar));
  private count = h("div", { class: "count" });
  private foes = h("div", { class: "foes" }, this.boss, this.count);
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
  private stone = round("", "stone", "Lancer un caillou");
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
  /** Of a feast: what was said last. */
  private heard = { news: -9, prize: -9 };
  /** Of a town: its rules, its cards, when it began. */
  private album = new Album(localStorage);
  private town: Town | null = null;
  private book: { book: TownBook; seed: number } | null = null;
  private panel: TownPanel;
  private since = 0;
  /** It is built anew: one starts at once. */
  private anew = false;
  /** Of a fight: the seals and the time. */
  private broken = h("span", {});
  private spent = h("span", {});
  private bout = h("div", { class: "facts" }, fact("seal", this.broken), fact("timer", this.spent));
  /** What each game shows while it is played; and what all do. */
  private shown: Record<Place["game"], HTMLElement[]>;
  private common = [this.stars, this.gem, this.shout];

  private busy = h("p", { class: "busy", attrs: { role: "status" } }, h("span", { class: "spin" }), h("span", {}));
  private hint = h("p", { class: "busy hint" });
  private brief = h("div", { class: "brief" });
  private go = h("button", { type: "button", class: "main go", onclick: () => this.start() }, glyph("play"), h("span", {}, "C’est parti"));
  private ask = h("button", { type: "button", class: "sq", attrs: { "aria-label": "Comment jouer" }, onclick: () => (this.brief.hidden = !this.brief.hidden, this.fill(true)) }, glyph("help"));
  private ready = h("div", { class: "ready" }, this.brief, h("div", { class: "row" }, this.ask, this.go));
  private rest = h("div", { class: "veil", hidden: true });
  private end = h("div", { class: "veil end", hidden: true });
  /** Where the finger was put down, and where it is. */
  readonly stick = h("div", { class: "stick" }, h("i", {}));

  private place!: Place;
  private pick!: Choice;
  private seed?: number;
  private tally = new Tally();
  private relic = false;
  private walks = false;
  private told = { record: false, stars: "", got: 0 };
  private wait: ReturnType<typeof setTimeout> | undefined;

  constructor(host: HTMLElement, private act: UiActions, private progress: Progress, pick: Choice, settings: Settings) {
    this.app = new App(progress, this.album, pick, settings, { ...act, play: (place, pick, seed) => this.create(place, pick, seed) });
    this.haul = new HaulPanel(act.strike);
    this.panel = new TownPanel({ pick: (i) => this.builds(i), again: () => this.redeals(), card: () => this.reads() });
    this.shown = { dungeon: [this.bout, this.hero, this.foes, this.blow, this.roll, this.score], mission: [this.spy, this.alert, this.stone, this.low, this.quick, this.score], fire: [this.fire, this.news, this.tank, this.jet, this.wave, this.score], haul: [this.haul.el, this.score], feast: [this.feast.el, this.score], town: [this.panel.el, this.score] };
    this.world.append(this.hurt, this.stop, this.title, ...new Set(Object.values(this.shown).flat()), ...this.common, this.busy, this.hint, this.ready, this.rest, this.end);
    for (const el of [this.blow, this.jet]) {
      el.addEventListener("pointerdown", () => act.strike(true));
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
    this.stone.addEventListener("pointerdown", () => (act.strike(true), act.strike(false)));
    document.addEventListener("keydown", (e) => this.press(e));
    // the phone is put away, another page is looked at: the game waits
    document.addEventListener("visibilitychange", () => document.hidden && this.walks && this.pause(true));
    this.stick.hidden = this.world.hidden = true;
    host.append(this.stick, this.world, this.app.el);
    this.app.show();
  }

  /** The place chosen is made, in another way each time but on the map of the day. */
  private create(place: Place, pick: Choice, seed?: number): void {
    this.place = place, this.pick = pick, this.seed = seed;
    this.app.hide(), this.world.hidden = false, this.world.dataset.kind = place.game;
    this.sub.style.letterSpacing = place.game === "town" ? "0" : "";
    this.name.textContent = place.name, this.sub.textContent = seed === undefined ? `Âge ${place.age}` : "Carte du jour";
    this.town = this.book = null, this.panel.clear();
    this.state("busy", "Construction…");
    this.act.create(place, pick, seed);
  }
  /** Out of the place, back on the path it is on. */
  private leave(): void {
    this.act.home(), this.walks = false, this.world.hidden = true;
    this.app.show(this.place.game);
  }
  private start(): void {
    // (a town that was begun is built from its first stone)
    if (this.place.game === "town" && this.town?.turn) return this.anew = true, this.create(this.place, this.pick, this.seed);
    this.act.tell("start"), this.act.skip();
    this.tally = new Tally(this.place.rank), this.relic = false, this.counted = 0, this.told = { record: false, stars: "", got: 0 }, this.heard = { news: -9, prize: -9 };
    this.shout.replaceChildren();
    this.state("walk");
    clearTimeout(this.wait);
    if (this.progress.of(this.place.id).plays < TAUGHT) {
      this.hint.textContent = this.place.game === "town" ? touch() ? "Touche une carte pour la construire" : `Clique sur une carte pour la construire · ${KEYS.town}` : touch() ? "Glisse ton doigt pour courir" : `Flèches ou ZQSD : courir · ${KEYS[this.place.game]}`;
      this.hint.hidden = false, this.wait = setTimeout(() => (this.hint.hidden = true), 5000);
    }
    if (this.place.game === "town" && this.book) this.town = new Town(this.book.book, this.pick.level, this.pick.size, this.book.seed), this.since = performance.now(), this.panel.show(this.town);
    this.act.start();
  }
  /** All the place is made: one may go in. A town goes on being made. */
  made(): void {
    if (this.walks || !this.end.hidden) return;
    this.state("ready");
    if (this.anew) this.anew = false, this.start();
  }

  // ---- a town
  rules(book: TownBook, seed: number): void {
    this.book = { book, seed };
  }
  shot = (id: string, s: Shot): void => this.panel.shot(id, s);
  get deep(): number {
    return this.walks ? this.panel.deep : 150;
  }
  private builds(i: number): void {
    const { town } = this, card = this.walks && this.rest.hidden ? town?.pick(i) : null;
    if (!town || !card) return;
    this.act.build(Array(card.two ? 2 : 1).fill(town.piece(card.id).target));
    const wished = town.events.includes("wish"), last = town.wishes;
    this.act.tell(wished ? "wish" : town.events.includes("bonus") ? "seal" : "build");
    if (wished) this.shouts("great", "Vœu comblé !", `+${100 + 40 * (last - 1)} · une carte de rechange`);
    else if (card.two) this.shouts("next", "Coup double !");
    town.events = [], this.panel.show(town);
    if (town.over) this.finish(town);
  }
  /** What found no room is given back. */
  refused(targets: readonly string[]): void {
    const { town } = this;
    if (!town || !this.walks || town.over) return;
    town.undo(targets.map((t) => town.book.pieces.find((p) => p.target === t)!.id)), this.panel.show(town);
    this.shouts("next", "Pas la place ici", "Choisis une autre carte");
  }
  private redeals(): void {
    if (this.town?.redeal()) this.act.tell("dodge"), this.panel.show(this.town);
  }
  /** Each picture of a town: the points run after what it is worth. */
  raises(): void {
    if (!this.town || !this.walks || !this.end.hidden) return;
    this.tally.town(this.town, (performance.now() - this.since) / 1000), this.keeps();
  }
  /** The card of the town: all it has, and why it is worth that. */
  private reads(): void {
    const { town } = this;
    if (!town || !this.walks || town.over) return;
    this.act.tell("tap");
    const { makes, bonus, lack, beauty, score } = town.now, k = WORTH[this.pick.level], line = (says: string, n: string, look = "") => h("li", { class: look }, h("span", {}, says), h("b", {}, n));
    const shut = h("button", { type: "button", class: "sq", attrs: { "aria-label": "Fermer" }, onclick: () => (this.rest.hidden = true) }, glyph("close"));
    this.rest.replaceChildren(h("section", { class: "sheet rises", attrs: { role: "dialog", "aria-label": "La carte de la ville" } },
      h("div", { class: "head" }, h("h1", {}, this.place.name), shut),
      rowsEl(rowsOf(town, this.place.id as TownId)),
      h("h2", {}, "Le compte"),
      h("ul", { class: "bill" }, line("Ce que la ville produit", points(makes)), line("Bonus", `+${bonus} %`, "good"), ...(lack ? [line("Manques", `−${lack} %`, "bad")] : []), line("Beauté et vœux", `+${points(beauty)}`, "good"), ...(k === 1 ? [] : [line("Difficulté", `×${String(k).replace(".", ",")}`)]), line("Total", points(score * k), "all"))));
    this.rest.hidden = false;
  }
  private finish(town: Town): void {
    this.panel.el.classList.add("done"), this.shouts("great", "Ta ville est finie !");
    this.act.feast((photo) => {
      if (this.town !== town || !this.walks) return;
      const { won } = town, rows = rowsOf(town, this.place.id as TownId), score = Math.round(town.now.score * WORTH[this.pick.level]);
      this.act.tell("photo"), this.tally.town(town, this.tally.time);
      const best = won && this.album.keep(this.place.id as TownId, { photo, score, rows });
      this.ends(won, won ? "Quelle belle ville !" : "Presque !", won ? best ? "La photo rejoint ton album." : "Ta photo d’avant reste la meilleure." : short(Math.max(1, Math.round((town.wants - town.now.score) * WORTH[this.pick.level]))), h("div", { class: "shows" }, postcard(this.place.name, { photo }, `Âge ${this.place.age}`), rowsEl(rows)));
    });
  }

  /** The step that begins to appear. */
  grows(at?: Packed["grows"]): void {
    this.busy.hidden = true;
    if (at?.wanted && this.place.game !== "town") this.sub.textContent = `${"●".repeat(at.step + 1)}${"○".repeat(at.wanted - at.step)}`;
  }
  /** `busy`: it is being made; `ready`: one may go in, though it still appears; `walk`: somebody is in it. */
  state(s: "busy" | "ready" | "walk", says = ""): void {
    this.walks = s === "walk", this.panel.el.classList.remove("done");
    this.busy.hidden = s !== "busy", this.busy.lastElementChild!.textContent = says;
    this.hint.hidden = this.rest.hidden = this.end.hidden = true;
    this.title.hidden = this.walks, this.ready.hidden = s !== "ready";
    this.stop.replaceChildren(glyph(this.walks ? "pause" : "close")), this.stop.hidden = false, this.stop.setAttribute("aria-label", this.walks ? "Pause" : "Quitter");
    for (const el of [...Object.values(this.shown).flat(), ...this.common]) el.hidden = true;
    if (this.walks) for (const el of [...this.shown[this.place.game], ...this.common]) el.hidden = false;
    this.boss.hidden = true, this.hurt.style.opacity = "0";
    if (s === "ready") {
      this.brief.hidden = this.progress.plays(this.place.game) > 0, this.fill(false);
    }
    // the keys are for the player: none of them presses the button again
    this.go.blur();
  }
  private fill(all: boolean): void {
    this.brief.replaceChildren(howTo(this.place, this.pick, all));
  }

  /** The pause: what is still to be done, and the ways out. */
  private pause(on: boolean): void {
    if (!this.walks || !this.end.hidden || on === !this.rest.hidden) return;
    this.act.pause(on), this.act.tell("tap");
    this.rest.hidden = !on;
    if (!on) return;
    const button = (look: string, sign: string, says: string, press: () => void) => h("button", { type: "button", class: look, onclick: press }, glyph(sign), h("span", {}, says));
    this.rest.replaceChildren(h("section", { class: "sheet rises", attrs: { role: "dialog", "aria-label": "Pause" } },
      h("div", { class: "head" }, h("h1", {}, "Pause")),
      h("ul", { class: "asks" }, ...this.tally.goals.map((g) => h("li", { class: g.state }, glyph(g.state === "lost" ? "close" : "star"), h("span", {}, g.says), h("small", {}, g.now)))),
      button("main go", "play", "Reprendre", () => this.pause(false)),
      h("div", { class: "row" }, button("", "redo", "Recommencer", () => this.start()), button("", "house", "Quitter", () => this.leave())),
      h("details", {}, h("summary", {}, "Comment jouer"), howTo(this.place, this.pick, true))));
  }

  /** Large words in the middle, for a moment. */
  private shouts(look: string, big: string, small = ""): void {
    const el = h("div", { class: look }, h("b", {}, big), ...(small ? [h("span", {}, small)] : []));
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

  /** The bars, the boosts and the end, as the fight is now. */
  fight({ life, boosts, boss, over, struck, weapon, dodge, charge, seals, arena }: Fight): void {
    if (!this.end.hidden) return;
    this.tally.dungeon(arena, this.pick.size), this.keeps();
    this.lifeBar.style.width = `${life * 100}%`;
    this.hero.classList.toggle("hit", struck < 0.15), this.hero.classList.toggle("low", life < 0.3);
    this.hurt.style.opacity = String(Math.max(0, 1 - struck / 0.6, life < 0.3 && !over ? 0.35 : 0));
    this.blow.style.boxShadow = weapon === "sword" ? "" : `0 0 0 4px ${BOOSTS[weapon]}`;
    this.blow.style.background = charge > 0.2 ? `conic-gradient(#ffe14d ${charge * 360}deg, var(--panel) 0)` : "";
    this.roll.style.opacity = dodge < 1 ? "0.45" : "";
    const shut = seals.filter((s) => !s.done), altar = shut.find((s) => s.kind === "altar" && s.share > 0), run = shut.find((s) => s.kind === "run" && s.waves > 0);
    this.broken.textContent = `${seals.length - shut.length}/${seals.length}`, this.spent.textContent = `${Math.floor(this.tally.time / 60)}:${String(Math.floor(this.tally.time % 60)).padStart(2, "0")}`;
    this.count.textContent = over || boss ? "" : run ? `Cours vers la lumière ! ${run.waves}/${run.spots.length} · ${Math.ceil(run.left)} s` : altar ? `Tiens l’autel : ${Math.floor(altar.share * 100)} %` : shut.length ? `Sceaux à briser : ${shut.map((s) => ASKS[s.kind]).join(", ")}` : "Va battre le boss !";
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

  /** The same of a mission. */
  spies(w: Watch, fast: boolean): void {
    if (!this.end.hidden) return;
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
    const on = (Object.keys(hero.held) as GiftId[]).filter((id) => hero.held[id]! > 0), list = on.map((id) => `${giftName(id, b.conf.age)} ${Math.ceil(hero.held[id]!)} s`);
    if (list.join() !== this.said) {
      this.said = list.join();
      this.held.replaceChildren(...list.map((text, i) => { const el = h("span", { class: "boost" }, text, h("i", {})); (el.lastElementChild as HTMLElement).style.background = GIFTS[on[i]].color; return el; }));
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
    this.hurt.style.opacity = String(r.won || r.lost ? 0 : r.clock < 10 ? 0.25 + 0.2 * Math.sin(r.time * 8) : 0);
    // (the last one is seen to be whole before the card comes)
    if (!(r.won || r.lost) || (r.won && r.time - r.prize.at < 1.6)) return;
    this.ends(r.won, r.won ? "Tout est livré !" : "Temps écoulé", r.won ? r.slow ? "La journée est sauvée." : "Pas un colis en retard." : "Suis les flèches sans t’arrêter : livrer rend du temps.");
  }

  /** The same of the feast. */
  marches(p: Parade, seen: Seen): void {
    if (!this.end.hidden) return;
    this.tally.feast(p), this.keeps(), this.feast.show(p, WORTH[this.pick.level], seen);
    if (p.prize.at > this.heard.prize) this.heard.prize = p.prize.at, this.shouts("great", p.prize.n > 1 ? `${p.prize.n} invités !` : "Un invité !", `+${points(p.prize.points * WORTH[this.pick.level])}${p.prize.twice ? "  gâteau ×2" : ""}`);
    else if (p.news.at > this.heard.news) this.heard.news = p.news.at, this.shouts(p.news.bad ? "next bad" : "next", p.news.big, p.news.small);
    this.hurt.style.opacity = String(p.over ? 0 : p.clock < 10 ? 0.25 + 0.2 * Math.sin(p.time * 8) : 0);
    // (the fireworks first)
    if (!p.over) this.fell = performance.now();
    else if (performance.now() - this.fell > (p.won ? 2600 : 900)) this.ends(p.won, p.won ? p.guests === p.all ? "Tout le quartier danse !" : "Quelle fête !" : "Le jour se lève", p.won ? `${p.guests} invités, dont ${p.biggest} d’un seul coup.` : p.line.length > 3 ? "Ta file n’est pas rentrée à temps : reviens au feu plus tôt." : `Il manquait ${p.goal - p.guests} invité${p.goal - p.guests > 1 ? "s" : ""}.`);
  }

  /** The end of the game, whatever the game: what it brought is kept, and its card shown. */
  private ends(won: boolean, name: string, says: string, shows?: HTMLElement): void {
    const { tally, place, pick, seed, progress } = this, day = dayOf(new Date());
    // what was asked and was still open when it ended was not reached
    const goals: Goal[] = tally.goals.map((g) => ({ ...g, state: won && g.state === "sure" ? "sure" : "lost" }));
    const gains = progress.add({ place: place.id, level: pick.level, size: pick.size, relief: pick.relief, won, goals: goals.map((g) => g.state === "sure"), score: tally.score, time: tally.time, relic: this.relic, counts: tally.counts, daily: seed !== undefined && seed === dailyOf(day).seed }, day);
    const next = won ? progress.after(place) : null;
    this.end.dataset.game = place.game;
    if (place.game !== "haul") this.act.tell(won ? "won" : "lost");
    this.end.replaceChildren(endCard({ won, name, says, goals, gains, shows }, { tell: this.act.tell, again: () => this.start(), menu: () => this.leave(), next: next && (() => (this.leave(), this.app.open(next))) }));
    for (const el of [...Object.values(this.shown).flat(), ...this.common, this.stop, this.hint]) el.hidden = true;
    this.walks = false, this.hurt.style.opacity = "0", this.end.hidden = false;
    // (a finger that still strikes presses no button of the card)
    this.end.classList.add("fresh"), setTimeout(() => this.end.classList.remove("fresh"), 500);
  }

  /** Escape goes one step back, or holds the game; Enter does what the green button does; at the end R plays again. */
  private press(e: KeyboardEvent): void {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const here = !this.world.hidden, over = here && !this.end.hidden, waits = here && !this.rest.hidden;
    if (e.code === "Enter" && document.activeElement instanceof HTMLButtonElement) return;
    if (e.code === "Escape") {
      if (this.walks && this.place.game === "town" && waits && !this.rest.querySelector(".go")) this.rest.hidden = true;
      else if (this.walks) this.pause(!waits);
      else if (here) this.leave();
      else if (!this.app.back()) return;
    } else if (e.code === "KeyR" && over) this.start();
    else if (e.code === "Enter" && waits) this.pause(false);
    else if (e.code === "Enter" && over) this.end.querySelector<HTMLButtonElement>("button.main")?.click();
    else if (e.code === "Enter" && here && !this.ready.hidden) this.start();
    else if (/^Digit[1-3]$/.test(e.code) && this.walks && this.place.game === "town" && !waits) this.builds(Number(e.code.at(-1)) - 1);
    else if (e.key.toLowerCase() === "a" && this.walks && this.place.game === "town" && !waits) this.redeals();
    else return;
    e.preventDefault();
  }
}
