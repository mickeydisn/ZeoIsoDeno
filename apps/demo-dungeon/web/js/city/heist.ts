/**
 * « Les Mauvais Coups » without its picture (CITY.md, the raid): rob the town. Five ranks open its jobs one after the other,
 * a full bag is slow, money is safe only once put away in a stash, put away money brings powers and ranks, and at the goal the
 * great vault opens. Everything comes from the seed. Pure. What the page draws and calls: see the end of this file.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import type { Spot } from "../beasts/arena.ts";
import { tileAt } from "../beasts/field.ts";
import type { Level } from "../beasts/hero.ts";
import { DECKS } from "../decks/decks.ts";
import { type Block, type Grand, groundOf } from "../grand/ground.ts";
import { about } from "../grand/plan.ts";
import type { Packed } from "../pack.ts";
import { CITY_BASE, openIn } from "../items/links.ts";
import { SLIM, stroll } from "../walk.ts";
import { between, far, People } from "./people.ts";
import { Town } from "./town.ts";
import { type Actor, type Button, BUTTONS, type Crowded, type Dare, type DareId, DARES, type Does, FOOLED, type Goal, type HeistEvent, HUNTERS, isHunter, isLaw, type JobId, jobOf, type Kind, LEVELS, MOODS, N, type PowerCard, POWER_IDS, type PowerId, PARTS, POWERS, PURSE, RANKS, type Site, type Sum, type Target, type TargetKind, TARGETS } from "./table.ts";

export * from "./table.ts";

/** The stick; the button just pressed; in 3D the way the camera looks, radians on the ground. */
export interface Pressed { dx: number; dy: number; press: boolean; view?: number }
export interface Hero extends Spot { z: number; look: number; running: boolean; hidden: boolean; moves: boolean; carries: "" | "vault"; dashing: boolean; /** Lost in the crowd: hunters and passers-by do not see it. */ covered: boolean; /** Seconds a commotion still shows. */ commotion: number; /** Seconds left of showing what one just did. */ wrong: number; /** How far a gendarme's hold is, 0 to 1. */ held: number; /** 0 to 1 while it strikes. */ swing: number }
/** The lock game: the needle and the green, turns of the dial (0 to 1). */
export interface Lock { needle: number; at: number; width: number; hits: number; need: number; speed: number }
/** A stone in the air, for the picture. */
export interface Shot { from: Spot; to: Spot; age: number }
interface Work { does: Does; t: number; need: number; who: Actor | null; target: Target | null }
const FLIES = 0.45;

export class Heist {
  readonly grand: Grand;
  readonly people: People;
  readonly hero: Hero;
  /** Where money is put away, where one may only hide. */
  readonly stashes: Spot[];
  readonly hides: Spot[];
  /** The block of the great vault. */
  readonly vault: Block;
  readonly targets: Target[];
  actors: Actor[];
  /** The burglary places; the gathering places. */
  readonly sites: Site[];
  readonly crowds: Crowded[];
  private later: Town["later"];
  private look = 0;
  /** The powers the buildings of the arena open, each with the name of the one that does. */
  readonly opened: ReadonlyMap<string, string>;
  carried = 0;
  /** What the bag holds, in weight. */
  weight = 0;
  banked = 0;
  combo = 1;
  best = 1;
  wanted = 0;
  arrests = 0;
  takes = 0;
  readonly powers: PowerId[] = [];
  /** The three powers to pick one of: the town waits. */
  choice: PowerCard[] | null = null;
  readonly dares: Dare[];
  lock: Lock | null = null;
  /** The notebook is open: the town waits. What it hides from the map; the kind the arrow leads to. */
  reading = false;
  hidden = new Set<JobId>();
  follow: JobId | null = null;
  vaultOpen = false;
  dashes = 1;
  /** Seconds before a dash is back. */
  dashWait = 0;
  smoke = 0;
  stones = 0;
  fire: (Spot & { left: number; block: Block }) | null = null;
  shot: Shot | null = null;
  /** The tension of the quarter, 0 to 100, and its step, 0 (calm) to 3 (the hunt). */
  tension = 0;
  mood = 0;
  /** The page's: the zones of sight are drawn. */
  cones = true;
  private hush = 0;
  private converges = 0;
  over: "" | "won" | "lost" = "";
  time = 0;
  events: HeistEvent[] = [];
  messages: string[] = [];
  button: Button = { does: "none", icon: BUTTONS.none[0], label: BUTTONS.none[1], can: false, progress: 0 };
  goal!: Goal;
  private work: Work | null = null;
  private dash = { left: 0, dx: 0, dy: 0 };
  private unseen = 0;
  private told = 0;
  private safe = 0;
  private comes = 0;
  private moves: number = N.moves;
  private shifts = 20;
  private steps = 0;
  private due = 0;
  private peak = 0;
  private crates = 0;
  private lastSeen: Spot;
  private aimed: Target | Actor | null = null;
  private rng: () => number;

  constructor(made: Packed, readonly level: Level = "normal", readonly seed: number = made.seed, readonly scale = 1) {
    const g = this.grand = groundOf(made);
    this.rng = subRng(seed, "city");
    const { decks, houses } = made.arena!;
    this.opened = new Map([...openIn("city", { decks, pieces: houses.map((b) => b.target), blocks: [] })].map(([id, c]) => [id, c.building]));
    this.people = new People(made.grid, scale);
    const start = { x: made.start.x, y: made.start.y };
    this.hero = { ...start, z: this.people.ground(start.x, start.y), look: Math.PI / 2, running: false, hidden: false, moves: false, carries: "", dashing: false, covered: false, commotion: 0, wrong: 0, held: 0, swing: 0 };
    this.lastSeen = start;
    const own = g.blocks.filter((b) => b.deck), blocks = own.length ? own : g.blocks;
    this.vault = blocks.reduce((a, b) => far(b.door, start) > far(a.door, start) ? b : a);
    // stashes spread over the town: each the free place farthest from those already there; bushes the same way after them
    const free = g.blocks.flatMap((b) => about(g, b.door, 3).filter((p) => far(p, b.door) >= 2).slice(-4));
    const apart = (had: Spot[], n: number) => {
      const out: Spot[] = [];
      for (let k = 0; k < n && free.length; k++) {
        const all = [...had, ...out], gap = (p: Spot) => Math.min(...all.map((q) => far(p, q)));
        out.push(free.reduce((a, b) => gap(b) > gap(a) ? b : a));
      }
      return out;
    };
    this.stashes = [start, ...apart([start], 4)];
    this.hides = apart(this.stashes, 8);
    const town = new Town(g, this.people, this.rng, this.vault, start);
    town.lay(scale);
    this.targets = town.targets, this.actors = town.actors, this.sites = town.sites, this.crowds = town.crowds, this.later = town.later;
    for (let k = 0; k < LEVELS[level].gendarmes; k++) this.actors.push(this.patrol(this.away(start, 13)));
    for (const t of this.targets) if (t.rank > 1 || this.loose(t)) t.ready = false;
    this.stocks();
    const fit = (Object.keys(DARES) as DareId[]).filter((id) => !DARES[id].of || this.targets.some((t) => t.kind === DARES[id].of));
    this.dares = Array.from({ length: 3 }, () => {
      const id = fit.splice(Math.floor(this.rng() * fit.length), 1)[0];
      return { id, says: DARES[id].says, need: DARES[id].need, have: 0, done: false };
    });
    this.weighs();
    this.goal = this.aim();
    this.button = this.choose({ dx: 0, dy: 0, press: false });
  }

  // ---- the town

  private get anywhere(): Spot {
    const all = [...this.grand.inside], grid = this.grand.made.grid, i = all[Math.floor(this.rng() * all.length)];
    return { x: grid.x + i % grid.w + 0.5, y: grid.y + Math.floor(i / grid.w) + 0.5 };
  }
  private away(from: Spot, tiles: number): Spot {
    let best = this.anywhere;
    for (let k = 0; k < 30 && far(best, from) < tiles; k++) {
      const p = this.anywhere;
      if (far(p, from) > far(best, from)) best = p;
    }
    return best;
  }
  /** A place about another. */
  private round(at: Spot, reach: number): Spot {
    const near = about(this.grand, at, reach);
    return near.length ? near[Math.floor(this.rng() * near.length)] : at;
  }
  private patrol(from: Spot, more: Partial<Actor> = {}, kind: Kind = "gendarme"): Actor {
    const way = this.people.round([from, this.away(from, 12), this.anywhere]);
    return this.people.make(kind, from, this.rng() * 6.28, { way, pause: this.rng() * 2, ...more });
  }
  /** What would be lost if caught now; what putting it away now would pay. */
  get atRisk(): number {
    return this.carried;
  }
  get atStake(): number {
    return Math.round(this.carried * (1 + N.full * this.load) * (1 + 0.2 * this.has("fence")) / 5) * 5;
  }
  /** Who watches each target, and whether a crowd stands there. */
  private weighs(): void {
    for (const t of this.targets) {
      const by = this.actors.filter((a) => a.kind !== "walker" && (a.kind !== "plain" || a.known) && a.state !== "down" && far(a, t) < N.sight[a.kind][0] * this.scale + 1);
      t.who = [...new Set(by.map((a) => `${HUNTERS[a.kind as keyof typeof HUNTERS].icon} ${HUNTERS[a.kind as keyof typeof HUNTERS].name}`))].join(" · ");
      t.danger = Math.min(3, by.length);
      t.crowd = this.crowded(t);
    }
  }
  private crowded(p: Spot): boolean {
    let n = 0;
    for (const a of this.actors) if (a.kind === "walker" && !a.rich && a.state !== "down" && far(a, p) < N.cover.reach * this.scale && ++n >= N.cover.need) return true;
    return false;
  }

  // ---- the ranks

  get rank(): number {
    return 1 + Math.min(RANKS.length - 1, this.steps);
  }
  /** Climbs to that rank at once, without the powers (tests). */
  promote(rank: number): void {
    while (this.rank < Math.min(rank, RANKS.length)) this.joins(++this.steps);
    this.weighs(), this.goal = this.aim();
  }
  /** Neither a part of a house nor a job of a crowd: of these only so many are there at once. */
  private loose(t: Target): boolean {
    return t.site < 0 && t.kind !== "vault" && t.part !== "market" && t.part !== "showcase";
  }
  private stock(t: Target): number {
    return N.stock[t.kind === "burgle" ? "window" : t.kind][this.rank - 1];
  }
  private stocked(t: Target): number {
    return this.targets.filter((o) => o.ready && o.kind === t.kind && this.loose(o)).length;
  }
  /** As many of each kind as the rank holds: the farthest of too many leave, those that waited come. */
  private stocks(): void {
    const by = [...this.targets].filter((t) => this.loose(t) && t.rank <= this.rank).sort((a, b) => far(a, this.hero) - far(b, this.hero));
    for (const t of [...by].reverse()) if (t.ready && this.stocked(t) > this.stock(t)) t.ready = false, t.wait = N.again;
    for (const t of by) if (!t.ready && t.wait <= 0 && this.stocked(t) < this.stock(t)) t.ready = true;
  }

  // ---- the tension

  /** What a take pays more, how much longer one sees. */
  get pays(): number {
    return N.pays[this.mood];
  }
  get wide(): number {
    return LEVELS[this.level].sight * N.wary[this.mood];
  }
  private stir(n: number): void {
    this.tension = Math.min(100, this.tension + n), this.hush = N.quiet, this.moody();
  }
  /** Its step follows it, one message at each change. */
  private moody(): void {
    const was = this.mood;
    while (this.mood < 3 && this.tension >= N.steps4[this.mood]) this.mood++;
    while (this.mood > 0 && this.tension < N.steps4[this.mood - 1] - N.hold) this.mood--;
    if (this.mood === was) return;
    this.events.push(this.mood > was ? "tense" : "eased"), this.messages.push(MOODS[this.mood].comes);
    if (this.mood > was) this.converges = 0;
    for (const t of this.targets) if (t.part === "window" && t.id % 2) t.shut = this.mood === 3;
    if (this.mood === 3 && was < 3) this.posts();
  }
  /** Watchers by the stashes nearest to where one was last seen; the others stay free. */
  private posts(): void {
    const near = [...this.stashes].sort((a, b) => far(a, this.lastSeen) - far(b, this.lastSeen)).slice(0, N.stashed);
    for (const s of near) {
      const all = about(this.grand, s, 5).filter((p) => far(p, s) >= 3), from = all.length ? all[Math.floor(this.rng() * all.length)] : s;
      const base = Math.atan2(s.y - from.y, s.x - from.x);
      this.actors.push(this.people.make("watchman", from, base, { posted: true, post: { base, swing: Math.PI, every: 8, away: 3.5, phase: this.rng() * 8 } }));
    }
  }
  private unrest(dt: number): void {
    const h = this.hero, chased = this.wanted > 0 && this.actors.some((a) => a.sees && isLaw(a.kind));
    if (!chased && (this.hush -= dt) <= 0) {
      const rate = h.hidden ? N.fall.hidden : h.covered || far(h, this.lastSeen) > N.away * this.scale ? N.fall.far : N.fall.walk;
      this.tension = Math.max(0, this.tension - rate * (this.wanted && !h.hidden ? 0.5 : 1) * dt), this.moody();
    }
    if (this.mood < 3) {
      for (let i = this.actors.length - 1; i >= 0; i--) if (this.actors[i].posted && !this.actors[i].sees && far(this.actors[i], h) > 6 * this.scale) this.actors.splice(i, 1);
    }
    if (this.mood < 2 || (this.converges -= dt) > 0) return;
    this.converges = N.converge;
    // (the calm patrols nearest to the last place go and look there)
    const calm = this.actors.filter((a) => (a.kind === "gendarme" || a.kind === "runner") && a.state === "round" && !a.post && !a.with);
    for (const a of calm.sort((a, b) => far(a, this.lastSeen) - far(b, this.lastSeen)).slice(0, 2)) this.people.set(a, "look"), a.spot = this.round(this.lastSeen, 4), this.people.say(a, "❓");
  }

  // ---- the passers-by who saw

  /** It saw: it stops and stares. */
  private suspects(a: Actor): void {
    if (a.doubt || a.state === "down") return;
    a.doubt = "stare", a.since = 0, a.gauge = 1, a.saw = { x: this.hero.x, y: this.hero.y };
    this.people.say(a, "❓", N.witness.stare), this.events.push("spot"), this.stir(N.stir.stare);
  }
  private settles(a: Actor, emoji = ""): void {
    a.doubt = undefined, a.gauge = 0;
    if (emoji) this.people.say(a, emoji);
  }
  private witness(a: Actor, dt: number): void {
    const p = this.people, h = this.hero, w = N.witness;
    a.since = (a.since ?? 0) + dt, a.gauge = 1;
    if (a.sees) a.saw = { x: h.x, y: h.y };
    if (a.doubt !== "fetch") p.turn(a, Math.atan2(a.saw!.y - a.y, a.saw!.x - a.x), dt, 6);
    if (a.doubt === "stare") {
      if (a.since < w.stare) return;
      // (gone from its sight, or too many shout already: it shrugs)
      if (!a.sees || this.actors.filter((o) => o.doubt === "shout" || o.doubt === "fetch").length >= w.many) return this.settles(a, "🤷");
      a.doubt = "shout", a.since = 0, this.combo = 1, this.lastSeen = { ...a.saw! };
      p.say(a, "📣", w.shout), this.events.push("shout"), this.messages.push("Un habitant crie « Au voleur ! »"), this.stir(N.stir.shout);
      for (const o of this.actors) {
        if (o === a || o.state === "down" || far(o, a) > w.ring * this.scale) continue;
        if (o.kind === "walker") p.turn(o, Math.atan2(h.y - o.y, h.x - o.x), 1, 9), p.say(o, "❗", 1);
        else if (isHunter(o.kind) && o.state === "round") p.set(o, "look"), o.spot = { ...a.saw! };
      }
      return;
    }
    if (a.doubt === "shout") {
      if (a.since >= w.shout) a.doubt = "fetch", a.since = 0, p.say(a, "🏃", w.most), this.messages.push("Il court chercher un gendarme.");
      return;
    }
    const cops = this.actors.filter((o) => isHunter(o.kind) && o.kind !== "dog" && o.kind !== "plain" && o.state !== "down");
    const cop = cops.length ? cops.reduce((x, y) => far(y, a) < far(x, a) ? y : x) : null;
    if (cop && far(a, cop) > 1.3 * this.scale && a.since < w.most) return void p.go(a, cop, w.pace, dt);
    if (cop) this.tells(a, cop);
    else this.settles(a);
  }
  /** The word reached a gendarme: it comes to the spot; one still about in the open is wanted. */
  private tells(a: Actor, cop: Actor): void {
    const h = this.hero, at = { ...a.saw! };
    this.settles(a), this.stir(N.stir.fetched);
    if (!h.hidden && !h.covered && this.safe <= 0 && far(h, at) < 10 * this.scale) this.raise(at, at);
    else this.messages.push("Le gendarme fouille le coin.");
    this.people.set(cop, "look"), cop.clock = 0, cop.spot = at, this.people.say(cop, "❗");
  }

  // ---- what the powers change

  has(id: PowerId): number {
    return this.powers.filter((p) => p === id).length;
  }
  get bag(): number {
    return N.bag + 6 * this.has("bag");
  }
  /** How full the bag is, 0 to 1, as its weight is felt. */
  get load(): number {
    return Math.min(1, this.weight / this.bag);
  }
  get lives(): number {
    return LEVELS[this.level].arrests + this.has("life");
  }
  get goalMoney(): number {
    return LEVELS[this.level].goal;
  }
  /** The money put away that brings the next power, or null. */
  get nextStep(): number | null {
    return this.steps < N.steps.length ? Math.round(N.steps[this.steps] * this.goalMoney / 10) * 10 : null;
  }
  /** Gendarmes are shown through walls. */
  get shows(): boolean {
    return this.has("eye") > 0;
  }
  private get pace(): number {
    const h = this.hero, slow = 1 - N.slow * this.load * (this.has("porter") ? 0.5 : 1), feet = 1 + 0.08 * this.has("feet");
    if (h.carries === "vault") return (h.running ? N.vaultRun : N.vaultWalk) * feet * this.scale;
    return (h.running ? N.run : N.walk) * slow * feet * this.scale;
  }

  // ---- what the page calls

  toggleRun(): void {
    this.hero.running = !this.hero.running;
  }
  /** A short leap, the way of the stick (else the way one looks): no hand holds while it lasts. */
  leap(dx = 0, dy = 0): boolean {
    if (this.over || this.choice || this.reading || this.dashes < 1 || this.dash.left > 0) return false;
    const long = Math.hypot(dx, dy), h = this.hero;
    this.dash = { left: N.dash.time, dx: long > 0.1 ? dx / long : Math.cos(h.look), dy: long > 0.1 ? dy / long : Math.sin(h.look) };
    if (this.has("decoy")) {
      for (const a of this.actors) {
        if (a.state !== "chase" || a.kind === "thug") continue;
        this.people.set(a, "look"), a.spot = { x: h.x, y: h.y }, a.fooled = FOOLED, a.gauge = 0, this.people.say(a, "🎭", 2);
      }
    }
    this.dashes--, h.held = 0, h.commotion = N.commotion, h.hidden = false, this.work = this.lock = null;
    if (this.dashWait <= 0) this.dashWait = N.dash.rest;
    this.events.push("dash");
    return true;
  }
  /** One of the three powers offered. */
  pick(id: PowerId): boolean {
    if (!this.choice?.some((c) => c.id === id)) return false;
    this.powers.push(id), this.choice = null, this.events = ["power"];
    if (id === "smoke") this.smoke += N.smoke;
    if (id === "sling") this.stones = N.stones;
    if (id === "dash") this.dashes++;
    if (this.due > 0) this.due--, this.offer();
    return true;
  }
  private offer(): void {
    const fit = POWER_IDS.filter((id) => (this.opened.has(id) || CITY_BASE.includes(id)) && this.has(id) < POWERS[id].most);
    this.choice = Array.from({ length: Math.min(3, fit.length) }, () => {
      const id = fit.splice(Math.floor(this.rng() * fit.length), 1)[0], p = POWERS[id];
      return { id, icon: p.icon, name: p.name, says: p.says, have: this.has(id), by: this.opened.get(id) };
    });
    this.events.push("step");
  }

  // ---- one step

  step(dt: number, input: Pressed): void {
    this.events = [], this.messages = [];
    if (this.over || this.choice || this.reading || dt <= 0) return;
    this.time += dt, this.told -= dt, this.safe -= dt;
    const h = this.hero;
    h.wrong = Math.max(0, h.wrong - dt), h.swing = Math.max(0, h.swing - dt * 2), h.commotion = Math.max(0, h.commotion - dt);
    if (this.dashWait > 0 && (this.dashWait -= dt) <= 0) {
      const all = 1 + this.has("dash");
      this.dashes = Math.min(all, this.dashes + 1), this.dashWait = this.dashes < all ? N.dash.rest : 0;
    }
    this.walks(dt, input);
    if (h.running && h.moves) h.commotion = Math.max(h.commotion, 0.4);
    h.covered = this.rank > 1 && h.commotion <= 0 && !h.hidden && this.crowded(h);
    if ((this.look -= dt) <= 0) this.look = 0.4, this.weighs();
    const shown = this.button.does;
    this.button = this.choose(input);
    // (a press never does something else than what the button showed)
    if (input.press && this.button.can && this.button.does === shown && !this.work) this.act(input);
    this.works(dt);
    this.turns(dt);
    this.flies(dt);
    this.renews(dt);
    for (const a of this.actors) this.acts(a, dt);
    this.law(dt);
    this.unrest(dt);
    if (this.fire && (this.fire.left -= dt) <= 0) this.fire = null;
    if (this.work) this.button = { does: this.work.does, icon: BUTTONS[this.work.does][0], label: BUTTONS[this.work.does][1], can: true, progress: Math.min(1, this.work.t / this.work.need) };
    else if (this.lock) this.button = { does: "tap", icon: BUTTONS.tap[0], label: BUTTONS.tap[1], can: true, progress: this.lock.hits / this.lock.need };
    this.goal = this.aim();
  }

  private walks(dt: number, input: Pressed): void {
    const h = this.hero, long = Math.max(1, Math.hypot(input.dx, input.dy)), dx = input.dx / long, dy = input.dy / long, d = this.dash;
    h.dashing = d.left > 0, h.moves = h.dashing || Math.hypot(dx, dy) > 0.05;
    if (!h.moves) return;
    h.hidden = false;
    const [vx, vy, pace] = h.dashing ? [d.dx, d.dy, N.dash.speed * this.scale] : [dx, dy, this.pace];
    d.left -= dt;
    const to = stroll(this.grand.made.grid, h, vx * pace * dt, vy * pace * dt, SLIM * this.scale);
    h.x = to.x, h.y = to.y, h.look = Math.atan2(vy, vx);
    h.z += (this.people.ground(to.x, to.y) - h.z) * (1 - Math.exp(-16 * dt));
    if (h.running && !this.has("silent")) {
      for (const a of this.actors) if (a.kind !== "walker" && a.state === "round" && far(a, h) < N.noise * this.scale) this.people.turn(a, Math.atan2(h.y - a.y, h.x - a.x), dt, 2.2);
    }
  }

  // ---- the one button

  private near(p: Spot, reach = N.at): boolean {
    return far(this.hero, p) <= reach * this.scale;
  }
  /** A gendarme or a guard looks at the hero. */
  get seen(): boolean {
    return this.actors.some((a) => a.sees && isLaw(a.kind));
  }
  /** The one in reach, the nearest; in 3D one before the camera comes first. */
  private whom(of: (a: Actor) => boolean, reach: number, view?: number): Actor | null {
    const h = this.hero, worth = (a: Actor) => far(h, a) + (view !== undefined && Math.abs(between(Math.atan2(a.y - h.y, a.x - h.x), view)) > 1 ? reach : 0);
    const all = this.actors.filter((a) => a.state !== "down" && far(h, a) <= reach * this.scale && of(a));
    return all.length ? all.reduce((a, b) => worth(b) < worth(a) ? b : a) : null;
  }
  /** From behind: it does not look that way and is not after anybody. */
  private behind(a: Actor): boolean {
    return a.state !== "chase" && Math.abs(between(Math.atan2(this.hero.y - a.y, this.hero.x - a.x), a.look)) > 1.6;
  }
  private target(): Target | null {
    const all = this.targets.filter((t) => t.ready && this.near(t) && (t.kind !== "vault" || this.vaultOpen));
    return all.length ? all.reduce((a, b) => far(this.hero, b) < far(this.hero, a) ? b : a) : null;
  }
  private fits(weight: number): boolean {
    return this.weight + weight <= this.bag + 0.01;
  }
  private of(does: Does, can = true, label = BUTTONS[does][1]): Button {
    return { does, icon: BUTTONS[does][0], label, can, progress: 0 };
  }
  private choose(input: Pressed): Button {
    const h = this.hero, b = this.of.bind(this);
    if (h.hidden) return b("out");
    if (this.lock) return b("tap");
    // (who saw and has not told yet may be silenced, from any side)
    if (this.whom((a) => !!a.doubt, N.reach, input.view)) return b("knock", true, "Faire taire");
    if (this.whom((a) => a.kind !== "walker" && !isHunter(a.kind) && this.behind(a), N.reach, input.view)) return b("knock");
    const stash = this.stashes.some((p) => this.near(p));
    if (stash && (this.carried > 0 || h.carries)) return b("store", !this.seen, this.seen ? "Trop vu" : "Ranger");
    const t = this.target(), room = !t || this.fits(t.weight);
    if (t && room && t.shut) return b("none", false, "Volets clos");
    if (t && room) return b(t.kind === "safe" || t.kind === "vault" || this.locks(t) ? "lock" : t.kind === "burn" ? "light" : t.kind);
    const mark = this.whom((a) => a.purse > 0, N.reach, input.view);
    if (mark && this.behind(mark) && this.fits(PURSE.weight)) return b("pocket");
    if (this.whom((a) => isHunter(a.kind) && this.behind(a), N.reach, input.view)) return b("knock");
    if (!room || mark && !this.fits(PURSE.weight)) return b("none", false, "Sac plein");
    if (stash || this.hides.some((p) => this.near(p, 1))) return b("hide", !this.seen);
    if (this.stones > 0) {
      const to = this.whom((a) => (a.kind !== "walker" || !!a.doubt) && this.clearTo(a), N.sling, input.view);
      if (to) return b("sling", true, `Fronde ${this.stones}`);
    }
    if (mark) return b("pocket", false);
    return b("none", false);
  }
  private locks(t: Target): number {
    return t.kind === "vault" ? 5 : t.part ? PARTS[t.part].lock ?? 0 : t.kind === "safe" ? 3 : 0;
  }
  private clearTo(a: Actor): boolean {
    const h = this.hero;
    return this.people.sees({ ...a, kind: "gendarme", x: h.x, y: h.y, look: Math.atan2(a.y - h.y, a.x - h.x), state: "chase" }, a, 1.5);
  }
  private act(input: Pressed): void {
    const h = this.hero, does = this.button.does, quick = 1 + 0.35 * this.has("quick");
    const begin = (need: number, who: Actor | null, target: Target | null) => void (this.work = { does, t: 0, need: need / quick, who, target });
    switch (does) {
      case "tap":
        return this.tap();
      case "store":
        return this.stores();
      case "hide":
        h.hidden = true, this.events.push("hide");
        return;
      case "out":
        h.hidden = false;
        return;
      case "pocket": {
        const a = this.whom((o) => o.purse > 0, N.reach, input.view);
        return a ? begin(N.work.pocket, a, null) : undefined;
      }
      case "lock": {
        const t = this.target()!, d = LEVELS[this.level], width = d.green * (1 + 0.4 * this.has("green"));
        this.work = null, this.events.push("lock");
        this.lock = { needle: 0, at: 0.3 + this.rng() * 0.5, width, hits: 0, need: this.locks(t), speed: d.needle * (1 - 0.15 * this.has("quick")) };
        return;
      }
      case "burgle":
      case "crate":
      case "loot":
      case "light":
        return begin(N.work[does], null, this.target());
      case "knock": {
        const a = this.whom((o) => !!o.doubt, N.reach, input.view) ?? this.whom((o) => o.kind !== "walker" && this.behind(o), N.reach, input.view);
        if (!a) return;
        h.swing = 1, h.look = Math.atan2(a.y - h.y, a.x - h.x);
        return this.knock(a);
      }
      case "sling": {
        const to = this.whom((a) => (a.kind !== "walker" || !!a.doubt) && this.clearTo(a), N.sling, input.view);
        if (!to) return;
        this.stones--, this.events.push("throw");
        this.shot = { from: { x: h.x, y: h.y }, to, age: 0 };
        return;
      }
    }
  }
  private knock(a: Actor): void {
    this.hero.commotion = N.commotion, this.hero.covered = false;
    this.people.set(a, "down"), a.sees = false, a.gauge = 0, a.doubt = undefined, this.people.say(a, "💫", 3), this.events.push("knock"), this.stir(N.stir.knock);
    if (a.kind !== "thug") this.crime(this.hero);
  }
  private works(dt: number): void {
    const w = this.work, h = this.hero;
    if (!w) return;
    // (a purse is taken while walking behind it; all else stands still)
    if (w.who ? !this.near(w.who, N.reach + 0.6) : h.moves) return void (this.work = null);
    h.wrong = Math.max(h.wrong, 0.1);
    if ((w.t += dt) < w.need) return;
    this.work = null, h.wrong = N.after;
    const t = w.target;
    if (w.who) {
      const value = w.who.purse;
      w.who.purse = 0, w.who.wait = w.who.rich ? N.again * 1.5 : N.purse;
      this.gain(value, PURSE.weight, w.who);
      this.count("pockets");
      if (w.who.rich) this.messages.push("La bourse du riche !");
    } else if (t!.kind === "burn") {
      t!.ready = false, t!.wait = N.again, this.events.push("fire"), this.count("fires");
      this.fire = { x: t!.x, y: t!.y, left: N.fire, block: this.blockOf(t!) };
      this.stir(N.stir.fire);
      for (const a of this.actors) {
        if (!isHunter(a.kind) || a.sees || a.state === "down" || far(a, t!) > N.drawn) continue;
        this.people.set(a, "look"), a.spot = this.round(t!, 2), a.clock = -N.fire, this.people.say(a, "🔥");
      }
      this.crime(t!);
    } else {
      t!.ready = false, t!.wait = N.again;
      this.gain(t!.value, t!.weight);
      this.empties(t!);
      if (t!.kind === "burgle") {
        if (t!.someone) this.messages.push("Il y avait quelqu'un ! « Au voleur ! »"), this.raise(t!);
      }
      if (t!.kind === "loot") this.count("lair");
      if (t!.kind === "crate") this.crates++;
      // (seen while doing it: the law is told, whatever the gauge)
      if (this.seen) this.crime(t!);
    }
  }
  /** All of a house taken: its prize. */
  private empties(t: Target): void {
    const site = this.sites[t.site];
    if (!site || this.rank < 2 || site.parts.some((p) => p.ready && p.rank <= this.rank)) return;
    site.emptied = true, this.carried += N.emptied, this.count("homes");
    this.messages.push(`${site.name} : tout est pris ! +${N.emptied}`);
  }
  private blockOf(p: Spot): Block {
    return this.grand.blocks.reduce((a, b) => far(b.door, p) < far(a.door, p) ? b : a);
  }
  /** Money in the bag: times the combo, which grows with each take nobody sees. */
  private gain(value: number, weight: number, victim?: Actor): void {
    const times = this.combo * this.pays, got = Math.round(value * times / 5) * 5, watched = this.actors.some((a) => a !== victim && a.sees && a.kind !== "walker");
    this.carried += got, this.weight += weight, this.takes++, this.events.push("take");
    this.messages.push(`+${got}${times > 1 ? ` (×${String(Math.round(times * 100) / 100).replace(".", ",")})` : ""}`);
    this.stir(N.stir.take);
    if (!watched) this.combo = Math.min(N.most, this.combo + N.combo), this.best = Math.max(this.best, this.combo), this.count("combo", this.combo);
  }
  /** A dare moves on; `to`: its new measure, else one more. Those « unseen » count only what nobody saw. */
  private count(id: DareId, to?: number): void {
    const d = this.dares.find((o) => o.id === id && !o.done);
    if (!d) return;
    if ((id === "safes" || id === "lair" || id === "pockets") && this.seen) return;
    d.have = to === undefined ? d.have + 1 : Math.max(d.have, to);
    if (d.have < d.need) return;
    d.done = true, d.have = d.need, this.banked += N.dare, this.events.push("dare"), this.messages.push(`Défi réussi : ${d.says} (+${N.dare}) ★`);
  }
  private turns(dt: number): void {
    const l = this.lock;
    if (!l) return;
    if (this.hero.moves || !this.target()) return void (this.lock = null);
    l.needle = (l.needle + l.speed * dt) % 1;
    this.hero.wrong = Math.max(this.hero.wrong, 0.1);
  }
  private tap(): void {
    const l = this.lock!, t = this.target()!;
    if ((l.needle - l.at + 1) % 1 > l.width) {
      l.hits = Math.max(0, l.hits - 1), this.events.push("miss"), this.stir(N.stir.miss);
      for (const a of this.actors) if (a.kind !== "walker" && a.state === "round" && far(a, this.hero) < N.noise * this.scale) this.people.set(a, "look"), a.spot = { x: this.hero.x, y: this.hero.y }, this.people.say(a, "❓");
      return;
    }
    l.hits++, this.events.push("tap");
    l.at = (l.needle + 0.3 + this.rng() * 0.4) % 1;
    if (l.hits < l.need) return;
    this.lock = null, this.hero.wrong = N.after, t.ready = false;
    if (t.kind === "vault") {
      this.hero.carries = "vault", this.events.push("coup"), this.wanted = Math.max(this.wanted, N.alarm), this.peak = Math.max(this.peak, this.wanted), this.unseen = 0, this.events.push("wanted");
      this.lastSeen = { x: t.x, y: t.y }, this.alert(this.hero, 20), this.messages.push("Le magot ! Porte-le à une planque !");
      return;
    }
    t.wait = N.again, this.gain(t.value, t.weight), this.empties(t);
    if (t.kind === "safe") this.count("safes");
    if (this.seen) this.crime(t);
  }
  private stores(): void {
    const h = this.hero, won = h.carries === "vault";
    const got = this.atStake;
    this.banked += got, this.carried = 0, this.weight = 0, this.events.push("store");
    if (this.has("sling")) this.stones = N.stones;
    if (won) {
      this.banked += N.prize, h.carries = "", this.wanted = 0, this.over = "won", this.events.push("victory"), this.messages.push("Le Grand Coup est réussi !");
      return;
    }
    this.messages.push(`À l'abri : +${got}`);
    this.count("haul", got);
    for (; this.crates > 0; this.crates--) this.count("crates");
    this.grows();
  }
  /** The money put away passes steps: a power each, more gendarmes on their rounds, at the goal the vault. */
  private grows(): void {
    for (let next = this.nextStep; next !== null && this.banked >= next; next = this.nextStep) {
      this.steps++, this.due++;
      this.joins(this.steps);
    }
    if (this.due > 0 && !this.choice) this.due--, this.offer();
    if (!this.vaultOpen && this.banked >= this.goalMoney) {
      this.vaultOpen = true, this.targets.find((t) => t.kind === "vault")!.ready = true, this.events.push("open");
      this.messages.push("Le grand coffre est ouvert !");
      const posts = about(this.grand, this.vault.door, 5).filter((p) => far(p, this.vault.door) > 2);
      for (let k = 0; k < LEVELS[this.level].guards && posts.length; k++) {
        const pick = () => posts[Math.floor(this.rng() * posts.length)], from = pick();
        this.actors.push(this.people.make("guard", from, this.rng() * 6.28, { way: this.people.round([from, pick()]) }));
      }
    }
  }
  /** At each step of money the night gets harder: a new rank opens its jobs, new hunters, more eyes. */
  private joins(step: number): void {
    for (const l of this.later) if (l.step === step) this.actors.push(l.actor);
    if (step < RANKS.length) {
      for (const t of this.targets) if (t.rank === this.rank && !this.loose(t) && t.kind !== "vault") t.ready = true;
      this.stocks();
    }
    if (LEVELS[this.level].more.includes(step)) this.actors.push(this.patrol(this.away(this.hero, N.from)));
    const kind = ([, , "runner", "sentinel", "plain", "runner"] as (Kind | undefined)[])[step];
    if (!kind) return;
    if (kind === "sentinel") {
      // one over each of two gathering places
      for (const c of this.crowds.slice(0, 2)) {
        const all = about(this.grand, c, 6).filter((p) => far(p, c) >= 4.5), p = all.length ? all[Math.floor(this.rng() * all.length)] : c;
        const base = Math.atan2(c.y - p.y, c.x - p.x);
        this.actors.push(this.people.make("sentinel", p, base, { post: { base, swing: 0, every: 12, away: 0, phase: this.rng() * 12 } }));
      }
    } else this.actors.push(this.patrol(this.away(this.hero, N.from), {}, kind));
  }
  private flies(dt: number): void {
    const s = this.shot;
    if (!s) return;
    const was = s.age;
    s.age += dt;
    if (was < FLIES && s.age >= FLIES && this.actors.includes(s.to as Actor)) this.knock(s.to as Actor);
    if (s.age > FLIES + 0.2) this.shot = null;
  }
  /** Targets and purses come back; homes are left and come back to; a gendarme moves its round near the hero. */
  private renews(dt: number): void {
    for (const t of this.targets) {
      if (t.ready || t.kind === "vault" || t.rank > this.rank || (t.wait -= dt) > 0 || far(t, this.hero) < 8 * this.scale) continue;
      if (this.loose(t) && this.stocked(t) >= this.stock(t)) continue;
      // (a house comes back whole, once all of it has waited)
      if (t.site >= 0 && this.sites[t.site].parts.some((p) => !p.ready && p.wait > 0)) continue;
      t.ready = true, t.someone = (t.part === "window" || t.kind === "burgle" && !t.part) && this.rng() < N.home;
      if (t.site >= 0) this.sites[t.site].emptied = false;
    }
    for (const a of this.actors) if (a.kind === "walker" && !a.purse && (a.wait -= dt) <= 0) a.purse = a.rich ? N.rich : PURSE.value;
    if ((this.moves -= dt) <= 0) {
      this.moves = N.moves;
      for (const t of this.targets) if (t.kind === "burgle" && (!t.part || t.part === "window") && !(this.near(t, 3))) t.someone = this.rng() < N.home;
    }
    if ((this.shifts -= dt) > 0 || this.wanted) return;
    this.shifts = 12;
    // (never an empty quiet: the farthest calm gendarme comes to do its round about here)
    const calm = this.actors.filter((a) => a.kind === "gendarme" && !a.extra && a.state === "round");
    if (calm.length < 2) return;
    const a = calm.reduce((x, y) => far(y, this.hero) > far(x, this.hero) ? y : x);
    a.way = this.people.round([this.round(a, 2), this.round(this.hero, 12), this.round(this.hero, 16)]), a.at = 0;
  }

  // ---- what is seen, the law

  /** Something was done there: a gendarme or a guard who sees it tells at once, a passer-by stares first. */
  private crime(at: Spot): void {
    const h = this.hero, sees = (a: Actor) => a.state !== "down" && this.people.sees(a, h, this.wide);
    if (this.actors.some((a) => isLaw(a.kind) && (a.job || !h.covered) && sees(a))) return this.raise(at);
    if (this.has("ghost") || h.covered) return;
    const who = this.actors.filter((a) => a.kind === "walker" && !a.doubt && sees(a));
    if (who.length) this.suspects(who.reduce((a, b) => far(b, h) < far(a, h) ? b : a));
  }
  /** `from`: where one is said to be. */
  private raise(at: Spot, from: Spot = this.hero): void {
    if (this.told > 0 || this.safe > 0) return;
    this.told = N.once;
    this.wanted = Math.min(5, this.wanted + 1), this.peak = Math.max(this.peak, this.wanted), this.unseen = 0, this.combo = 1;
    this.lastSeen = { x: from.x, y: from.y };
    this.events.push("seen", "wanted"), this.stir(N.stir.seen), this.alert(at, this.wanted > 1 ? 16 : 10);
  }
  private alert(at: Spot, reach: number): void {
    const all = this.actors.filter((a) => isHunter(a.kind) && a.state !== "down");
    // (the nearest always comes, however far)
    const first = all.length ? all.reduce((a, b) => far(b, at) < far(a, at) ? b : a) : null;
    for (const a of all) if (a === first || far(a, at) < reach * this.scale) this.people.set(a, "look"), a.clock = 0, a.spot = { x: at.x, y: at.y }, this.people.say(a, "❗");
  }
  private law(dt: number): void {
    const h = this.hero, police = this.actors.filter((a) => isLaw(a.kind) && a.state !== "down");
    // (a dog drags one out of a bush)
    const holds = this.safe <= 0 && !h.covered && !h.dashing && police.some((a) => a.state === "chase" && (!h.hidden || a.kind === "dog" && a.sees) && far(a, h) < N.grab * this.scale);
    if (holds) h.hidden = false;
    h.held = holds ? h.held + dt / LEVELS[this.level].grab : Math.max(0, h.held - dt * 2);
    if (h.held >= 1) return this.smoke > 0 ? this.vanishes() : this.arrest();
    const extras = this.actors.filter((a) => a.extra), want = N.extras[this.wanted] + N.hunt[this.mood];
    this.comes -= dt;
    if (extras.length < want && this.comes <= 0) {
      this.comes = N.comes;
      const next = N.pack[extras.length % N.pack.length], opens: Partial<Record<Kind, number>> = { dog: 2, runner: 3, plain: 5 };
      this.actors.push(this.patrol(this.away(h, N.from), { extra: true, state: "look", spot: { ...this.lastSeen }, emoji: "❗", said: 2 }, this.mood === 3 || this.rank >= (opens[next] ?? 1) ? next : "gendarme"));
    } else if (extras.length > want) {
      const gone = extras.find((a) => !a.sees && far(a, h) > 9 * this.scale);
      if (gone) this.actors.splice(this.actors.indexOf(gone), 1);
    }
    if (!this.wanted) return;
    if (police.some((a) => a.sees)) this.unseen = 0, this.lastSeen = { x: h.x, y: h.y };
    else if ((this.unseen += dt) >= (h.hidden ? N.hidden : h.covered ? N.covered : N.calm)) {
      this.wanted--, this.unseen = 0, this.events.push("calm");
      if (this.wanted) return;
      if (this.peak >= N.alarm) this.count("escape");
      this.peak = 0;
      for (const a of this.actors) if (a.state === "chase") this.people.set(a, "look");
      this.messages.push("Ils ont perdu ta trace.");
    }
  }
  /** They search: the hero is out of sight long enough. */
  get searched(): boolean {
    return this.wanted > 0 && this.unseen >= N.search;
  }
  private vanishes(): void {
    this.smoke--, this.hero.held = 0, this.safe = 1.5, this.events.push("smoke"), this.messages.push("Fumigène ! File !");
    for (const a of this.actors) {
      if (a.kind === "walker" || far(a, this.hero) > 6 * this.scale) continue;
      this.people.set(a, "down"), a.clock = N.down[a.kind] - 3.5, this.people.say(a, "😵", 3);
    }
  }
  private arrest(): void {
    const h = this.hero, lost = this.carried;
    // (the quarter breathes again: told first, the arrest after it)
    this.tension = Math.min(this.tension, 30), this.moody();
    this.arrests++, this.events.push("arrest"), this.messages.push(lost ? `Arrêté ! Le sac est perdu (${lost}).` : "Arrêté !");
    if (h.carries === "vault") this.targets.find((t) => t.kind === "vault")!.ready = true;
    for (const a of this.actors) if (a.doubt) this.settles(a);
    this.carried = this.weight = 0, this.combo = 1, h.commotion = 0, this.wanted = 0, this.peak = this.unseen = 0, this.work = this.lock = null, this.crates = 0;
    this.safe = N.safe;
    this.actors = this.actors.filter((a) => !a.extra);
    for (const a of this.actors) if (a.kind !== "walker" && !a.with) Object.assign(a, { x: a.way[0].x, y: a.way[0].y, at: 0, state: "round", gauge: 0, sees: false });
    const clear = (p: Spot) => Math.min(99, ...this.actors.filter((a) => isHunter(a.kind)).map((a) => far(a, p)));
    const to = this.stashes.reduce((a, b) => clear(b) > clear(a) ? b : a);
    Object.assign(h, to, { z: this.people.ground(to.x, to.y), hidden: false, carries: "", held: 0, wrong: 0 });
    if (this.arrests >= this.lives) this.over = "lost", this.events.push("defeat");
  }

  // ---- what the others do

  private acts(a: Actor, dt: number): void {
    const p = this.people, h = this.hero, d = LEVELS[this.level];
    a.clock += dt, a.said -= dt, a.goes = 0;
    a.z += (p.ground(a.x, a.y) - a.z) * (1 - Math.exp(-14 * dt));
    a.sees = false;
    if (a.state === "down") {
      if (a.clock > N.down[a.kind]) p.set(a, "round");
      return;
    }
    const wide = this.wide * (1 + N.loaded * this.load), police = isLaw(a.kind), fooled = h.covered && !a.job;
    a.sees = !h.hidden && !fooled && this.safe <= 0 && (p.sees(a, h, wide) || isHunter(a.kind) && this.wanted > 0 && far(a, h) < N.felt * this.scale);
    if (a.fooled && (a.fooled = Math.max(0, a.fooled - dt)) > 0) a.sees = false;
    // (a dog smells a wanted one, bush or wall; a crowd or a fire puts it off)
    const leashed = a.tied && far(a, a.way[0]) > 8 * this.scale;
    if (a.kind === "dog" && this.wanted && !leashed && !h.covered && !this.fire && this.safe <= 0 && far(a, h) < N.smell * this.scale) {
      a.sees = true;
      if (a.state !== "chase") p.set(a, "chase"), a.spot = { x: h.x, y: h.y }, p.say(a, "🐾");
    }
    // (plain clothes: known once close, or once after one)
    if (a.kind === "plain" && !a.known && (far(a, h) < 2.2 * this.scale || a.state === "chase")) a.known = true, p.say(a, "🕵️", 2.5);
    if (a.doubt) return this.witness(a, dt);
    this.judges(a, police, dt);
    switch (a.state) {
      case "round": {
        if (a.with) return this.escorts(a, dt);
        if (a.post) {
          if (far(a, a.way[0]) > 0.3) return void p.go(a, a.way[0], N.round, dt);
          const o = a.post, t = (this.time + o.phase) % o.every;
          // (a sentinel turns all round, slowly)
          return p.turn(a, a.kind === "sentinel" ? o.base + (this.time + o.phase) * 0.55 : t < o.every - o.away ? o.base : o.base + o.swing, dt, 4);
        }
        if (a.kind !== "thug") return p.keep(a, (a.kind === "walker" || a.kind === "plain" ? N.walker : N.round) * d.speed, dt, a.kind === "walker" ? 3 : 1.5);
        if (far(a, a.way[0]) > 0.3) p.go(a, a.way[0], N.round, dt);
        // (a thug looks away from its loot, and slowly about)
        else p.turn(a, Math.atan2(a.y - a.spot.y, a.x - a.spot.x) + Math.sin(this.time * 0.6 + a.way[0].x) * 1.1, dt, 2);
        return;
      }
      case "look": {
        const there = p.go(a, a.spot, N.check * d.speed, dt);
        if (there) a.look += 2.2 * dt;
        if (a.clock <= (there ? 3.5 : 15)) return;
        if (this.wanted && isHunter(a.kind)) a.spot = this.round(this.lastSeen, 9), a.clock = 0;
        else p.set(a, "round");
        return;
      }
      case "chase": {
        if (a.kind === "thug") {
          if (h.hidden || far(h, a.way[0]) > 9 * this.scale) return p.set(a, "round");
          p.go(a, h, N.thug * d.speed, dt);
          if (!h.dashing && far(a, h) < N.grab * this.scale) this.robbed(a);
          return;
        }
        if (!this.wanted || a.tied && far(a, a.way[0]) > 8 * this.scale) return p.set(a, a.tied ? "round" : "look");
        if (a.sees) a.spot = { x: h.x, y: h.y };
        if (a.kind === "runner") {
          a.breath = (a.breath ?? 0) + dt;
          if (a.breath > N.burst) a.breath = -N.breath, p.say(a, "🥵", N.breath);
          if (a.breath < 0) return;
        }
        const pace = a.kind === "runner" ? N.sprint : a.kind === "dog" ? N.hound : N.chase[this.wanted];
        const there = p.go(a, a.spot, pace * d.speed, dt);
        if (a.sees) p.turn(a, Math.atan2(h.y - a.y, h.x - a.x), dt, 8);
        else if (there) p.set(a, "look");
        return;
      }
    }
  }
  /** A bodyguard by its rich one: the one behind looks back now and then. */
  private escorts(a: Actor, dt: number): void {
    const { who, ahead, side } = a.with!, c = Math.cos(who.look), n = Math.sin(who.look);
    let to = { x: who.x + c * ahead - n * side, y: who.y + n * ahead + c * side };
    if (!this.grand.inside.has(tileAt(this.grand.made.grid, to.x, to.y))) to = who;
    if (far(a, to) > 0.25 && far(a, who) > 0.5) this.people.go(a, to, N.walker * 1.6, dt);
    const back = ahead < 0 && this.time % 6 > 3.5;
    this.people.turn(a, back ? who.look + Math.PI : who.look + side * 0.4, dt, 4);
  }
  /** Its gauge: a wrong seen for long enough tells; a wanted one seen is chased. */
  private judges(a: Actor, police: boolean, dt: number): void {
    const h = this.hero, d = LEVELS[this.level], known = police && this.wanted > 0;
    if (a.state === "chase") return void (a.gauge = 1);
    const trespass = a.kind === "thug" || a.kind === "guard" && this.vaultOpen && far(h, this.vault.door) < 3.5 * this.scale;
    const bad = known || trespass || h.wrong > 0 && (police || a.kind === "walker" && !this.has("ghost") && this.work?.who !== a);
    if (!a.sees || !bad) return void (a.gauge = Math.max(0, a.gauge - dt * 0.8));
    if (!a.gauge && !known) this.events.push("spot");
    const need = known ? N.knows : d.notice * (a.kind === "walker" ? 1.3 : 1) * (this.has("coat") ? 2 : 1);
    if ((a.gauge += dt / need) < 1) return;
    a.gauge = 1, this.people.say(a, "❗");
    if (a.kind === "walker") this.suspects(a);
    else if (a.kind === "thug") {
      for (const o of this.actors) if (o.kind === "thug" && o.state !== "down" && far(o, a) < 6 * this.scale) this.people.set(o, "chase"), this.people.say(o, "❗");
      this.combo = 1;
    } else {
      if (!known) this.messages.push("Pris sur le fait !"), this.raise(h);
      if (!this.wanted) return;
      // (who keeps a post shouts, and the hunters come)
      if (a.post || a.with) {
        a.gauge = 0.5;
        if (known) this.alert(h, 12);
      } else this.people.set(a, "chase"), a.spot = { x: h.x, y: h.y };
    }
  }
  /** Caught by a gang: a share of the bag is theirs. */
  private robbed(a: Actor): void {
    if (this.safe > 0) return;
    const lost = Math.round(this.carried * N.robbed);
    this.carried -= lost, this.weight *= 1 - N.robbed, this.safe = 2, this.work = this.lock = null, this.combo = 1, this.events.push("robbed");
    this.messages.push(lost ? `La bande te prend ${lost} !` : "La bande te chasse !");
    for (const o of this.actors) if (o.kind === "thug" && o.state === "chase") this.people.set(o, "round");
    this.people.say(a, "😠", 2);
  }

  // ---- what leads the player

  private aim(): Goal {
    const h = this.hero, on = (p: Spot, says: string, what?: Goal["what"]): Goal => ({ x: p.x, y: p.y, z: this.people.ground(p.x, p.y), says, ...(what && { what }) });
    const police = this.actors.filter((a) => isHunter(a.kind) && a.state !== "down" || a.kind === "guard" && a.state !== "down");
    const danger = (p: Spot) => police.some((a) => far(a, p) < 6 * this.scale);
    const nearest = (all: Spot[]) => all.reduce((a, b) => far(h, b) + (danger(b) ? 15 : 0) < far(h, a) + (danger(a) ? 15 : 0) ? b : a);
    if (h.carries === "vault") return on(nearest(this.stashes), "Le magot à une planque !", "home");
    if (this.wanted) return on(nearest([...this.stashes, ...this.hides]), h.hidden ? "Reste caché." : h.covered ? "Couvert par la foule : reste là." : this.searched ? "Ils cherchent : reste hors de vue." : "Sors de leur vue, ou cache-toi.", "out");
    const next = this.nextStep, ready = this.carried * (1 + N.full * this.load);
    if (this.carried && (this.load >= 0.7 || next !== null && this.carried >= 300 && this.banked + ready >= next || !this.vaultOpen && this.banked + ready >= this.goalMoney)) {
      return on(nearest(this.stashes), this.load >= 0.7 ? "Sac lourd : range à une planque." : "Range ton butin à la planque.", "home");
    }
    // (the kind followed in the notebook comes first: the nearest of it)
    const shown = (o: Target | Actor) => !("value" in o && o.shut) && !this.hidden.has("value" in o ? jobOf(o) : o.rich ? "crowd" : "pocket");
    const all: (Target | Actor)[] = [...this.targets.filter((t) => t.ready && (t.value || this.follow === "fire") && this.fits(t.weight)), ...this.actors.filter((a) => a.purse > 0 && a.state !== "down")].filter(shown);
    const followed = this.follow ? all.filter((o) => ("value" in o ? jobOf(o) : o.rich ? "crowd" : "pocket") === this.follow) : [];
    if (this.vaultOpen && !followed.length) return on(this.vault.door, "Le grand coffre !", "take");
    // (else the best worth for its way; the arrow holds on to its choice unless another is much better)
    const worth = (o: Target | Actor) => (o === this.aimed ? 1.6 : 1) * ("value" in o ? (o.value + (o.kind === "burgle" && o.someone ? -60 : 0)) / (1 + 0.3 * o.danger) : o.purse * 1.4) / (far(h, o) + 5) / (danger(o) ? 3 : 1);
    if (!all.length) return on(nearest(this.stashes), "Range ton butin.", "home");
    const best = followed.length ? followed.reduce((a, b) => far(h, b) < far(h, a) ? b : a) : all.reduce((a, b) => worth(b) > worth(a) ? b : a);
    this.aimed = best;
    if (!("value" in best)) return on(best, "Fais les poches, par derrière.", "person");
    return on(best, `${best.name} : ${best.value}${best.who ? ` (${best.who})` : ""}`, best.kind === "loot" ? "boss" : "take");
  }

  /** The card at the end. */
  sum(): Sum {
    const won = this.over === "won", dares = this.dares.filter((d) => d.done).length;
    return {
      won, stars: won ? 1 + (dares >= 2 ? 1 : 0) + (this.arrests ? 0 : 1) : 0, money: this.banked, arrests: this.arrests, takes: this.takes, dares, best: this.best,
      score: Math.round(this.banked * (1 + N.perDare * dares) * (1 + this.grand.shine / 100) * N.points[this.level]),
    };
  }
}

/*
 * For the page (city/view.ts, panel.ts, ending.ts).
 *
 * Calls (unchanged): `step(dt, {dx, dy, press, view?})`, `toggleRun()`, `leap(dx, dy)`, `pick(id)` while `choice` is set.
 * Ranks (fourth pass): `rank` 1..5 (table.ts RANKS, JOBS, jobOf); closed things are simply not `ready` and their people not
 * in `actors`. The page sets `reading` (the notebook: the town waits), `hidden` (kinds off the map) and `follow`.
 *
 * Already there, to keep: `targets` ready ones, `actors`, `stashes`, `hides`, `fire`, `shot`, `hero`, `button`, `lock` (now also
 * the safes of houses and the showcase; `need` dots), `goal`, `banked` / `goalMoney` / `nextStep`, `dares`, `powers`, `sum()`.
 *
 * NEW, to draw and show:
 *  1. Burglary places: `sites` (id, x, y, name, parts: Target[], emptied). Each part is a ready target of kind "burgle" with
 *     `part` ("window" | "till" | "cellar" | "shed" | "safe"), `site`, its own `icon`, `name`, `value`, `weight`. Use
 *     `t.icon` / `t.name` / `t.weight` for every target (not TARGETS[kind]); value chip per part, a small prop per part, the
 *     name of the house at (x, y) with "2/5 pris"; all taken pays N.emptied (a message says it).
 *  2. Danger of each target: `t.danger` 0..3 (0 green "Libre", 1 yellow, 2 orange, 3 red) and `t.who` ("🪟 Voisin à la
 *     fenêtre · 🐕 Chien"), updated by the rules; `t.crowd`: it stands in a crowd (hunters do not see there). `goal.says` names
 *     who watches the place pointed at.
 *  3. Posts: actors with `post` (neighbour, job watchers, dogs, sentinels) stand and turn: their cones show when to go.
 *     Kinds "neighbour" and "bodyguard" have cones too; rich walker `rich` (gold hat, its `purse` shown large: N.rich),
 *     bodyguards `with` it.
 *  4. Crowds: `crowds` (x, y, radius, name, job, how): a ground circle and a name sign ("Le marché"), stalls or tables, its
 *     `how` as a line when near. Targets of parts "market" (till) and "showcase" sit there. `hero.covered`: show it clearly
 *     (hero tinted / faded ring, a sign "Couvert par la foule", gauges stop); lost while running, dashing, striking
 *     (`hero.commotion` > 0: "On te remarque !").
 *  5. Hunters: HUNTERS[kind] (icon, name, look, counter — French) gives each its look and a card the first time it appears
 *     (the rules also push the message). runner: orange képi, emoji 🥵 while out of breath; dog: low brown body on four
 *     legs, draw a smell circle N.smell × scale when wanted; sentinel: tall hat, long narrow cone; watchman: lantern;
 *     plain: draw exactly as a walker AND NO CONE, gauge or arrow until `a.known` or `a.gauge` > 0, then mark it (🕵️) for
 *     good; thug as before. isLaw(kind) / isHunter(kind) say who counts for arrows at the screen's edge.
 *  7. Tension (fifth pass): `tension` 0..100, `mood` 0..3 (table.ts MOODS), `pays`, `wide`; events "tense", "eased", "spot",
 *     "shout". Walkers: `doubt` "stare" | "shout" | "fetch", `since`. Targets `shut` (shutters). The page sets `cones`.
 *  6. At risk, large: `atRisk` ("tu perds X si on t'attrape"), `atStake` (what putting away now pays), `combo`, bag `load`.
 *     `wanted` 0..5 as before.
 */
