/// <reference lib="dom" />
/** Plays a piece in the Workshop: the notes are computed in the worker, then the player of the game (stage.ts). */
import { compose } from "../../../libs/web/gameUi/sound/music/compose.ts";
import { limitCurve, makeSynth, type Synth } from "../../../libs/web/gameUi/sound/engine.ts";
import { lengthOf, type Morceau, type Plan, planOf } from "../../../libs/web/gameUi/sound/music/piece.ts";
import { PieceStage } from "../../../libs/web/gameUi/sound/music/stage.ts";
import { asksOf, type Tones } from "../../../libs/web/gameUi/sound/music/tones.ts";
import type { Answer, Ask } from "./soundWorker.ts";

const WAV_RATE = 32000;
type Mode = "none" | "waiting" | "piece" | "before";

export class Player {
  private ctx: AudioContext | null = null;
  private stage: PieceStage | null = null;
  private old: Synth | null = null;
  private tones: Tones = new Map();
  private timer = 0;
  /** A newer request makes the older ones useless. */
  private turn = 0;
  mode: Mode = "none";
  onChange: () => void = () => {};

  constructor(private files: Record<string, unknown>) {}

  get position(): number {
    return this.mode === "piece" ? this.stage?.position ?? 0 : 0;
  }

  /** Plays `p` from `from` seconds; what is already computed is kept. */
  async play(p: Morceau, from = 0): Promise<void> {
    const turn = ++this.turn, ctx = this.audio(), plan = planOf(p), going = this.mode === "piece";
    if (!going) this.set("waiting");
    const asks = asksOf(plan, this.files, ctx.sampleRate), missing = asks.filter((a) => !this.tones.has(a.key));
    if (missing.length) await this.ask({ tones: missing });
    if (turn !== this.turn) return;
    // only the notes of this piece stay in memory
    const used = new Set(asks.map((a) => a.key));
    for (const k of this.tones.keys()) if (!used.has(k)) this.tones.delete(k);
    this.old?.stopMusic();
    this.stage!.play(plan, new Map(this.tones), this.files, () => this.set("none"), Math.min(going ? this.stage!.position : from, lengthOf(p) - 1));
    this.set("piece");
    this.run(() => this.stage!.tick());
  }

  /** Moves the faders of a track without starting again. */
  mix(track: number, p: Morceau): void {
    if (this.mode === "piece") this.stage!.mix(track, planOf({ ...p, couches: p.couches.map((c) => ({ ...c, jeu: "boucle" })) }).strips[track]);
  }

  /** The music the game had before, for the same age. */
  before(age: number, night: boolean): void {
    this.turn++;
    this.stage?.stop(0.3);
    const ctx = this.audio(), piece = compose(age, night, Math.random), start = ctx.currentTime + 0.2;
    let i = 0;
    this.old ??= makeSynth(ctx);
    this.old.stopMusic();
    this.old.volumes({ music: 1, ambience: 0, effects: 0, interface: 0 }, 1);
    this.set("before");
    this.run(() => {
      for (; i < piece.notes.length && start + piece.notes[i].t < ctx.currentTime + 0.6; i++) this.old!.note(piece.notes[i], start + piece.notes[i].t);
      if (ctx.currentTime > start + piece.length) this.stop();
    });
  }

  stop(): void {
    this.turn++;
    clearInterval(this.timer);
    this.stage?.stop(0.8);
    this.old?.stopMusic();
    this.set("none");
  }

  /** The instrument was changed: its notes are computed again. */
  forget(instrument: string): void {
    for (const k of this.tones.keys()) if (k.startsWith(instrument + "|")) this.tones.delete(k);
  }

  wav(p: Morceau): Promise<Uint8Array<ArrayBuffer>> {
    const plan: Plan = planOf(p), used = new Set(plan.strips.map((s) => s.instrument));
    return this.ask({ plan, files: Object.fromEntries(Object.entries(this.files).filter(([n]) => used.has(n))), rate: WAV_RATE }) as Promise<Uint8Array<ArrayBuffer>>;
  }

  private ask(m: Ask): Promise<Uint8Array | undefined> {
    return new Promise((done, fail) => {
      const w = new Worker(new URL("./soundWorker.ts", import.meta.url), { type: "module" });
      let wav: Uint8Array | undefined;
      const end = (f: () => void) => (w.terminate(), f());
      w.onmessage = ({ data }: MessageEvent<Answer>) => {
        if ("tone" in data) this.tones.set(data.tone, data.clip);
        else if ("wav" in data) wav = data.wav;
        else if ("error" in data) end(() => fail(new Error(data.error)));
        else end(() => done(wav));
      };
      w.onerror = (e) => end(() => fail(new Error(e.message)));
      w.postMessage(m);
    });
  }

  private audio(): AudioContext {
    if (!this.ctx) {
      const ctx = this.ctx = new AudioContext(), clip = ctx.createWaveShaper();
      clip.curve = Float32Array.from({ length: 2049 }, (_, i) => limitCurve(i / 1024 - 1));
      clip.connect(ctx.destination);
      this.stage = new PieceStage(ctx, clip);
    }
    void this.ctx.resume();
    return this.ctx;
  }

  private run(f: () => void): void {
    clearInterval(this.timer);
    f();
    this.timer = setInterval(f, 250);
  }

  private set(mode: Mode): void {
    this.mode = mode;
    if (mode === "none") clearInterval(this.timer);
    this.onChange();
  }
}
