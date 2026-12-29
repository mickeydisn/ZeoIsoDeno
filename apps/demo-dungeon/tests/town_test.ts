/** « Ma belle ville »: every town can be dealt, grown and drawn; what a block gives counts as the rules of the game say. */
import { assert, assertEquals } from "@std/assert";
import { townPack } from "../kits.ts";
import { drawingsOf, type Kits } from "../web/js/fire/stage.ts";
import { packTown } from "../web/js/pack.ts";
import type { Piece, TownBook } from "../web/js/town/book.ts";
import { Growing } from "../web/js/town/stage.ts";
import { quickest, Town } from "../web/js/town/town.ts";
import { TOWN_IDS, TOWNS } from "../web/js/town/towns.ts";

const at = (path: string) => new URL(`../../../iso-config/${path}`, import.meta.url).pathname;
const pack = (id: typeof TOWN_IDS[number]) => townPack(id, at("asset-voxel-building-kit"), at("game-rules"));

Deno.test("each of the twenty-eight towns is dealt to its end, and all its blocks find room", async () => {
  assertEquals(TOWN_IDS.length, 28);
  for (const id of TOWN_IDS) {
    const { book } = await pack(id), t = new Town(book, "normal", "small", 5), g = new Growing(id, 5, "rough");
    for (const p of book.pieces) assert(p.lines.length && p.name && p.worth > 0, `${id} ${p.id}`);
    while (!t.over) {
      assert(t.hand.length, `${id}: an empty hand`);
      const p = t.piece(t.pick(quickest(t))!.id);
      assert(g.add(p.target, [9, -4]), `${id}: no room for ${p.id}`);
    }
    assert(t.now.places.used <= t.now.places.max && t.wants > 0, id);
  }
});

Deno.test("a town is packed step by step: only what is new is built", async () => {
  const { book, kits } = await pack("home2"), draw = drawingsOf(TOWNS.home2.from, kits as Kits, 0.0015), g = new Growing("home2", 4, "flat");
  const first = packTown("home2", g.stage(draw), 4, "small");
  g.add(book.pieces[0].target);
  const { packed } = packTown("home2", g.stage(draw), 4, "small", first.stood);
  assert(packed.town!.lights.length > first.packed.town!.lights.length && packed.town!.ways.length > 0 && packed.puffs.length > 0);
});

const piece = (id: string, more: Partial<Piece>): Piece => ({ id, target: id, name: id, says: "", places: 0, bonus: [], beds: 0, capacity: 0, hands: 0, seats: 0, asks: [], most: 99, worth: 100, lines: [], ...more });
const book: TownBook = {
  items: {}, branches: { wood: "Bois", earth: "Pierre" }, pairs: [["wood", "earth"]], rules: { decorPer: 6, restPer: 8, bonus: 30, food: 25, lack: 50 },
  pieces: [piece("saw", { branch: "wood" }), piece("kiln", { branch: "earth" }), piece("wheel", { role: "bonus", worth: 40, bonus: [{ on: "speed", n: 20, for: ["wood"] }] }), piece("mill", { role: "bonus", worth: 40, bonus: [{ on: "speed", n: 20 }] }), piece("yard", { role: "court", places: 2, worth: 40 }), piece("lamp", { role: "decor", worth: 40 })],
};
Deno.test("bonuses serve their branch and stop at the cap; a missing decor costs; courts give places", () => {
  const t = new Town(book, "normal", "small", 1, 0);
  assertEquals([t.sum(["saw", "wheel"]).bonus, t.sum(["kiln", "wheel"]).bonus, t.sum(["saw", "wheel", "mill"]).bonus], [20, 0, 30]);
  assertEquals(t.sum(["saw", "kiln"]).pairs.length, 1);
  const six = Array(6).fill("saw");
  assertEquals([t.sum(six).lack, t.sum([...six, "lamp"]).lack, t.sum(six.slice(1)).lack], [10, 0, 0]);
  assertEquals([t.sum(["saw", "yard"]).places, t.sum([]).places.max], [{ used: 1, max: 6 }, 4]);
});

Deno.test("a wish that is met pays and gives other cards; the same seed deals the same town", () => {
  const play = () => {
    const t = new Town(book, "normal", "medium", 9, 0), log: string[] = [];
    while (!t.over) {
      const wished = t.hand.findIndex((c) => t.wish?.is(t.piece(c.id)));
      log.push(t.pick(Math.max(0, wished))!.id);
    }
    return { t, log };
  };
  const { t, log } = play();
  assert(t.wishes > 0 && t.extra >= 100 * t.wishes && t.again === 2 + t.wishes);
  assertEquals(play().log, log);
});
