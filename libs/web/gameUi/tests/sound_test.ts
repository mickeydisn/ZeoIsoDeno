/** The game's sounds: which event plays what, the limits, the four volumes. No browser: the synth is a fake. */
import type { GameEvent, Rules } from "@iso-engine/game/types.ts";
import {
  MASTER_CEILING, MAX_SAME, MAX_SOUNDS, newCauses, RECIPES, Sound, soundFor, type Synth, type Tone, WORKSHOP_RANGE, workshopLoudness,
} from "../sound/sound.ts";
import { materialOf } from "../sound/effects/effects.ts";
import type { Bus, Levels } from "../sound/engine.ts";
import { defaultSettings, normalizeSettings, volumesOf } from "../games/settings.ts";

function same(a: unknown, b: unknown): void {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`attendu ${JSON.stringify(b)}, reçu ${JSON.stringify(a)}`);
}

const ALL: Levels = { music: 1, ambience: 1, effects: 1, interface: 1 };

function fake() {
  const played: (readonly Tone[])[] = [], buses: Bus[] = [], ends: (() => void)[] = [];
  const loops = new Map<string, number>();
  const seen = { master: -1, made: 0, layers: null as unknown, levels: null as Levels | null, notes: 0, cut: 0, timers: 0, now: 0 };
  const synth: Synth = {
    now: () => seen.now,
    tones: (t, bus, _g, done) => (played.push(t), buses.push(bus), void ends.push(done)),
    sample: (_c, _v, bus, _g, _p, _d, done) => (buses.push(bus), void ends.push(done)),
    loop: (name, _c, _b, g) => void (g > 0 ? loops.set(name, g) : loops.delete(name)),
    stopSamples: () => loops.clear(),
    note: () => void seen.notes++,
    stopMusic: () => void seen.cut++,
    layers: (l) => void (seen.layers = l),
    volumes: (l, m) => void (seen.levels = l, seen.master = m),
  };
  const sound = new Sound(() => (seen.made++, synth), () => (seen.timers++, () => void seen.timers--), () => 0.5);
  return { sound, played, buses, ends, seen, loops };
}

Deno.test("sons : chaque événement a son bruit", () => {
  const of = (e: Partial<GameEvent> & { type: GameEvent["type"] }) => soundFor(e as GameEvent);
  same(of({ type: "gesture", item: "wood" } as GameEvent), "chop");
  same(of({ type: "gesture", item: "flint" } as GameEvent), "pickup");
  same(of({ type: "taken" }), "pickup");
  same(of({ type: "placed" }), "place");
  same(of({ type: "dismantled" }), "demolish");
  same(of({ type: "pathChanged", on: false } as GameEvent), "demolish");
  same(of({ type: "unlocked" }), "research");
  same(of({ type: "delivered" }), null);
});

Deno.test("sons : poser et finir un bâtiment sonne selon sa matière", () => {
  const rules = { builds: [{ id: "slab", cost: [{ id: "stone", n: 6 }] }, { id: "hut", cost: [{ id: "wood", n: 6 }, { id: "fiber", n: 3 }] }] } as unknown as Rules;
  same(soundFor({ type: "placed", id: 1, build: "slab" }, rules), "placeStone");
  same(soundFor({ type: "built", id: 1, build: "hut" }, rules), "buildWood");
  same(materialOf([{ id: "plank", n: 4 }, { id: "iron_ingot", n: 2 }]), "Metal");
  same(materialOf([{ id: "cloth", n: 4 }]), "Soft");
});

Deno.test("sons : rien avant le premier geste, et rien au volume 0 ou coupé", () => {
  const f = fake();
  f.sound.setVolumes(ALL);
  same([f.sound.play("place"), f.seen.made], [false, 0]);
  f.sound.unlock();
  f.sound.unlock();
  same([f.seen.made, f.seen.master], [1, MASTER_CEILING]);
  f.sound.setVolumes({ music: 0, ambience: 0, effects: 0, interface: 0 });
  f.sound.ambient(true);
  f.sound.tick();
  same([f.sound.play("place"), f.sound.step("grass"), f.played.length, f.seen.layers], [false, false, 0, null]);
  f.sound.setVolumes(ALL, true);
  same([f.sound.play("alert"), f.played.length, f.seen.master], [false, 0, 0]);
});

Deno.test("sons : quatre volumes séparés", () => {
  const f = fake();
  f.sound.unlock();
  f.sound.setVolumes({ music: 0, ambience: 0, effects: 0, interface: 1 });
  same([f.sound.play("place"), f.sound.play("click")], [false, true]);
  same(f.buses, ["interface"]);
});

Deno.test("sons : la nuit, la musique joue moins fort", () => {
  const f = fake();
  f.sound.unlock();
  f.sound.setVolumes(ALL);
  f.sound.setNight(1);
  same([f.seen.levels!.music < 0.6, f.seen.levels!.effects], [true, 1]);
});

Deno.test("sons : hors du monde, plus de minuterie, d'ambiance ni de musique", () => {
  const f = fake();
  f.sound.unlock();
  f.sound.setVolumes(ALL);
  f.sound.ambient(true);
  f.sound.ambient(true);
  f.sound.tick();
  same([f.seen.timers, f.seen.layers !== null], [1, true]);
  f.sound.launched();
  f.sound.tick();
  same(f.seen.notes > 0, true);
  f.sound.ambient(false);
  same([f.seen.timers, f.seen.layers, f.seen.cut > 0], [0, null, true]);
});

Deno.test("sons : 24 à la fois au plus, 3 du même son, 4 pas au plus", () => {
  const f = fake();
  f.sound.unlock();
  f.sound.setVolumes(ALL);
  for (let i = 0; i < 20; i++) f.sound.play("pickup");
  same(f.played.length, MAX_SAME);
  f.ends[0]();
  same([f.sound.play("pickup"), f.sound.play("pickup")], [true, false]);
  same(Array.from({ length: 6 }, () => f.sound.step("stone")).filter(Boolean).length, MAX_SAME);
  same(["grass", "wood", "snow"].map((g) => f.sound.step(g as "grass")), [true, false, false]);
  const names = ["chop", "pick", "dig", "flint", "place", "demolish", "sort", "click", "confirm", "error", "research", "alert", "forge"] as const;
  for (const n of names) for (let i = 0; i < 3; i++) f.sound.play(n);
  // every sound still going
  same(f.ends.length - 1, MAX_SOUNDS);
});

Deno.test("sons : une réponse des règles joue chaque bruit une seule fois", () => {
  const f = fake();
  f.sound.unlock();
  f.sound.setVolumes(ALL);
  f.sound.events([{ type: "dismantled" }, { type: "dismantled" }, { type: "placed" }] as GameEvent[]);
  same(f.played, [RECIPES.demolish, RECIPES.place]);
});

Deno.test("sons : jamais fort, l'atelier seulement de près, une alerte seulement si elle est neuve", () => {
  same(Object.values(RECIPES).every((r) => r.every((t) => t.peak <= 0.3)), true);
  const me = { x: 0, y: 0 };
  same([workshopLoudness(me, []), workshopLoudness(me, [{ x: WORKSHOP_RANGE, y: 0 }]), workshopLoudness(me, [me])], [0, 0, 1]);
  same([newCauses(null, ["a"]), newCauses(new Set(["a"]), ["a", "b"])], [[], ["b"]]);
});

Deno.test("sons : les volumes et la coupure se gardent ; l'ancien volume unique est repris", () => {
  same(defaultSettings().muted, false);
  const s = normalizeSettings(JSON.parse(JSON.stringify({ ...defaultSettings(), musicVolume: 0.25, muted: true })));
  same([s.musicVolume, s.effectsVolume, s.muted], [0.25, 0.7, true]);
  same(volumesOf(normalizeSettings({ volume: 0.25 })), { music: 0.25, ambience: 0.25, effects: 0.25, interface: 0.25 });
  same(normalizeSettings({ muted: "oui" }).muted, false);
});
