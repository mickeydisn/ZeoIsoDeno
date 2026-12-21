/** The game's sounds: which event plays what, the limit, silence at volume 0. No browser: the synth is a fake. */
import type { GameEvent } from "@iso-engine/game/types.ts";
import {
  MASTER_CEILING, MAX_SOUNDS, newCauses, RECIPES, Sound, soundFor, type Synth, type Tone, WORKSHOP_RANGE, workshopLoudness,
} from "../web/game/sound.ts";
import { defaultSettings, normalizeSettings } from "../web/game/settings.ts";

function same(a: unknown, b: unknown): void {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`attendu ${JSON.stringify(b)}, reçu ${JSON.stringify(a)}`);
}

function fake() {
  const played: (readonly Tone[])[] = [];
  const ends: (() => void)[] = [];
  const seen = { air: 0, master: -1, made: 0 };
  const synth: Synth = {
    play: (t, _g, done) => (played.push(t), void ends.push(done)),
    ambient: (g) => void (seen.air = g),
    master: (v) => void (seen.master = v),
  };
  const sound = new Sound(() => (seen.made++, synth));
  return { sound, played, ends, seen };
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

Deno.test("sons : rien avant le premier geste, et rien au volume 0 ou coupé", () => {
  const f = fake();
  f.sound.setVolume(1);
  same([f.sound.play("place"), f.seen.made], [false, 0]);
  f.sound.unlock();
  f.sound.unlock();
  same([f.seen.made, f.seen.master], [1, MASTER_CEILING]);
  f.sound.setVolume(0);
  f.sound.ambient(true);
  same([f.sound.play("place"), f.played.length, f.seen.air, f.seen.master], [false, 0, 0, 0]);
  f.sound.setVolume(0.8, true);
  same([f.sound.play("alert"), f.played.length, f.seen.master], [false, 0, 0]);
  f.sound.setVolume(0.8);
  same([f.sound.play("alert"), f.seen.air > 0], [true, true]);
});

Deno.test("sons : 8 à la fois au plus, l'ambiance comprise", () => {
  const f = fake();
  f.sound.unlock();
  f.sound.setVolume(1);
  f.sound.ambient(true);
  for (let i = 0; i < 20; i++) f.sound.play("pickup");
  same(f.played.length, MAX_SOUNDS - 1);
  f.ends[0]();
  same([f.sound.play("pickup"), f.sound.play("pickup")], [true, false]);
});

Deno.test("sons : une réponse des règles joue chaque bruit une seule fois", () => {
  const f = fake();
  f.sound.unlock();
  f.sound.setVolume(1);
  f.sound.events([{ type: "dismantled" }, { type: "dismantled" }, { type: "placed" }] as GameEvent[]);
  same(f.played, [RECIPES.demolish, RECIPES.place]);
});

Deno.test("sons : jamais fort, l'atelier seulement de près, une alerte seulement si elle est neuve", () => {
  same(Object.values(RECIPES).every((r) => r.every((t) => t.peak <= 0.3)), true);
  const me = { x: 0, y: 0 };
  same([workshopLoudness(me, []), workshopLoudness(me, [{ x: WORKSHOP_RANGE, y: 0 }]), workshopLoudness(me, [me])], [0, 0, 1]);
  same([newCauses(null, ["a"]), newCauses(new Set(["a"]), ["a", "b"])], [[], ["b"]]);
});

Deno.test("sons : le volume et la coupure se gardent", () => {
  same(defaultSettings().muted, false);
  const s = normalizeSettings(JSON.parse(JSON.stringify({ ...defaultSettings(), volume: 0.25, muted: true })));
  same([s.volume, s.muted], [0.25, true]);
  same(normalizeSettings({ muted: "oui" }).muted, false);
});
