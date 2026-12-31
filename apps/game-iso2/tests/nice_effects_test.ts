/** The player's choice of the beautiful effects: kept, repaired, said in French; its key is free. */
import { assert, assertEquals } from "@std/assert";
import { ACTIONS } from "../../../libs/web/gameUi/games/settings.ts";
import { DEFAULT_EFFECTS, EFFECTS_KEY, effectsNote, levelOf, NiceEffects, PARTS, readEffects, SWITCH_KEY } from "../web/js/play/speed/niceEffects.ts";

const storeOf = (text: string | null) => ({ kept: text, getItem: () => storeOf.last!.kept, setItem(_k: string, v: string) { this.kept = v; } });
storeOf.last = null as null | { kept: string | null };
const store = (text: string | null) => storeOf.last = storeOf(text);

Deno.test("a choice never made or broken takes its first values", () => {
  for (const bad of [null, "{", "null", "[]", '{"on":"yes","strength":"huge"}']) assertEquals(readEffects(store(bad)), { ...DEFAULT_EFFECTS }, String(bad));
  assertEquals(readEffects(store('{"on":false,"strength":"strong"}')), { ...DEFAULT_EFFECTS, on: false, strength: "strong" });
});

Deno.test("kept off, the drawing is not even told; the switch keeps the strength", () => {
  const s = store('{"on":false,"strength":"light"}'), sent: unknown[] = [], fx = new NiceEffects(s, (w) => sent.push(w));
  assertEquals([fx.on, sent], [false, []]);
  fx.toggle();
  assertEquals([fx.on, sent, JSON.parse(s.kept!)], [true, [{ ...DEFAULT_EFFECTS, strength: "light" }], { ...DEFAULT_EFFECTS, strength: "light" }]);
  fx.toggle();
  assertEquals([fx.on, sent.length], [false, 2]);
});

Deno.test("a card that cannot: shown as off, said in a sentence, and one may try again", () => {
  const sent: unknown[] = [], fx = new NiceEffects(store('{"on":true}'), (w) => sent.push(w));
  fx.told({ on: false, detail: 0, refused: true });
  assertEquals(fx.on, false);
  assert(effectsNote({ on: true, strength: "normal" }, { on: false, detail: 0, refused: true }).includes("carte graphique"));
  assert(effectsNote({ on: true, strength: "normal" }, { on: true, detail: 1 }).includes("allégés"));
  fx.toggle();
  assertEquals([fx.on, sent.length], [true, 2]);
});

Deno.test("the sun's shadows are kept, repaired when broken, and sent to the worker", () => {
  assertEquals(readEffects(store('{"sunShadows":false}')).sunShadows, false);
  assertEquals(readEffects(store('{"sunShadows":"no"}')).sunShadows, true);
  const s = store('{"on":true,"strength":"normal","sunShadows":false}'), sent: { sunShadows?: boolean }[] = [];
  const fx = new NiceEffects(s, (w) => sent.push(w));
  assertEquals(sent[0].sunShadows, false);
  fx.set({ sunShadows: true });
  assertEquals([sent[1].sunShadows, JSON.parse(s.kept!).sunShadows], [true, true]);
});

Deno.test("its key serves nothing else, and its name in the store is its own", () => {
  assertEquals(ACTIONS.filter((a) => a.code === SWITCH_KEY), []);
  assert(EFFECTS_KEY !== "zeoiso-reglages");
});

Deno.test("the live grass is kept apart from the rest", () => {
  const s = store('{"liveGrass":"no"}'), sent: { on: boolean; liveGrass?: boolean }[] = [], fx = new NiceEffects(s, (w) => sent.push(w));
  assertEquals(sent[0].liveGrass, true);
  fx.set({ liveGrass: false });
  assertEquals([sent[1].on, sent[1].liveGrass, readEffects(s).liveGrass], [true, false, false]);
});

Deno.test("each part may be switched off alone, and says what it does", () => {
  for (const [id, label, note] of PARTS) {
    assert(label && note, id);
    const s = store(null), sent: Record<string, unknown>[] = [], fx = new NiceEffects(s, (w) => sent.push({ ...w }));
    fx.set({ [id]: false });
    assertEquals([sent[1], readEffects(s)], [{ ...DEFAULT_EFFECTS, [id]: false }, { ...DEFAULT_EFFECTS, [id]: false }]);
  }
});

Deno.test("the one choice on top says which level the switches are", () => {
  assertEquals([levelOf({ ...DEFAULT_EFFECTS, on: false }), levelOf(DEFAULT_EFFECTS), levelOf({ ...DEFAULT_EFFECTS, strength: "strong" })], ["light", "normal", "fine"]);
  assertEquals([levelOf({ ...DEFAULT_EFFECTS, strength: "light" }), levelOf({ ...DEFAULT_EFFECTS, fireflies: false })], ["custom", "custom"]);
});
