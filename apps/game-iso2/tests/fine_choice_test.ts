/** The definition of the pictures: the finest at first, kept, and put back when the game could not be saved. */
import { assert, assertEquals } from "@std/assert";
import { DEFINITIONS } from "../../../iso-game/page/definition.ts";
import { FINE_KEY, FineChoice } from "../web/js/play/speed/fineChoice.ts";

const storeOf = (first: string | null) => {
  const kept = new Map(first === null ? [] : [[FINE_KEY, first]]);
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
};

Deno.test("never chosen or unknown: the finest; a choice is kept and opens the page once", () => {
  for (const bad of [null, "", "huge"]) assertEquals(new FineChoice(storeOf(bad), () => true).now.id, "fine");
  const store = storeOf(null), opened: string[] = [], art = DEFINITIONS.find((d) => d.id === "extra")!;
  const choice = new FineChoice(store, (d) => (opened.push(d.id), true));
  assertEquals([choice.choose(choice.now), choice.choose(art), opened], ["", "", ["extra"]]);
  assertEquals(new FineChoice(store, () => true).now, art);
});

Deno.test("the game could not be saved: the page stays, with the definition it had", () => {
  const store = storeOf("light"), choice = new FineChoice(store, () => false);
  assert(choice.choose(DEFINITIONS[0]).includes("sauvegardée"));
  assertEquals(store.getItem(FINE_KEY), "light");
});
