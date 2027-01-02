/**
 * Plays a piece (piece.ts) on WebAudio: one strip per track (slow filter, slow volume, place, two sends), one echo
 * that jumps left and right in time, one long room. Used by the game and by the Sound Workshop. The notes are given
 * a little ahead by `tick`; the slow curves are written once, so a long piece costs almost nothing while it plays.
 */
import { echoHz, MIX } from "./mixdown.ts";
import type { Plan, PlanNote, Strip } from "./piece.ts";
import { type Clip, readSoundFile, type SoundFile } from "../render/render.ts";
import { roomKey, toneKey, toneOf, type Tones } from "./tones.ts";

/** Seconds a note is given before its time: a page in the background wakes only once a second. */
const AHEAD = 1.4;

interface Live {
  input: GainNode;
  level: GainNode;
  filters: BiquadFilterNode[];
  gain: GainNode;
  pan: StereoPannerNode;
  room: GainNode;
  echo: GainNode;
}

export class PieceStage {
  private strips: (Live | null)[] = [];
  private nodes: AudioNode[] = [];
  private sources = new Set<AudioScheduledSourceNode>();
  private out: GainNode | null = null;
  private plan: Plan | null = null;
  private tones: Tones = new Map();
  private files: Readonly<Record<string, unknown>> = {};
  private read = new Map<string, SoundFile>();
  private index = 0;
  private zero = 0;
  private draw = new Map<string, number>();
  private ended: () => void = () => {};
  private buffers = new WeakMap<Clip, AudioBuffer[]>();

  constructor(private ctx: BaseAudioContext, private target: AudioNode) {}

  get playing(): boolean {
    return !!this.plan;
  }

  /** Seconds since the start of the piece. */
  get position(): number {
    return this.plan ? Math.max(0, this.ctx.currentTime - this.zero) : 0;
  }

  play(plan: Plan, tones: Tones, files: Readonly<Record<string, unknown>>, ended: () => void = () => {}, from = 0): void {
    this.stop(0.3);
    const { ctx } = this;
    this.plan = plan;
    this.tones = tones;
    this.files = files;
    this.read.clear();
    this.draw.clear();
    this.ended = ended;
    this.zero = ctx.currentTime + 0.15 - from;
    const make = <T extends AudioNode>(n: T): T => (this.nodes.push(n), n);
    const gain = (v: number) => {
      const g = make(ctx.createGain());
      g.gain.value = v;
      return g;
    };
    const dark = () => {
      const f = make(ctx.createBiquadFilter());
      f.type = "lowpass";
      f.Q.value = 0.4;
      return f;
    };
    const out = this.out = gain(plan.volume);
    out.connect(this.target);
    const dry = gain(MIX.dry), room = make(ctx.createConvolver()), wet = gain(MIX.room), ir = tones.get(roomKey(plan));
    dry.connect(out);
    room.normalize = false;
    if (ir) room.buffer = this.buffer(ir, 0);
    room.connect(wet).connect(out);
    // the echo: left, then right, then left again, darker each time
    const echo = gain(1), left = make(ctx.createDelay(4)), right = make(ctx.createDelay(4)), darkL = dark(), darkR = dark();
    for (const d of [left, right]) d.delayTime.value = Math.min(3.9, plan.echo.seconds);
    for (const f of [darkL, darkR]) f.frequency.value = echoHz(plan.echo.dark);
    const across = gain(plan.echo.back), back = gain(plan.echo.back), pair = make(ctx.createChannelMerger(2)), said = gain(MIX.echo * MIX.dry), toRoom = gain(0.3), more = gain(0.8 / Math.max(0.3, plan.echo.back));
    echo.connect(left).connect(darkL).connect(across).connect(right).connect(darkR).connect(back).connect(left);
    darkL.connect(pair, 0, 0);
    darkR.connect(more).connect(pair, 0, 1);
    pair.connect(said).connect(out);
    pair.connect(toRoom).connect(room);

    this.strips = plan.strips.map((s, track) => {
      if (!plan.notes.some((n) => n.track === track)) return null;
      const live: Live = { input: gain(1), level: gain(0), gain: gain(s.gain), room: gain(s.room), echo: gain(s.echo), pan: make(ctx.createStereoPanner()), filters: [dark(), dark()] };
      live.pan.pan.value = s.pan;
      live.input.connect(live.filters[0]).connect(live.filters[1]).connect(live.level).connect(live.gain).connect(live.pan);
      live.pan.connect(dry);
      live.pan.connect(live.room).connect(room);
      live.pan.connect(live.echo).connect(echo);
      this.curves(live, s, from);
      return live;
    });
    // what was already sounding at `from`: only the long notes are taken up again
    this.index = plan.notes.findIndex((n) => n.t >= from);
    if (this.index < 0) this.index = plan.notes.length;
    if (from > 0) for (const n of plan.notes.slice(0, this.index)) if (n.rise > 0 && n.t + n.dur > from + 0.5) this.note({ ...n, t: from, dur: n.t + n.dur - from, rise: 0.4 });
    this.tick();
  }

  /** The fader, the place and the sends of a track, moved while it plays. */
  mix(track: number, s: Pick<Strip, "gain" | "pan" | "room" | "echo">): void {
    const l = this.strips[track], t = this.ctx.currentTime;
    if (!l) return;
    for (const [p, v] of [[l.gain.gain, s.gain], [l.pan.pan, s.pan], [l.room.gain, s.room], [l.echo.gain, s.echo]] as const) p.setTargetAtTime(v, t, 0.05);
  }

  private curves(l: Live, s: Strip, from: number): void {
    const at = (points: readonly [number, number][]) => {
      const i = points.findIndex(([t]) => t > from);
      if (i <= 0) return points[i < 0 ? points.length - 1 : 0][1];
      const [a, x] = points[i - 1], [b, y] = points[i];
      return x + (y - x) * (from - a) / (b - a);
    };
    const write = (p: AudioParam, points: readonly [number, number][], most: number) => {
      p.setValueAtTime(Math.min(most, at(points)), this.zero + from);
      for (const [t, v] of points) if (t > from) p.linearRampToValueAtTime(Math.min(most, v), this.zero + t);
    };
    write(l.level.gain, s.level, 1);
    for (const f of l.filters) write(f.frequency, s.cut, this.ctx.sampleRate * 0.45);
  }

  /** To call now and then (4 times a second is enough): gives the next notes, and ends the piece after its echoes. */
  tick(): void {
    const { plan } = this;
    if (!plan) return;
    const now = this.position;
    while (this.index < plan.notes.length && plan.notes[this.index].t < now + AHEAD) {
      const n = plan.notes[this.index++];
      if (n.rise > 0 || n.t > now - 0.1) this.note(n); // a timer that was asleep drops what is too old
    }
    if (now > plan.length + plan.room.seconds * 0.7) {
      const { ended } = this;
      this.stop(0.5);
      ended();
    }
  }

  /** Makes ready one sound of a piece to come, the first each clip plays; false when all are. */
  prepare(tones: Tones): boolean {
    for (const clip of tones.values()) if (!this.buffers.get(clip)?.[0]) return this.buffer(clip, 0), true;
    return false;
  }

  private buffer(clip: Clip, draw: number): AudioBuffer {
    const l = this.buffers.get(clip) ?? [];
    this.buffers.set(clip, l);
    return l[draw] ??= (() => {
      const r = clip.right?.[draw], b = this.ctx.createBuffer(r ? 2 : 1, clip.data[draw].length, clip.rate);
      b.copyToChannel(clip.data[draw] as Float32Array<ArrayBuffer>, 0);
      if (r) b.copyToChannel(r as Float32Array<ArrayBuffer>, 1);
      return b;
    })();
  }

  private note(n: PlanNote): void {
    const { ctx, plan } = this, strip = this.strips[n.track], name = plan!.strips[n.track].instrument;
    if (!strip || !this.files[name]) return;
    const file = this.read.get(name) ?? this.read.set(name, readSoundFile(this.files[name])).get(name)!;
    const { shift, play } = toneOf(file, n.midi), clip = this.tones.get(toneKey(name, shift, plan!.tempo));
    if (!clip) return;
    const draw = this.draw.get(name) ?? 0, src = ctx.createBufferSource(), env = ctx.createGain(), at = Math.max(ctx.currentTime, this.zero + n.t), end = at + Math.max(n.dur, n.rise);
    this.draw.set(name, draw + 1);
    src.buffer = this.buffer(clip, draw % clip.data.length);
    src.playbackRate.value = play || 1;
    src.loop = clip.loop;
    env.gain.setValueAtTime(n.rise > 0 ? 0 : n.vel, at);
    if (n.rise > 0) env.gain.linearRampToValueAtTime(n.vel, at + n.rise);
    // a held loop fades out; a struck note rings, then is damped after its written length
    const damp = Math.max(0.35, n.dur * 0.5), last = clip.loop ? end + n.fall : end + damp * 6;
    if (clip.loop) env.gain.setValueAtTime(n.vel, end), env.gain.linearRampToValueAtTime(0, last);
    else env.gain.setTargetAtTime(0, end, damp);
    src.connect(env).connect(strip.input);
    src.onended = () => {
      env.disconnect();
      this.sources.delete(src);
    };
    this.sources.add(src);
    src.start(at, clip.offset ?? 0);
    src.stop(last + 0.05);
  }

  /** Everything fades in `fade` seconds and is freed; `ended` is not called. */
  stop(fade = 2): void {
    if (!this.plan || !this.out) return;
    const { nodes, sources, out, ctx } = this;
    out.gain.setTargetAtTime(0, ctx.currentTime, fade / 4);
    const free = () => nodes.forEach((n) => n.disconnect());
    let left = sources.size;
    if (!left) free();
    for (const s of sources) {
      s.stop(ctx.currentTime + fade + 0.1);
      s.onended = () => void (--left === 0 && free());
    }
    this.nodes = [];
    this.sources = new Set();
    this.strips = [];
    this.tones = new Map();
    this.out = this.plan = null;
  }
}
