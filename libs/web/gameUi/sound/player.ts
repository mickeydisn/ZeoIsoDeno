/**
 * `Sound` decides what is played (which sound, how loud, how many at once, when the music comes) and knows nothing
 * of the browser: it talks to a `Synth` (engine.ts), so it is tested alone.
 */
import type { GameEvent, Rules } from "@iso-engine/game/types.ts";
import { ambienceMix, OPEN_PLACE, type Place, type Small, smallSounds, type Weather } from "./effects/ambience.ts";
import { SoundBank } from "./render/bank.ts";
import { type ClipName, LOOP_NAMES, type LoopName } from "./catalog.ts";
import { compose } from "./music/compose.ts";
import { Conductor, LONG_SILENCE, TICK_MS } from "./music/conductor.ts";
import { isPiece, type Morceau, piecesFor, planOf } from "./music/piece.ts";
import { INTERFACE_SOUNDS, RECIPES, soundFor, type SoundName, type Tone, TUNES } from "./effects/effects.ts";
import type { Bus, Levels, Synth } from "./engine.ts";
import { loopLevels, type MachineKind, NOW_AND_THEN } from "./effects/scene.ts";
import { type Ground, MAX_STEPS, stepTones } from "./effects/steps.ts";
import { asksOf } from "./music/tones.ts";
import { GESTURE_TOOLS, type ToolGesture, toolHead, type ToolTiers } from "./effects/toolHeads.ts";
import { type Life, muffleHz, NO_LIFE, SONG, wildCalls, wildLevels } from "./effects/wild.ts";

/** Sounds at the same time, loops included, and at most this many of the same one. */
export const MAX_SOUNDS = 24;
export const MAX_SAME = 3;
/** Each repeated sound is played up to this much higher or lower. */
const PITCH = 0.04;
/** And up to this much softer. */
const VOLUME = 0.18;
/** Seconds between two "refused" sounds (a held click asks again and again). */
const ERROR_EVERY = 0.8;
/** The whole game is never louder than this. */
export const MASTER_CEILING = 0.8;
/** The loops that follow the "ambience" volume. */
const AMBIENT: ReadonlySet<LoopName> = new Set<LoopName>(["wind", "river", "crickets", "rain", "downpour", "storm", "leaves", "insects", "village", "hull", "sail"]);
/** Seconds the music stays lower after a sound that matters. */
const DUCK = 5;
const IMPORTANT: ReadonlySet<SoundName> = new Set<SoundName>(["alert", "wolf", "research", "bell", "treeFall"]);
/** At night the music plays this much lower. */
const NIGHT_MUSIC = 0.45;

/** Calls `f` every `ms`; gives back how to stop. */
export type Every = (ms: number, f: () => void) => () => void;
const everyTimer: Every = (ms, f) => {
  const id = setInterval(f, ms);
  return () => clearInterval(id);
};

/** A moment the page has nothing to do; at once where it cannot be told. */
const quiet = (): Promise<void> => new Promise((done) => typeof requestIdleCallback === "function" ? void requestIdleCallback(() => done(), { timeout: 400 }) : done());

export class Sound {
  private synth: Synth | null = null;
  private levels: Levels = { music: 0, ambience: 0, effects: 0, interface: 0 };
  private muted = false;
  private counts = new Map<string, number>();
  private stepping = 0;
  private looping = new Set<LoopName>();
  private near: Partial<Record<MachineKind, number>> = {};
  private power = 0;
  private lastError = -ERROR_EVERY;
  /** The rendered sounds; a name it does not have yet is played as its bip. */
  readonly bank = new SoundBank();
  private air = false;
  private stopTimer: (() => void) | null = null;
  private last = 0;
  private place: Place = OPEN_PLACE;
  private weather: Weather = "clear";
  private night = 0;
  private life: Life = NO_LIFE;
  private tiers: ToolTiers = {};
  private lastDraw = new Map<SoundName, number>();
  private ducked = 0;
  /** The piece asked for; a newer number forgets the older one. */
  private asked = 0;
  private lastPiece = "";
  private readonly music: Conductor;

  /** Where a place of the map is heard, -1 left to 1 right, from its distance in tiles to the player: the view decides. */
  side: (dx: number, dy: number) => number = () => 0;

  /** How high the place is seen from, 0 on the ground to 1: the ambience gets lower and duller. */
  high: () => number = () => 0;

  constructor(private make: () => Synth | null, private every: Every = everyTimer, private random: () => number = Math.random) {
    this.music = new Conductor(random, compose, LONG_SILENCE);
    this.music.track = (url, ended) => this.synth?.track?.(url, ended);
    this.music.workshop = (age, night, ended) => this.piece(age, night, ended);
  }

  /** To call on the player's first gesture: browsers refuse sound before it. */
  unlock(): void {
    if (this.synth) return;
    this.synth = this.make();
    this.apply();
    if (this.air) this.start();
  }

  setVolumes(levels: Levels, muted = false): void {
    const c = (v: number) => Math.min(1, Math.max(0, v));
    this.levels = { music: c(levels.music), ambience: c(levels.ambience), effects: c(levels.effects), interface: c(levels.interface) };
    this.muted = muted;
    this.apply();
  }

  /** In the game world (true) or not: the ambience and the music live only there. */
  ambient(on: boolean): void {
    if (on === this.air) return;
    this.air = on;
    if (on) return this.start();
    this.stopTimer?.();
    this.stopTimer = null;
    this.quiet();
    this.synth?.layers(null);
    this.synth?.stopSamples();
    this.looping.clear();
    this.near = {};
  }

  /** The recorded pieces there are, by age. */
  setRecorded(files: Readonly<Record<string, string>>): void {
    this.music.recorded = files;
  }

  setAge(age: number): void {
    this.music.age = age;
  }

  setWeather(weather: Weather, power = 0): void {
    this.weather = weather;
    this.power = power;
  }

  /** How near (0 to 1) each kind of machine is working. */
  setMachines(near: Partial<Record<MachineKind, number>>): void {
    this.near = near;
    // until the loops are there, the old workshop bip
    if (!this.bank.get("workshop")) this.play("workshop", Math.max(0, ...Object.values(near)));
  }

  /** The rocket: the countdown, the lift-off and the orbit, at the times of the picture. */
  liftoff(countdown: number, climb: number): void {
    // the last five seconds are counted aloud, however long the countdown
    for (let s = Math.max(0, countdown - 5); s < countdown; s++) this.play("countdown", 1, s);
    this.play("rocket", 1, countdown);
    this.play("orbit", 1, countdown + climb);
  }

  /** 0 = full day, 1 = night. */
  setNight(night: number): void {
    const n = Math.min(1, Math.max(0, night));
    this.music.night = n > 0.5;
    if (Math.abs(n - this.night) < 0.02 && n !== 0 && n !== 1) return;
    this.night = n;
    this.apply();
  }

  /** Who and what is alive around (wild.ts). */
  setLife(life: Life): void {
    this.life = life;
  }

  /** The tier of the tool used by each gesture (toolHeads.ts). */
  setTools(tiers: ToolTiers): void {
    this.tiers = tiers;
  }

  /** What is around the place looked at. */
  setPlace(place: Place): void {
    this.place = place;
  }

  /** The rocket leaves: its music. */
  launched(): void {
    if (!this.synth || !this.air) return;
    this.quiet();
    this.music.launch(this.synth.now());
  }

  /** No more music, whatever plays it. */
  private quiet(): void {
    this.asked++;
    this.music.stop();
    this.synth?.stopMusic();
  }

  /** A piece of the Sound Workshop (morceau-*.json) for this age and this hour: its notes are computed, then it plays. */
  private piece(age: number, night: boolean, ended: (failed?: boolean) => void): boolean {
    const { synth } = this, files = this.bank.files, all = Object.values(files).filter(isPiece) as Morceau[];
    if (!synth?.piece || !all.length) return false;
    let mine = piecesFor(all, age, this.weather === "rain" ? "pluie" : night ? "nuit" : "jour");
    if (mine.length > 1) mine = mine.filter((p) => p.id !== this.lastPiece);
    if (!mine.length) return false;
    const p = mine[Math.floor(this.random() * mine.length) % mine.length], plan = planOf(p, Math.floor(this.random() * 1e6)), turn = ++this.asked;
    this.lastPiece = p.id;
    void this.bank.tones(asksOf(plan, files, synth.rate ?? 44100)).then(async (tones) => {
      // its sounds one by one, then the piece with its room, a dozen ms: when no frame waits
      do await quiet();
      while (turn === this.asked && synth.piecePrepare?.(tones));
      await quiet();
      if (turn === this.asked) synth.piece!(plan, tones, files, ended);
    }).catch((e) => {
      console.warn(`Music "${p.nom}" not played:`, e);
      ended(true);
    });
    return true;
  }

  play(name: SoundName, gain = 1, delay = 0, pan = 0): boolean {
    const bus: Bus = INTERFACE_SOUNDS.has(name) ? "interface" : "effects";
    if (!this.synth || !this.heard(bus) || gain <= 0) return false;
    // the countdown is five draws of one bip: it is scheduled at once, so it is not held to three
    const bip = delay ? RECIPES[name].map((t) => ({ ...t, at: (t.at ?? 0) + delay })) : RECIPES[name];
    return this.shot(name, bip, bus, gain, delay, undefined, 1, pan);
  }

  /** A footstep on `ground`; `gain` small for the citizens. */
  step(ground: Ground, gain = 1, pan = 0): boolean {
    if (!this.synth || !this.heard("effects") || gain <= 0 || this.stepping >= MAX_STEPS) return false;
    const name = `step${ground[0].toUpperCase()}${ground.slice(1)}` as SoundName;
    if (!this.shot(name, stepTones(ground, this.random()), "effects", gain, 0, () => this.stepping--, 1, pan)) return false;
    this.stepping++;
    return true;
  }

  /** The sounds of one answer of the rules: each name once, however many events. */
  events(events: readonly GameEvent[], rules?: Rules): void {
    const names = new Set<SoundName>();
    for (const e of events) {
      const n = soundFor(e, rules);
      if (n) names.add(n);
      if (e.type === "gesture" && n === "pick" && e.done) names.add("rockBreak");
      if (e.type === "gesture" && n === "chop" && e.done) names.add("treeFall");
      if ((e.type as string) === "launched") this.launched();
    }
    const now = this.synth?.now() ?? 0;
    if (names.has("error")) {
      if (now - this.lastError < ERROR_EVERY) names.delete("error");
      else this.lastError = now;
    }
    for (const n of names) this.play(n);
    for (const n of names) if (n in GESTURE_TOOLS) this.head(n as ToolGesture);
    if ([...names].some((n) => IMPORTANT.has(n)) && this.synth) this.duck(now + DUCK);
  }

  /** The tool on top of the body of the gesture. */
  private head(gesture: ToolGesture): void {
    const head = toolHead(this.tiers[gesture]);
    if (head && this.heard("effects") && this.bank.get(head.name)) this.shot(head.name, [], "effects", 1, 0, undefined, head.pitch);
  }

  /** The music plays lower until `until`, so what matters is heard. */
  private duck(until: number): void {
    this.ducked = until;
    this.apply();
  }

  /** The rendered sound if it is there, its bip otherwise; refused when too many are already heard. */
  private shot(name: SoundName, tones: readonly Tone[], bus: Bus, gain: number, delay: number, ended: () => void = () => {}, tune = 1, pan = 0): boolean {
    const clip = this.bank.get(name), same = this.counts.get(name) ?? 0;
    let total = this.looping.size;
    for (const n of this.counts.values()) total += n;
    if (!this.synth || (!clip && !tones.length) || total >= MAX_SOUNDS || (same >= MAX_SAME && name !== "countdown")) return false;
    this.counts.set(name, same + 1);
    const done = () => {
      this.counts.set(name, this.counts.get(name)! - 1);
      ended();
    };
    const volume = Math.min(1, gain) * (TUNES.has(name) ? 1 : 1 - VOLUME * this.random());
    if (!clip) this.synth.tones(tones, bus, volume, done);
    else {
      const pitch = TUNES.has(name) ? 1 : 1 + (this.random() * 2 - 1) * PITCH;
      // never the same draw twice in a row
      const last = this.lastDraw.get(name), count = clip.data.length;
      let draw = Math.floor(this.random() * count);
      if (draw === last) draw = (draw + 1) % count;
      this.lastDraw.set(name, draw);
      this.synth.sample(clip, draw, bus, volume, pitch * tune, delay, done, pan);
    }
    return true;
  }

  /** Four times a second while in the world: the music's next notes and the ambience. */
  tick(): void {
    const synth = this.synth;
    if (!synth) return;
    const now = synth.now(), dt = Math.min(0.6, Math.max(0, now - this.last));
    this.last = now;
    if (this.heard("music")) this.music.tick(now, (note, at) => synth.note(note, at));
    synth.pieceTick?.();
    const mix = ambienceMix(this.place, this.weather, this.night);
    const on = this.heard("ambience");
    const has = (n: ClipName) => !!this.bank.get(n);
    // the old noise layers only for what is not rendered yet
    const bare = !(has("wind") && has("river") && has("rain"));
    synth.layers(on && bare ? { wind: has("wind") ? 0 : mix.wind, river: has("river") ? 0 : mix.river, rain: has("rain") ? 0 : mix.rain } : null);
    if (this.ducked && now >= this.ducked) this.duck(0);
    const weather = loopLevels(mix, this.power, this.near), wild = wildLevels(mix, this.life, this.night, now);
    this.loops(synth, { ...weather, ...wild, wind: (weather.wind ?? 0) * (mix.wind ? (wild.wind ?? 0) / mix.wind : 0) });
    synth.muffle?.(muffleHz(this.life.height));
    if (on) for (const c of wildCalls(this.life, this.night, dt, this.random)) if (this.bank.get(c.name)) this.shot(c.name as SoundName, [], "ambience", c.gain, 0, undefined, 1, this.random() * 1.6 - 0.8);
    if (on) for (const s of smallSounds(mix, dt, this.random)) this.ambientSound(s.kind, s.tones);
    for (const [kind, rate] of Object.entries(NOW_AND_THEN) as [keyof typeof NOW_AND_THEN, number][]) {
      const near = this.near[kind] ?? 0;
      if (near > 0 && this.random() < rate * near * dt) this.play(kind, near);
    }
  }

  private loops(synth: Synth, levels: Partial<Record<LoopName, number>>): void {
    for (const name of LOOP_NAMES) {
      const clip = this.bank.get(name);
      if (!clip) continue;
      const bus: Bus = AMBIENT.has(name) ? "ambience" : "effects";
      const level = this.heard(bus) ? levels[name] ?? 0 : 0;
      if (level <= 0 && !this.looping.has(name)) continue;
      synth.loop(name, clip, bus, level);
      if (level > 0) this.looping.add(name);
      else this.looping.delete(name);
    }
  }

  private ambientSound(kind: Small, tones: readonly Tone[]): void {
    // the machines say the village, the cricket loop the night
    if ((kind === "works" && this.bank.get("workshop")) || (kind === "crickets" && this.bank.get("crickets"))) return;
    const name: SoundName = kind === "birds" ? "bird" : kind === "thunder" ? (this.random() < 0.3 ? "thunderNear" : "thunderFar") : "workshop";
    if (kind === "birds" || kind === "thunder") {
      const clip = this.bank.get(name);
      if (clip) return void this.shot(name, tones, "ambience", kind === "birds" ? (0.3 + 0.5 * this.random()) * SONG[this.life.season ?? 1] : 1, 0, undefined, 1, this.random() * 1.6 - 0.8);
    }
    this.synth?.tones(tones, "ambience", 1, () => {});
  }

  private heard(bus: Bus): boolean {
    return !this.muted && this.levels[bus] > 0;
  }

  private start(): void {
    if (!this.synth || this.stopTimer) return;
    this.last = this.synth.now();
    this.stopTimer = this.every(TICK_MS, () => this.tick());
  }

  private apply(): void {
    if (!this.synth) return;
    const duck = this.ducked ? 0.4 : 1;
    const l = { ...this.levels, music: this.levels.music * (1 - NIGHT_MUSIC * this.night) * duck };
    this.synth.volumes(l, this.muted ? 0 : MASTER_CEILING);
    if (!this.heard("music")) this.quiet();
    if (!this.heard("ambience")) this.synth.layers(null);
  }
}
