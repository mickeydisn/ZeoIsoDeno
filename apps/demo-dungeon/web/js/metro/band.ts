/// <reference lib="dom" />
/**
 * Plays the score (score.ts) and keeps the time of the game: what is heard now, on the clock of the sound. With the sound off,
 * refused or taken away by a call, the clock of the page goes on instead. The notes are given a little ahead; those of the
 * coins too, so that one that will be taken sounds just when it is.
 */
import type { Run } from "./run.ts";
import { BAR, type Note, secondsAt, type Voice } from "./score.ts";
import type { Tone } from "./tones.ts";

/** Seconds a note is given before its time; of a coin, over the delay of the loudspeaker; before the first one. */
const AHEAD = 0.22, SOON = 0.07, FIRST = 0.08;
/** How loud each voice is; how much of it goes to the room, and to the echo. */
const MIX: Record<Voice, [loud: number, room: number, echo: number]> = {
  kick: [0.95, 0, 0], clap: [0.5, 0.35, 0.1], hat: [0.4, 0.05, 0.05], tock: [0.6, 0.3, 0.25], bass: [1.5, 0, 0], arp: [0.75, 0.3, 0.45], pad: [0.55, 0.5, 0], glass: [0.3, 0.7, 0.1], lead: [1.15, 0.45, 0.4], rise: [0.55, 0.2, 0], boom: [0.95, 0.4, 0],
};
/** The voices that make room for each beat of the drum; those that are held. */
const DUCKED: readonly Voice[] = ["pad", "glass", "arp", "bass"], HELD: readonly Voice[] = ["pad", "glass"];
const LOUD = 0.8, OPEN = 18000;

interface Desk { out: GainNode; duck: GainNode; soft: BiquadFilterNode; dark: BiquadFilterNode; echo: DelayNode; into: Map<Voice, AudioNode> }
function deskOf(ctx: AudioContext): Desk {
  const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v, g.connect(to); return g; };
  const low = (hz: number, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = "lowpass", f.frequency.value = hz, f.Q.value = q; return f; };
  const tight = ctx.createDynamicsCompressor(), dark = low(OPEN), soft = low(1400, 2.5);
  tight.threshold.value = -14, tight.ratio.value = 5, tight.attack.value = 0.004, tight.release.value = 0.16, tight.connect(ctx.destination), dark.connect(tight);
  const out = gain(LOUD, dark), duck = gain(1, out);
  // the room: a noise that dies away
  const room = ctx.createConvolver(), long = Math.round(ctx.sampleRate * 1.6), air = ctx.createBuffer(2, long, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const x = air.getChannelData(c);
    let v = 0;
    for (let i = 0; i < long; i++) v += (Math.random() * 2 - 1 - v) * (0.5 - 0.4 * i / long), x[i] = v * (1 - i / long) ** 3;
  }
  room.buffer = air, room.connect(gain(0.5, out));
  const echo = ctx.createDelay(1), back = ctx.createGain();
  echo.delayTime.value = 0.4, back.gain.value = 0.36, echo.connect(back).connect(echo), echo.connect(gain(0.45, out));
  const into = new Map<Voice, AudioNode>();
  for (const [voice, [loud, wet, again]] of Object.entries(MIX) as [Voice, [number, number, number]][]) {
    const g = gain(loud, DUCKED.includes(voice) ? duck : out);
    if (wet) g.connect(gain(wet, room));
    if (again) g.connect(gain(again, echo));
    if (voice === "arp") soft.connect(g);
    into.set(voice, voice === "arp" ? soft : g);
  }
  return { out, duck, soft, dark, echo, into };
}

export class Band {
  private ctx: AudioContext | null = null;
  private desk: Desk | null = null;
  private tones = new Map<Voice, { midi: number; loop: boolean; buffer: AudioBuffer }[]>();
  private sources = new Set<AudioBufferSourceNode>();
  /** Time of the sound at the start of the music. */
  private zero = 0;
  private plays = false;
  /** Seconds of music heard, and when that was told. */
  private at = 0;
  private told = 0;
  /** Whether the sound leads; seconds since it stands still. */
  private leads = false;
  private lost = 0;
  private from = 0;
  private bar = 0;
  private queue: Note[] = [];
  private next = 0;

  constructor(readonly sound: boolean) {}

  /** An instrument that was just made; ready before the first note, so that none waits. */
  add({ voice, midi, loop, rate, left, right }: Tone): void {
    const l = this.tones.get(voice) ?? [], buffer = new AudioBuffer({ length: left.length, sampleRate: rate, numberOfChannels: right ? 2 : 1 });
    buffer.copyToChannel(left as Float32Array<ArrayBuffer>, 0), right && buffer.copyToChannel(right as Float32Array<ArrayBuffer>, 1);
    l.push({ midi, loop, buffer }), this.tones.set(voice, l);
  }
  /** From a touch: a page may not sound before. */
  wake(): void {
    if (!this.sound) return;
    try {
      if (!this.ctx) this.ctx = new AudioContext({ latencyHint: "interactive" }), this.desk = deskOf(this.ctx);
      if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
    } catch { this.ctx = null; }
  }
  /** Seconds from what is given to the sound to what is heard. */
  private get delay(): number {
    const c = this.ctx as (AudioContext & { outputLatency?: number }) | null;
    return c ? Math.min(0.35, c.outputLatency || c.baseLatency || 0.02) : 0;
  }
  private align(): void {
    if (this.ctx) this.zero = this.ctx.currentTime - this.delay - this.at;
  }
  /** The music goes on from `beat`, after `count` beats told on stones. */
  play(run: Run, beat: number, count = 0): void {
    this.hush(0.02);
    const { ctx, desk } = this, { score } = run.line, from = secondsAt(run.level, beat), pulse = 60 / score.bpm(beat);
    this.at = from - count * pulse - FIRST - this.delay, this.told = performance.now() / 1000, this.plays = true, this.lost = 0, this.leads = !!ctx;
    this.from = beat - 0.01, this.bar = Math.max(0, Math.floor(beat / BAR)), this.queue = [], this.next = 0;
    if (!ctx || !desk) return;
    this.align();
    for (const [p, v] of [[desk.out.gain, LOUD], [desk.dark.frequency, OPEN]] as const) p.cancelScheduledValues(0), p.setValueAtTime(v, ctx.currentTime);
    for (let i = count; i > 0; i--) this.note({ voice: "tock", at: 0, midi: 0, vel: 1.2, long: 0.2 }, this.zero + from - pulse * i);
    // what was held goes on
    for (const n of [this.bar - 1, this.bar]) if (n >= 0) for (const k of score.bar(n).notes) if (HELD.includes(k.voice) && k.at < beat - 0.01 && k.at + k.long > beat + 0.5) this.note({ ...k, long: k.at + k.long - beat }, this.zero + from, pulse);
  }
  /** Seconds of the music that are heard now; called once a picture. */
  now(): number {
    const { ctx } = this, page = performance.now() / 1000, dt = Math.min(0.25, page - this.told);
    this.told = page;
    if (!this.plays) return this.at;
    this.at += dt;
    if (!ctx) return this.at;
    if (ctx.state === "running") {
      if (!this.leads) this.leads = true, this.align();
      // (the clock of the sound goes by small leaps: it is followed softly)
      const off = ctx.currentTime - this.delay - this.zero - this.at;
      this.at += Math.abs(off) > 0.15 ? off : off * Math.min(1, dt * 5), this.lost = 0;
      // it wakes, or was taken away: it is waited for a little, then the page goes on alone
    } else if (this.leads) { if ((this.lost += dt) > 0.4) this.leads = false; else this.at -= dt; }
    return this.at;
  }

  /** Gives the notes to come, and those of the coins that will be taken. */
  feed(run: Run): void {
    const { ctx, desk } = this;
    if (!ctx || !desk || !this.plays || ctx.state !== "running") return;
    const { level, line: { score } } = run, t = ctx.currentTime - this.zero;
    for (;;) {
      if (this.next >= this.queue.length) {
        if (secondsAt(level, this.bar * BAR) > t + AHEAD) break;
        this.queue = score.bar(this.bar++).notes.sort((a, b) => a.at - b.at), this.next = 0;
        continue;
      }
      const n = this.queue[this.next], s = secondsAt(level, n.at);
      if (s > t + AHEAD) break;
      this.next++;
      if (n.at < this.from || s < t - 0.05) continue;
      this.note(n, this.zero + s, 60 / score.bpm(n.at));
      if (n.voice === "kick") desk.duck.gain.setTargetAtTime(1 - 0.5 * n.vel, this.zero + s, 0.012), desk.duck.gain.setTargetAtTime(1, this.zero + s + 0.09, 0.11);
    }
    for (const p of run.pieces) for (const c of p.coins) {
      if (c.told || c.taken || c.at < run.beat - 0.1) continue;
      const s = secondsAt(level, c.at);
      if (s < t + SOON && run.takes(c)) c.told = true, this.note(c.note, this.zero + s, 60 / score.bpm(c.at));
    }
    desk.soft.frequency.setTargetAtTime(900 + 6500 * run.lit ** 1.5, ctx.currentTime, 0.3);
    desk.echo.delayTime.setTargetAtTime(Math.min(0.9, 45 / score.bpm(run.beat)), ctx.currentTime, 0.5);
  }
  /** Something of the game that sounds at once, in key. */
  strike(voice: Voice, midi: number, vel: number): void {
    if (this.ctx?.state === "running") this.note({ voice, midi, vel, at: 0, long: 0.4 }, this.ctx.currentTime);
  }
  private note(n: Note, at: number, beat = 0.5): void {
    const { ctx } = this, all = this.tones.get(n.voice), to = this.desk?.into.get(n.voice);
    if (!ctx || !all?.length || !to) return;
    let tone = all[0];
    for (const t of all) if (Math.abs(t.midi - n.midi) < Math.abs(tone.midi - n.midi)) tone = t;
    const src = ctx.createBufferSource(), env = ctx.createGain(), start = Math.max(ctx.currentTime, at), long = n.long * beat, g = env.gain;
    src.buffer = tone.buffer, src.loop = tone.loop, src.playbackRate.value = n.midi ? 2 ** ((n.midi - tone.midi) / 12) : 1;
    if (tone.loop) {
      g.setValueAtTime(0, start), g.linearRampToValueAtTime(n.vel, start + 0.5), g.setValueAtTime(n.vel, start + Math.max(0.6, long)), g.linearRampToValueAtTime(0, start + Math.max(0.6, long) + 0.9);
      src.start(start, n.midi * 1.7 % tone.buffer.duration), src.stop(start + long + 1.6);
    } else {
      g.setValueAtTime(n.vel, start), src.start(start);
      if (n.voice === "bass" || n.voice === "arp") g.setTargetAtTime(0, start + long, n.voice === "bass" ? 0.06 : 0.16), src.stop(start + long + 0.9);
    }
    src.connect(env).connect(to), this.sources.add(src);
    src.onended = () => (env.disconnect(), this.sources.delete(src));
  }
  private stop(at: number): void {
    for (const s of this.sources) try { s.stop(at); } catch { /* it ended */ }
  }
  /** All is silent, `fade` seconds from now. */
  hush(fade = 0.05): void {
    this.plays = false;
    const { ctx, desk } = this;
    if (ctx && desk) this.stop(ctx.currentTime + fade), desk.duck.gain.cancelScheduledValues(0), desk.duck.gain.setValueAtTime(1, ctx.currentTime);
  }
  /** The end: the music slows down and sinks, as a record one stops. */
  sink(): void {
    this.plays = false;
    const { ctx, desk } = this;
    if (!ctx || !desk) return;
    const t = ctx.currentTime, { frequency } = desk.dark, { gain } = desk.out;
    for (const s of this.sources) s.playbackRate.setValueAtTime(s.playbackRate.value, t), s.playbackRate.linearRampToValueAtTime(0.25, t + 0.9);
    frequency.setValueAtTime(9000, t), frequency.exponentialRampToValueAtTime(160, t + 1), gain.setValueAtTime(LOUD, t), gain.linearRampToValueAtTime(0, t + 1.3);
    this.stop(t + 1.35);
  }
  /** Asleep while the game is held: the phone may rest. */
  sleep(): void {
    this.hush();
    const { ctx } = this;
    if (ctx) setTimeout(() => !this.plays && ctx.state === "running" && void ctx.suspend().catch(() => {}), 120);
  }
  close(): void {
    this.hush(0), void this.ctx?.close().catch(() => {}), this.ctx = this.desk = null, this.tones.clear();
  }
}
