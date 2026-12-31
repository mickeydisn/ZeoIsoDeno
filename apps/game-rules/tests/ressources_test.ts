/**
 * Les ressources par biome, sur les VRAIES règles (iso-config/game-rules/) :
 * argile + charbon -> briques, lin -> toile, résine + charbon -> goudron, la pierre du sol à la main
 * et par un ramasseur de pierres. Les mondes sont de petits champs de cases posés à la main.
 */
import { assert, assertEquals } from "@std/assert";
import { add } from "@iso-engine/game/goods/inventory.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { flows } from "@iso-engine/game/goods/flows.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { parse, serialize } from "@iso-engine/game/saves/save.ts";
import { progressOf } from "@iso-engine/game/goals/objectives.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import type { Action, GameState, Rules, WorldView } from "@iso-engine/game/types.ts";
import { harvestRuleFor } from "@iso-engine/game/rules/lookup.ts";

// ---------- les vraies règles, avec des habitants qui arrivent vite ----------

const raw = JSON.parse(await readGameText());
raw.settings.arrivalFirst = 2;
raw.settings.arrivalEvery = 2;
const checked = checkRules(raw);
assertEquals(checked.problems, []);
const R: Rules = checked.rules;
// les bâtiments seuls d'avant les quartiers : toujours là dans les parties d'alors
for (const b of R.builds) delete b.hidden;

const sim = (s: GameState, a: Action, v?: WorldView) => reduce(s, a, R, v);

function pass(s: GameState, seconds: number, view?: WorldView): GameState {
  for (let t = 0; t < seconds - 1e-9; t += 0.25) s = sim(s, { type: "tick", dt: Math.min(0.25, seconds - t) }, view).state;
  return s;
}

function give(s: GameState, items: Record<string, number>): GameState {
  const out = structuredClone(s);
  out.inventory.size = 60;
  for (const [id, n] of Object.entries(items)) out.inventory = add(out.inventory, R.items, id, n).inv;
  return out;
}

function put(s: GameState, build: string, x: number, y: number, view?: WorldView): { s: GameState; id: number } {
  s = sim(s, { type: "move", x: x + 1, y }).state;
  const p = sim(s, { type: "place", build, x, y, r: 0, cells: [{ x, y }] }, view);
  const placed = p.events.find((e) => e.type === "placed");
  if (!placed || placed.type !== "placed") throw new Error(`place ${build}: ${JSON.stringify(p.events)}`);
  return { s: sim(p.state, { type: "work", id: placed.id, dt: 100 }).state, id: placed.id };
}

/** Un hameau le long de la rue y = 0 : trois huttes, un feu, puis les bâtiments demandés. */
function hamlet(parts: [name: string, build: string, x: number, view?: WorldView][]) {
  let s = give(newGame(R, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } }), { wood: 100, stone: 100, fiber: 60, rope: 40, plank: 200, cutstone: 120, brick: 0, bucket: 10, peg: 10, thatch: 10, pot: 10, hinge: 10, wheel: 10, lamp: 10 });
  // l'âge 2, la hotte et les mines sont déjà là
  s = { ...s, age: 2, unlocks: ["hotte", "grenier", "charbon", "terre_cuite", "mines", "tissage", "goudron", "camp_lin", "four_briques", "bas_fourneau", "fosse_goudron", "stonepicker"] };
  const id: Record<string, number> = {};
  for (const [name, build, x, view] of [["hut1", "grow_home1", 0], ["hut2", "grow_home1", -2], ["hut3", "grow_home1", -4], ["fire", "campfire", -6], ...parts] as [string, string, number, WorldView?][]) {
    const y = name.startsWith("hut") || name === "fire" ? -1 : 1;
    const r = put(s, build, x, y, view);
    s = r.s;
    id[name] = r.id;
  }
  s = sim(s, { type: "path", tiles: Array.from({ length: 46 }, (_, i) => ({ x: -5 + i, y: 0 })), on: true }).state;
  return { s: sim(s, { type: "move", x: 0, y: 3 }).state, id };
}

/** Des cases de minerai (ou de plantes) : 6 autour du point, chacune sur sa case. */
const field = (cx: number, cy: number, sheet: string, label: string, n = 6) =>
  Array.from({ length: n }, (_, i) => ({ x: cx - 1 + (i % 3), y: cy + 2 + Math.floor(i / 3), sheet, label }));
const world = (list: { x: number; y: number; sheet: string; label: string }[]): WorldView => ({
  near: (x, y, r) => list.filter((o) => Math.hypot(o.x - x, o.y - y) <= r),
});
const perMin = (s: GameState, item: string) => flows(s, R).items.find((i) => i.item === item)?.producedPerMin ?? 0;
const have = (s: GameState, item: string) => s.stats.produced[item] ?? 0;

// ---------- les règles ----------

Deno.test("ressources : pin -> bois et résine, fleurs -> lin, herbe -> fibres, argile au sol ; la pierre et l'argile se prennent à la main", () => {
  const pine = harvestRuleFor(R, "VoxTree", "vox_tree_pineTallB")!;
  assertEquals([pine.gives?.id, pine.also?.id], ["wood", "resin"]);
  // a pine is a tree like any other: same wood, gestures, tool, regrowth and seeds as the general rule
  const { label: _, also: __, ...same } = pine;
  assertEquals(same, harvestRuleFor(R, "VoxTree", "vox_tree_oak"));
  assertEquals(harvestRuleFor(R, "VoxTree", "vox_tree_oak")?.gives?.id, "wood");
  assertEquals(harvestRuleFor(R, "VoxFlower", "vox_flower_purpleA")?.gives?.id, "flax");
  assertEquals(harvestRuleFor(R, "VoxFlower", "vox_flower_yellowA")?.gives?.id, "flax"); // every flower
  assertEquals(harvestRuleFor(R, "VoxFlower", "vox_grass")?.gives?.id, "fiber");
  for (const [ore, item] of [["stone", "stone"], ["clay", "clay"]]) {
    for (const rich of ["", "_mid", "_low"]) assertEquals(harvestRuleFor(R, "VoxRock", `vox_ore_${ore}${rich}`)?.gives?.id, item, `${ore}${rich}`);
  }
  // à la main : 1 pièce par geste
  for (const label of ["vox_ore_stone_low", "vox_ore_clay_low"]) {
    let s = sim(give(newGame(R, { seed: 1, start: { x: 40, y: 40 } }), {}), { type: "move", x: 40, y: 40 }).state;
    s = { ...s, unlocks: ["terre_cuite"] }; // l'argile se prend à la main seulement après sa découverte ; la pierre est libre
    let got = 0;
    for (let i = 0; i < 6; i++) {
      s = pass(s, 1);
      const r = sim(s, { type: "harvest", x: 40, y: 41, sheet: "VoxRock", label });
      s = r.state;
      const g = r.events.find((e) => e.type === "gesture");
      if (g && g.type === "gesture") got += g.n;
    }
    assertEquals(got, 6, label);
  }
});

Deno.test("ressources : la liste des objets, bâtiments et recherches neufs", () => {
  const ids = R.items.map((i) => i.id);
  assertEquals(ids.slice(ids.indexOf("clay"), ids.indexOf("tar") + 1), ["clay", "brick", "cloth", "resin", "tar"]);
  const models = Object.fromEntries(["claypit", "kiln", "flaxpicker", "loom", "resintap", "tarpit"].map((id) => [id, R.builds.find((b) => b.id === id)!.building]));
  assertEquals(models, { claypit: "glaisiere", kiln: "four_briques", flaxpicker: "cueilleur_lin", loom: "metier_tisser", resintap: "resinier", tarpit: "fosse_goudron" });
  // le bas fourneau veut 10 briques ; la brouette se paie en fioles et un panier, plus en toile
  assert(R.builds.find((b) => b.id === "smelter_iron")!.cost.some((c) => c.id === "brick" && c.n === 10));
  assertEquals(R.unlocks.find((u) => u.id === "brouette")!.cost, [{ id: "bark", n: 10 }, { id: "soot", n: 3 }, { id: "tablet", n: 3 }, { id: "basket", n: 1 }]);
  // les bâtiments neufs sont de l'âge 2 : l'âge 3 n'existe pas
  for (const id of Object.keys(models)) assertEquals(R.builds.find((b) => b.id === id)!.age, id === "flaxpicker" ? 1 : 2);
});

// ---------- les chaînes ----------

Deno.test("briques : 0 par minute sans charbon, environ 12 avec une glaisière et une mine de charbon", () => {
  const clay = field(22, 0, "VoxRock", "vox_ore_clay_low"), coal = field(32, 0, "VoxRock", "vox_ore_coal_low");
  // argile seule : le four attend le charbon
  const w1 = world(clay);
  const a = hamlet([["pile", "woodpile", 14], ["argile", "claypit", 22, w1], ["four", "kiln", 8], ["relais", "relay", 11]]);
  const s1 = pass(a.s, 360, w1);
  assert(have(s1, "clay") >= 20, `argile : ${have(s1, "clay")}`);
  assertEquals(have(s1, "brick"), 0);
  assertEquals(perMin(s1, "brick"), 0);
  // avec le charbonnage
  const w2 = world([...clay, ...coal]);
  const b = hamlet([["pile", "woodpile", 14], ["argile", "claypit", 22, w2], ["charbon", "coalmine", 32, w2], ["four", "kiln", 8], ["relais", "relay", 11]]);
  const s2 = pass(b.s, 360, w2);
  const rate = perMin(s2, "brick");
  console.log(`briques : ${have(s2, "brick")} en 6 min, ${rate}/min`);
  // le four fait 3 briques toutes les 12 s (2 avant : trop de charbon par brique) : 15 par minute au plus
  assert(rate >= 9 && rate <= 15.1, `briques par minute : ${rate}`);
  assert(have(s2, "brick") >= 20);
});

Deno.test("toile et goudron : un cueilleur de lin et un métier, un résinier et une fosse tournent seuls", () => {
  const flax = field(22, 0, "VoxFlower", "vox_flower_purpleA", 8), pines = field(30, 0, "VoxTree", "vox_tree_pineTallB", 8), coal = field(38, 0, "VoxRock", "vox_ore_coal_low");
  const w = world([...flax, ...pines, ...coal]);
  const h = hamlet([["pile", "woodpile", 14], ["lin", "flaxpicker", 22, w], ["resine", "resintap", 30, w], ["charbon", "coalmine", 38, w],
    ["metier", "loom", 8, w], ["fosse", "tarpit", 6, w], ["relais", "relay", 11]]);
  const s = pass(h.s, 420, w);
  console.log(`lin ${have(s, "flax")}, toile ${have(s, "cloth")} (${perMin(s, "cloth")}/min), résine ${have(s, "resin")}, goudron ${have(s, "tar")} (${perMin(s, "tar")}/min)`);
  assert(have(s, "cloth") >= 10, `toile : ${have(s, "cloth")}`);
  assert(have(s, "tar") >= 5, `goudron : ${have(s, "tar")}`);
  assert(perMin(s, "cloth") <= 6.8 && perMin(s, "tar") <= 3.1);
});

Deno.test("pierre du sol : un ramasseur de pierres posé sur le filon sort des pierres, et refuse un sol sans pierre", () => {
  const w = world(field(22, 0, "VoxRock", "vox_ore_stone_low"));
  const h = hamlet([["pile", "woodpile", 14], ["pierres", "stonepicker", 22, w]]);
  const s = pass(h.s, 300, w);
  assert(have(s, "stone") >= 15, `pierre : ${have(s, "stone")}`);
  // un sol nu : refusé avec le texte
  const bare = sim(sim(h.s, { type: "move", x: 30, y: 2 }).state, { type: "place", build: "stonepicker", x: 30, y: 1, r: 0, cells: [{ x: 30, y: 1 }] }, world([]));
  assertEquals(bare.events[0].type, "refused");
});

// ---------- le pin : du bois comme tous les arbres, et de la résine ----------

Deno.test("pin à la main : du bois à chaque geste, la résine quand il tombe ; le pin sauvage coupé ne revient pas", () => {
  let s = sim(give(newGame(R, { seed: 1, start: { x: 40, y: 40 } }), {}), { type: "move", x: 40, y: 40 }).state;
  const gains: string[] = [];
  for (let i = 0; i < 3; i++) {
    s = pass(s, 1);
    const r = sim(s, { type: "harvest", x: 40, y: 41, sheet: "VoxTree", label: "vox_tree_pineTallB" });
    s = r.state;
    gains.push(...r.events.flatMap((e) => e.type === "gain" ? [`${e.item} ${e.n}`] : []));
  }
  assertEquals(gains, ["wood 1", "wood 1", "resin 3", "wood 1"]);
  assertEquals([have(s, "wood"), have(s, "resin")], [3, 3]);
  assertEquals(s.harvested["40,41"], null);
});

Deno.test("pins : un poste de cueilleur en tire du bois, un résinier de la résine et le pin entaillé revient", () => {
  for (const [build, item, other] of [["gatherer", "wood", "resin"], ["resintap", "resin", "wood"]]) {
    const w = world(field(22, 0, "VoxTree", "vox_tree_pineTallB", 8));
    const h = hamlet([["pile", "woodpile", 14], ["poste", build, 22, w]]);
    const s = pass(h.s, 240, w);
    assert(have(s, item) >= 6, `${build} : ${item} ${have(s, item)}`);
    assertEquals(have(s, other), 0, build);
    const cut = Object.values(s.harvested);
    assert(cut.length > 0);
    // le résinier entaille : le pin revient ; le poste à bois l'abat : un pin sauvage ne revient pas
    assert(cut.every((back) => build === "resintap" ? back !== null : back === null), `${build} : ${cut}`);
  }
});

Deno.test("une partie d'avant (pin coupé, résine au sac) s'ouvre et le pin voisin donne du bois", () => {
  const old = give(newGame(R, { seed: 1, start: { x: 40, y: 40 } }), { resin: 5 });
  old.harvested["40,41"] = 3; // the old pine rule: it was to come back
  old.hits["41,40"] = 2; // a pine tapped twice of three
  const { state, problems } = parse(serialize(old));
  assertEquals(problems, []);
  const s = pass(sim(state!, { type: "move", x: 40, y: 40 }).state, 4);
  assertEquals(s.harvested["40,41"], undefined);
  const r = sim(s, { type: "harvest", x: 41, y: 40, sheet: "VoxTree", label: "vox_tree_pineTallB" });
  assertEquals(r.events.flatMap((e) => e.type === "gain" ? [`${e.item} ${e.n}`] : []), ["resin 3", "wood 1"]);
});

Deno.test("sous un arbre sur huit : des racines, en plus du bois (les réglages des fichiers sont lus)", () => {
  assertEquals(harvestRuleFor(R, "VoxTree", "vox_tree_oak")?.find, { id: "root", n: 2, every: 8 });
  assertEquals(harvestRuleFor(R, "VoxFlower", "vox_grass")?.find, { id: "root", n: 1, every: 7 });
  let roots = 0, trees = 0;
  for (let x = 40; x < 120; x++, trees++) {
    let s = sim(give(newGame(R, { seed: 1, start: { x, y: 40 } }), {}), { type: "move", x, y: 40 }).state;
    for (let i = 0; i < 3; i++) {
      const r = sim(s = pass(s, 1), { type: "harvest", x, y: 41, sheet: "VoxTree", label: "vox_tree_oak" });
      s = r.state;
      roots += r.events.filter((e) => e.type === "found").length;
    }
  }
  assert(roots >= trees / 16 && roots <= trees / 4, `${roots} trouvailles pour ${trees} arbres`);
});

Deno.test("les grands ouvrages : une quête par étape, lue sur le chantier ; une partie qui les a déjà bâtis les passe", () => {
  // the viaduct is no longer a monument: it is a key of the warehouses
  for (const [build, quarter, steps] of [["antenna", "grow_research5", 4], ["launchpad", "grow_research7", 5]] as const) {
    const def = R.builds.find((b) => b.id === build)!;
    assertEquals(def.stages?.length, steps);
    const quests = R.objectives.filter((o) => o.when.type === "stage" && o.when.build === build);
    const stages = quests.map((o) => o.when.type === "stage" ? o.when.n : 0);
    assert(stages.length >= 2 && stages.every((n, i) => n < steps && n > (stages[i - 1] ?? 0)), `${build}: ${stages}`);
    const s = newGame(R, { seed: 1 }), site = { id: 999, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], built: false, progress: 0, stage: 1, store: [] };
    const of = (part: Partial<typeof site>) => progressOf(quests[0].when, { ...s, placed: [...s.placed, { ...site, ...part }] }, R).have;
    assertEquals([of({}), of({ progress: 1 / steps }), of({ progress: 1, built: true })], [0, 1, steps]);
    // the chain: each step leads to the next, the last one to the block grown in its quarter
    let at = quests[0];
    for (let i = 0; i < quests.length; i++) at = R.objectives.find((o) => o.id === at.next)!;
    assertEquals(at.when, { type: "grown", build: quarter, n: 1, kind: build });
  }
});
