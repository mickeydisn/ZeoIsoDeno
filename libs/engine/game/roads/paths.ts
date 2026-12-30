/** The action `path`: draws or erases path tiles, pays them, and the bridges on water. */
import { recheckLinks } from "../towns/towns.ts";
import { builtTiles } from "../sites/built.ts";
import { beltStroke } from "../machines/belts.ts";
import { finite, give, Refusal, spend } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { revealed } from "../land/fog.ts"; // World systems
import { tileKey } from "./graph.ts";
import { dropRamps, giveBack, keepGrade } from "../land/gradeEarth.ts";
import { hiddenTiles } from "./tunnels.ts";
import { add, missing, pay } from "../goods/inventory.ts";
import { improves, isBelt, kindOf, stockOf, tileOf } from "./roads.ts";
import { say } from "../rules.ts";
import { unused, used } from "../goods/stats.ts";
import { addTo } from "../goods/piles.ts";
import { bridgeLimit } from "../research/effects.ts";
import { stepViaducts, viaductParts } from "../water/viaduct.ts";
import type { GameState, PathKind, PathTile, Point, Rules, Stack } from "../types.ts";

// ---------- paths ----------
import { monoGround, roadMayPass } from "../mono/look.ts";
import { nameOf, unlockOf } from "../rules/lookup.ts";

/** Wood per tile of water, from the best bridge research; undefined: paths cannot cross water yet. */
export function bridgeCost(s: GameState, rules: Rules): number | undefined {
  let cost: number | undefined;
  for (const id of s.unlocks) {
    const b = unlockOf(rules, id)?.effects.bridge;
    if (b !== undefined) cost = Math.min(cost ?? b, b);
  }
  return cost;
}

/** Pays from the bag then the reserves: everything is checked before anything is taken. */
export function payAll(c: Ctx, bill: Stack[]): void {
  for (const st of bill) {
    const have = stockOf(c.s, c.rules, st.id);
    if (have < st.n) throw new Refusal("not_enough", { item: nameOf(c.rules, st.id), need: st.n, have });
  }
  for (const st of bill) if (st.n > 0) spend(c, st.id, st.n);
}

/**
 * Draws or erases path tiles. On water (when the page says which tiles are water, `view.water`)
 * a path needs the bridge research and costs wood per tile of water, given back when the tile is
 * erased. Without `view.water` nothing is water and nothing changes.
 * `kind`: planks and cobbles are paid per tile of land, from the bag then the reserves; half of it
 * comes back when the tile is erased or improved.
 * `high`: the line crosses the water on a high bridge (grade.ts), one already laid low is raised.
 */
export function paths(c: Ctx, tiles: Point[], on: boolean, kind: PathKind = "earth", earth?: [number, number, number | null][], high = false) {
  const { s, rules } = c;
  if (!Array.isArray(tiles) || !tiles.every((t) => finite(t?.x, t?.y))) throw new Refusal("unknown");
  const def = rules.settings.pathKinds[kind];
  if (!def) throw new Refusal("unknown");
  if (on && def.needs && !s.unlocks.includes(def.needs)) throw new Refusal("needs_first", { name: def.name ?? kind, need: unlockOf(rules, def.needs)?.name ?? def.needs });
  if (on && !tiles.every((t) => revealed(s, rules, t.x, t.y))) throw new Refusal("in_fog");
  const tall = rules.settings.highBridge; // what each tile of a high bridge costs besides
  if (on && high) {
    if (!tall || !c.view?.grade || isBelt(kind)) throw new Refusal("unknown");
    if (tall.needs && !s.unlocks.includes(tall.needs)) throw new Refusal("bridge_high_needs", { need: unlockOf(rules, tall.needs)?.name ?? tall.needs });
  }
  if (on) stepViaducts(c);
  const deck = new Set([...viaductParts(s)].filter(([, part]) => part === "deck").map(([k]) => k)), rail = kind === "rail";
  const taken: { has(k: string): boolean } = on ? builtTiles(s.placed) : new Set<string>();
  const wet = new Set<string>();
  if (on && c.view?.water) for (const w of c.view.water(tiles)) wet.add(tileKey(w.x, w.y));
  let paid = 0; // tiles of land to pay
  const spent: { id: string; n: number }[] = []; // what the tiles taken off had cost
  const back = (old: PathTile, k: string) => {
    const o = rules.settings.pathKinds[kindOf(old)];
    if (s.bridges[k]) return;
    if (o.item) addTo(spent, o.item, o.n ?? 0);
    for (const st of o.also ?? []) addTo(spent, st.id, st.n);
  };
  let n = 0;
  let water = 0; // tiles of water laid, or erased
  // a belt goes under what is in its way: the hidden tiles are paid like the others
  const open = (k: string) => !taken.has(k) && (!s.paths[k] || !!s.belts?.some((b) => b.tiles[b.tiles.length - 1] === k));
  const hidden = on && isBelt(kind) ? hiddenTiles(tiles, open, (k) => taken.has(k) || !!s.paths[k], rules.settings.underMax) : new Set<string>();
  paid += hidden.size;
  // the monorail: a road goes under a raised line, or across a flat one on the ground
  const level = on && s.mono ? monoGround(s, c.view) : undefined;
  const shut = (t: Point) => !!level && !roadMayPass(s, t.x, t.y, level(t.x, t.y));
  // a page that grades its land: the line is levelled, a deep hollow is bridged like water
  const grade = on ? c.view?.grade?.(kind, tiles.filter((t) => (!taken.has(tileKey(t.x, t.y)) || (rail && deck.has(tileKey(t.x, t.y)))) && !hidden.has(tileKey(t.x, t.y)) && !shut(t)), s, high ? { high } : undefined) : undefined;
  if (grade?.refused) throw new Refusal(grade.refused);
  if (on && high && !grade?.decks?.length && !grade?.viaduct) throw new Refusal("bridge_high_water");
  for (const b of grade?.bridges ?? []) wet.add(tileKey(b.x, b.y));
  for (const t of tiles) {
    const k = tileKey(t.x, t.y);
    if (on) {
      const old = s.paths[k];
      if (hidden.has(k) || (taken.has(k) && !(rail && deck.has(k))) || !improves(old, kind) || shut(t)) continue;
      if (old) back(old, k);
      s.paths[k] = tileOf(kind);
      if (!old && wet.has(k)) {
        s.bridges[k] = true;
        water++;
      }
      if (!s.bridges[k]) paid++;
    } else {
      if (!s.paths[k] || deck.has(k)) continue; // the deck of a viaduct goes with it
      back(s.paths[k], k);
      delete s.paths[k];
      if (s.bridges[k]) {
        delete s.bridges[k];
        water++;
      }
    }
    n++;
  }
  // the decks raised, or the high ones taken off
  let lifted = 0;
  if (on) {
    for (const d of grade?.decks ?? []) {
      const k = tileKey(d.x, d.y);
      if (s.decks?.[k] === d.level || !s.paths[k]) continue;
      if (s.decks?.[k] === undefined) lifted++;
      if (!s.bridges[k]) s.bridges[k] = true, water++;
      n++;
    }
  } else if (s.decks) {
    const gone = tiles.map((t) => tileKey(t.x, t.y)).filter((k) => s.decks![k] !== undefined && !s.paths[k]);
    lifted = new Set(gone).size;
    if (lifted) s.decks = Object.fromEntries(Object.entries(s.decks).filter(([k]) => !gone.includes(k)));
  }
  if (n === 0) throw new Refusal("path_nothing");
  if (water > 0) {
    const cost = bridgeCost(s, rules);
    if (on) {
      if (cost === undefined) throw new Refusal("need_bridge");
      if (water > bridgeLimit(s, rules)) throw new Refusal("too_much_water", { n: bridgeLimit(s, rules) });
      const price = [{ id: "wood", n: water * cost }];
      const miss = price[0].n > 0 ? missing(s.inventory, price) : null;
      if (miss) throw new Refusal("not_enough", { item: nameOf(rules, miss.id), need: miss.need, have: miss.have });
      if (price[0].n > 0) {
        s.inventory = pay(s.inventory, price)!;
        used(c, "wood", price[0].n);
      }
    } else {
      // the wood of the bridge comes back to the bag
      const back = water * (cost ?? 0);
      if (back > 0) {
        const r = add(s.inventory, rules.items, "wood", back);
        if (r.left > 0) throw new Refusal("bag_full");
        s.inventory = r.inv;
        unused(c, "wood", back);
      }
    }
  }
  if (lifted > 0) {
    const bill = (tall?.cost ?? []).map((st) => ({ id: st.id, n: st.n * lifted }));
    if (on) payAll(c, bill);
    else for (const st of bill) give(c, st.id, st.n), unused(c, st.id, st.n);
  }
  if (paid > 0 && def.item) {
    if (s.age < (def.age ?? 0)) throw new Refusal("age_low", { build: say(rules, `ui_path_${kind}`) });
    payAll(c, [{ id: def.item, n: def.n ?? 0 }, ...(def.also ?? [])].map((st) => ({ id: st.id, n: paid * st.n })));
  }
  // the lines are cut before the money comes back: the hidden tiles of a lost mouth are paid back too
  const gone = isBelt(kind) || s.belts ? beltStroke(c, tiles, on, hidden) : 0;
  const under = rules.settings.pathKinds.belt; // a strap costs the same
  if (under?.item && gone) addTo(spent, under.item, gone * (under.n ?? 0));
  for (const st of spent) {
    const half = Math.floor(st.n / 2);
    if (half > 0) {
      give(c, st.id, half);
      unused(c, st.id, half);
    }
  }
  if (grade) keepGrade(s, grade);
  if (!on) {
    dropRamps(s, tiles.map((t) => tileKey(t.x, t.y)).filter((k) => !s.paths[k]));
    if (earth?.every(([x, y]) => finite(x, y))) giveBack(s, earth);
  }
  if (water || lifted) recheckLinks(c);
  c.events.push({ type: "pathChanged", on, n, ...(water ? { water } : {}) });
}
