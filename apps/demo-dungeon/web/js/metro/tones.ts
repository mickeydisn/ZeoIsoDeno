/**
 * The instruments: those of the music of the game (iso-config/game-sounds, read by the server and sent in: kits.ts), each at the few
 * heights it is played at, and the drums, that the game does not have, computed here. Pure; made in metroWorker.ts.
 */
import { renderTone, toneOf } from "../../../../../libs/web/gameUi/sound/music/tones.ts";
import { readSoundFile } from "../../../../../libs/web/gameUi/sound/render/render.ts";
import type { Voice } from "./score.ts";

export const INSTRUMENTS = ["ins-basse", "ins-clavier", "ins-galets", "ins-lames", "ins-nappe-chaude", "ins-nappe-verre"] as const;
export type Sounds = Record<typeof INSTRUMENTS[number], unknown>;

export interface Tone { voice: Voice; /** The note it sounds at. */ midi: number; rate: number; loop: boolean; left: Float32Array; right?: Float32Array }
const RATE = 22050;
/** The voices that have a height, those one does not start without first (metroWorker.ts): their instrument, the lowest and the highest note asked, seconds kept. */
const PITCHED: [Voice, keyof Sounds, number, number, number][] = [
  ["bass", "ins-basse", 22, 58, 1.6], ["lead", "ins-lames", 62, 96, 2.4], ["arp", "ins-clavier", 46, 90, 1.2], ["pad", "ins-nappe-chaude", 36, 74, 99], ["glass", "ins-nappe-verre", 66, 90, 99],
];

/** Its last fifth fades away. */
function short(x: Float32Array, rate: number, seconds: number): Float32Array {
  const n = Math.min(x.length, Math.round(rate * seconds)), out = x.slice(0, n), fade = Math.round(n / 5);
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
  return out;
}
/** A sound sample by sample: `t` seconds, `r` noise from -1 to 1. */
function drum(voice: Voice, seconds: number, at: (t: number, r: number) => number): Tone {
  const left = new Float32Array(Math.round(RATE * seconds));
  let seed = 7;
  for (let i = 0; i < left.length; i++) seed = Math.imul(seed, 1103515245) + 12345 & 0x7fffffff, left[i] = at(i / RATE, seed / 0x3fffffff - 1);
  return { voice, midi: 0, rate: RATE, loop: false, left: short(left, RATE, seconds) };
}

export function* tones(sounds: Sounds): Generator<Tone> {
  let low = 0, wide = 0, hp = 0;
  yield drum("kick", 0.42, (t, r) => 0.85 * Math.sin(2 * Math.PI * (46 * t + 5.2 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 8) + (t < 0.006 ? r * 0.18 : 0));
  yield drum("hat", 0.09, (t, r) => { hp += (r - hp) * 0.55; return (r - hp) * 0.32 * Math.exp(-t * 60); });
  yield drum("clap", 0.32, (t, r) => { low += (r - low) * 0.42, wide += (low - wide) * 0.12; const claps = t < 0.026 ? Math.exp(-(t % 0.011) * 260) : Math.exp(-(t - 0.026) * 17); return (low - wide) * 0.5 * claps; });
  low = wide = 0;
  yield drum("rise", 2.6, (t, r) => { const u = t / 2.6, k = 0.03 + 0.5 * u * u; low += (r - low) * k, wide += (low - wide) * k * 0.4; return (low - wide) * 0.55 * u * u; });
  low = 0;
  yield drum("boom", 2.4, (t, r) => { low += (r - low) * 0.05; return 0.8 * Math.sin(2 * Math.PI * (34 * t + 4 * (1 - Math.exp(-t * 9)))) * Math.exp(-t * 2) + low * 0.8 * Math.exp(-t * 2.6); });
  const stones = renderTone({ key: "", file: readSoundFile(sounds["ins-galets"]), shift: 0, tempo: 110 });
  yield { voice: "tock", midi: 0, rate: stones.rate, loop: false, left: stones.data[0] };
  for (const [voice, name, from, to, seconds] of PITCHED) {
    const file = readSoundFile(sounds[name]), done = new Set<number>();
    for (let midi = from; midi <= to; midi++) {
      const { shift } = toneOf(file, midi);
      if (done.has(shift)) continue;
      done.add(shift);
      const clip = renderTone({ key: "", file, shift, tempo: 110 }), cut = (x: Float32Array) => clip.loop ? x : short(x, clip.rate, seconds);
      yield { voice, midi: file.note! + shift, rate: clip.rate, loop: clip.loop, left: cut(clip.data[0]), ...(clip.right ? { right: cut(clip.right[0]) } : {}) };
    }
  }
}
