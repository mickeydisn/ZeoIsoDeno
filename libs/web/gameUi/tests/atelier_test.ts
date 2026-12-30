/**
 * The Atelier de sons in the game: the engine untouched, every sound file rendered and measured (no clipping, level
 * of its family, not silent, no offset, loops without a click), and how the page plays them. No browser.
 */
import { SOUND_CONF_DIR } from "@iso-engine/config/paths.ts";
import type { GameEvent } from "@iso-engine/game/types.ts";
import { fingerprint } from "../sound/atelier/atelier.ts";
import { type ClipName, LOOP_NAMES, RENDER_ORDER } from "../sound/catalog.ts";
import { type Clip, loudness, PEAK, readSoundFile, renderSound, soundProblems, TARGET_DB } from "../sound/render/render.ts";
import { alike, bands } from "../sound/render/measure.ts";
import { loopLevels, machineKind } from "../sound/effects/scene.ts";
import { RECIPES, Sound, type Synth } from "../sound/sound.ts";
import { ambienceMix, OPEN_PLACE } from "../sound/effects/ambience.ts";

function check(ok: boolean, what: string): void {
  if (!ok) throw new Error(what);
}

const DIR = new URL(`../../../../${SOUND_CONF_DIR}/`, import.meta.url);
const files = new Map<string, unknown>();
// the instruments and the pieces of music have their own test (piece_test.ts)
for await (const e of Deno.readDir(DIR)) if (!/^(ins|morceau)-/.test(e.name)) files.set(e.name.replace(".json", ""), JSON.parse(await Deno.readTextFile(new URL(e.name, DIR))));
const clips = new Map<string, Clip>();
const clip = (name: string) => clips.get(name) ?? clips.set(name, renderSound(files.get(name))).get(name)!;

Deno.test("atelier: the engine is the workshop's, not a letter changed", () => {
  check(fingerprint() === "bf778b36c5d6be7e", `fingerprint ${fingerprint()}`);
  check(!("SONS_DEPART" in globalThis), "the page's recipe list must not stay behind");
});

Deno.test("atelier: one file per sound of the game, each rendered and known", () => {
  const names = new Set<string>([...Object.keys(RECIPES), ...LOOP_NAMES]);
  const lacking = [...names].filter((n) => !files.has(n)), unknown = [...files.keys()].filter((n) => !names.has(n));
  check(!lacking.length && !unknown.length, `without file: ${lacking}; unknown files: ${unknown}`);
  check(RENDER_ORDER.length === names.size && RENDER_ORDER.every((n) => names.has(n)), "RENDER_ORDER misses or repeats a sound");
  for (const [name, value] of files) check(!soundProblems(value).length, `${name}: ${soundProblems(value)}`);
  for (const n of LOOP_NAMES) check(!!readSoundFile(files.get(n)).recipe.boucle, `${n} must loop`);
});

Deno.test("atelier: levels, peaks, offset and loop seams of every sound", () => {
  const bad: string[] = [];
  let bytes = 0;
  for (const name of files.keys()) {
    const c = clip(name), f = readSoundFile(files.get(name));
    for (const [k, x] of [...c.data, ...(c.right ?? [])].entries()) {
      bytes += x.byteLength;
      let peak = 0, mean = 0, step = 0;
      for (let i = 0; i < x.length; i++) {
        peak = Math.max(peak, Math.abs(x[i]));
        mean += x[i] / x.length;
        if (i) step = Math.max(step, Math.abs(x[i] - x[i - 1]));
      }
      // a wide sound has one loudness for its two sides
      const heard = c.right ? Math.hypot(loudness(c.data[k % c.data.length], c.rate), loudness(c.right[k % c.data.length], c.rate)) / Math.SQRT2 : loudness(x, c.rate);
      const db = 20 * Math.log10(heard) - TARGET_DB[f.level] - (f.gain ?? 0);
      if (!(peak <= PEAK + 1e-4)) bad.push(`${name}: peak ${peak}`);
      // a very short, sharp knock is held back by its peak: a few dB under, never over
      if (!(db < 0.5 && db > -5)) bad.push(`${name}: ${db.toFixed(1)} dB from its family`);
      if (!(Math.abs(mean) < 0.005)) bad.push(`${name}: offset ${mean}`);
      if (c.loop && !(Math.abs(x[0] - x[x.length - 1]) <= step)) bad.push(`${name}: click at the seam`);
    }
  }
  check(!bad.length, bad.join("; "));
  check(bytes < 60e6, `${bytes} bytes of samples`);
});

Deno.test("atelier: the hands and the steps are heard on small speakers, and no draw is a copy", () => {
  for (const name of ["chop", "pick", "dig", "pickup", "placeWood", "placeStone", "placeSoft", "buildWood", "demolish", "stepGrass", "stepEarth", "stepStone", "click", "confirm"]) {
    const c = clip(name), b = bands(c.data[0], c.rate);
    check(b.low < 0.35, `${name}: ${b.low} of it under 150 Hz`);
    check(b.harsh + b.air < 0.35, `${name}: ${b.harsh + b.air} of it is sharp`);
    check(c.data.length >= 3 && c.data.slice(1).every((d) => alike(c.data[0], d, c.rate) < 0.9), `${name}: the draws are copies`);
  }
});

Deno.test("atelier: a variant is another draw of the same recipe", () => {
  const c = clip("chop");
  check(c.data.length >= 5 && c.data[0].some((v, i) => v !== c.data[1][i]), "5 different draws");
});

Deno.test("atelier: a bare recipe pasted from the page is accepted", () => {
  const { recipe } = readSoundFile(files.get("click"));
  check(!soundProblems(recipe).length && renderSound(recipe).data[0].length > 0, "bare recipe");
  check(soundProblems({ level: "menu", recipe: { couches: [] } }).length > 0, "an empty recipe is refused");
});

Deno.test("atelier: the weather and the machines near by choose the loops", () => {
  const storm = loopLevels(ambienceMix(OPEN_PLACE, "rain", 0), 0.9, { saw: 0.5 });
  check(storm.storm === 1 && storm.downpour! > 0 && storm.rain === 0 && storm.saw === 0.5, JSON.stringify(storm));
  const drizzle = loopLevels(ambienceMix(OPEN_PLACE, "rain", 0), 0.4, {});
  check(drizzle.storm === 0 && drizzle.rain! > 0 && drizzle.downpour === 0, JSON.stringify(drizzle));
  check(machineKind("steamsaw") === "saw" && machineKind("smelter_iron") === "forge" && machineKind("loom") === "workshop", "kinds");
});

Deno.test("atelier: rendered sounds replace the bips, loops follow the place, the rocket is scheduled", () => {
  const seen: { name: string; delay: number }[] = [], loops = new Map<ClipName, number>(), bips: unknown[] = [];
  const names = new Map<Float32Array, string>();
  const synth: Synth = {
    now: () => 100,
    tones: (t) => void bips.push(t),
    sample: (c, v, _b, _g, _p, delay) => void seen.push({ name: names.get(c.data[v])!, delay }),
    loop: (name, _c, _b, g) => void (g > 0 ? loops.set(name, g) : loops.delete(name)),
    stopSamples: () => loops.clear(),
    note: () => {},
    stopMusic: () => {},
    layers: () => {},
    volumes: () => {},
  };
  const sound = new Sound(() => synth, () => () => {}, () => 0.5);
  sound.unlock();
  sound.setVolumes({ music: 0, ambience: 1, effects: 1, interface: 1 });
  sound.play("chop");
  check(bips.length === 1 && !seen.length, "the bip until rendered");
  for (const name of ["chop", "treeFall", "countdown", "rocket", "orbit", "wind", "saw"] as const) {
    const c = renderSound(files.get(name));
    for (const d of c.data) names.set(d, name);
    sound.bank.take({ name, clip: c, ms: 1 });
  }
  sound.events([{ type: "gesture", item: "wood", done: true } as GameEvent]);
  check(seen.map((s) => s.name).join() === "chop,treeFall", JSON.stringify(seen));
  seen.length = 0;
  sound.liftoff(5, 9);
  check(seen.map((s) => `${s.name}@${s.delay}`).join() === "countdown@0,countdown@1,countdown@2,countdown@3,countdown@4,rocket@5,orbit@14", JSON.stringify(seen));
  sound.ambient(true);
  sound.setMachines({ saw: 0.6 });
  sound.tick();
  check(loops.get("saw") === 0.6 && loops.get("wind")! > 0, JSON.stringify([...loops]));
  sound.setMachines({});
  sound.tick();
  check(!loops.has("saw"), "gone when far");
  sound.ambient(false);
  check(!loops.size, "no loop outside the world");
});
