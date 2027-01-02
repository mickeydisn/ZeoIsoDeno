/** What ties the decks to the games (items/items.ts, links.ts): every building carries, every link names a thing, an arena gets only what stands. */
import { assert, assertEquals } from "@std/assert";
import { DECK_IDS, DECKS } from "../web/js/decks/decks.ts";
import { LINES } from "../web/js/docs/book.ts";
import { ATTACKS, powersOf } from "../web/js/horde/plan.ts";
import { carriedBy, carriedOf, itemsOf } from "../web/js/items/items.ts";
import { CITY_BASE, CITY_LINKS, HORDE_LINKS, openIn } from "../web/js/items/links.ts";

const whole = (decks: typeof DECK_IDS, pieces = decks.flatMap((d) => DECKS[d].pieces.map((p) => p.target))) => ({ decks, pieces, blocks: [] });

Deno.test("items: every building carries something, every thing of a place is carried", () => {
  for (const id of DECK_IDS) {
    for (const p of DECKS[id].pieces) assert(carriedBy(id, p.target).length, `${id} ${p.target}`);
    const carried = new Set(carriedOf(id).map((c) => c.item.key));
    for (const item of itemsOf(id)) assert(carried.has(item.key), `${id} ${item.name}`);
  }
});

Deno.test("items: every name of the links is a thing of the book", () => {
  const names = new Set(LINES.map((l) => l.name));
  for (const link of [...Object.values(CITY_LINKS), ...Object.values(HORDE_LINKS)]) {
    for (const name of link.of) assert(names.has(name), name);
    assertEquals(!link.of.length, !!link.base);
  }
});

Deno.test("items: a power of the city that is not of the base can be opened; each deck attacks in the horde", () => {
  const all = openIn("city", whole(DECK_IDS));
  for (const id of Object.keys(CITY_LINKS)) assert(CITY_BASE.includes(id as never) !== all.has(id), id);
  assert(CITY_BASE.length >= 4);
  for (const deck of DECK_IDS) {
    for (const p of DECKS[deck].pieces) assert(powersOf([deck], p.target).length, `${deck} ${p.target}`);
    assert(DECKS[deck].pieces.some((p) => powersOf([deck], p.target).some((id) => ATTACKS.includes(id))), deck);
  }
});

Deno.test("items: without the building, no bonus", () => {
  const deck = "reed_fishers", with_ = DECKS[deck].pieces.find((p) => carriedBy(deck, p.target).some((i) => i.name === "Caillou"))!;
  const others = DECKS[deck].pieces.filter((p) => p !== with_).map((p) => p.target);
  assert(openIn("city", whole([deck])).has("sling"));
  assert(!openIn("city", whole([deck], others)).has("sling"));
});
