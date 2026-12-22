/** The listening page of the game's sounds (/game-3d/sons.html): every sound, a play button, its measures. */
import { SoundBank } from "../../../libs/web/gameUi/sound/bank.ts";
import { type ClipName, RENDER_ORDER } from "../../../libs/web/gameUi/sound/catalog.ts";
import { makeSynth, type Synth } from "../../../libs/web/gameUi/sound/engine.ts";
import { MASTER_CEILING } from "../../../libs/web/gameUi/sound/player.ts";
import { loudness, readSoundFile } from "../../../libs/web/gameUi/sound/render.ts";

const $ = (id: string) => document.getElementById(id)!;
const db = (v: number) => (20 * Math.log10(v || 1e-9)).toFixed(1);
const bank = new SoundBank();
const next = new Map<ClipName, number>();
const looping = new Set<ClipName>();
let synth: Synth | null = null;

/** Made on the first click: browsers refuse sound before it. */
function player(): Synth {
  if (!synth) {
    synth = makeSynth(new AudioContext());
    synth.volumes({ music: 1, ambience: 1, effects: 1, interface: 1 }, MASTER_CEILING);
  }
  return synth;
}

function play(name: ClipName, button: HTMLButtonElement): void {
  const clip = bank.get(name);
  if (!clip) return;
  if (clip.loop) {
    const on = !looping.delete(name);
    if (on) looping.add(name);
    player().loop(name, clip, "effects", on ? 1 : 0);
    button.textContent = on ? "Stop" : "Loop";
    return;
  }
  const i = next.get(name) ?? 0;
  next.set(name, (i + 1) % clip.data.length);
  player().sample(clip, i, "effects", 1, 1, 0, () => {});
}

const url = "/game-3d/api/sounds";
const { configs } = await (await fetch(url)).json() as { configs: Record<string, unknown> };
await bank.load(url, () => new Worker(new URL("./soundWorker.ts", import.meta.url), { type: "module" }));

const wait = setInterval(() => {
  const s = bank.stats;
  $("state").textContent = `${s.sounds} sounds, ${(s.total / 1000).toFixed(1)} s of work, longest ${s.longest.toFixed(0)} ms, ${(s.bytes / 1048576).toFixed(1)} MB${s.done ? "" : " (rendering...)"}`;
  if (!s.done) return;
  clearInterval(wait);
  for (const name of RENDER_ORDER) {
    const clip = bank.get(name);
    if (!clip) continue;
    const file = readSoundFile(configs[name]), x = clip.data[0];
    let peak = 0;
    for (const v of x) peak = Math.max(peak, Math.abs(v));
    const row = document.createElement("tr"), button = document.createElement("button");
    button.textContent = clip.loop ? "Loop" : "Play";
    button.onclick = () => play(name, button);
    const cell = (v: string | HTMLElement) => row.insertCell().append(v);
    cell(name);
    cell(button);
    [String(file.recipe.nom ?? file.recipe.id), file.level, String(clip.data.length), (x.length / clip.rate).toFixed(2), db(peak), db(loudness(x, clip.rate))].forEach(cell);
    $("list").append(row);
  }
}, 300);
