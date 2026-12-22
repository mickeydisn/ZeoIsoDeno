/** The part of `son.ts` that runs in the browser: renders the sound offline and measures it. */
import { type RenderMessage, SoundBank } from "../../../libs/web/gameUi/sound/bank.ts";
import type { ClipName } from "../../../libs/web/gameUi/sound/catalog.ts";
import { arrange, launchPiece, type Piece } from "../../../libs/web/gameUi/sound/arrange.ts";
import { RECIPES } from "../../../libs/web/gameUi/sound/effects.ts";
import { makeSynth, type Synth } from "../../../libs/web/gameUi/sound/engine.ts";
import { MASTER_CEILING } from "../../../libs/web/gameUi/sound/player.ts";

const RATE = 22050;

async function render(seconds: number, play: (synth: Synth) => void) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const synth = makeSynth(ctx);
  synth.volumes({ music: 1, ambience: 1, effects: 1, interface: 1 }, MASTER_CEILING);
  play(synth);
  const buffer = await ctx.startRendering();
  let peak = 0, nan = 0, energy = 0;
  const wav = new DataView(new ArrayBuffer(44 + buffer.length * 4));
  const text = (at: number, s: string) => [...s].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  wav.setUint32(4, wav.byteLength - 8, true);
  text(8, "WAVEfmt ");
  for (const [at, v, n] of [[16, 16, 4], [20, 1, 2], [22, 2, 2], [24, RATE, 4], [28, RATE * 4, 4], [32, 4, 2], [34, 16, 2]]) {
    if (n === 4) wav.setUint32(at, v, true);
    else wav.setUint16(at, v, true);
  }
  text(36, "data");
  wav.setUint32(40, buffer.length * 4, true);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      const v = data[i];
      if (Number.isNaN(v)) nan++;
      peak = Math.max(peak, Math.abs(v));
      energy += v * v;
      wav.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, v || 0)) * 32767, true);
    }
  }
  let binary = "";
  const bytes = new Uint8Array(wav.buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { peak, nan, rms: Math.sqrt(energy / (buffer.length * 2)), wav: btoa(binary) };
}

const music = (piece: Piece) => render(piece.length + 1, (s) => piece.notes.forEach((n) => s.note(n, n.t)));

const trials: Record<string, () => ReturnType<typeof render>> = {
  ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`age${i + 1}`, () => music(arrange(i + 1))])),
  launch: () => music(launchPiece()),
  ambience: () => render(6, (s) => s.layers({ wind: 1, river: 1, rain: 1 })),
  // everything at once, to push the limiter
  effects: () => render(4, (s) => Object.values(RECIPES).forEach((r) => s.tones(r, "effects", 1, () => {}))),
};

/**
 * Every sound of the game, rendered as in the page: in a worker (`source`, its bundle), while a timer here notes the
 * longest time the page itself stood still.
 */
function recorded(source: string, files: Record<string, unknown>) {
  const bank = new SoundBank();
  const worker = new Worker(URL.createObjectURL(new Blob([source], { type: "text/javascript" })), { type: "module" });
  return new Promise<object>((resolve) => {
    const start = performance.now();
    let last = start, block = 0, handling = 0;
    const timer = setInterval(() => {
      const now = performance.now();
      block = Math.max(block, now - last - 4);
      last = now;
    }, 4);
    worker.onmessage = async (e: MessageEvent<RenderMessage>) => {
      const t = performance.now();
      bank.take(e.data);
      handling = Math.max(handling, performance.now() - t);
      if (!("done" in e.data)) return;
      clearInterval(timer);
      const wall = performance.now() - start;
      // then each one through the game's buses, the way it is played (the first play makes its buffer)
      const bad: string[] = [];
      let firstPlay = 0;
      for (const name of Object.keys(files) as ClipName[]) {
        const clip = bank.get(name);
        if (!clip) {
          bad.push(`${name}: not rendered`);
          continue;
        }
        const r = await render(Math.min(4, clip.data[0].length / clip.rate), (s) => {
          const t0 = performance.now();
          if (clip.loop) s.loop(name, clip, "effects", 1);
          else s.sample(clip, 0, "effects", 1, 1, 0, () => {});
          firstPlay = Math.max(firstPlay, performance.now() - t0);
        });
        // a loop fades in: it is quieter over these first seconds
        if (!(r.peak < 1 && r.peak > 0.005 && r.nan === 0)) bad.push(`${name}: peak ${r.peak}`);
      }
      resolve({ ...bank.stats, wall, block, handling, firstPlay, bad });
    };
    worker.postMessage(files);
  });
}

Object.assign(globalThis, { trials, recorded });
