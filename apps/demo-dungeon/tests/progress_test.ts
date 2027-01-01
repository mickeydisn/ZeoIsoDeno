/** What the player wins: stars, medals, records, the challenges of a day; the goals of a game; the relic can be reached. */
import { assert, assertEquals } from "@std/assert";
import { FAR, fieldTo, tileAt } from "../web/js/beasts/field.ts";
import { enough, surpriseOf } from "../web/js/decks/daily.ts";
import { shownWorlds, worldOf } from "../web/js/meta/worlds.ts";
import type { ArenaSave, DeckId } from "../web/js/decks/types.ts";
import { ARENAS, Arenas, MOST_ARENAS } from "../web/js/meta/arenas.ts";
import { badgesOf, countOf, EASIEST, namesOf } from "../web/js/meta/badges.ts";
import {
  offers3D,
  PLACES,
  placesOf,
  PLAYED,
  RELICS,
} from "../web/js/meta/places.ts";
import {
  levelOf,
  OUTFITS,
  PROGRESS,
  Progress,
  type Result,
  type Store,
  xpFor,
} from "../web/js/meta/progress.ts";
import { THIRD } from "../web/js/meta/badges.ts";
import { lacksOf, topOf } from "../web/js/decks/rights.ts";
import { DECK_IDS, DECKS } from "../web/js/decks/decks.ts";
import { relicSpot } from "../web/js/meta/relic.ts";
import { parOf, Tally } from "../web/js/meta/tally.ts";
import { growOutpost, PEOPLES } from "../web/js/outpost.ts";
import { packOutpost, packStep } from "../web/js/pack.ts";
import { Watch } from "../web/js/stealth/watch.ts";
import { startDungeon } from "@iso-engine/generator/building/grow/dungeons/dungeonGrowing.ts";
import { Arena } from "../web/js/beasts/arena.ts";

const store = (): Store => {
  const all = new Map<string, string>();
  return {
    getItem: (k) => all.get(k) ?? null,
    setItem: (k, v) => void all.set(k, v),
  };
};
const DAY = "2026-12-29", NEXT = "2026-12-30";
const WAY = { level: "normal", relief: "rough", size: "medium" } as const;
const dungeons = placesOf("dungeon"), first = dungeons[0].id;
const run = (more: Partial<Result> = {}): Result => ({
  place: first,
  level: "normal",
  size: "medium",
  relief: "rough",
  won: true,
  goals: [true, false, false],
  score: 1000,
  time: 60,
  relic: false,
  counts: {},
  ...more,
});

Deno.test("a place opens once a world of the one before was won, at that difficulty or a harder one; the first always is", () => {
  for (const g of PLAYED) {
    assertEquals(new Progress(store()).shut(placesOf(g)[0], "hard"), false);
  }
  const p = new Progress(store()), second = dungeons[1];
  p.add(run({ won: false, world: 1 }), DAY);
  assertEquals(p.shut(second, "easy"), true);
  p.add(run({ world: 2 }), DAY);
  assertEquals([
    p.shut(second, "easy"),
    p.shut(second, "normal"),
    p.shut(second, "hard"),
    p.shut(dungeons[2]),
  ], [false, false, true, true]);
});

Deno.test("« 3D » is its own track: its wins and the difficulties open nothing of each other, old progress loads, only the dungeon offers it", () => {
  const second = dungeons[1], third = dungeons[2];
  // a win in 3D opens the next place in 3D only, and gives its own badge, not a difficulty
  const p = new Progress(store());
  p.add({ ...run({ world: 1 }), third: true }, DAY);
  assertEquals([
    p.shut(second, "3d"),
    p.shut(second, "normal"),
    p.shut(second, "hard"),
  ], [false, true, true]);
  assert(p.badgesAt(first) & THIRD);
  assertEquals(p.shut(third, "3d"), true);
  // a win on normal opens nothing in 3D
  const q = new Progress(store());
  q.add(run({ world: 1 }), DAY);
  assertEquals([q.shut(second, "3d"), q.shut(second, "normal")], [true, false]);
  assertEquals(q.badgesAt(first) & THIRD, 0);
  // progress saved before 3D loads, with nothing lost
  const old = store();
  old.setItem(
    PROGRESS,
    JSON.stringify({
      xp: 5,
      places: { [first]: { stars: 1, medal: 2, plays: 1, best: [] } },
      relics: [],
      stats: {},
      trophies: {},
      day: "",
      row: 0,
      played: false,
      quests: [],
      outfit: "worker",
      last: "",
    }),
  );
  const o = new Progress(old);
  assertEquals([
    o.shut(second, "normal"),
    o.shut(second, "3d"),
    o.of(first).medal,
    o.kept.xp,
  ], [false, true, 2, 5]);
  // the 3D track is for the dungeon only
  assert((["dungeon", "fire"] as const).every((g) => PLAYED.filter(offers3D).includes(g)));
});

Deno.test("each world of a place is always the same, and what happened on it is counted", () => {
  assertEquals(worldOf(first, 7), worldOf(first, 7));
  const four = [1, 2, 3, 4].map((n) => worldOf(first, n));
  assertEquals([
    new Set(four.map((w) => w.seed)).size,
    new Set(four.map((w) => `${w.size} ${w.relief}`)).size,
  ], [4, 4]);
  const p = new Progress(store());
  p.add(run({ won: false, world: 1 }), DAY),
    p.add(run({ world: 2 }), DAY),
    p.add(run({ world: 2, level: "easy" }), DAY);
  assertEquals([
    p.wonWorlds(first),
    Object.keys(p.worlds(first)).length,
    p.worlds(first)[2].won,
    p.worlds(first)[2].medal,
    p.worlds(first)[1].lost,
  ], [1, 2, 2, 2, 1]);
  // (world 1 lost on easy and normal: the one to play again; the wins of 2 open nothing before it)
  assertEquals([
    p.nextWorld(first),
    p.nextWorld(first, 1),
    p.nextWorld(first, 2, "hard"),
  ], [1, 1, 1]);
  // one world won, then five: a badge more each time
  const before = countOf(p.badgesAt(first));
  for (const n of [3, 4, 5, 6]) p.add(run({ world: n }), DAY);
  assertEquals(countOf(p.badgesAt(first)), before + 1);
});

Deno.test("what was kept of the towns that are no more counts for nothing, and a finished arena counts for its trophy", () => {
  const s = store(), old = { stars: 7, medal: 3, plays: 2, best: [] };
  s.setItem(
    PROGRESS,
    JSON.stringify({
      places: { home1: old, craft3: old },
      last: "home1",
      day: DAY,
      quests: [{
        stat: "town",
        n: 1,
        says: "Réussis une ville",
        xp: 100,
        had: 0,
        taken: false,
      }],
      trophies: { towns: 1 },
    }),
  );
  const p = new Progress(s);
  assertEquals([p.stars(), p.badges(), p.going], [0, 0, "dungeon"]);
  assert(
    p.quests(DAY).length === 3 &&
      p.quests(DAY).every((q) => !q.says.includes("ville")),
  );
  assertEquals([
    p.built().map((t) => t.trophy.id),
    p.count("arenas"),
    p.built(),
  ], [["arenas"], 1, []]);
});

Deno.test("stars add up over the runs and a win opens the next place; a lost run gives none, but its points and its relic stay", () => {
  const p = new Progress(store());
  assertEquals([p.shut(dungeons[0]), p.shut(dungeons[1])], [false, true]);
  const lost = p.add(
    run({ won: false, goals: [false, true, true], relic: true, score: 300 }),
    DAY,
  );
  assertEquals([
    p.starsAt(first),
    lost.relic,
    lost.record,
    lost.medal,
    p.count("wins"),
    p.count("plays"),
  ], [0, "new", true, 0, 0, 1]);
  const won = p.add(run({ goals: [true, false, true], relic: true }), DAY);
  assertEquals([
    won.fresh,
    won.relic,
    won.was,
    won.medal,
    won.opened.map((o) => o.id),
  ], [[true, false, true], "again", 300, 2, [dungeons[1].id]]);
  assertEquals(p.next("dungeon", "normal").id, dungeons[1].id);
  const more = p.add(run({ goals: [true, true, false] }), DAY);
  assertEquals([
    p.starsAt(first),
    more.fresh,
    more.opened.length,
    p.stars("mission"),
  ], [3, [false, true, false], 0, 0]);
});

Deno.test("the hard way opens after the normal one, counts more, and gives gold", () => {
  const p = new Progress(store());
  p.add(run({ level: "easy" }), DAY);
  assertEquals([
    p.hardAt("dungeon"),
    p.of(first).medal,
    p.of(first).best[0].score,
  ], [false, 1, 750]);
  assert(p.add(run(), DAY).hard && p.hardAt("dungeon"));
  assertEquals([
    p.add(run({ level: "hard" }), DAY).medal,
    p.add(run(), DAY).medal,
    p.of(first).medal,
  ], [3, 0, 3]);
  assertEquals(p.of(first).best.map((b) => b.score), [1500, 1000, 1000]);
});

Deno.test("a won run gives the badges of its choice once; a lost one none; what was kept before there were any still counts", () => {
  const s = store(),
    p = new Progress(s),
    way = badgesOf({ level: "normal", relief: "rough", size: "medium" });
  assertEquals([p.add(run({ won: false }), DAY).badges, p.badgesAt(first)], [
    0,
    0,
  ]);
  assertEquals([
    p.add(run(), DAY).badges,
    p.badgesAt(first),
    p.badges("dungeon"),
  ], [way, way, 4]);
  const more = p.add(run({ size: "large", relief: "steep" }), DAY);
  assertEquals([
    namesOf(more.badges).map((b) => b.name),
    countOf(p.badgesAt(first)),
    p.count("badges"),
  ], [["Très accidenté", "Grand"], 6, 6]);
  assertEquals([p.add(run(), DAY).badges, new Progress(s).badges()], [0, 6]);
  delete p.kept.places[first].badges;
  assertEquals(namesOf(p.badgesAt(first)).map((b) => b.name), [
    "Facile",
    "Normal",
  ]);
});

Deno.test("the experience is what it says, levels follow, and their clothes", () => {
  const p = new Progress(store());
  const { xp } = p.add(run({ goals: [true, true, true], relic: true }), DAY);
  assertEquals(xp.to - xp.from, xp.why.reduce((n, [, x]) => n + x, 0));
  assert(levelOf(xp.to).level > 1, "the first win is a level");
  assertEquals(levelOf(xpFor(1) + 5), { level: 2, had: 5, of: xpFor(2) });
  assert(!p.outfits().includes(OUTFITS.at(-1)!));
  p.all = true;
  assert(
    p.outfits().length === OUTFITS.length && !p.shut(dungeons.at(-1)!) &&
      p.hardAt("dungeon"),
    "all is open when asked",
  );
});

Deno.test("a day: a surprise arena counts for its trophy, challenges pay once done, and days follow each other only if one played", () => {
  const p = new Progress(store());
  p.night(true, "normal", DAY, true),
    p.night(true, "normal", DAY),
    p.night(false, "normal", DAY, true);
  assertEquals(p.count("dailies"), 1);
  const q = p.quests(DAY)[0];
  q.had = q.n;
  assertEquals(p.waiting(DAY) >= 1, true);
  const got = p.take(q)!;
  assertEquals([got.to - got.from, p.take(q)], [q.xp, null]);
  assertEquals([p.row(DAY), p.row(NEXT)], [1, 1]);
  p.add(run(), NEXT), p.add(run(), NEXT);
  assertEquals(p.row(NEXT), 2);
  p.quests("2026-12-31");
  assertEquals(p.row("2027-01-01"), 0, "opened, not played");
});

Deno.test("it is kept over a reload; what cannot be read counts for nothing", () => {
  const s = store();
  new Progress(s).add(run(), DAY);
  assertEquals(new Progress(s).starsAt(first), 1);
  const broken: Store = {
    getItem: () => "{oops",
    setItem: () => {
      throw new Error("full");
    },
  };
  assertEquals(new Progress(broken).add(run(), DAY).score, 1000);
  assertEquals([PLACES.length, RELICS.length], [36, 36]);
});

Deno.test("the relic of a place can be walked to, far from the gate; a mission can be done in the time asked", () => {
  for (const people of PEOPLES) {
    const { packed } = packOutpost(
        [...growOutpost(people, 5, "small", "rough")].at(-1)!,
        5,
        "small",
      ),
      w = new Watch({ ...packed, mission: packed.mission! }, "normal", true);
    const at = relicSpot(w.grid, packed.start, 5)!,
      way = fieldTo(
        w.grid,
        packed.start.x,
        packed.start.y,
      )[tileAt(w.grid, at.x, at.y)];
    assert(way < FAR && way > 80, `${people}: ${way}`);
    w.enter();
    const par = parOf(w);
    assert(par >= 40 && par < 240, `${people}: ${par} s`);
    const t = new Tally();
    t.mission(w);
    assertEquals(t.goals.map((g) => g.state), ["open", "sure", "sure"]);
    for (const l of w.loot) l.got = 1;
    t.mission(w);
    assertEquals([t.counts.loot, t.sounds], [w.loot.length, ["loot"]]);
  }
});

Deno.test("in a dungeon each beast counts once, and those that fall with the boss do not", () => {
  const { packed } = packStep(
      startDungeon(dungeons[0].id as "camp", 3, "rough"),
    ),
    a = new Arena({ ...packed, id: dungeons[0].id as "camp" }),
    t = new Tally();
  a.reset(), t.dungeon(a, "small");
  const [one, ...rest] = a.beasts.filter((b) => b.role === "hunter"),
    boss = a.beasts.find((b) => b.role === "boss")!;
  assert(one && boss);
  Object.assign(one, { life: 0, state: "dead" });
  t.dungeon(a, "small"), t.dungeon(a, "small");
  assertEquals([t.score, t.counts.beasts], [100, 1]);
  for (const b of [...rest, boss]) Object.assign(b, { life: 0, state: "dead" });
  a.won = true, t.dungeon(a, "small");
  assertEquals([t.counts.beasts, t.goals.map((g) => g.state)], [2, [
    "sure",
    "sure",
    "lost",
  ]]);
});

Deno.test("a deck is won by the stars of its place, none is given, and a run tells of a new tier", () => {
  const p = new Progress(store()), second = dungeons[1].id;
  assertEquals([p.tierOf(first), p.tierOf(second), p.tierOf("fire1")], [
    "shut",
    "shut",
    "shut",
  ]);
  assertEquals(p.add(run(), DAY).deck, {
    id: first,
    was: "shut",
    tier: "bronze",
    way: WAY,
    fresh: true,
  });
  assertEquals(p.add(run({ goals: [false, true, false] }), DAY).deck, {
    id: first,
    was: "bronze",
    tier: "silver",
    way: WAY,
    fresh: false,
  });
  assertEquals(p.add(run({ place: second }), DAY).deck, {
    id: second,
    was: "shut",
    tier: "bronze",
    way: WAY,
    fresh: true,
  });
  p.all = true;
  assertEquals([p.tierOf(dungeons.at(-1)!.id), p.add(run(), DAY).deck], [
    "gold",
    null,
  ]);
});

const arena = (n: number, more: Partial<ArenaSave> = {}): ArenaSave => ({
  v: 1,
  id: `a${n}`,
  name: `Arène ${n}`,
  seed: n,
  relief: "flat",
  decks: [first],
  pieces: ["hut"],
  blocks: [{ target: "hut", at: null }],
  shine: 10,
  complete: false,
  best: {},
  made: n,
  ...more,
});

Deno.test("arenas are kept newest first, 24 at most, with their best scores and their badges", () => {
  const s = store(), a = new Arenas(s);
  assertEquals([a.keep(arena(1)), a.keep(arena(2, { complete: true }))], [
    "kept",
    "kept",
  ]);
  a.rename("a1", "  La mienne "), a.remove("a2");
  assertEquals([
    a.best("a1", "normal", 50, true),
    a.best("a1", "normal", 40),
    a.best("a1", "hard", 10),
    a.best("none", "easy", 9),
  ], [true, false, true, false]);
  const back = new Arenas(s), [one] = back.list();
  assertEquals([one.name, one.best, one.wins, one.losses, one.medals], [
    "La mienne",
    { normal: 50, hard: 10 },
    1,
    2,
    ["normal"],
  ]);
  for (let n = 3; back.list().length < MOST_ARENAS; n++) back.keep(arena(n));
  assertEquals([
    back.keep(arena(99)),
    back.keep(arena(3, { shine: 80 })),
    back.list().length,
    back.list().at(-1)!.id,
  ], ["full", "kept", MOST_ARENAS, "a1"]);
});

Deno.test("a surprise is kept among one's arenas once it is played: once, thrown, newest first, the oldest thrown makes room", () => {
  const s = store(),
    a = new Arenas(s),
    own: DeckId[] = ["fire1", "haul1", "feast1"],
    all = [1, 2, 3, 4].map((n) => surpriseOf(n, own, "easy"));
  for (const o of all) a.played(o);
  a.played(all[2]), a.best(all[2].id, "easy", 7, true);
  const back = new Arenas(s);
  assertEquals(back.list().map((o) => o.seed), [4, 3, 2, 1]);
  assertEquals([
    back.list()[1].id,
    back.list()[1].wins,
    back.list()[1].best,
    back.list()[1].thrown,
  ], [all[2].id, 1, { easy: 7 }, true]);
  assertEquals(back.list().every((o) => o.thrown && o.complete), true);
  // a full list: the oldest thrown one goes, a built one stays
  const full = new Arenas(store());
  for (let n = 1; full.list().length < MOST_ARENAS - 2; n++) {
    full.keep(arena(n + 100, { complete: true }));
  }
  full.played(surpriseOf(900, own, "easy")),
    full.played(surpriseOf(901, own, "easy"));
  assertEquals([
    full.list().length,
    full.list().some((o) => o.id === surpriseOf(900, own, "easy").id),
  ], [MOST_ARENAS, true]);
  full.played(surpriseOf(902, own, "easy"));
  assertEquals([
    full.list().length,
    full.list().some((o) => o.id === surpriseOf(900, own, "easy").id),
    full.list().some((o) => o.id === surpriseOf(902, own, "easy").id),
  ], [MOST_ARENAS, false, true]);
  // one can be deleted
  full.remove(surpriseOf(902, own, "easy").id);
  assertEquals(full.list().length, MOST_ARENAS - 1);
  // over many throws, each deck comes out
  assertEquals(
    new Set(
      Array.from(
        { length: 600 },
        (_, i) => surpriseOf(i + 1, DECK_IDS, "easy").decks,
      ).flat(),
    ).size,
    DECK_IDS.length,
  );
});

Deno.test("a surprise takes the decks picked, each once, and is possible with three decks of any games", () => {
  const picked = surpriseOf(7, ["fire1", "fire3", "haul1", "feast1"], "easy", [
    "fire1",
    "fire3",
    "fire1",
  ]).decks;
  assertEquals([
    picked.slice(0, 2),
    enough(["fire1", "fire3", "fire4"]),
    enough(["fire1", "fire3"]),
  ], [["fire1", "fire3"], true, false]);
  const rest = surpriseOf(8, DECK_IDS, "easy", ["fire1"]).decks;
  assertEquals(
    [rest.length >= 3, rest[0], new Set(rest).size === rest.length],
    [true, "fire1", true],
  );
});

Deno.test("broken arenas are left out; a full storage drops the oldest photos, a shut one makes no error", () => {
  const s = store();
  s.setItem(
    ARENAS,
    JSON.stringify({
      arenas: [arena(1), null, { ...arena(2), v: 2 }, {
        ...arena(3),
        blocks: [{}],
      }],
    }),
  );
  assertEquals(new Arenas(s).list().map((o) => o.id), ["a1"]);
  s.setItem(ARENAS, "{oops");
  assertEquals(new Arenas(s).list(), []);
  const small: Store = {
    getItem: s.getItem,
    setItem: (k, v) => {
      if (v.length > 1500) throw new Error("full");
      s.setItem(k, v);
    },
  };
  const a = new Arenas(small), photo = "x".repeat(500);
  for (const n of [1, 2, 3]) assertEquals(a.keep(arena(n, { photo })), "kept");
  assertEquals(new Arenas(s).list().map((o) => !!o.photo), [
    true,
    false,
    false,
  ]);
  const shut = new Arenas({
    getItem: () => {
      throw new Error("shut");
    },
    setItem: () => {
      throw new Error("shut");
    },
  });
  assertEquals([shut.keep(arena(1, { photo })), shut.list()[0].photo], [
    "unsaved",
    photo,
  ]);
});

Deno.test("stars count on the way they were won and on all that are easier, never on a harder one; those of before too", () => {
  const s = store(),
    p = new Progress(s),
    on = (
      level: "easy" | "normal" | "hard",
      relief: "flat" | "rough" | "steep",
      size: "small" | "medium" | "large",
    ) => p.starsOn(first, { level, relief, size });
  p.add(run({ size: "medium", goals: [true, true, false] }), DAY);
  assertEquals([
    on("normal", "rough", "medium"),
    on("easy", "flat", "small"),
    on("easy", "rough", "medium"),
  ], [3, 3, 3]);
  assertEquals([
    on("hard", "flat", "small"),
    on("easy", "steep", "small"),
    on("easy", "flat", "large"),
  ], [0, 0, 0]);
  // (a second run elsewhere adds only there and under it: the ways are not mixed)
  const more = p.add(
    run({ level: "easy", relief: "steep", goals: [true, false, true] }),
    DAY,
  );
  assertEquals([
    more.fresh,
    on("easy", "steep", "small"),
    on("normal", "steep", "small"),
    on("easy", "flat", "small"),
    on("normal", "rough", "medium"),
  ], [[true, false, true], 5, 0, 7, 3]);
  assertEquals([
    p.tierOf(first),
    p.tierOn(first, WAY),
    p.tierOn(first, { ...WAY, level: "hard" }),
  ], ["gold", "silver", "shut"]);
  s.setItem(
    PROGRESS,
    JSON.stringify({
      places: {
        [first]: {
          stars: 3,
          medal: 2,
          badges: badgesOf(WAY),
          plays: 1,
          best: [],
        },
      },
    }),
  );
  const old = new Progress(s);
  assertEquals([
    old.starsOn(first, WAY),
    old.starsOn(first, EASIEST),
    old.starsOn(first, { ...WAY, size: "large" }),
  ], [3, 3, 0]);
});

Deno.test("an arena is played up to the level where all its blocks were won, on its ground and at its size", () => {
  const p = new Progress(store()),
    piece = (tier: string) =>
      DECKS[first].pieces.find((q) => q.tier === tier)!.target,
    of = (...blocks: string[]) =>
      arena(1, {
        relief: "rough",
        blocks: blocks.map((target) => ({ target, at: null })),
      });
  assertEquals([
    topOf(of(piece("bronze")), p),
    lacksOf(of(piece("gold")), "easy", p),
  ], [null, [{ deck: first, stars: 3 }]]);
  p.add(run({ goals: [true, true, true] }), DAY),
    p.add(run({ level: "hard" }), DAY);
  assertEquals([
    topOf(of(piece("bronze")), p),
    topOf(of(piece("gold")), p),
    topOf({ ...of(piece("bronze")), relief: "steep" }, p),
  ], ["hard", "normal", null]);
  // a thrown one asks for one star at its level, whatever its ground; so does one that was kept as it was
  const thrown = surpriseOf(1, [first, "fire1", "haul1"], "hard");
  assert(lacksOf(thrown, "hard", p).every((l) => l.stars === 1));
});

Deno.test("the sheet lists the worlds not won up to the tenth one not won; the next world is the first one not won, never a locked one", () => {
  const worlds = {
    1: { won: 1, lost: 0, medal: 1, score: 1 },
    2: { won: 0, lost: 1, medal: 0, score: 0 },
    5: { won: 1, lost: 0, medal: 1, score: 1 },
    30: { won: 1, lost: 0, medal: 1, score: 1 },
  };
  assertEquals([shownWorlds(worlds, false), shownWorlds(worlds, true)], [[
    2,
    3,
    4,
    6,
    7,
    8,
    9,
    10,
    11,
    12,
  ], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 30]]);
  const s = store();
  s.setItem(
    PROGRESS,
    JSON.stringify({
      places: { [first]: { stars: 0, medal: 0, plays: 0, best: [], worlds } },
    }),
  );
  assertEquals([
    new Progress(s).nextWorld(first, 11),
    new Progress(s).nextWorld(first, 12),
  ], [2, 2]);
});

Deno.test("each difficulty counts its games played and lost, « 3D » too; old progress counts for nothing", () => {
  const p = new Progress(store());
  p.add(run({ world: 1 }), DAY);
  p.add(run({ won: false, world: 1 }), DAY);
  p.add({ ...run({ world: 1 }), third: true }, DAY);
  assertEquals([
    p.triesOf("dungeon", "normal"),
    p.triesOf("dungeon", "3d"),
    p.triesOf("dungeon", "hard"),
  ], [{ played: 2, lost: 1 }, { played: 1, lost: 0 }, { played: 0, lost: 0 }]);
  const old = store();
  old.setItem(
    PROGRESS,
    JSON.stringify({
      xp: 5,
      places: { [first]: { stars: 1, medal: 2, plays: 1, best: [] } },
      relics: [],
      stats: {},
      trophies: {},
      day: "",
      row: 0,
      played: false,
      quests: [],
      outfit: "worker",
      last: "",
    }),
  );
  assertEquals(new Progress(old).triesOf("dungeon", "easy"), {
    played: 0,
    lost: 0,
  });
});

Deno.test("worlds open one after the other in each difficulty, « 3D » apart; a won world stays replayable; old progress reads as its medal", () => {
  const p = new Progress(store());
  p.add(run({ world: 1, level: "easy" }), DAY);
  p.add({ ...run({ world: 1 }), third: true }, DAY);
  p.add(run({ won: false, world: 2 }), DAY);
  assertEquals(
    [p.frontier(first, "easy"), p.frontier(first, "normal"), p.frontier(first, "3d")],
    [2, 1, 2],
  );
  assertEquals(
    [p.worldOpen(first, 1, "normal"), p.worldOpen(first, 1, "easy"), p.worldOpen(first, 3, "easy"), p.worldWon(first, 1, "normal")],
    [true, true, false, false],
  );
  assertEquals([p.worldsWon(first, "easy"), p.worldsWon(first, "normal"), p.worldsPlayed(first, "normal")], [1, 0, 1]);
  const old = store();
  old.setItem(PROGRESS, JSON.stringify({ places: { [first]: { stars: 0, medal: 2, plays: 1, best: [], worlds: { 1: { won: 1, lost: 1, medal: 2, score: 5 } } } } }));
  const o = new Progress(old);
  assertEquals(
    [o.worldWon(first, 1, "easy"), o.worldWon(first, 1, "normal"), o.worldWon(first, 1, "hard"), o.worldWon(first, 1, "3d"), o.frontier(first, "hard"), o.frontier(first, "normal")],
    [true, true, false, false, 1, 2],
  );
});

Deno.test("« Les Mauvais Coups » keeps its own runs of an arena, by track, counted as a game; old progress loads", () => {
  const kept = store();
  kept.setItem(PROGRESS, JSON.stringify({ xp: 10 }));
  const p = new Progress(kept);
  assertEquals(p.cityOf("a"), {});
  assertEquals(p.cityNight("a", "3d", { score: 500, stars: 2, won: true }), { best: true });
  assertEquals(p.cityNight("a", "3d", { score: 200, stars: 3, won: false }), { best: false });
  const again = new Progress(kept);
  assertEquals(again.cityOf("a"), { "3d": { plays: 2, wins: 1, score: 500, stars: 3 } });
  assertEquals([again.count("plays"), again.count("wins"), again.kept.xp > 10], [2, 1, true]);
});
