import { assert, assertEquals } from "@std/assert";
import { ageOf, ancestorsOf } from "@iso-engine/game/research.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readBuildings } from "../../../server/building/buildings.ts";
import { knowConfigs } from "../growPictures.ts";
import { openOf } from "@iso-engine/game/courts.ts";
import type { Placed } from "@iso-engine/game/types.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { familyOf } from "@iso-engine/generator/building/grow/families/siteFamilies.ts";
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { groupOf, researchGroups } from "../research/groups.ts";
import { givesOf, givesOfKind, isCityWide, kindOf, kindOfPiece, MARKS } from "../research/kinds.ts";
import { homeOf, isMonument, isThing, isYard, pieceOf, placeOf, quarterPieces, researchPiece, sameKind } from "../research/pieces.ts";
import { COLUMNS, panelOf, panelOfBuild, PANELS } from "../research/panels.ts";
import { CARD_GAP, type Box, type Cards, quarterBuild, SIZES, treeCards, treePlan } from "../research/treeLayout.ts";
import { boxOf, directParents, piecesOf, unlockedBy } from "../researchTree.ts";
import { frameAge } from "../treeView.ts";
import { shortName } from "../research/map.ts";
import { cap } from "@iso-engine/generator/building/grow/research/researchTiles.ts";
import { drawingsOf } from "@iso-engine/generator/building/grow/families/researchKinds.ts";
const rules = checkRules(JSON.parse(await readGameText())).rules;
knowConfigs(Object.values((await readBuildings()).configs) as never);
const groups = researchGroups(rules), plan = treePlan(rules);

Deno.test("the groups are the composed buildings of the rules, with their pieces", () => {
  const big = rules.unlocks.filter((u) => boxOf(rules, u));
  assertEquals(groups.map((g) => g.id).sort(), big.map((u) => u.id).sort());
  for (const g of groups) {
    const u = rules.unlocks.find((x) => x.id === g.id)!, box = boxOf(rules, u)!;
    assertEquals([g.build.id, g.age], [box.build.id, ageOf(rules, u)]);
    // every building it asks for is in its group: as its piece, or through the research that opens it
    for (const p of box.parts) {
      assert(p.gate ? groups.some((x) => x.id === p.gate!.id || x.members.some((m) => m.id === p.gate!.id)) || ageOf(rules, p.gate) !== g.age : g.members.some((m) => m.build?.id === p.build.id), `${g.id}: ${p.build.id}`);
    }
    for (const m of g.members) assert(m.build ? box.parts.some((p) => p.build === m.build) : rules.unlocks.some((x) => x.id === m.id && ageOf(rules, x) === g.age), `${g.id}: ${m.id}`);
  }
});

// the tree's view (its margins taken off) in windows of 1280 x 800, 1440 x 900 and a phone
const views = [{ w: 946, h: 584 }, { w: 1070, h: 684 }, { w: 358, h: 231 }];
const unlock = (id: string) => rules.unlocks.find((x) => x.id === id)!;

/** The points a path goes through (M, H and V). */
function points(d: string): [number, number][] {
  const out: [number, number][] = [];
  for (const [, c, a, b] of d.matchAll(/([MHV])(-?[\d.]+)(?:,(-?[\d.]+))?/g)) {
    const [x, y] = out.at(-1) ?? [0, 0];
    out.push(c === "M" ? [Number(a), Number(b)] : c === "H" ? [Number(a), y] : [x, Number(a)]);
  }
  return out;
}

const inside = (n: Box, p: Box) => n.x >= p.x && n.x + n.w <= p.x + p.w && n.y >= p.y && n.y + n.h <= p.y + p.h;

/** The tiles an arrow passes over. */
function over(c: Cards, d: string): string[] {
  const p = points(d);
  return Object.entries(c.nodes).filter(([, n]) =>
    p.slice(1).some(([x2, y2], i) => {
      const [x1, y1] = p[i];
      return Math.max(x1, x2) > n.x + 0.5 && Math.min(x1, x2) < n.x + n.w - 0.5 && Math.max(y1, y2) > n.y + 0.5 && Math.min(y1, y2) < n.y + n.h - 0.5;
    })
  ).map(([id]) => id);
}

const pieces = quarterPieces(rules);
const card = (id: string) => (ageOf(rules, pieceOf(rules, id)?.quarter ?? unlock(id)));
/** A piece stands where its quarter does. */
const panelBox = (c: Cards, id: string) => {
  const u = pieceOf(rules, id)?.quarter ?? unlock(id);
  return c.bands.find((b) => b.age === ageOf(rules, u))!.panels.find((p) => p.id === placeOf(rules, u))!;
};

Deno.test("every research is drawn once, in the card of its age and in its panel, over nothing", () => {
  for (const room of views) {
    for (const far of [false, true]) {
      const c = treeCards(rules, room, 1, far);
      assertEquals(Object.keys(c.nodes).sort(), [...rules.unlocks, ...pieces].map((u) => u.id).sort());
      const list = Object.entries(c.nodes);
      for (const [i, [id, a]] of list.entries()) {
        assert(inside(a, panelBox(c, id)), `${id} leaves its panel`);
        for (const [other, o] of list.slice(i + 1)) assert(a.x + a.w <= o.x || o.x + o.w <= a.x || a.y + a.h <= o.y || o.y + o.h <= a.y, `${id} over ${other}`);
      }
      for (const u of rules.unlocks) {
        const n = c.nodes[u.id], panel = panelBox(c, u.id);
        assertEquals(!!n.quarter, !!quarterBuild(rules, u), u.id);
        if (!n.quarter) continue;
        // a composed building is as wide as its panel, under what it needs there; "one of these" puts nothing above it
        assertEquals([n.x, n.w], [panel.x + SIZES.pad, panel.w - 2 * SIZES.pad], u.id);
        const todo = [...u.needs ?? []];
        for (const id of todo) {
          todo.push(...unlock(id).needs ?? []);
          if (card(id) === card(u.id) && placeOf(rules, unlock(id)) === panel.id && !homeOf(rules, id)) assert(c.nodes[id].y + c.nodes[id].h <= n.y, `${id} not over ${u.id}`);
        }
      }
    }
  }
});

Deno.test("every age is a card of one size with the same panels, at the same places and in the same order, the knowledge first", () => {
  assertEquals(COLUMNS, [["school", "harvest", "food"], ["work", "store"], ["home", "town"]]);
  for (const room of views) {
    for (const far of [false, true]) {
      const c = treeCards(rules, room, 1, far);
      assertEquals(c.bands.map((b) => b.age), treePlan(rules).ages.map((a) => a.age));
      for (const [i, b] of c.bands.entries()) {
        assertEquals([b.x, b.y, b.w, b.h], [0, i * (c.card.h + CARD_GAP), c.card.w, c.card.h]);
        assertEquals(b.panels.map((p) => p.id), [...PANELS]);
        assertEquals(b.panels.map((p) => p.x), c.bands[0].panels.map((p) => p.x));
        for (const [k, p] of b.panels.entries()) {
          assert(inside(p, b), `${b.age} ${p.id} leaves its card`);
          for (const q of b.panels.slice(k + 1)) assert(p.x !== q.x || p.y + p.h < q.y, `${b.age} ${p.id} over ${q.id}`);
          if (p.empty) assert(p.h <= 34, `${b.age} ${p.id} ${p.h}`);
        }
      }
      assertEquals(new Set(c.bands[0].panels.map((p) => p.x)).size, c.narrow ? 1 : 3);
    }
  }
});

Deno.test("an age is seen whole when it can be read so, else from its top and moved; two cards from far when they can", () => {
  for (const room of views.slice(0, 2)) {
    const near = treeCards(rules, room), far = treeCards(rules, room, 1, true);
    assert(near.z >= 0.9, String(near.z));
    assert(near.card.w * near.z <= room.w + 1, `${near.card.w} at ${near.z}`);
    assert(near.tall || near.card.h * near.z <= room.h + 1, `${near.card.h} at ${near.z}`);
    assert(far.card.w * far.z <= room.w + 1 && far.z >= 0.45);
    if (near.tall) continue;
    const port = { w: room.w + 16, h: room.h + 16 };
    for (const b of near.bands) {
      const v = frameAge(b, near, port);
      assert(v.x >= 0 && v.x + near.card.w * v.z <= port.w + 1 && v.y + b.y * v.z >= 0 && v.y + (b.y + b.h) * v.z <= port.h + 1, `${b.age}`);
    }
  }
});

Deno.test("an arrow at rest stays inside its panel, goes right or down and passes over no tile", () => {
  for (const room of views) {
    const c = treeCards(rules, room);
    assert(c.links.length > 40);
    const needs = new Set(c.edges.map(([a, b]) => `${a}>${b}`));
    for (const l of c.links) {
      assert(needs.has(`${l.from}>${l.to}`), `${l.from} > ${l.to} is no need`);
      const panel = panelBox(c, l.from);
      assertEquals(panelBox(c, l.to), panel);
      const a = c.nodes[l.from], b = c.nodes[l.to];
      assert(b.y > a.y || b.y === a.y && b.x > a.x, `${l.from} > ${l.to}`);
      for (const [x, y] of points(l.d)) assert(x >= panel.x && x <= panel.x + panel.w && y >= panel.y && y <= panel.y + panel.h, l.d);
      assertEquals(over(c, l.d), [], `${l.from} > ${l.to}: ${l.d}`);
    }
  }
});

Deno.test("every building and every research has a panel told by what it is, never by chance", () => {
  for (const b of rules.builds) assert(panelOfBuild(rules, b), `${b.id} (${b.role}) has no panel`);
  const of = (ids: string[]) => ids.map((id) => panelOf(rules, unlock(id)));
  assertEquals(of(["maison_savoir", "camp_lin", "charbon", "moisson"]), ["school", "harvest", "harvest", "harvest"]);
  assertEquals(of(["ferme", "cuisson", "semailles", "cloture", "ecurie"]), ["food", "food", "food", "food", "food"]);
  assertEquals(of(["tissage", "outils_fer", "batisseurs", "vapeur", "poteaux", "moulin_vent"]), ["work", "work", "work", "work", "work", "work"]);
  // the granary is now a block of its quarter: it opens no building, it stands where its quarter does
  assertEquals(placeOf(rules, unlock("grenier")), "store");
  assertEquals(placeOf(rules, unlock("lampes")), "store");
  assertEquals(of(["hotte", "brouette", "sentier_dame", "pont", "pont_pierre", "courroies", "tapis", "rail_electrique"]), Array(8).fill("store"));
  assertEquals(of(["charpente", "jardins", "toits_goudron", "kiosque", "affiches", "terrasse"]), Array(6).fill("home"));
  // the port, the station and the airport are now stores (role "depot"): their panel is a store's
  assertEquals(of(["halle", "chantier_naval", "port", "gare", "avion", "guet", "seconde_ville", "pas_de_tir"]), ["town", "town", "store", "store", "store", "town", "town", "town"]);
});

Deno.test("a research is a building or an improvement, and apart from that part of a quarter or not", () => {
  assertEquals(MARKS.map(([k]) => k), ["building", "path", "better", "quarter"]);
  const groups = researchGroups(rules);
  const of = (id: string) => [kindOf(rules, unlock(id)), groups.some((g) => g.id === id || g.members.some((m) => m.id === id))];
  assertEquals(of("cuisson"), ["building", true]);
  // one that only sends the planters of a nursery farther opens nothing: an improvement, in no quarter
  const farther = rules.builds.flatMap((b) => b.planter?.more ? [b.planter.more.needs] : []);
  assert(farther.length > 0);
  for (const id of farther) assertEquals(of(id), ["better", false], id);
  // the sign says whether one walks on it, as the game does: a gallery yes, a garden or a lamp no
  assertEquals(["piece_gallery2", "piece_garden2", "lampes"].map((id) => kindOf(rules, unlock(id))), ["path", "path", "building"]);
  // ways laid: bridges, the belts a path kind waits for; else an effect alone, walking faster too
  for (const id of ["pont", "pont_pierre", "tapis", "rail_electrique"]) assertEquals(kindOf(rules, unlock(id)), "path", id);
  for (const id of ["hotte", "sentier_dame", "route_pavee", "boussole"]) assertEquals(kindOf(rules, unlock(id)), "better", id);
  // the composed building itself
  assertEquals(of("greniers"), ["building", true]);
  for (const u of rules.unlocks) for (const text of unlockedBy(rules, u)) assert(!/^(brush|tools|towns) :/.test(text), `${u.id}: ${text}`);
});

Deno.test("the monument of an age finishes its town panel; every need met inside a card is a line of it", () => {
  const c = treeCards(rules, views[0]);
  const monuments = rules.unlocks.filter((u) => isMonument(rules, u));
  assertEquals([5, 6].map((age) => monuments.filter((u) => ageOf(rules, u) === age).length), [1, 1]);
  for (const u of monuments) {
    const panel = panelBox(c, u.id), n = c.nodes[u.id];
    assertEquals(panel.id, "town", u.id);
    for (const [id, o] of Object.entries(c.nodes)) if (inside(o, panel)) assert(o.y <= n.y, `${id} under ${u.id}`);
  }
  const needs = rules.unlocks.flatMap((u) => directParents(rules, u).filter((p) => card(p) === card(u.id)).map((p) => `${p}>${u.id}`));
  assertEquals(c.edges.map(([from, to]) => `${from}>${to}`).sort(), needs.sort());
});

Deno.test("every piece of every quarter is told once: its own tile, or the research that opens it or stands for it", () => {
  const c = treeCards(rules, views[0]);
  for (const u of rules.unlocks.filter((x) => quarterBuild(rules, x))) {
    for (const k of quarterBuild(rules, u)!.grows!.kinds) {
      const own = pieces.filter((p) => p.quarter === u && p.kind === k);
      // a free widening of a way is nothing to find
      if (k.way) {
        assertEquals(own, [], `${u.id}: ${k.id}`);
        continue;
      }
      // a court and its ornaments: a tile in every quarter that has them
      if (isYard(k) && !k.unlock) {
        assertEquals(own.length, 1, `${u.id}: ${k.id}`);
        continue;
      }
      if (k.unlock && rules.unlocks.some((x) => x.id === k.unlock)) {
        assertEquals(own, [], `${u.id}: ${k.id} twice`);
        assert(piecesOf(rules, unlock(k.unlock)).some((t) => t.includes(k.name)), `${u.id}: ${k.id} is not told by ${k.unlock}`);
      } else {
        // here or in an earlier quarter, as a piece or as the research of the thing
        const tile = [...own, ...pieces.filter((p) => sameKind(p.kind) === sameKind(k))].some((p) => ageOf(rules, p.quarter) <= ageOf(rules, u));
        const research = rules.unlocks.some((x) => homeOf(rules, x.id)?.alone && isThing(k, homeOf(rules, x.id)!.alone!));
        assert(tile || research, `${u.id}: ${k.id} is nowhere`);
      }
    }
  }
  // one tile for a piece, unless one quarter has two alike
  for (const p of pieces) assert(isYard(p.kind) || pieces.every((q) => q.quarter === p.quarter || sameKind(q.kind) !== sameKind(p.kind)), `${p.id} in two quarters`);
  for (const p of pieces) {
    const n = c.nodes[p.id], big = c.nodes[p.quarter.id];
    assert(inside(n, panelBox(c, p.id)) && n.y >= big.y + big.h, `${p.id} is not under its quarter`);
  }
});

Deno.test("no two tiles of a card mean the same thing", () => {
  const names = new Map<string, string>();
  const meet = (key: string, id: string) => {
    assert(!names.has(key), `${id} and ${names.get(key)}: ${key}`);
    names.set(key, id);
  };
  for (const u of rules.unlocks) meet(`${card(u.id)}:${u.name.replace(/^(Le |La |Les |L'|L’)/, "").toLowerCase()}`, u.id);
  // two alike in one quarter are two pieces of it, told by their names
  for (const p of pieces.filter((x) => !isYard(x.kind))) {
    meet(`${card(p.id)}:${p.kind.name.toLowerCase()}`, p.id);
    for (const u of rules.unlocks.filter((x) => card(x.id) === card(p.id) && !quarterBuild(rules, x) && !isMonument(rules, x))) {
      const same = rules.builds.find((b) => u.effects.builds?.includes(b.id) && isThing(p.kind, b));
      // a research stands for one piece: another one working the same, of another name, is another thing
      assert(!same || homeOf(rules, u.id)?.alone === same, `${p.id} is ${u.id}`);
    }
  }
});

Deno.test("a research that is a piece stands under its quarter, in its panel", () => {
  for (const room of views) {
    const c = treeCards(rules, room);
    let under = 0;
    for (const u of rules.unlocks) {
      const home = homeOf(rules, u.id);
      if (!home) continue;
      assertEquals(placeOf(rules, u), placeOf(rules, home.quarter), u.id);
      if (card(u.id) !== card(home.quarter.id)) continue;
      const n = c.nodes[u.id], big = c.nodes[home.quarter.id];
      assert(inside(n, panelBox(c, home.quarter.id)) && n.y >= big.y + big.h, `${u.id} is not under ${home.quarter.id}`);
      under++;
    }
    assert(under > 20, String(under));
  }
});

Deno.test("what a research gives is read from what it opens: beds, work, room, a boost, or nothing", () => {
  const of = (ids: string[]) => ids.map((id) => givesOf(rules, unlock(id)));
  // one of each, then an ornament and a monument
  assertEquals(of(["grow_home1", "camp_recolte", "depot", "hotte", "lampes", "totem"]), ["home", "work", "store", "global", "decor", undefined]);
  // the fence helps the beasts of the farm alone; walking faster is everybody's
  assertEquals(of(["cloture", "sentier_dame", "toits_goudron"]), ["quarter", "global", "global"]);
  // the main thing it is for, not what it opens besides: the glass is a workshop, the great hall a monument
  assertEquals(of(["verrerie", "halle"]), ["work", undefined]);
  // only there to be looked at or sat in: a garden, a canteen with its tables; the shipyard halves the price of boats
  assertEquals(of(["piece_garden2", "piece_canteen4"]), ["decor", "decor"]);
  assertEquals(of(["chantier_naval"]), [undefined]);
  // beds come first, work before room
  assertEquals(of(["grande_cabane", "tissage", "grenier", "campfire"]), ["home", "work", "store", undefined]);
});

Deno.test("what serves the whole city stands in the knowledge panel, under its quarter, and is part of none", () => {
  const u = unlock("sentier_dame");
  assertEquals([isCityWide(rules, u), placeOf(rules, u), groupOf(rules, u.id), homeOf(rules, u.id)], [true, "school", undefined, undefined]);
  const c = treeCards(rules, views[0]);
  assert(c.nodes[u.id].y >= c.nodes.maison_savoir.y + c.nodes.maison_savoir.h);
  // one that opens a building, and a quarter upgrade, stay where they were and in their quarter
  for (const id of ["roue_eau", "cloture"]) assertEquals([isCityWide(rules, unlock(id)), placeOf(rules, unlock(id)) === "school"], [false, false]);
  const piece = quarterPieces(rules).find((p) => p.quarter.id === "maison_savoir")!;
  assertEquals(placeOf(rules, piece.quarter), "school");
  assert(c.nodes[piece.id].y < c.nodes[u.id].y);
  // real needs of the panel are arrows
  for (const [from, to] of [["hotte", "pont"], ["route_pavee", "pont_pierre"]]) assert(c.links.some((l) => l.from === from && l.to === to), `${from} > ${to}`);
});

Deno.test("every quarter shows its court, walked on, and its ornaments; a research tells the piece it opens", () => {
  const yards = quarterPieces(rules).filter((p) => isYard(p.kind));
  const has = (target: string) => rules.unlocks.filter((u) => quarterBuild(rules, u)?.grows!.kinds.some((k) => k.target === target && !k.gives));
  for (const [target, sign] of [["FP", "path"], ["worker", "building"]]) {
    const mine = yards.filter((p) => p.kind.target === target);
    assertEquals(mine.map((p) => p.quarter.id).sort(), has(target).map((u) => u.id).sort());
    for (const p of mine) assertEquals([kindOfPiece(p.build, p.kind), givesOfKind(rules, p.kind)], [sign, "decor"], p.id);
  }
  const [field, nursery] = ["semailles", "graines"].map((id) => researchPiece(rules, id)!);
  assertEquals([field.kind.name, nursery.kind.name], ["Semeur de blé", "Pépinière"]);
});

Deno.test("the sign tells what the game lets cross: a court and a garden yes, a trade no", async () => {
  const configs = (await readBuildings()).configs;
  for (const [quarter, target, open] of [["grow_farm2", "FP", true], ["grow_farm2", "garden", true], ["grow_farm2", "sower", false], ["grow_farm2", "kitchen", false]] as const) {
    const def = rules.builds.find((b) => b.id === quarter)!, cfg = normalizeConfig(structuredClone(configs[def.grows!.config]));
    const unit = { target, bias: "radial" as const, targetFirst: true, steps: 3 };
    const a = grow(cfg, { config: def.grows!.config, seed: 1, units: [unit], blocked: [], reach: 10 });
    assert(a.ok, target);
    const all = [...a.grown, ...a.closed], cells = all.map(([x, y]) => ({ x, y }));
    const p = { id: 1, build: quarter, x: 0, y: 0, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { seed: 1, level: 0, names: a.names, grown: a.grown, closed: a.closed, done: [] } } as Placed;
    // the last tile laid at each cell, of this kind
    const top = new Map(all.map(([x, y, n]) => [`${x},${y}`, a.names[n]]));
    const drawings = drawingsOf(familyOf(cfg)?.family, target);
    const mine = [...top].filter(([, name]) => drawings.some((d) => name.startsWith(cap(d)))).map(([key]) => key);
    assert(mine.length > 0, target);
    const people = openOf(p)!;
    for (const key of mine) assertEquals(people.has(key), open, `${target} ${key}`);
    const kind = def.grows!.kinds.find((k) => k.target === target)!;
    assertEquals(kindOfPiece(def, kind), open ? "path" : "building", target);
  }
});

Deno.test("the names on the tiles of every age fit: no word over 16 characters, no name over 26", () => {
  // the wide quarter tiles (their building's name) are left out: the narrow ones show the piece's or the research's name
  const shown = [...rules.unlocks.filter((u) => !quarterBuild(rules, u)).map((u) => researchPiece(rules, u.id)?.kind.name ?? shortName(u.name)), ...quarterPieces(rules).map((p) => p.kind.name)];
  for (const name of shown) {
    assert(name.length <= 26, name);
    for (const word of name.split(/[\s-]+/)) assert(word.length <= 16, `${word} in ${name}`);
  }
});
