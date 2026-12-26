import { assert, assertEquals } from "@std/assert";
import { ageOf } from "@iso-engine/game/research.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { researchGroups } from "../research/groups.ts";
import { kindOf, MARKS } from "../research/kinds.ts";
import { COLUMNS, panelOf, panelOfBuild, PANELS } from "../research/panels.ts";
import { CARD_GAP, type Box, type Cards, quarterBuild, treeCards, treePlan } from "../research/treeLayout.ts";
import { boxOf, unlockedBy } from "../researchTree.ts";
import { frameAge } from "../treeView.ts";
const rules = checkRules(JSON.parse(await readGameText())).rules;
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

const panelBox = (c: Cards, id: string) => c.bands.find((b) => b.age === ageOf(rules, unlock(id)))!.panels.find((p) => p.id === panelOf(rules, unlock(id)))!;

Deno.test("every research is drawn once, in the card of its age and in its panel, over nothing", () => {
  for (const room of views) {
    for (const far of [false, true]) {
      const c = treeCards(rules, room, 1, far);
      assertEquals(Object.keys(c.nodes).sort(), rules.unlocks.map((u) => u.id).sort());
      const list = Object.entries(c.nodes);
      for (const [i, [id, a]] of list.entries()) {
        assert(inside(a, panelBox(c, id)), `${id} leaves its panel`);
        for (const [other, o] of list.slice(i + 1)) assert(a.x + a.w <= o.x || o.x + o.w <= a.x || a.y + a.h <= o.y || o.y + o.h <= a.y, `${id} over ${other}`);
      }
      // a composed building is in the title, above the tiles
      for (const u of rules.unlocks) assertEquals(!!c.nodes[u.id].head, !!quarterBuild(rules, u), u.id);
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

Deno.test("an age is seen whole at 1280 x 800, and two of them from far", () => {
  for (const room of views.slice(0, 2)) {
    const near = treeCards(rules, room), far = treeCards(rules, room, 1, true);
    assert(near.z >= 0.9, String(near.z));
    assert(near.card.w * near.z <= room.w + 1 && near.card.h * near.z <= room.h + 1, `${near.card.w} x ${near.card.h} at ${near.z}`);
    assert((2 * far.card.h + CARD_GAP) * far.z <= room.h + 1 && far.card.w * far.z <= room.w + 1);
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
  assertEquals(of(["grenier", "hotte", "brouette", "sentier_dame", "pont", "pont_pierre", "courroies", "tapis", "rail_electrique"]), Array(9).fill("store"));
  assertEquals(of(["charpente", "jardins", "toits_goudron", "plan_quartier", "lampes", "kiosque", "affiches", "terrasse"]), Array(8).fill("home"));
  assertEquals(of(["halle", "chantier_naval", "port", "gare", "avion", "guet", "seconde_ville", "pas_de_tir"]), Array(8).fill("town"));
});

Deno.test("a research is a building or an improvement, and apart from that part of a quarter or not", () => {
  assertEquals(MARKS.map(([k]) => k), ["building", "better", "quarter"]);
  const groups = researchGroups(rules);
  const of = (id: string) => [kindOf(rules, unlock(id)), groups.some((g) => g.id === id || g.members.some((m) => m.id === id))];
  assertEquals(of("brouette"), ["better", true]);
  assertEquals(of("jardins"), ["better", false]);
  assertEquals(of("grande_cabane"), ["building", true]);
  assertEquals(of("charbon"), ["building", false]);
  // the composed building itself
  assertEquals(of("greniers"), ["building", true]);
  for (const u of rules.unlocks) for (const text of unlockedBy(rules, u)) assert(!/^(brush|tools|towns) :/.test(text), `${u.id}: ${text}`);
});
