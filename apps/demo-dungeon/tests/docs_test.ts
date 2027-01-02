/** The documentation: each thing once with all its places; the album by deck, by family, in the arenas, and its search. */
import { assert, assertEquals } from "@std/assert";
import { AGELESS, BEAST_NAMES, BOOK, KINDS, LINES, PLACED, usesIn } from "../web/js/docs/book.ts";
import { ARENAS, buildingsOf, countOf, decksOf, decksWith, families, GRAND, grouped, inArena, search, shared, thingNamed, THINGS } from "../web/js/docs/album.ts";
import { alwaysIn, arenasWith, decksFor, gamesWith } from "../web/js/docs/yours.ts";
import { FOLK } from "../web/js/beasts/catalog.ts";
import { DECKS } from "../web/js/decks/decks.ts";
import { ACTIONS, type DeckId } from "../web/js/decks/types.ts";
import { POSTS } from "../web/js/stealth/guards.ts";
import { placesOf } from "../web/js/meta/places.ts";

const line = (name: string) => LINES.find((l) => l.name === name)!;

Deno.test("every place of its games is told of, with nothing empty and no line twice", () => {
  const signs = Deno.readTextFileSync(new URL("../web/styles/glyphs.css", import.meta.url));
  for (const { sign } of Object.values(KINDS)) assert(signs.includes(`.glyph.${sign} `), sign);
  for (const game of Object.keys(AGELESS)) assert(LINES.filter((l) => l.uses.some((u) => u.game === game)).length >= 3, game);
  assert(BOOK.length === PLACED.length + Object.keys(AGELESS).length);
  for (const game of PLACED) for (const p of placesOf(game)) assert(LINES.filter((l) => l.uses.some((u) => u.place.id === p.id)).length > 3, p.id);
  for (const l of LINES) for (const u of l.uses) assert(l.name && u.says && !/undefined|\.\.|null/.test(l.name + u.says), `${l.name}: ${u.says}`);
  assertEquals(new Set(LINES.map((l) => `${l.kind} ${l.name}`)).size, LINES.length);
  for (const l of LINES) assertEquals(new Set(l.uses.map((u) => u.place.id)).size, l.uses.length, l.name);
  for (const f of Object.values(FOLK)) for (const k of [f.hunter, f.brute, f.caster]) assert(BEAST_NAMES[k.species], k.species);
});

Deno.test("one thing in several games or under several names is one line; one effect has one text, a difference is said", () => {
  assertEquals(line("Le vent tourne").uses.map((u) => u.game).sort(), ["fire", "mission"]);
  for (const p of Object.values(POSTS)) for (const g of p.guards) assertEquals(BEAST_NAMES[g.species] ?? g.name, g.name);
  assert(line("Marteau").uses.some((u) => u.as === "Masse ardente"));
  for (const name of ["Cœur", "Gel", "Intouchable", "Leurre", "Bottes légères", "Aimant"]) assert(new Set(usesIn(line(name), {}).map((u) => u.game)).size > 1, name);
  for (const name of ["Bottes légères", "Pas feutrés", "Manteau gris", "Seconde chance", "Aimant"]) assertEquals(new Set(line(name).uses.map((u) => u.says.replace(/ \(.*\)/, ""))).size, 1, name);
  for (const name of ["Cœur", "Gel", "Dos solide", "Le vent tourne"]) assert(thingNamed(name)!.note, name);
});

Deno.test("by deck: its buildings with what they carry, won tier by tier", () => {
  assertEquals(ACTIONS.flatMap(decksOf).length, Object.keys(DECKS).length);
  for (const id of Object.keys(DECKS) as DeckId[]) {
    const shut = countOf(id, "shut"), gold = countOf(id, "gold");
    assert(shut.won === 0 && gold.won === gold.all && gold.all > 3 && countOf(id, "bronze").won < gold.all, id);
    for (const b of buildingsOf(id, "gold")) for (const t of b.things) assert(decksWith(t.key).some((d) => d.deck === id && d.buildings.includes(b.name)), `${id} ${t.name}`);
  }
});

Deno.test("by family, and in the arenas: the same thing or a variant, with the decks that open it", () => {
  assertEquals(families().reduce((n, f) => n + f.things.length, 0), THINGS.length);
  for (const f of families()) for (const by of ["game", "age"] as const) assertEquals(new Set(grouped(f.things, by).flatMap((g) => g.things)).size, f.things.length, `${f.kind} ${by}`);
  for (const place of ARENAS) assert(inArena(place).length > 5, place);
  for (const o of [...inArena("city"), ...inArena("horde")]) assert(o.link === "own" || o.decks.length, o.thing.name);
  assert(inArena("arena").every((o) => o.link === "same") && shared(inArena("arena")[0].thing));
  assertEquals(inArena("city").find((o) => o.thing.name === "Leurre")!.link, "same");
  assert(GRAND.every((part) => part.lines.length > 3));
});

Deno.test("the search finds by name or by words, without accents", () => {
  assertEquals(search("bottes legeres")[0].name, "Bottes légères");
  assert(search("cours plus vite").some((t) => t.name === "Bottes légères"));
  assertEquals(search("  "), []);
  assertEquals(search("zzzz"), []);
});

/** A saved arena of those decks, with the buildings that carry `names` (or all of them). */
const arenaOf = (decks: DeckId[], pieces = decks.flatMap((d) => DECKS[d].pieces.map((p) => p.target)), complete = true) => ({ decks, pieces, blocks: [], complete });
const key = (name: string) => thingNamed(name)!.key;

Deno.test("a thing leads to the arenas that have it: its building stands, and in the games where it is there", () => {
  const thing = thingNamed("Bombes")!, [{ deck, buildings }] = decksWith(thing.key), targets = DECKS[deck].pieces.filter((p) => buildings.includes(p.name)).map((p) => p.target);
  const has = arenaOf([deck]), lacks = arenaOf([deck], DECKS[deck].pieces.map((p) => p.target).filter((t) => !targets.includes(t)));
  assertEquals(arenasWith(thing.key, [has, lacks, arenaOf([deck], undefined, false)]).map((f) => f.arena), [has]);
  assert(gamesWith(thing.key, has).includes("arena") && gamesWith(thing.key, has).includes("horde"));
  assert(!gamesWith(thing.key, lacks).includes("arena"));
  assert(decksFor(thing.key).some((g) => g.deck === deck));
});

Deno.test("a variant and a power lead to the right game; a power always there is in every arena", () => {
  const [{ deck }] = decksWith(key("Grappin")), arena = arenaOf([deck]);
  // (« Grappin » itself in the arena; in « Les Mauvais Coups » it opens a variant, which leads back to the same arena)
  assert(gamesWith(key("Grappin"), arena).includes("city"));
  const variant = inArena("city").find((o) => o.link === "variant" && o.from.some((f) => f.name === "Grappin"))!;
  assertEquals(gamesWith(variant.thing.key, arena).includes("city"), true);
  assert(decksFor(variant.thing.key).some((g) => g.deck === deck));
  const base = inArena("city").find((o) => o.link === "own")!;
  assertEquals(alwaysIn(base.thing.key), ["city"]);
  assert(gamesWith(base.thing.key, arenaOf(["barrows"])).includes("city"));
});

Deno.test("La Grande Arène: never « Seconde chance », and only the first deck of a game gives its boss", () => {
  assert(!inArena("arena").some((o) => o.thing.name === "Seconde chance"));
  const boss = thingNamed("Le Ver de la fosse")!.key;
  assert(gamesWith(boss, arenaOf(["camp", "barrows"])).includes("arena"));
  assert(!gamesWith(boss, arenaOf(["barrows", "camp"])).includes("arena"));
});
