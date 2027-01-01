/** « Ma belle arène » (ARENAS.md): the decks, the arena grown from them, its ticks. */
import { assert, assertEquals } from "@std/assert";
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { quarterGraph, quarterRecipe } from "@iso-engine/generator/building/grow/quarters/siteGraph.ts";
import { deckPack } from "../kits.ts";
import { DECK_IDS, DECKS, quarterOf, withHosts } from "../web/js/decks/decks.ts";
import { deal, fill, goalOf, KINDS_MOST, moreThan } from "../web/js/decks/fill.ts";
import { surpriseOf } from "../web/js/decks/daily.ts";
import { ArenaGrowing, kitDecksOf } from "../web/js/decks/ground.ts";
import { Ahead, openingOf } from "../web/js/decks/ahead.ts";
import type { ArenaTold } from "../web/js/decks/arenaWorker.ts";
import { Arenas } from "../web/js/meta/arenas.ts";
import { balanceOf, completeOf, groundOf, needsOf } from "../web/js/decks/needs.ts";
import { isPlace, placeCells, placeDrawings } from "../web/js/decks/places.ts";
import { marksOf } from "../web/js/decks/marks.ts";
import { RULED } from "../web/js/decks/ruled.ts";
import { handOf, LEAST, MOST, nameFor, newArena, readyOf } from "../web/js/decks/hand.ts";
import { saysOf, SIGNS } from "../web/js/decks/signs.ts";
import { FOLK } from "../web/js/beasts/catalog.ts";
import { POSTS } from "../web/js/stealth/guards.ts";
import { mergePhases } from "@iso-engine/game/phases.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { type DeckId, type DeckTier, mostOf, sizeOf } from "../web/js/decks/types.ts";
import type { Kits } from "../web/js/fire/stage.ts";
import { packArena } from "../web/js/pack.ts";

const DIR = new URL("../../../iso-config/asset-voxel-building-kit", import.meta.url).pathname;
const had = new Map<DeckId, Promise<Kits>>();
const kitsOf = async (decks: DeckId[]): Promise<Kits> => Object.assign({}, ...await Promise.all(decks.map((id) => had.get(id) ?? had.set(id, deckPack(id, DIR).then((p) => p.kits as Kits)).get(id)!)));
const gold = (decks: DeckId[]): Partial<Record<DeckId, DeckTier>> => Object.fromEntries(decks.map((d) => [d, "gold"]));
async function arenaOf(decks: DeckId[], seed: number) {
  const arena = new ArenaGrowing({ seed, relief: "gentle", decks, pieces: deal(decks, gold(decks), seed) });
  return { arena, draw: arena.drawings(await kitsOf(decks), 0.0015) };
}

Deno.test("36 decks: their pieces exist, are drawn, and a name is one drawing", () => {
  assertEquals(DECK_IDS.length, 36);
  const drawn = new Map<string, string>();
  for (const id of DECK_IDS) {
    const { pieces, needs } = DECKS[id];
    assert(pieces.length >= 4 && pieces.length <= 8, id);
    assertEquals(pieces.filter((p) => p.tier === "bronze").length, 4, id);
    assert(needs.every((n) => pieces.some((p) => p.target === n && p.tier === "bronze")), `${id} needs`);
    assertEquals(pieces.filter((p) => p.tier === "gold").length, 1, id);
    for (const p of pieces) {
      const q = quarterOf(id, p.target);
      if (isPlace(q)) {
        // (the own building of a dungeon or an outpost: each of its tiles has a drawing)
        const draws = placeDrawings(q, 0.0015), cells = placeCells(q, p.target);
        assert(cells.length && cells.some((c) => draws.faces(c.name, c.turn).seen.length), `${id} ${p.target}: not drawn`);
        // (two decks of one game are never together: they may share a name)
        const own = DECKS[id].game;
        assertEquals(drawn.get(p.target) ?? own, own, `${id} ${p.target}: two drawings`), drawn.set(p.target, own);
        continue;
      }
      const { family, age } = QUARTERS[q], graph = quarterGraph(q);
      assert(!Object.values(family.courts).includes(p.target), `${id} ${p.target}: a court`);
      for (const k of withHosts(q, [p.target])) {
        const kit = quarterRecipe(q).layers[k]?.kit3d?.kit;
        assert(kit && [...graph.startTileOptions, ...graph.listFaceKey].some((t) => t.layer === k), `${id} ${k}: not drawn in ${q}`);
        assert(family.kinds[k].age <= age, `${id} ${k}: too young`);
        assertEquals(drawn.get(k) ?? kit, kit, `${id} ${k}: two drawings`);
        drawn.set(k, kit);
      }
    }
  }
});

Deno.test("18 kinds at most, the needs always in", () => {
  for (const decks of [["fire2", "haul5", "feast7"], ["barrows", "haul3", "fire4", "feast6"]] as DeckId[][]) {
    for (const seed of [1, 2, 3]) {
      const dealt = deal(decks, gold(decks), seed);
      assert(dealt.length <= KINDS_MOST && dealt.length <= decks.length * (decks.length === 3 ? 6 : 4));
      assert(decks.flatMap((d) => DECKS[d].needs).every((n) => dealt.includes(n)), `${decks} ${dealt}`);
      assertEquals(deal(decks, gold(decks), seed), dealt);
    }
  }
});

Deno.test("ages 1, 4 and 7 grow together; the same save gives the same tiles; undo", async () => {
  const { arena, draw } = await arenaOf(["fire1", "haul4", "feast7"], 11);
  for (const [i, d] of [...arena.dealt.values()].entries()) arena.add({ target: d.target, at: i % 2 ? [8, 6] : null });
  assert(arena.blocks.length > arena.dealt.size - 4, `${arena.blocks.length} of ${arena.dealt.size}`);
  const stood = new Set(arena.stage(draw).houses.map((h) => h.target));
  for (const b of arena.blocks) assert(stood.has(b.target), `${b.target} is not seen`);
  const tiles = JSON.stringify(arena.stage(draw).tiles), blocks = [...arena.blocks];
  const again = new ArenaGrowing({ seed: 11, relief: "gentle", decks: arena.decks, pieces: [...arena.dealt.keys()] }).grow(blocks);
  assertEquals(JSON.stringify(again.stage(draw).tiles), tiles);
  again.undo();
  assertEquals(again.blocks, blocks.slice(0, -1));
});

Deno.test("two decks of the same game in one arena: both are dealt, grown and seen, each block with its own deck", async () => {
  const { arena, draw } = await arenaOf(["fire1", "fire3", "feast7"], 31);
  assert(new Set([...arena.dealt.values()].map((d) => d.deck)).has("fire1") && new Set([...arena.dealt.values()].map((d) => d.deck)).has("fire3"), "both fire decks are dealt");
  for (const [i, d] of [...arena.dealt.values()].entries()) arena.add({ target: d.target, at: i % 2 ? [8, 6] : null });
  const houses = arena.stage(draw).houses, decksSeen = new Set(houses.map((h) => h.deck));
  assert(decksSeen.has("fire1") && decksSeen.has("fire3"), `seen: ${[...decksSeen].join(" ")}`);
  for (const b of arena.blocks) assertEquals(arena.dealt.get(b.target)?.deck, houses.find((h) => h.target === b.target)?.deck);
});

Deno.test("an arena that is played has more room than the one that is built, and the same blocks", async () => {
  const { arena, draw } = await arenaOf(["fire3", "haul6", "feast4"], 21);
  let n = 5;
  fill(arena, () => (n = (n * 48271 + 1) % 2147483647) / 2147483647, draw);
  const built = groundOf(arena.stage(draw), arena.decks), roomy = arena.stage(draw, true), played = groundOf(roomy, arena.decks);
  const open = ({ grid }: typeof built) => grid.solid.reduce((n, s) => n + 1 - s, 0);
  assert(open(played) > open(built) * 1.1, `${open(played)} of ${open(built)}`);
  const does = (g: typeof built) => g.arena!.houses.map((h) => [h.target, h.cells.length, h.does.map((e) => e.n)].join());
  assertEquals(does(played).sort(), does(built).sort());
});

Deno.test("fill is complete for six sets of decks", async () => {
  const sets: DeckId[][] = [["barrows", "reed_fishers", "fire1"], ["haul1", "feast1", "camp"], ["fire3", "haul6", "feast4", "hidden_lab"], ["launchsite", "coast_salters", "haul7"], ["necropolis", "dune_nomads", "fire6", "feast2"], ["cathedral", "relay_station", "haul5"]];
  for (const [i, decks] of sets.entries()) {
    const { arena, draw } = await arenaOf(decks, 100 + i);
    let n = i;
    fill(arena, () => (n = (n * 48271 + 1) % 2147483647) / 2147483647, draw);
    const ground = groundOf(arena.stage(draw), decks);
    assert(arena.blocks.length >= LEAST && arena.blocks.length <= MOST, `${decks}: ${arena.blocks.length} blocks`);
    assert(completeOf(ground), `${decks}: ${needsOf(ground).filter((x) => !x.ok).map((x) => x.says)}`);
    if (i !== 2) continue;
    const { packed } = packArena(arena.stage(draw), arena.seed, "medium", decks), stands = packed.arena!;
    assert(stands.houses.length >= 5 && stands.houses.every((h) => h.does.length));
    const { danger, reward, totals } = balanceOf({ arena: stands }), marks = marksOf(stands, packed.grid);
    assert(danger > 0 && reward > 0 && totals.guests >= 8 && totals.heals >= 1, JSON.stringify(totals));
    assert(marks.some((m) => m.id === "guests") && marks.every((m) => Number.isFinite(m.x + m.y + m.z)));
  }
});

Deno.test("what is thrown goes up one size, over what stands", async () => {
  const { arena, draw } = await arenaOf(["dune_nomads", "fire3", "feast5"], 21);
  let n = 5;
  const rng = () => (n = (n * 48271 + 1) % 2147483647) / 2147483647;
  arena.add({ target: [...arena.dealt.keys()][0], at: [6, 4] });
  for (const size of ["small", "medium", "large"] as const) {
    const was = [...arena.blocks];
    fill(arena, rng, draw, moreThan(arena.built));
    assertEquals(arena.blocks.slice(0, was.length), was);
    assertEquals(sizeOf(arena.built), size);
  }
  fill(arena, rng, draw, moreThan(arena.built));
  assert(arena.built <= MOST);
});

Deno.test("the three grounds are built on, and a small arena stays small", async () => {
  const decks: DeckId[] = ["barrows", "haul3", "feast5"];
  for (const relief of ["flat", "rough", "steep"] as const) {
    const arena = new ArenaGrowing({ seed: 31, relief, decks, pieces: deal(decks, gold(decks), 31) }), draw = arena.drawings(await kitsOf(decks), 0.0015), cap = mostOf("small");
    let n = 3;
    const rng = () => (n = (n * 48271 + 1) % 2147483647) / 2147483647;
    for (let i = 0; i < 3; i++) fill(arena, rng, draw, Math.min(cap, moreThan(arena.built)), cap);
    assert(arena.built >= LEAST && arena.built <= cap && sizeOf(arena.built) === "small", `${relief}: ${arena.built}`);
  }
});

Deno.test("a surprise keeps a deck picked three times, its halves differ by slot, and the same save grows the same", async () => {
  const d: DeckId = "fire2", picked = [d, d, d];
  const save = surpriseOf(5, DECK_IDS, "easy", picked);
  assertEquals(save.decks, picked);
  // (the same deck three times: its halves are drawn by slot, so their union is larger than one half for some seed)
  assert([...Array(40).keys()].some((i) => deal(picked, gold(picked), i + 1, true).length > deal([d], gold([d]), i + 1, true).length));
  const grow = async () => {
    let n = 3;
    const rng = () => (n = (n * 48271 + 1) % 2147483647) / 2147483647;
    const arena = new ArenaGrowing({ seed: save.seed, relief: save.relief, decks: save.decks, pieces: save.pieces }), draw = arena.drawings(await kitsOf(save.decks), 0.0015);
    fill(arena, rng, draw, goalOf("medium", true), mostOf("medium"));
    groundOf(arena.stage(draw), arena.decks);
    return JSON.stringify(arena.blocks);
  };
  const first = await grow();
  assert(JSON.parse(first).length >= LEAST, "playable");
  assertEquals(await grow(), first);
});

Deno.test("every piece does something, and what the rules say of it is what is written", async () => {
  const dir = new URL("../../../iso-config/game-rules", import.meta.url).pathname, files: Record<string, never> = {};
  for await (const { name } of Deno.readDir(dir)) if (/^age\d+_.*\.json$/.test(name)) files[name.slice(0, -5)] = JSON.parse(await Deno.readTextFile(`${dir}/${name}`)) as never;
  const { rules } = checkRules(mergePhases(Object.fromEntries(Object.entries(files).sort())).value), builds = new Map(rules.builds.map((b) => [b.id, b]));
  for (const id of DECK_IDS) for (const p of DECKS[id].pieces) {
    assert(p.does.length, `${id} ${p.target} does nothing`);
    const kind = [builds.get(quarterOf(id, p.target)), ...rules.builds].flatMap((b) => b?.grows?.kinds ?? []).find((k) => k.target === p.target);
    const work = kind?.gives?.work && builds.get(kind.gives.work.build), told = RULED[p.target] ?? {};
    assertEquals(told.beds, kind?.gives?.beds || undefined, `${p.target} beds`);
    assertEquals(told.recipe, work?.workshop ? work.id : undefined, `${p.target} recipe`);
    assertEquals(told.role, kind?.role, `${p.target} role`);
  }
});

Deno.test("an arena is packed step by step, with its streets, its lights and its frame", async () => {
  const { arena, draw } = await arenaOf(["fire2", "haul5", "feast7"], 4), [one, two] = [...arena.dealt.keys()];
  arena.add({ target: one, at: null });
  const first = packArena(arena.stage(draw), 4, "medium", arena.decks);
  arena.add({ target: two, at: null });
  const { packed } = packArena(arena.stage(draw), 4, "medium", arena.decks, first.stood);
  assert(packed.puffs.length > 0 && packed.arena!.ways.length > 0 && packed.arena!.frame.wide > 0);
});

Deno.test("three cards a turn, one that answers what is lacking; ready from 8 to 48 blocks with all ticked", () => {
  const does = (id: "water" | "spark" | "guests") => [{ id, n: 1 }], pieces = [...Array.from({ length: 8 }, (_, i) => ({ target: `p${i}`, does: does("guests") })), { target: "well", does: does("water") }, { target: "forge", does: does("spark") }];
  const lack = { says: "eau", had: 0, needs: 1, ok: false, wants: "water" as const };
  for (let seed = 0; seed < 30; seed++) {
    const hand = handOf(pieces, [], [lack, { ...lack, wants: "spark", over: true }], seed);
    assert(hand.length === 3 && new Set(hand).size === 3 && hand[0] === "well" && !hand.includes("forge"), `${hand}`);
    assertEquals(handOf(pieces, [], [lack, { ...lack, wants: "spark", over: true }], seed), hand);
  }
  const ok = [{ ...lack, ok: true }];
  assertEquals([readyOf(ok, LEAST - 1), readyOf(ok, LEAST), readyOf(ok, MOST), readyOf(ok, MOST + 1), readyOf([lack], 12), readyOf([], 12)], [false, true, true, false, false, false]);
  const made = newArena([{ name: "Arène 1" }], ["fire2"], ["long"], 7, 1000, { relief: "rough", size: "medium" });
  assertEquals([made.relief, made.most], ["rough", "medium"]);
  assertEquals([made.name, made.blocks.length, made.complete, nameFor([made, { name: "Arène 1" }])], ["Arène 2", 0, false, "Arène 3"]);
});

Deno.test("each effect has its sign; the twist of a dungeon or a mission deck is that of its place", () => {
  assertEquals([saysOf({ id: "guests", n: 4 }), saysOf({ id: "spark", n: 1 }), saysOf({ id: "helps", n: 1, what: "speed" })], ["4 invités", "1 feu", "bonus vitesse"]);
  assertEquals(Object.keys(SIGNS).length, 12);
  for (const id of DECK_IDS) {
    const { game, twist, says } = DECKS[id], own = game === "dungeon" ? FOLK[id as keyof typeof FOLK].twist : game === "mission" ? POSTS[id as keyof typeof POSTS].twist : null;
    assert(twist && says, id);
    if (own) assertEquals([twist, says], [own.short, own.says], id);
  }
});

Deno.test("a surprise of dungeons and missions only is built, with the drawings of a lent town", async () => {
  const own = DECK_IDS.filter((d) => ["dungeon", "mission"].includes(DECKS[d].game)), save = surpriseOf(12, own, "normal");
  const arena = new ArenaGrowing(save), draw = arena.drawings(await kitsOf(kitDecksOf(save.decks)), 0.0015);
  let s = 7;
  fill(arena, () => (s = (s * 48271) % 2147483647) / 2147483647, draw, goalOf(save.size!, true));
  assert(completeOf(groundOf(arena.stage(draw), arena.decks)));
});

Deno.test("a surprise is grown ahead once, taken only by the same arena, and kept with its blocks", () => {
  const made: { asked: unknown[]; over: boolean }[] = [];
  const ahead = new Ahead(() => {
    const own = { asked: [] as unknown[], over: false, onmessage: null as ((e: MessageEvent) => void) | null, onerror: null, postMessage(a: unknown) { this.asked.push(a); }, terminate() { this.over = true; } };
    return made.push(own), own;
  });
  const save = surpriseOf(12, DECK_IDS, "normal"), open = openingOf(save, (id) => id, true);
  ahead.prepare(open), ahead.prepare(open);
  assertEquals(made.length, 1);
  (made[0] as unknown as { onmessage(e: unknown): void }).onmessage({ data: { built: 0.5 } });
  const got: ArenaTold[] = [];
  ahead.take(open)!.listen((t) => got.push(t), () => {});
  assertEquals(got, [{ built: 0.5 }]);
  ahead.prepare(open);
  assertEquals(ahead.take(openingOf({ ...save, seed: 13 }, (id) => id, true)), null);
  assert(made[1].over && !made[0].over);

  const store = new Map<string, string>(), arenas = new Arenas({ getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) });
  arenas.played(save);
  arenas.built({ ...save, blocks: [{ target: save.pieces[0], at: null }] });
  assertEquals(arenas.list()[0].blocks.length, 1);
});
