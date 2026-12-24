import { assertEquals } from "@std/assert";
import { checkPhases, formatPhase, mergePhases, phaseOrder, phaseShape } from "../phases.ts";

const base = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));

Deno.test("phases: a phase comes after the ones it needs, whatever the names", () => {
  assertEquals(phaseOrder({ a: { needs: ["c"] }, b: {}, c: { needs: ["b"] } }), { order: ["b", "c", "a"], problems: [] });
  assertEquals(phaseOrder({ a: { needs: ["b"] }, b: { needs: ["a"] } }).problems.length, 1);
  assertEquals(phaseOrder({ a: { needs: ["ghost"] } }).problems, ['phase a: needs "ghost", which does not exist']);
});

Deno.test("phases: a later one adds entries and completes earlier ones; the files are not changed", () => {
  const a = { version: 1, items: [{ id: "x", name: "X", stack: 5 }], texts: { t: "1" } };
  const b = { needs: ["a"], items: [{ id: "y" }, { id: "x", stack: 9 }], texts: { u: "2" } };
  const { value } = mergePhases({ a, b });
  assertEquals(value, { version: 1, items: [{ id: "x", name: "X", stack: 9 }, { id: "y" }], texts: { t: "1", u: "2" } });
  assertEquals(a.items[0].stack, 5);
});

Deno.test("phases: using something of a later one is a problem of the earlier one", () => {
  const files = { one: structuredClone(base), two: { needs: ["one"], items: [{ id: "pearl", name: "Pearl", stack: 5 }] } };
  assertEquals(checkPhases(files).problems, []);
  files.one.builds[0].cost = [{ id: "pearl", n: 1 }];
  const { phase, problems } = checkPhases(files);
  assertEquals([phase, problems.length > 0], ["one", true]);
});

Deno.test("phases: shape and stable text", () => {
  assertEquals(phaseShape({ items: {}, foo: 1 }), ["foo: unknown field", "items: expected a list"]);
  assertEquals(phaseShape({ items: [{ id: "a" }, { id: "a" }] }), ['items: "a" twice']);
  const text = formatPhase({ items: [], needs: ["a"], version: 1 });
  assertEquals(text, '{\n  "version": 1,\n  "needs": ["a"],\n  "items": []\n}\n');
  assertEquals(formatPhase(JSON.parse(text)), text);
});
