/** What the player wins: stars, medals, records, the challenges of a day; the goals of a game; the relic can be reached. */
import { assert, assertEquals } from "@std/assert";
import { FAR, fieldTo, tileAt } from "../web/js/beasts/field.ts";
import { badgesOf, countOf, namesOf } from "../web/js/meta/badges.ts";
import { GAME_IDS, keyOf, placeOf, PLACES, placesOf, RELICS } from "../web/js/meta/places.ts";
import { dailyOf, levelOf, OPENS, OUTFITS, Progress, type Result, type Store, xpFor } from "../web/js/meta/progress.ts";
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
const dungeons = placesOf("dungeon"), first = dungeons[0].id;
const run = (more: Partial<Result> = {}): Result => ({ place: first, level: "normal", size: "small", relief: "rough", won: true, goals: [true, false, false], score: 1000, time: 60, relic: false, counts: {}, daily: false, ...more });

Deno.test("each game can be opened to its end, and the first place always is", () => {
  for (const g of GAME_IDS) if (g !== "town") placesOf(g).forEach((p, i) => assert(i ? OPENS[i] > OPENS[i - 1] && OPENS[i] <= 3 * i : !OPENS[p.rank], `${p.id}`));
});

Deno.test("a town is opened by a star in the place of its age, in the game its family goes with", () => {
  const p = new Progress(store()), [home1, home2] = placesOf("town");
  assertEquals([keyOf(home1), keyOf(home2)?.id, keyOf(placeOf("research3"))?.id, keyOf(placeOf("store7"))?.game], [null, dungeons[1].id, "fire3", "mission"]);
  assertEquals([p.shut(home1), p.shut(home2), p.shut(placeOf("research1"))], [0, 1, 1]);
  const won = p.add(run({ place: "fire1" }), DAY);
  assertEquals([won.opened.map((o) => o.id).sort(), p.shut(placeOf("research1"))], [["fire2", "research1"], 0]);
  assertEquals([p.next("town").id, p.after(home1)?.id], ["home1", "home1"]);
  p.add(run({ place: "home1" }), DAY);
  assertEquals([p.after(home1)?.id, p.count("town")], ["research1", 1]);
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
  assertEquals([p.add(run(), DAY).badges, p.badgesAt(first), p.badges("dungeon")], [way, way, 3]);
  const more = p.add(run({ size: "large", relief: "flat" }), DAY);
  assertEquals([namesOf(more.badges).map((b) => b.name), countOf(p.badgesAt(first)), p.count("badges")], [["Plat", "Grand"], 5, 5]);
  assertEquals([p.add(run(), DAY).badges, new Progress(s).badges()], [0, 5]);
  delete p.kept.places[first].badges;
  assertEquals(namesOf(p.badgesAt(first)).map((b) => b.name), ["Normal"]);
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

Deno.test("a day: its map pays once, its challenges once done, and days follow each other only if one played", () => {
  const p = new Progress(store());
  assertEquals(dailyOf(DAY), dailyOf(DAY));
  assert(p.add(run({ daily: true }), DAY).daily && !p.add(run({ daily: true }), DAY).daily);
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
  assertEquals([PLACES.length, RELICS.length], [64, 36]);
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
