/** The light of the picture: a broken value means normal; each choice lights the right night; normal keeps the hour. */
import { assertEquals } from "@std/assert";
import { nightAt } from "../web/js/play/scene/night.ts";
import { SKY_KEY, SkyChoice, skyHour, skyOf } from "../web/js/play/scene/skyChoice.ts";

const storeOf = (first: string | null) => {
  const kept = new Map(first === null ? [] : [[SKY_KEY, first]]);
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
};

Deno.test("never chosen, unknown or broken: normal", () => {
  for (const bad of [null, "", "soleil", "NUIT"]) assertEquals(skyOf(bad), "normal");
  assertEquals(new SkyChoice(storeOf("soleil"), () => {}).now, "normal");
});

Deno.test("each choice lights the right night: full day, a real dusk, deep night", () => {
  assertEquals(nightAt(skyHour("day", 2)), 0);
  const dusk = nightAt(skyHour("dusk", 2));
  assertEquals(dusk > 0 && dusk < 1, true);
  assertEquals(nightAt(skyHour("night", 13)), 1);
});

Deno.test("normal gives back the hour unchanged", () => {
  for (const hour of [0, 6.6, 13, 19.2, 23.9]) assertEquals(skyHour("normal", hour), hour);
});

Deno.test("a choice is kept and applied at once; a same choice does nothing", () => {
  const store = storeOf(null), applied: string[] = [];
  const choice = new SkyChoice(store, (s) => applied.push(s));
  assertEquals([choice.choose("night"), choice.choose("night"), applied], ["", "", ["night"]]);
  assertEquals(new SkyChoice(store, () => {}).now, "night");
});
