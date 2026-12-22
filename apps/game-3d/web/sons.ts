/** The listening page of the game's sounds (/game-3d/sons.html): before and after, and what the author keeps. */
import { type ClipName, RENDER_ORDER } from "../../../libs/web/gameUi/sound/catalog.ts";
import { type Clip, loudness, readSoundFile, renderSound } from "../../../libs/web/gameUi/sound/render.ts";
import { $, bank, db, player, soundsUrl, verdictButtons } from "./sonsShared.ts";
import "./sonsPlaces.ts";

const next = new Map<string, number>();
const looping = new Map<string, HTMLButtonElement>();
const olds = new Map<ClipName, Clip>();

/** Plays the next draw of a short sound, or starts and stops a loop. */
function play(name: ClipName, clip: Clip, key: string, button: HTMLButtonElement, label: string): void {
  if (clip.loop) {
    const on = !looping.delete(key);
    if (on) looping.set(key, button);
    player().loop(key as ClipName, clip, "effects", on ? 1 : 0);
    button.textContent = on ? "Stop" : label;
    return;
  }
  const i = next.get(key) ?? 0;
  next.set(key, (i + 1) % clip.data.length);
  player().sample(clip, i, "effects", 1, 1, 0, () => {});
}

const { configs } = await (await fetch(soundsUrl)).json() as { configs: Record<string, unknown> };
await bank.load(soundsUrl, () => new Worker(new URL("./soundWorker.ts", import.meta.url), { type: "module" }));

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
    const row = document.createElement("tr");
    const cell = (v: string | HTMLElement) => row.insertCell().append(v);
    const button = (label: string, get: () => Clip, key: string) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = () => play(name, get(), key, b, label);
      return b;
    };
    cell(name);
    // the old recipe is rendered on the first click only
    const before = file.before;
    cell(before ? button("Before", () => olds.get(name) ?? olds.set(name, renderSound({ ...file, vary: false, recipe: before })).get(name)!, `old-${name}`) : "new sound");
    cell(button("After", () => clip, name));
    cell(verdictButtons(name));
    [String(file.recipe.nom ?? file.recipe.id), String(clip.data.length), (x.length / clip.rate).toFixed(2), db(peak), db(loudness(x, clip.rate))].forEach(cell);
    $("list").append(row);
  }
}, 300);
