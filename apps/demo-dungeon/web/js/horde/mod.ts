/// <reference lib="dom" />
/** « Sept âges, une nuit »: the game on the page. The rules (night.ts), their picture (stage.ts), what lies over it (hud.ts), the thread of the engine are put together here. */
import { FOLK } from "../beasts/catalog.ts";
import { kitDecksOf } from "../decks/ground.ts";
import type { Event as Sound } from "../noise.ts";
import type { Mount, SideHost, SideRun } from "../others/types.ts";
import { THIRD_SCALE } from "../shared/third.ts";
import type { HordeAsk, HordeTold } from "./hordeWorker.ts";
import { Hud } from "./hud.ts";
import { Input } from "./input.ts";
import { Night, type NightEvent } from "./night.ts";
import { type Plan, planOf } from "./plan.ts";
import { Stage } from "./stage.ts";
import { GIVES, PICKS } from "./table.ts";

/** Ms between two pictures at least; seconds of one step of the rules at most. */
const FASTEST = 10, STEP = 1 / 30;
/** What is heard, how long until the same is heard again (s), and how far the view shakes. */
const HEARD: Partial<Record<NightEvent, [Sound, number, number?]>> = {
  hit: ["hit", 0.16], kill: ["kill", 0.22], hurt: ["hurt", 0.25, 0.22], gem: ["take", 0.07], level: ["level", 0.5], fell: ["blast", 0.5, 0.4], wave: ["splash", 0.5], blast: ["fix", 0.9], call: ["gift", 1], tick: ["beat", 0.4],
  boss: ["seen", 1, 0.3], slam: ["blast", 0.25, 0.25], passed: ["boss", 1, 0.5], age: ["relic", 1], won: ["won", 1], lost: ["lost", 1], row: ["quick", 0.5], rush: ["low", 1], alarm: ["low", 4], heal: ["loot", 0.3],
  raise: ["build", 0.3, 0.25], heart: ["low", 3], warn: ["seen", 3],
  take: ["take", 0.3], drop: ["fix", 0.3], broke: ["blast", 0.5, 0.25], refused: ["low", 0.6], bonus: ["quick", 1.2], storm: ["blast", 0.5, 0.35], surge: ["splash", 0.5, 0.4], freeze: ["relic", 1], magnet: ["gift", 1], aura: ["relic", 1], fury: ["boss", 1, 0.2],
};
/** Seconds between the end of the night and its card. */
const ENDS = { won: 5, lost: 1.8 };

class Game implements SideRun {
  private plan!: Plan;
  private night: Night | null = null;
  private stage: Stage | null = null;
  private input: Input | null = null;
  /** The town was asked to grow, its answer is not here yet. */
  private growing = false;
  private hud: Hud;
  private worker: Worker;
  private asked = 0;
  private was = 0;
  private held = false;
  private away = false;
  /** One plays: the card of the start is gone. */
  private open = false;
  private ended = -1;
  private sparkled = 0;
  private figures: Extract<HordeTold, { figures: unknown }>[] = [];
  private restarts = false;
  private last = new Map<NightEvent, number>();
  private stop = new AbortController();
  /** Ms of the longest picture, and since when it is told (the trial script reads them). */
  worst = 0;

  constructor(private host: SideHost) {
    this.hud = new Hud(host.root, { ready: () => this.night?.ready(), pause: (on) => this.pause(on), use: () => this.uses(), strike: (on) => this.strikes(on), play: () => this.play(), again: () => this.again(), other: () => this.other(), menu: () => host.leave() });
    const { signal } = this.stop;
    document.addEventListener("keydown", (e) => this.key(e), { signal }), document.addEventListener("keyup", (e) => e.code === "Space" && this.strikes(false), { signal }), addEventListener("blur", () => this.strikes(false), { signal }), addEventListener("resize", () => (this.stage?.size(), this.wakes()), { signal });
    this.worker = host.worker();
    this.worker.onmessage = ({ data }: MessageEvent<HordeTold>) => this.told(data);
    this.worker.onerror = (e) => (console.error(e), this.hud.failed(e.message));
    this.surprise();
    // the trial script (?trial only) reads the game from here, as main.ts does for the page
    if (new URLSearchParams(location.search).has("trial")) (globalThis as unknown as Record<string, unknown>).horde = this;
  }
  private get third(): boolean {
    return !!this.host.third || this.host.track === "3d";
  }
  private ask(a: HordeAsk): void {
    this.worker.postMessage(a);
  }
  /** A new surprise: its card, while its drawings come. */
  private surprise(): void {
    const seed = 1 + Math.floor(Math.random() * 1e6), { arena } = this.host;
    this.drop(), this.figures = [], this.restarts = false, this.plan = planOf(seed, arena), this.hud.start(arena?.name);
    const decks = kitDecksOf(this.plan.decks);
    this.ask({ open: { seed, arena, from: Object.fromEntries(decks.map((id) => [id, this.host.url(`api/deck/${id}.json`)])), whole: this.third } });
  }
  /** The night that was shown is gone. */
  private drop(): void {
    this.growing = false, this.hud.clear();
    this.input?.close(), this.input = null;
    this.stage?.canvas.remove(), this.stage?.dispose(), this.stage = null, this.night = null;
    this.last.clear(), this.ended = -1, this.held = this.open = false;
  }
  /** The town is there, empty: its night and its picture. */
  private ready({ heart, land, mesh }: Extract<HordeTold, { ready: unknown }>["ready"]): void {
    const { track } = this.host, { third } = this;
    this.drop();
    const night = this.night = new Night(this.plan, heart, land, 1 + Math.floor(Math.random() * 1e6), track === "3d" ? "normal" : track, third ? THIRD_SCALE : 1);
    const stage = this.stage = new Stage(this.host, night);
    this.host.root.prepend(stage.canvas), this.input = new Input(stage.canvas, this.hud.stick, stage);
    for (const f of this.figures) stage.swarm.add(f.chapter, f.figures);
    stage.built(mesh), stage.over = true;
    this.was = performance.now();
    if (this.restarts) this.restarts = false, this.play();
    else this.hud.loaded();
    this.wakes();
  }
  private play(): void {
    const { night, stage } = this;
    if (!night || !stage || this.open) return;
    this.open = true, stage.over = false, this.hud.shut(), this.hud.tell(this.plan.chapters[0].name, "Garde le cœur de ta ville", "age", 2.4), this.host.tell("start"), this.wakes();
  }
  private again(): void {
    this.restarts = true, this.hud.shut(), this.ask({ reset: true });
  }
  private other(): void {
    this.surprise();
  }

  private told(t: HordeTold): void {
    if ("share" in t) this.hud.loading(t.share);
    // (a town of a surprise given up meanwhile is not looked at)
    else if ("ready" in t) t.ready.seed === this.plan.seed && this.ready(t.ready);
    else if ("figures" in t) this.figures.push(t), this.stage?.swarm.add(t.chapter, t.figures);
    else if ("shot" in t) this.hud.picture(t.target, t.shot);
    else if ("failed" in t) this.hud.failed(t.failed);
    else this.grown(t.added);
    this.wakes();
  }

  private strikes(on: boolean): void {
    if (this.night) this.night.striking = on, this.night.pressed ||= on;
  }
  /** « Poser » / « Reprendre » the turret. */
  private uses(): void {
    if (this.open && !this.held && this.night) this.night.act(), this.wakes();
  }
  private key(e: KeyboardEvent): void {
    if (e.code === "Space" && this.open && !this.held) return e.preventDefault(), void (e.repeat || this.strikes(true));
    if (e.code === "Escape" && !e.repeat) {
      e.preventDefault();
      if (this.open && !this.night!.over) this.pause(!this.held);
    }
    if (e.code === "Enter" && !this.open && this.night) return e.preventDefault(), this.play();
    if (e.code === "KeyE" && !e.repeat) this.uses();
  }
  private pause(on: boolean): void {
    const { night } = this;
    if (!night || night.over || !this.open) return;
    this.held = on, this.input!.rest(), on ? this.hud.paused(night) : this.hud.shut(), this.wakes();
  }
  /** The town is to grow: the worker has the block ready, it rises while one plays. */
  private grows(): void {
    const { hero, foes } = this.night!, near = [hero.x, hero.y];
    for (let i = 0; i < foes.n; i++) near.push(foes.x[i], foes.y[i]);
    this.growing = true, this.ask({ grow: { near } });
  }
  private grown(added: Extract<HordeTold, { added: unknown }>["added"]): void {
    const { night, stage } = this;
    if (!this.growing || !night || !stage) return;
    this.growing = false;
    if (!added) return night.drop();
    if (!night.raise(added.cells, added.land, added.target)) return;
    const block = night.blocks.at(-1)!;
    stage.built(added.mesh, block);
    this.hud.tell(`Nouvelle bâtisse : ${block.name}`, `Elle donne : ${PICKS[GIVES[block.power]].label}`, "gold small", 2.8);
  }

  /** Pictures are made as long as the page is seen. */
  private wakes(): void {
    if (!this.asked && !this.away && this.night) this.was = performance.now(), this.asked = requestAnimationFrame(this.frame);
  }
  private frame = (now: number): void => {
    this.asked = 0;
    const { night, stage, input, hud } = this;
    if (this.away || !night || !stage || !input) return;
    if (!this.held) this.asked = requestAnimationFrame(this.frame);
    if (now - this.was < FASTEST && !this.held) return;
    const spent = Math.max(0, now - this.was), real = Math.min(0.1, spent / 1000);
    this.was = now, this.worst = Math.max(this.worst, spent);
    const runs = this.open && !this.held;
    let time = runs ? Math.min(real, 0.066) : 0;
    const dt = time, [dx, dy] = stage.way(input.x, input.y);
    for (; time > 1e-6; time -= STEP) night.step(Math.min(time, STEP), dx, dy);
    if (runs) this.happens(real);
    if (runs && night.wants && !this.growing) this.grows();
    hud.update(night, real);
    // what stands rises even as the game waits
    stage.draw(this.open ? dt : real, real, input.x);
    const gate = night.waves.warns && this.open && !night.over && night.passing < 0 ? night.ground.gates[night.waves.gate] : null;
    hud.gate(gate ? stage.seen(gate.x, gate.y, night.ground.height(gate.x, gate.y) + 1) : null);
    hud.marks(this.open && !night.over ? night : null, stage);
  };
  /** What the rules tell is heard, felt and said. */
  private happens(real: number): void {
    const night = this.night!, stage = this.stage!, { hud, host, plan } = this, { events } = night;
    for (const e of events) {
      const [sound, rest, shake] = HEARD[e] ?? [];
      if (sound && night.time - (this.last.get(e) ?? -9) >= rest!) this.last.set(e, night.time), host.tell(sound), shake && stage.shakes(shake);
      if (e === "tick") stage.ticks();
      else if (e === "rush") hud.tell("Ils arrivent !", "", "bad", 1.4);
      else if (e === "rest") hud.tell("Vague finie", "Place tes tourelles, puis Prêt", "small", 3);
      else if (e === "warn" && night.time > 2) hud.tell("Une porte est attaquée", "Suis la lumière rouge", "bad small", 2);
      else if (e === "alarm" && night.alarmed) hud.tell(`On casse : ${night.alarmed.name}`, "", "bad small", 1.8);
      else if (e === "fell") hud.tell("Une bâtisse est cassée", "Elle ne donne plus rien le temps de se réparer", "bad small", 2);
      else if (e === "broke") hud.tell("Une tourelle est détruite", "Elle revient près de sa bâtisse", "bad small", 2);
      else if (e === "refused") hud.tell("Pas ici", "Une tourelle se pose sur un chemin", "bad small", 1.6);
      else if (e === "take") hud.tell("Tourelle en main", "Pose-la sur un chemin", "gold small", 1.6);
      else if (e === "storm" || e === "surge" || e === "freeze" || e === "magnet" || e === "aura" || e === "fury" || e === "heal") {
        // (a heart of an elite heals too: only the great care is named)
        if (e !== "heal" || night.hero.life >= night.hero.whole * 0.5) hud.flash(PICKS[e].color), hud.got(e);
        stage.pulses(e);
      }
      else if (e === "heart") hud.tell("Le cœur est attaqué !", "", "bad small", 1.8);
      else if (e === "row") hud.tell(`${night.row} d’affilée !`, "", "gold small", 1.2);
      else if (e === "boss") hud.bossOf = FOLK[plan.chapters[night.age].folk].name, hud.tell(hud.bossOf, "Sors des marques rouges", "bad", 2.6);
      else if (e === "passed" && night.age + 1 < plan.chapters.length) hud.tell("Le boss est tombé !", `Nouveau paquet : ${plan.chapters[night.age + 1].name}`, "gold", 3);
      else if (e === "age") hud.tell(plan.chapters[night.age].name, `Chapitre ${night.age + 1}`, "age", 2.6);
    }
    events.length = 0;
    if (!night.over) return;
    if (this.ended < 0) this.ended = 0, this.input!.rest();
    const was = this.ended;
    this.ended += real;
    if (night.over === "won" && (this.sparkled -= real) < 0) this.sparkled = 0.28, stage.firework();
    if (was < ENDS[night.over] && this.ended >= ENDS[night.over]) {
      if (night.over === "won") host.won?.();
      const record = host.keep(night.score), best = Math.max(host.best, this.top, night.score);
      this.top = best, hud.ending(night, record, best);
    }
  }
  private top = 0;

  seen(on: boolean): void {
    this.away = !on;
    if (on) return this.wakes();
    cancelAnimationFrame(this.asked), this.asked = 0, this.input?.rest(), this.pause(true);
    // (the picture asked by the pause is not made: the page is away)
    cancelAnimationFrame(this.asked), this.asked = 0;
  }
  close(): void {
    this.away = true, cancelAnimationFrame(this.asked), this.asked = 0;
    this.stop.abort(), this.input?.close(), this.worker.terminate(), this.stage?.dispose();
  }
}
export const mountHorde: Mount = (host) => new Game(host);
