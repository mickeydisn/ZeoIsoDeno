/** What the player wins: stars, medals, records, the challenges of a day; the goals of a game; the relic can be reached. */
import { assert, assertEquals } from "@std/assert";
import { FAR, fieldTo, tileAt } from "../web/js/beasts/field.ts";
import { surpriseOf } from "../web/js/decks/daily.ts";
import type { ArenaSave, DeckId } from "../web/js/decks/types.ts";
import { ARENAS, Arenas, MOST_ARENAS } from "../web/js/meta/arenas.ts";
import { badgesOf, countOf, EASIEST, namesOf } from "../web/js/meta/badges.ts";
import { PLACES, placesOf, PLAYED, RELICS } from "../web/js/meta/places.ts";
import { levelOf, OPENS, OUTFITS, PROGRESS, Progress, type Result, type Store, xpFor } from "../web/js/meta/progress.ts";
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
  return { getItem: (k) => all.get(k) ?? null, setItem: (k, v) => void all.set(k, v) };
};
const DAY = "2026-12-29", NEXT = "2026-12-30";
const WAY = { level: "normal", relief: "rough", size: "small" } as const;
const dungeons = placesOf("dungeon"), first = dungeons[0].id;
const run = (more: Partial<Result> = {}): Result => ({ place: first, level: "normal", size: "small", relief: "rough", won: true, goals: [true, false, false], score: 1000, time: 60, relic: false, counts: {}, ...more });

Deno.test("each game can be opened to its end, and the first place always is", () => {
  for (const g of PLAYED) placesOf(g).forEach((p, i) => assert(i ? OPENS[i] > OPENS[i - 1] && OPENS[i] <= 3 * i : !OPENS[p.rank], `${p.id}`));
});

Deno.test("what was kept of the towns that are no more counts for nothing, and a finished arena counts for its trophy", () => {
  const s = store(), old = { stars: 7, medal: 3, plays: 2, best: [] };
  s.setItem(PROGRESS, JSON.stringify({ places: { home1: old, craft3: old }, last: "home1", day: DAY, quests: [{ stat: "town", n: 1, says: "Réussis une ville", xp: 100, had: 0, taken: false }], trophies: { towns: 1 } }));
  const p = new Progress(s);
  assertEquals([p.stars(), p.badges(), p.going], [0, 0, "dungeon"]);
  assert(p.quests(DAY).length === 3 && p.quests(DAY).every((q) => !q.says.includes("ville")));
  assertEquals([p.built().map((t) => t.trophy.id), p.count("arenas"), p.built()], [["arenas"], 1, []]);
});

Deno.test("stars add up over the runs and open places; a lost run gives none, but its points and its relic stay", () => {
  const p = new Progress(store());
  assertEquals([p.shut(dungeons[0]), p.shut(dungeons[1])], [0, 1]);
  const lost = p.add(run({ won: false, goals: [false, true, true], relic: true, score: 300 }), DAY);
  assertEquals([p.starsAt(first), lost.relic, lost.record, lost.medal, p.count("wins"), p.count("plays")], [0, "new", true, 0, 0, 1]);
  const won = p.add(run({ goals: [true, false, true], relic: true }), DAY);
  assertEquals([won.fresh, won.relic, won.was, won.medal, won.opened.map((o) => o.id)], [[true, false, true], "again", 300, 2, [dungeons[1].id]]);
  assertEquals(p.next("dungeon").id, dungeons[1].id);
  const more = p.add(run({ goals: [true, true, false] }), DAY);
  assertEquals([p.starsAt(first), more.fresh, more.opened.length, p.stars("mission")], [3, [false, true, false], 1, 0]);
});

Deno.test("the hard way opens after the normal one, counts more, and gives gold", () => {
  const p = new Progress(store());
  p.add(run({ level: "easy" }), DAY);
  assertEquals([p.hardAt("dungeon"), p.of(first).medal, p.of(first).best[0].score], [false, 1, 750]);
  assert(p.add(run(), DAY).hard && p.hardAt("dungeon"));
  assertEquals([p.add(run({ level: "hard" }), DAY).medal, p.add(run(), DAY).medal, p.of(first).medal], [3, 0, 3]);
  assertEquals(p.of(first).best.map((b) => b.score), [1500, 1000, 1000]);
});

Deno.test("a won run gives the badges of its choice once; a lost one none; what was kept before there were any still counts", () => {
  const s = store(), p = new Progress(s), way = badgesOf({ level: "normal", relief: "rough", size: "small" });
  assertEquals([p.add(run({ won: false }), DAY).badges, p.badgesAt(first)], [0, 0]);
  assertEquals([p.add(run(), DAY).badges, p.badgesAt(first), p.badges("dungeon")], [way, way, 5]);
  const more = p.add(run({ size: "large", relief: "flat" }), DAY);
  assertEquals([namesOf(more.badges).map((b) => b.name), countOf(p.badgesAt(first)), p.count("badges")], [["Moyen", "Grand"], 7, 7]);
  assertEquals([p.add(run(), DAY).badges, new Progress(s).badges()], [0, 7]);
  delete p.kept.places[first].badges;
  assertEquals(namesOf(p.badgesAt(first)).map((b) => b.name), ["Facile", "Normal"]);
});

Deno.test("the experience is what it says, levels follow, and their clothes", () => {
  const p = new Progress(store());
  const { xp } = p.add(run({ goals: [true, true, true], relic: true }), DAY);
  assertEquals(xp.to - xp.from, xp.why.reduce((n, [, x]) => n + x, 0));
  assert(levelOf(xp.to).level > 1, "the first win is a level");
  assertEquals(levelOf(xpFor(1) + 5), { level: 2, had: 5, of: xpFor(2) });
  assert(!p.outfits().includes(OUTFITS.at(-1)!));
  p.all = true;
  assert(p.outfits().length === OUTFITS.length && !p.shut(dungeons.at(-1)!) && p.hardAt("dungeon"), "all is open when asked");
});

Deno.test("a day: an arena of the day counts for its trophy, challenges pay once done, and days follow each other only if one played", () => {
  const p = new Progress(store());
  p.night(true, "normal", DAY, true), p.night(true, "normal", DAY), p.night(false, "normal", DAY, true);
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
  const broken: Store = { getItem: () => "{oops", setItem: () => { throw new Error("full"); } };
  assertEquals(new Progress(broken).add(run(), DAY).score, 1000);
  assertEquals([PLACES.length, RELICS.length], [36, 36]);
});

Deno.test("the relic of a place can be walked to, far from the gate; a mission can be done in the time asked", () => {
  for (const people of PEOPLES) {
    const { packed } = packOutpost([...growOutpost(people, 5, "small", "rough")].at(-1)!, 5, "small"), w = new Watch({ ...packed, mission: packed.mission! }, "normal", true);
    const at = relicSpot(w.grid, packed.start, 5)!, way = fieldTo(w.grid, packed.start.x, packed.start.y)[tileAt(w.grid, at.x, at.y)];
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
  const { packed } = packStep(startDungeon(dungeons[0].id as "camp", 3, "rough")), a = new Arena({ ...packed, id: dungeons[0].id as "camp" }), t = new Tally();
  a.reset(), t.dungeon(a, "small");
  const [one, ...rest] = a.beasts.filter((b) => b.role === "hunter"), boss = a.beasts.find((b) => b.role === "boss")!;
  assert(one && boss);
  Object.assign(one, { life: 0, state: "dead" });
  t.dungeon(a, "small"), t.dungeon(a, "small");
  assertEquals([t.score, t.counts.beasts], [100, 1]);
  for (const b of [...rest, boss]) Object.assign(b, { life: 0, state: "dead" });
  a.won = true, t.dungeon(a, "small");
  assertEquals([t.counts.beasts, t.goals.map((g) => g.state)], [2, ["sure", "sure", "lost"]]);
});

Deno.test("a deck is won by the stars of its place, none is given, and a run tells of a new tier", () => {
  const p = new Progress(store()), second = dungeons[1].id;
  assertEquals([p.tierOf(first), p.tierOf(second), p.tierOf("fire1")], ["shut", "shut", "shut"]);
  assertEquals(p.add(run(), DAY).deck, { id: first, was: "shut", tier: "bronze", way: WAY, fresh: true });
  assertEquals(p.add(run({ goals: [false, true, false] }), DAY).deck, { id: first, was: "bronze", tier: "silver", way: WAY, fresh: false });
  assertEquals(p.add(run({ place: second }), DAY).deck, { id: second, was: "shut", tier: "bronze", way: WAY, fresh: true });
  p.all = true;
  assertEquals([p.tierOf(dungeons.at(-1)!.id), p.add(run(), DAY).deck], ["gold", null]);
});

const arena = (n: number, more: Partial<ArenaSave> = {}): ArenaSave => ({ v: 1, id: `a${n}`, name: `Arène ${n}`, seed: n, relief: "flat", decks: [first], pieces: ["hut"], blocks: [{ target: "hut", at: null }], shine: 10, complete: false, best: {}, made: n, ...more });

Deno.test("arenas are kept newest first, 24 at most, with their best scores; those of the day too", () => {
  const s = store(), a = new Arenas(s);
  assertEquals([a.keep(arena(1)), a.keep(arena(2, { complete: true }))], ["kept", "kept"]);
  // (three a day, only of one's own decks, none with fewer than three games; one that was played stays as it is)
  const own: DeckId[] = ["fire1", "haul1", "feast1"], day = a.today("2026-12-30", own, "easy");
  assertEquals([a.today("2026-12-30", ["fire1", "haul1"], "normal"), day.length, day.every((d) => d.decks.length === 3 && d.decks.every((o) => own.includes(o))), a.fresh(day[0])], [[], 3, true, true]);
  assertEquals([a.best(day[0].id, "easy", 5), a.fresh(day[0]), a.fresh(day[1])], [true, false, true]);
  assertEquals(new Arenas(s).today("2026-12-30", [...own, "fire2"], "easy")[0].best, { easy: 5 });
  // each level has its own, and the level is kept
  a.level = "hard";
  assertEquals([new Arenas(s).level, a.today("2026-12-30", own, "hard")[0].best], ["hard", {}]);
  a.rename("a1", "  La mienne "), a.remove("a2");
  assertEquals([a.best("a1", "normal", 50), a.best("a1", "normal", 40), a.best("a1", "hard", 10), a.best("none", "easy", 9)], [true, false, true, false]);
  const back = new Arenas(s);
  assertEquals([back.list().map((o) => o.name), back.list()[0].best], [["La mienne"], { normal: 50, hard: 10 }]);
  for (let n = 3; back.list().length < MOST_ARENAS; n++) back.keep(arena(n));
  assertEquals([back.keep(arena(99)), back.keep(arena(3, { shine: 80 })), back.list().length, back.list().at(-1)!.id], ["full", "kept", MOST_ARENAS, "a1"]);
});

Deno.test("broken arenas are left out; a full storage drops the oldest photos, a shut one makes no error", () => {
  const s = store();
  s.setItem(ARENAS, JSON.stringify({ arenas: [arena(1), null, { ...arena(2), v: 2 }, { ...arena(3), blocks: [{}] }] }));
  assertEquals(new Arenas(s).list().map((o) => o.id), ["a1"]);
  s.setItem(ARENAS, "{oops");
  assertEquals(new Arenas(s).list(), []);
  const small: Store = { getItem: s.getItem, setItem: (k, v) => { if (v.length > 1500) throw new Error("full"); s.setItem(k, v); } };
  const a = new Arenas(small), photo = "x".repeat(500);
  for (const n of [1, 2, 3]) assertEquals(a.keep(arena(n, { photo })), "kept");
  assertEquals(new Arenas(s).list().map((o) => !!o.photo), [true, false, false]);
  const shut = new Arenas({ getItem: () => { throw new Error("shut"); }, setItem: () => { throw new Error("shut"); } });
  assertEquals([shut.keep(arena(1, { photo })), shut.list()[0].photo], ["unsaved", photo]);
});

Deno.test("stars count on the way they were won and on all that are easier, never on a harder one; those of before too", () => {
  const s = store(), p = new Progress(s), on = (level: "easy" | "normal" | "hard", relief: "flat" | "rough" | "steep", size: "small" | "medium" | "large") => p.starsOn(first, { level, relief, size });
  p.add(run({ size: "medium", goals: [true, true, false] }), DAY);
  assertEquals([on("normal", "rough", "medium"), on("easy", "flat", "small"), on("easy", "rough", "medium")], [3, 3, 3]);
  assertEquals([on("hard", "flat", "small"), on("easy", "steep", "small"), on("easy", "flat", "large")], [0, 0, 0]);
  // (a second run elsewhere adds only there and under it: the ways are not mixed)
  const more = p.add(run({ level: "easy", relief: "steep", goals: [true, false, true] }), DAY);
  assertEquals([more.fresh, on("easy", "steep", "small"), on("normal", "steep", "small"), on("easy", "flat", "small"), on("normal", "rough", "medium")], [[true, false, true], 5, 0, 7, 3]);
  assertEquals([p.tierOf(first), p.tierOn(first, WAY), p.tierOn(first, { ...WAY, level: "hard" })], ["gold", "silver", "shut"]);
  s.setItem(PROGRESS, JSON.stringify({ places: { [first]: { stars: 3, medal: 2, badges: badgesOf(WAY), plays: 1, best: [] } } }));
  const old = new Progress(s);
  assertEquals([old.starsOn(first, WAY), old.starsOn(first, EASIEST), old.starsOn(first, { ...WAY, size: "large" })], [3, 3, 0]);
});

Deno.test("an arena is played up to the level where all its blocks were won, on its ground and at its size", () => {
  const p = new Progress(store()), piece = (tier: string) => DECKS[first].pieces.find((q) => q.tier === tier)!.target, of = (...blocks: string[]) => arena(1, { relief: "rough", blocks: blocks.map((target) => ({ target, at: null })) });
  assertEquals([topOf(of(piece("bronze")), p), lacksOf(of(piece("gold")), "easy", p)], [null, [{ deck: first, stars: 3 }]]);
  p.add(run({ goals: [true, true, true] }), DAY), p.add(run({ level: "hard" }), DAY);
  assertEquals([topOf(of(piece("bronze")), p), topOf(of(piece("gold")), p), topOf({ ...of(piece("bronze")), relief: "steep" }, p)], ["hard", "normal", null]);
  // a thrown one asks for one star at its level, whatever its ground
  const day = new Arenas(store()).today(DAY, [first, "fire1", "haul1"], "hard")[0];
  assertEquals([lacksOf(day, "hard", p).map((l) => l.deck).sort(), lacksOf(day, "hard", p).every((l) => l.stars === 1)], [["fire1", "haul1"], true]);
});

Deno.test("all unlocked: the arenas of the day are thrown from all the decks, and come back as they were", () => {
  const s = store(), a = new Arenas(s), own: DeckId[] = ["fire1", "haul1", "feast1"], won = a.today(DAY, own, "easy");
  a.best(won[0].id, "easy", 5);
  const all = a.today(DAY, DECK_IDS, "easy", true);
  assert(all.every((o) => !Object.keys(o.best).length));
  assert(JSON.stringify(all.map((o) => o.decks)) !== JSON.stringify(won.map((o) => o.decks)));
  a.best(all[0].id, "easy", 9);
  const back = new Arenas(s);
  assertEquals(back.today(DAY, own, "easy")[0].best, { easy: 5 });
  assertEquals(back.today(DAY, DECK_IDS, "easy", true)[0].best, { easy: 9 });
  // over many throws, each deck comes out
  assertEquals(new Set(Array.from({ length: 600 }, (_, i) => surpriseOf(i + 1, DECK_IDS, "easy").decks).flat()).size, DECK_IDS.length);
});
