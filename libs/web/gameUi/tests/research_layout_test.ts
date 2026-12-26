import { assert, assertEquals } from "@std/assert";
import { ageOf } from "@iso-engine/game/research.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { researchGroups } from "../research/groups.ts";
import { BRINGS, kindOf } from "../research/kinds.ts";
import { CARD_GAP, treeBands, treeCards } from "../research/treeLayout.ts";
import { boxOf, layoutTree, unlockedBy } from "../researchTree.ts";
import { frameAge } from "../treeView.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const groups = researchGroups(rules), bands = treeBands(rules);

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

Deno.test("the tree shows every research and piece once per age, groups inside their frame, nothing over another", () => {
  const ids = bands.flatMap((b) => Object.keys(b.nodes));
  assertEquals(ids.sort(), layoutTree(rules).nodes.map((n) => n.id).sort());
  for (const b of bands) {
    const list = Object.entries(b.nodes);
    for (const [i, [id, a]] of list.entries()) {
      assert(a.x >= 0 && a.y >= 0 && a.x + a.w <= b.w && a.y + a.h <= b.h, `${b.age} ${id} leaves its band`);
      for (const [other, o] of list.slice(i + 1)) assert(a.x + a.w <= o.x || o.x + o.w <= a.x || a.y + a.h <= o.y || o.y + o.h <= a.y, `${id} over ${other}`);
    }
    for (const f of b.frames) {
      const inside = new Set([f.id, ...groups.find((g) => g.id === f.id)!.members.map((m) => m.id)]);
      for (const [id, n] of list) assertEquals(n.x >= f.x && n.y >= f.y && n.x + n.w <= f.x + f.w && n.y + n.h <= f.y + f.h, inside.has(id), `${id} and the frame ${f.id}`);
    }
  }
});

// the tree's view (its margins taken off) in windows of 1280 x 800, 1440 x 900 and a phone
const views = [{ w: 910, h: 590 }, { w: 1070, h: 690 }, { w: 358, h: 320 }];

Deno.test("every age is a card of one size, one under another, what it holds inside it and over nothing", () => {
  for (const room of views) {
    const c = treeCards(rules, room);
    assertEquals(c.bands.map((b) => b.age), bands.map((b) => b.age));
    for (const [i, b] of c.bands.entries()) assertEquals([b.x, b.y, b.w, b.h], [0, i * (c.card.h + CARD_GAP), c.card.w, c.card.h]);
    assertEquals(Object.keys(c.nodes).length, layoutTree(rules).nodes.length);
    for (const [i, b] of bands.entries()) {
      const card = c.bands[i];
      for (const id of Object.keys(b.nodes)) {
        const n = c.nodes[id];
        assert(n.x >= 0 && n.y >= card.y + 34 && n.x + n.w <= card.w && n.y + n.h <= card.y + card.h, `${b.age} ${id} leaves its card`);
        // the same tile in every view
        assertEquals([n.w, n.h], [b.nodes[id].w, b.nodes[id].h]);
      }
      for (const f of c.frames.filter((f) => b.frames.some((x) => x.id === f.id))) assert(f.y >= card.y + 34 && f.y + f.h <= card.y + card.h && f.x >= 0 && f.x + f.w <= card.w, f.id);
    }
  }
});

Deno.test("an age opens at a readable size, its card framed the same way for all of them", () => {
  for (const room of views) {
    const port = { w: room.w + 16, h: room.h + 16 }, c = treeCards(rules, room);
    assert(c.z >= 0.85 && c.z <= 1.2, String(c.z));
    const framed = c.bands.map((b) => {
      const v = frameAge(b, c, port);
      assertEquals(v.z, c.z);
      return [Math.round(v.x), Math.round(v.y + b.y * v.z)];
    });
    if (room.w > 700) {
      assert(c.card.w * c.z <= room.w + 0.001 && c.card.h * c.z <= room.h + 0.001);
      for (const at of framed) assert(Math.abs(at[0] - framed[0][0]) <= 1 && Math.abs(at[1] - framed[0][1]) <= 2, `${at} ${framed[0]}`);
    }
  }
});

Deno.test("every research brings one of the four kinds, buildings first; the effects are said in words", () => {
  const of = (id: string) => kindOf(rules, rules.unlocks.find((u) => u.id === id)!);
  assertEquals(["camp_lin", "peche", "ferme", "charbon", "tissage"].map(of), ["one", "several", "several", "one", "one"]);
  assertEquals(["hotte", "cuisson", "jardins", "pont_pierre", "pain"].map(of), ["better", "better", "better", "better", "one"]);
  assertEquals(["pont", "plan_quartier", "seconde_ville", "tapis"].map(of), ["other", "other", "other", "other"]);
  for (const u of rules.unlocks) assert(BRINGS.some(([k]) => k === kindOf(rules, u)), u.id);
  for (const u of rules.unlocks) for (const text of unlockedBy(rules, u)) assert(!/^(brush|tools|towns) :/.test(text), `${u.id}: ${text}`);
});
