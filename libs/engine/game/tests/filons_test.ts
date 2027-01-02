/** The quarry: it only takes from a stone vein (not from loose rocks), empties it and says so. */
import { assert, assertEquals } from "@std/assert";
import { flows } from "../goods/flows.ts";
import type { BuildDef, WorldView } from "../types.ts";
import { give, hamlet, pass, put, R, why } from "./hameau.ts";

// the quarry of agents/regles/filons.json, until that fragment is merged into the rules file
if (!R.builds.some((b) => b.id === "quarry")) {
  const picker = R.builds.find((b) => b.id === "stonepicker")!;
  R.builds.push(
    {
      ...picker,
      id: "quarry",
      name: "Carrière",
      age: 1,
      cost: [{ id: "rope", n: 3 }],
      places: 4,
      extractor: { item: "stone", perMin: 10, need: 4, radius: 4, vein: "vox_ore_stone", fewCode: "few_vein" },
    } satisfies BuildDef,
  );
  R.texts.few_vein = "{n} sur {need}";
  R.texts.vein_empty = "Filon vide : {item}";
}

const tiles = (label: string): WorldView => ({
  near: (x, y, r) =>
    [0, 1, 2, 3].map((i) => ({ x: 22 + (i % 2), y: 3 + Math.floor(i / 2), sheet: "VoxRock", label, n: 10 }))
      .filter((o) => Math.hypot(o.x - x, o.y - y) <= r),
});

Deno.test("la carrière vide le filon puis s'arrête avec la cause filon vide", () => {
  const world = tiles("vox_ore_stone_low");
  const h = hamlet([["pile", "woodpile", 14], ["quarry", "quarry", 22, world]]);
  let s = h.s;
  assertEquals(flows(s, R, world).buildings.find((b) => b.id === h.id.quarry)!.left!.pieces, 40);
  for (let t = 0; t < 900 && why(s, h.id.quarry) !== "vein_empty"; t += 5) s = pass(s, 5, world);
  assertEquals(why(s, h.id.quarry), "vein_empty");
  assertEquals(s.stats.produced.stone, 40);
  assertEquals(flows(s, R, world).buildings.find((b) => b.id === h.id.quarry)!.left!.pieces, 0);
});

Deno.test("la carrière exige un filon de pierre : des rochers ne suffisent pas", () => {
  const h = hamlet([]);
  const s = give(h.s, { rope: 3 });
  let refusal = "";
  try {
    put(s, "quarry", 22, 1, tiles("vox_rockLarge"));
  } catch (e) {
    refusal = String(e);
  }
  assert(refusal.includes("refused") && refusal.includes("0 sur 4"), refusal);
});

Deno.test("a worked-out seam with restPerMin never falls to zero: slow, for ever, and the player is told before and after", () => {
  const def = R.builds.find((b) => b.id === "quarry")!, whole = def.extractor!;
  Object.assign(R.texts, { seam_low: "{n} {item}", seam_slow: "{item} {n}" });
  def.extractor = { ...whole, restPerMin: 10 };
  try {
    const rocks: { x: number; y: number }[] = [0, 1, 2, 3].map((i) => ({ x: 22 + (i % 2), y: 3 + Math.floor(i / 2) }));
    const world: WorldView = { near: (x, y, r) => rocks.map((o) => ({ ...o, sheet: "VoxRock", label: "vox_ore_stone_low", n: 50 })).filter((o) => Math.hypot(o.x - x, o.y - y) <= r) };
    const h = hamlet([["pile", "woodpile", 14], ["quarry", "quarry", 22, world]]);
    let s = h.s;
    const said = new Set<string>(), made = () => s.stats.produced.stone ?? 0;
    const clear = () => s.placed = s.placed.map((p) => p.id === h.id.pile ? { ...p, store: [] } : p); // the reserve never fills
    for (let t = 0; t < 3000 && made() < 200; t += 5) {
      clear();
      s = pass(s, 5, world);
      const flow = flows(s, R, world).buildings.find((b) => b.id === h.id.quarry)!;
      if (flow.why) said.add(flow.why.code);
    }
    assert(said.has("seam_low"), [...said].join());
    assert(made() >= 200, `${made()}`);
    const before = made();
    for (let t = 0; t < 1800; t += 5) {
      clear();
      s = pass(s, 5, world);
      const flow = flows(s, R, world).buildings.find((b) => b.id === h.id.quarry)!;
      if (flow.why) said.add(flow.why.code);
    }
    const perMin = (made() - before) / 30;
    assert(perMin > 3 && perMin <= 10, `${perMin} a minute`);
    assert(said.has("seam_slow") && !said.has("vein_empty"), [...said].join());
  } finally {
    def.extractor = whole;
  }
});
