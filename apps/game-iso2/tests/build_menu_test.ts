/** "Bâtir": the composed buildings first, by family; the others in one tab each; none lost at any age. What is a block of a quarter is not here. */
import { assert, assertEquals } from "@std/assert";
import { checkRules, say as sayRule } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { buildList } from "../../../libs/web/gameUi/build/buildList.ts";
import { isoRules } from "../web/js/play/land/isoRules.ts";
import { type BuildMenu, buildModel, FAMILIES, lightSays } from "../web/js/ui/strips/buildModel.ts";
import { BuildStrip, openBuilds, opener, wayTo } from "../web/js/ui/strips/buildStrip.ts";
import { El, page } from "./stand_in_page.ts";

const rules = isoRules(checkRules(JSON.parse(await readGameText())).rules);
const say = (code: string, vars?: Record<string, string | number>) => sayRule(rules, code, vars);

/** A game at this age, with the researches of the builds up to `known`. */
function at(age: number, known = age): GameState {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.age = age;
  s.unlocks = rules.unlocks.filter((u) => (u.effects.builds ?? []).some((id) => rules.builds.find((b) => b.id === id)!.age <= known)).map((u) => u.id);
  return s;
}
function menu(s: GameState, search = ""): BuildMenu {
  const open = openBuilds(s, rules);
  return buildModel(s, rules, buildList(rules, s.age, open, (b) => opener(s, rules, say, b), search), open);
}
/** The open buildings of each tab. */
const tabs = (m: BuildMenu) => ({
  main: m.families.flatMap((f) => f.open.map((b) => b.id)),
  special: m.special.flatMap((g) => g.open.map((b) => b.id)),
  decor: m.decor.flatMap((g) => g.open.map((b) => b.id)),
  unit: m.unit.flatMap((g) => g.open.map((b) => b.id)),
});

Deno.test("every open building is in one tab and one only, at each age, researched or not", () => {
  for (let age = 1; age <= 10; age++) {
    for (const known of [0, age - 1, age]) {
      const s = at(age, known), all = Object.values(tabs(menu(s))).flat();
      assertEquals(all.toSorted(), openBuilds(s, rules).map((b) => b.id).toSorted(), `age ${age}, known ${known}`);
    }
  }
});

Deno.test("the composed buildings alone in the first tab, by family, in the same order, the newest first", () => {
  for (let age = 1; age <= 10; age++) {
    const m = menu(at(age)), order = FAMILIES.map((f) => f.id);
    assertEquals(m.families.map((f) => f.id), order.filter((id) => m.families.some((f) => f.id === id)));
    for (const f of m.families) {
      for (const b of f.open) assert(b.grows, b.id);
      assertEquals(f.open.map((b) => b.age), f.open.map((b) => b.age).toSorted((a, b) => b - a), f.id);
    }
    for (const g of [...m.special, ...m.decor, ...m.unit]) for (const b of g.open) assert(!b.grows, b.id);
  }
  const four = Object.fromEntries(menu(at(4)).families.map((f) => [f.id, f.open.map((b) => b.id)]));
  assertEquals(four, {
    home: ["grow_home4", "grow_home3", "grow_home2", "grow_home1"],
    harvest: ["grow_harvest1"],
    mine: ["grow_mine2"],
    farm: ["grow_farm2"],
    craft: ["grow_craft4", "grow_craft3", "grow_craft2", "grow_craft1"],
    store: ["grow_store4", "grow_stone", "grow_store2", "grow_store1"],
    research: ["grow_research4", "grow_research3", "grow_research2", "grow_research1"],
  });
});

Deno.test("a classic building goes apart only once a composed one open now holds it", () => {
  const early = tabs(menu(at(1, 0)));
  for (const id of ["slab", "woodpile"]) assert(early.special.includes(id), id);
  const one = tabs(menu(at(1)));
  for (const id of ["woodpile", "slab"]) assert(one.unit.includes(id), id);
  assert(tabs(menu(at(4))).unit.includes("woodpile"));
});

Deno.test("what is a block of a quarter is ordered there: in no tab, at any age", () => {
  for (const age of [1, 4, 9]) {
    const all = Object.values(tabs(menu(at(age)))).flat();
    for (const id of ["campfire", "hearth", "totem", "hall", "shipyard", "windmill", "gatherer", "carpenter"]) assert(!all.includes(id), `age ${age} ${id}`);
  }
});

Deno.test("the special ones and those sold by the unit: under their headings, in a fixed order", () => {
  const m = menu(at(9));
  assertEquals(m.special.map((g) => g.id), ["gather", "craft"]);
  assertEquals(m.unit.map((g) => g.id), ["store", "craft"]);
});

Deno.test("the decor has its tab, the lights first, weak and strong, warm and cold", () => {
  assertEquals(menu(at(7)).decor.map((g) => g.id), ["light", "seat", "plant", "statue", "thing"]);
  const lights = (age: number) => menu(at(age)).decor[0].open;
  assertEquals(lights(1).map((b) => b.id), ["deco_petit_feu", "deco_bol_feu", ...["froide", "chaude", "magenta", "verte", "bleue", "neutre"].map((t) => `deco_lampe_${t}_bois`)]);
  assert(lights(2).some((b) => b.id === "street_lamp") && lights(6).some((b) => b.id === "streetlamp"));
  const says = lights(7).map((b) => lightSays(b.light!));
  for (const word of ["Douce", "Moyenne", "Forte", "très chaude", " chaude", "froide"]) assert(says.some((t) => t.includes(word)), word);
});

/** The strip drawn on a stand-in page; the pictures cannot be drawn there, which is told and not tested. */
function draw(s: GameState, tool: string | null = null) {
  page();
  const told = [console.warn, console.error];
  console.warn = console.error = () => {};
  const strip = new BuildStrip(), v = { s, rules, tool, say, on: {} } as never;
  const read = () => {
    const head = (strip.head(v, () => {}) as unknown as El[]).flatMap((e) => e.all()), body = (strip.body(v) as unknown as El[]).flatMap((e) => e.all());
    return { tabs: head.filter((e) => e.dataset.cat), body, cards: body.filter((e) => e.dataset.card) };
  };
  const out = read();
  // the age buttons under a family, and the large tile
  const ages = (family: string) => out.body.find((e) => e.dataset.family === family)!.all().filter((e) => e.tag === "button" && e.classList.contains("ui-btn"));
  [console.warn, console.error] = told;
  return { strip, read, ages, ...out };
}

Deno.test("the first tab opens by default: a large tile for each family, every age under it", () => {
  const d = draw(at(4));
  assertEquals(d.tabs.map((t) => t.dataset.cat), ["main", "decor", "unit"]);
  assert(d.tabs[0].classList.contains("on"));
  const big = d.cards.filter((c) => c.classList.contains("big")).map((c) => c.dataset.card);
  assertEquals(big, ["grow_home4", "grow_harvest1", "grow_mine2", "grow_farm2", "grow_craft4", "grow_store4", "grow_research4"]);
  const home = d.ages("home").map((c) => c.dataset.card);
  assertEquals(home.slice(0, 4), ["grow_home1", "grow_home2", "grow_home3", "grow_home4"]);
  assert(home.length > 4 && d.ages("home").slice(4).every((c) => c.classList.contains("shut")));
});

Deno.test("a family with nothing open shows its padlock and why", () => {
  const d = draw(at(1, 0)), harvest = d.body.find((e) => e.dataset.family === "harvest")!;
  const large = harvest.all().filter((e) => e.classList.contains("ui-tile"));
  assertEquals(large.length, 1);
  assert(large[0].classList.contains("shut") && /Savoir : ./.test(large[0].textContent));
  assert(harvest.all().filter((e) => e.dataset.card && e.tag === "button").every((e) => e.classList.contains("shut")));
});

Deno.test("a tab tells what it holds, so that a building asked for elsewhere lights it", () => {
  const d = draw(at(4)), holds = (id: string) => d.tabs.find((t) => t.dataset.cat === id)!.dataset.holds.split(" ");
  assert(holds("unit").includes("woodpile") && holds("main").includes("grow_home1"));
});

Deno.test("the search looks in every tab and says where each one is", () => {
  const d = draw(at(4));
  (d.strip as unknown as { search: string }).search = "a";
  const found = d.read().body.filter((e) => e.tag === "h3").map((e) => e.textContent);
  assertEquals(found, ["Principaux", "Spéciaux", "Déco", "À l'unité"]);
});

/** The strip with the taking in hand told, for what a press does. */
function play(s: GameState, strip = new BuildStrip(), tool: string | null = null) {
  page();
  const told = [console.warn, console.error];
  console.warn = console.error = () => {};
  const taken: string[] = [], said: string[] = [];
  const v = { s, rules, tool, say, on: { build: (id: string) => taken.push(id) }, message: (t: string) => said.push(t) } as never;
  const cards = (strip.body(v) as unknown as El[]).flatMap((e) => e.all()).filter((e) => e.dataset.card);
  [console.warn, console.error] = told;
  const home = () => cards.filter((c) => c.dataset.card.startsWith("grow_home"));
  return {
    strip, cards, taken, said,
    big: home().find((c) => c.classList.contains("big"))?.dataset.card,
    chips: home().filter((c) => c.classList.contains("ui-btn") && !c.classList.contains("on")).map((c) => c.dataset.card),
    press: (id: string) => (cards.find((c) => c.dataset.card === id) as unknown as { onclick(): void }).onclick(),
  };
}

Deno.test("an open age pressed below becomes the large tile, in hand, and stays until a newer age opens", () => {
  const first = play(at(3));
  assertEquals(first.big, "grow_home3");
  first.press("grow_home2");
  assertEquals(first.taken, ["grow_home2"]);
  const after = play(at(3), first.strip, "grow_home2");
  assertEquals([after.big, after.chips.slice(0, 2)], ["grow_home2", ["grow_home1", "grow_home3"]]);
  assertEquals(play(at(3), first.strip).big, "grow_home2");
  assertEquals(play(at(4), first.strip).big, "grow_home4");
  // taken another way (pipette, quest)
  assertEquals(play(at(4), first.strip, "grow_home1").big, "grow_home1");
});

Deno.test("a closed card opens the researches on its research; with none, on the way to its age", () => {
  const asked: string[] = [], hear = (e: Event) => asked.push((e as CustomEvent<string>).detail);
  globalThis.addEventListener("zeoiso-research", hear);
  const young = play(at(2));
  young.press("grow_home3");
  assertEquals(asked, ["pan_de_bois"]);
  const chip = young.cards.find((c) => c.dataset.card === "grow_home3")!;
  assert(chip.classList.contains("shut") && !chip.attrs["aria-disabled"] && !chip.disabled);
  assert((chip as unknown as { title: string }).title === `Le quartier à colombages : ${opener(at(2), rules, say, rules.builds.find((b) => b.id === "grow_home3")!)}` && young.taken.length === 0);
  const start = play(at(1, 0));
  start.press("grow_harvest1");
  assertEquals(asked.at(-1), "camp_recolte");
  // a building no research opens, of the next age: the way to that age
  const s = at(1);
  const wait = wayTo(s, rules, rules.builds.find((b) => b.id === "carpenter")!);
  assert(wait && (wait.id === "" || rules.unlocks.some((u) => u.id === wait.id)));
  globalThis.removeEventListener("zeoiso-research", hear);
});
