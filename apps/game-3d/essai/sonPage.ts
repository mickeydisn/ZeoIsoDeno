/** The part of `son.ts` that runs in the browser: renders the sound offline and measures it. */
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

(globalThis as unknown as { trials: typeof trials }).trials = trials;
