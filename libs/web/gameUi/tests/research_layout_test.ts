import { assert, assertEquals } from "@std/assert";
import { ageOf } from "@iso-engine/game/research.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { researchGroups } from "../research/groups.ts";
import { overview } from "../research/overview.ts";
import { treeBands } from "../research/treeLayout.ts";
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

Deno.test("the opening frame: the second age at 85 % or more in a 1280 x 800 window, the same every time", () => {
  // the tree's view in that window
  const port = { w: 876, h: 598 }, height = Math.max(...bands.map((b) => b.h));
  let x = 0;
  for (const b of bands) {
    const tree = { w: bands.reduce((n, o) => n + o.w + 20, -20), h: height };
    const v = frameAge({ x, w: b.w, h: b.h }, tree, port);
    assert(v.z >= 0.7 && v.z <= 1.25, `age ${b.age}: ${v.z}`);
    if (b.age === 2) assert(v.z >= 0.85, `age 2: ${v.z}`);
    assertEquals(frameAge({ x, w: b.w, h: b.h }, tree, port), v);
    x += b.w + 20;
  }
});

Deno.test("all the ages at once hold every node and every group, and the effects are said in words", () => {
  const o = overview(rules, { w: 876, h: 560 });
  assertEquals(Object.keys(o.nodes).length, layoutTree(rules).nodes.length);
  assertEquals([o.frames.length, o.bands.length], [groups.length, bands.length]);
  for (const u of rules.unlocks) for (const text of unlockedBy(rules, u)) assert(!/^(brush|tools|towns) :/.test(text), `${u.id}: ${text}`);
});
