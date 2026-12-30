/**
 * The shape the generic form reads from the rules (web/ui/schema.ts), the plain problems and the English words.
 *
 *   deno test -A apps/game-rules/tests/forms_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { mergePhases } from "@iso-engine/game/phases.ts";
import { readRules } from "../../../libs/server/rules/gameRules.ts";
import { englishLabel, englishWarning } from "../web/ui/english.ts";
import { FILE_KEYS, SECTIONS, sectionsFor } from "../web/ui/labels.ts";
import {
  blankFor, choicesAt, CONDITIONS, examplesAt, fieldsAt, isObj, isStackList, newCondition, nextNumberId, type Obj, refOf, refOptions,
} from "../web/ui/schema.ts";

const files = Object.fromEntries(Object.entries(await readRules()).map(([n, t]) => [n, JSON.parse(t)]));
const game = mergePhases(files).value as Obj;

Deno.test("every top-level key of every age has a section with a form", () => {
  const listed = new Set([...SECTIONS.map((s) => s.id), ...FILE_KEYS, "needs"]);
  for (const [name, doc] of Object.entries(files)) {
    for (const key of Object.keys(doc as Obj)) assert(listed.has(key), `${name}: ${key} has no section of its own`);
  }
  assertEquals(sectionsFor({ surprise: [{ id: "a" }] }).at(-1)?.mode, "list");
});

Deno.test("shapes: paths, optional fields, stacks, dictionaries", () => {
  const root = { a: [{ n: 1, w: [] }, { n: 2, o: "x", w: [{ id: "wood", n: 1 }] }], d: { one: { s: 1 }, two: { s: 2 } } };
  assertEquals(examplesAt(root, ["a", "[]", "n"]), [1, 2]);
  assertEquals(examplesAt(root, ["d", "*", "s"]), [1, 2]);
  const f = fieldsAt(root, ["a", "[]"]);
  assertEquals(f.map((x) => [x.key, x.count < x.total]), [["n", false], ["w", false], ["o", true]]);
  assert(isStackList([], examplesAt(root, ["a", "[]", "w"]), "w"));
  assert(!isStackList(["wood"]));
  assertEquals(blankFor(root, ["a", "[]"]), { n: 1, w: [] });
  assertEquals(nextNumberId([{ id: 2 }, { id: 7 }]), 8);
});

Deno.test("references: the words of the real rules that name something are found in their list", () => {
  const missing: string[] = [];
  const walk = (v: unknown, path: string, key: string, parent?: unknown) => {
    const kind = refOf(key, v, parent);
    if (kind && kind !== "sheet") {
      const known = new Set(refOptions(kind, game).map((o) => o[0]));
      for (const id of [v].flat()) if (!known.has(String(id))) missing.push(`${path} -> ${kind} ${id}`);
    }
    if (Array.isArray(v)) v.forEach((x) => walk(x, `${path}[]`, key === "needs" ? "" : "", v));
    else if (isObj(v)) for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`, k, v);
  };
  walk(game, "", "");
  assertEquals(missing, []);
});

Deno.test("words: the choices of a field are those of the rules at the same place", () => {
  const values = (path: string[]) => choicesAt(game, path, path.filter((s) => s !== "[]").at(-1)!)!.map((c) => c[0]);
  for (const path of [["builds", "[]", "role"], ["builds", "[]", "grows", "kinds", "[]", "role"], ["builds", "[]", "grows", "family"], ["items", "[]", "ground", "[]"]]) {
    const known = new Set(values(path));
    for (const v of examplesAt(game, path)) assert(known.has(String(v)), `${path.join(".")}: ${v}`);
  }
  // the parts of a growth and its families are not the roles of a building nor the families of the tools
  assert(!values(["builds", "[]", "grows", "kinds", "[]", "role"]).includes("table"));
  assert(!values(["builds", "[]", "grows", "family"]).includes("axe"));
  assertEquals(choicesAt(game, ["builds", "[]", "name"], "name"), null);
});

Deno.test("conditions: every type used has its fields, and changing type keeps what fits", () => {
  const used = [...examplesAt(game, ["objectives", "[]", "when"]), ...examplesAt(game, ["unlocks", "[]", "auto"])] as Obj[];
  for (const c of used) {
    const def = CONDITIONS.find((d) => d.type === c.type);
    assert(def, `unknown condition ${c.type}`);
    for (const k of Object.keys(c)) assert(k === "type" || def.fields.some((f) => f.key === k), `${c.type}.${k} has no field`);
  }
  assertEquals(newCondition("built", { type: "produced", item: "wood", n: 5 }, () => "hut"), { type: "built", build: "hut", n: 5 });
});

Deno.test("a new row has the fields every row of its list has", () => {
  for (const key of ["harvest", "objectives", "ages", "neighbours", "links", "orders", "relics", "parts"]) {
    const row = blankFor(game, [key, "[]"]) as Obj;
    for (const f of fieldsAt(game, [key, "[]"])) assertEquals(f.key in row, f.count === f.total, `${key}.${f.key}`);
  }
});

Deno.test("the engine's French labels and warnings are said in English", () => {
  assertEquals(englishLabel("Corde (à la main)"), "Corde (by hand)");
  assertEquals(englishWarning("Bois n'est jamais produit : rien ne le donne."), "Bois is never produced: nothing gives it.");
});
