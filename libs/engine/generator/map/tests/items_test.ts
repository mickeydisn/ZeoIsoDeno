import { assert, assertEquals } from "@std/assert";
import { defaultMapConf } from "../conf.ts";
import { assetIndex, isItemMod, itemRule, type ItemRule, lvlZone, overlaps, ruleRows, rulesOverlap } from "../plants/items.ts";
import type { ItemDef } from "../types.ts";

const rule = (mod: number, eqs: number[], lvl: [number, number] = [0, 256], flore: [number, number] = [0, 256]): ItemRule => ({ mod, eqs, lvl, flore });
const four = (_mod: number, eq: number) => [0, 1, 2, 3].map((d) => eq * 4 + d);

Deno.test("items: mods are the powers of 2 up to 256", () => {
  assert(isItemMod(1) && isItemMod(32) && isItemMod(256));
  assert(!isItemMod(0) && !isItemMod(3) && !isItemMod(512));
});

Deno.test("items: two rules overlap only when a hash, a level and a flore value fit both", () => {
  assert(!rulesOverlap(rule(128, four(32, 0)), rule(128, four(32, 1))), "other eq");
  assert(rulesOverlap(rule(128, four(32, 1)), rule(64, four(16, 1))), "mod 16 eq 1 holds every mod 32 eq 1");
  assert(rulesOverlap(rule(128, four(32, 17)), rule(64, four(16, 1))), "17 % 16 == 1");
  assert(!rulesOverlap(rule(128, four(32, 2)), rule(64, four(16, 1))));
  assert(!rulesOverlap(rule(128, four(32, 0), [0, 100]), rule(128, four(32, 0), [100, 256])), "levels apart");
  assert(!rulesOverlap(rule(128, four(32, 0), [0, 256], [0, 50]), rule(128, four(32, 0), [0, 256], [50, 256])), "flore apart");
  assert(rulesOverlap(rule(4, four(1, 0)), rule(128, four(32, 5))), "mod 1 takes every row");
});

Deno.test("items: graph rows are Y % mod == eq", () => {
  const rows = ruleRows(rule(128, four(32, 5)));
  for (let y = 0; y < 256; y++) assertEquals(rows[y], y % 32 === 5 ? 1 : 0, `row ${y}`);
  assertEquals(ruleRows(rule(4, four(1, 0))).reduce((s, v) => s + v, 0), 256);
  assertEquals(ruleRows(rule(1024, four(256, 7))).reduce((s, v) => s + v, 0), 1);
});

Deno.test("items: level zones follow the world's water and mountain levels", () => {
  const w = { waterLvl: 60, mountLvl: 200 };
  assertEquals(lvlZone(w, "all"), [0, 256]);
  assertEquals(lvlZone(w, "ocean"), [0, 60]);
  assertEquals(lvlZone(w, "plain"), [60, 200]);
  assertEquals(lvlZone(w, "mount"), [200, 256]);
});

Deno.test("items: the game's items do not overlap in a biome", () => {
  const items: ItemDef[] = defaultMapConf().items.items;
  const biomes = new Set(items.flatMap((it) => it.b));
  for (const b of biomes) {
    const starts: number[] = [];
    items.forEach((it, i) => it.b.includes(b) && i % 4 === 0 && starts.push(i));
    const ov = overlaps(starts.map((s) => itemRule(items, s, 4)));
    assertEquals(ov.filter((o) => o.length).length, 0, `biome ${b}`);
  }
});

Deno.test("items: asset index keeps the NE cell of each label", () => {
  const idx = assetIndex([
    { group: "G", mgroup: "M", src: "a/g.png", imgWidth: 10, imgHeight: 20, images: [{ label: "tree" }, { label: "rock", row: 5 }] },
    { group: "P", mgroup: "M", src: "a/p.png", imgType: "perso", images: [{ label: "man" }] },
  ]);
  assertEquals(idx.get("tree"), { label: "tree", group: "G", mgroup: "M", src: "a/g.png", x: 0, y: 0, w: 10, h: 20 });
  assertEquals(idx.get("rock")?.y, 100);
  assert(idx.has("man"));
  assert(!idx.has("nothing"));
});
