/**
 * `Sound` decides what is played (which sound, how loud, how many at once, when the music comes) and knows nothing
 * of the browser: it talks to a `Synth` (engine.ts), so it is tested alone.
 */
import type { GameEvent, Rules } from "@iso-engine/game/types.ts";
import { ambienceMix, OPEN_PLACE, type Place, smallSounds, type Weather } from "./ambience.ts";
import { Conductor, TICK_MS } from "./conductor.ts";
import { INTERFACE_SOUNDS, RECIPES, soundFor, type SoundName, type Tone } from "./effects.ts";
import type { Bus, Levels, Synth } from "./engine.ts";
import { type Ground, MAX_STEPS, stepTones } from "./steps.ts";

/** Short sounds at the same time, the background air included. */
export const MAX_SOUNDS = 8;
/** The whole game is never louder than this. */
export const MASTER_CEILING = 0.8;
/** At night the music plays this much lower. */
const NIGHT_MUSIC = 0.45;

/** Calls `f` every `ms`; gives back how to stop. */
export type Every = (ms: number, f: () => void) => () => void;
const everyTimer: Every = (ms, f) => {
  const id = setInterval(f, ms);
  return () => clearInterval(id);
};

export class Sound {
  private synth: Synth | null = null;
  private levels: Levels = { music: 0, ambience: 0, effects: 0, interface: 0 };
  private muted = false;
  private playing = 0;
  private stepping = 0;
  private air = false;
  private stopTimer: (() => void) | null = null;
  private last = 0;
  private place: Place = OPEN_PLACE;
  private weather: Weather = "clear";
  private night = 0;
  private readonly music: Conductor;

  constructor(private make: () => Synth | null, private every: Every = everyTimer, private random: () => number = Math.random) {
    this.music = new Conductor(random);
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
    this.music.stop();
    this.synth?.stopMusic();
    this.synth?.layers(null);
  }

  setAge(age: number): void {
    this.music.age = age;
  }

  setWeather(weather: Weather): void {
    this.weather = weather;
  }

  /** 0 = full day, 1 = night. */
  setNight(night: number): void {
    const n = Math.min(1, Math.max(0, night));
    if (Math.abs(n - this.night) < 0.02 && n !== 0 && n !== 1) return;
    this.night = n;
    this.apply();
  }

  /** What is around the place looked at. */
  setPlace(place: Place): void {
    this.place = place;
  }

  /** The rocket leaves: its music. */
  launched(): void {
    if (this.synth && this.air) this.music.launch(this.synth.now());
  }

  play(name: SoundName, gain = 1): boolean {
    const bus: Bus = INTERFACE_SOUNDS.has(name) ? "interface" : "effects";
    const room = MAX_SOUNDS - (this.air && this.heard("ambience") ? 1 : 0);
    if (!this.synth || !this.heard(bus) || gain <= 0 || this.playing >= room) return false;
    this.playing++;
    this.synth.tones(RECIPES[name], bus, Math.min(1, gain), () => this.playing--);
    return true;
  }

  /** A footstep on `ground`; `gain` small for the citizens. */
  step(ground: Ground, gain = 1): boolean {
    if (!this.synth || !this.heard("effects") || gain <= 0 || this.stepping >= MAX_STEPS) return false;
    this.stepping++;
    this.synth.tones(stepTones(ground, this.random()), "effects", Math.min(1, gain), () => this.stepping--);
    return true;
  }

  /** The sounds of one answer of the rules: each name once, however many events. */
  events(events: readonly GameEvent[], rules?: Rules): void {
    const names = new Set<SoundName>();
    for (const e of events) {
      const n = soundFor(e, rules);
      if (n) names.add(n);
      if ((e.type as string) === "launched") this.launched();
    }
    for (const n of names) this.play(n);
  }

  /** Every 25 ms while in the world: the music's next notes and the ambience. */
  tick(): void {
    const synth = this.synth;
    if (!synth) return;
    const now = synth.now(), dt = Math.min(0.2, Math.max(0, now - this.last));
    this.last = now;
    if (this.heard("music")) this.music.tick(now, (note, at) => synth.note(note, at));
    const mix = ambienceMix(this.place, this.weather, this.night);
    const on = this.heard("ambience");
    synth.layers(on ? mix : null);
    if (on) for (const s of smallSounds(mix, dt, this.random)) this.ambientSound(s.tones);
  }

  private ambientSound(tones: readonly Tone[]): void {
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
    const l = { ...this.levels, music: this.levels.music * (1 - NIGHT_MUSIC * this.night) };
    this.synth.volumes(l, this.muted ? 0 : MASTER_CEILING);
    if (!this.heard("music")) {
      this.music.stop();
      this.synth.stopMusic();
    }
    if (!this.heard("ambience")) this.synth.layers(null);
  }
}
