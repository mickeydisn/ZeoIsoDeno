/**
 * Import rules between the top folders of iso-engine/ (see .agent/AGENT.md).
 * Only rules the tree meets today are checked; add one when a layer is clean.
 *
 *   deno test -A iso-engine/tests/layers_test.ts
 */
import { assertEquals } from "@std/assert";
import { dirname, fromFileUrl, join, relative, resolve } from "jsr:@std/path@1";

const GAME = resolve(dirname(fromFileUrl(import.meta.url)), "..");
const SPECIFIER = /(?:\bfrom\s+|\bimport\s*\(?\s*)["']([^"']+)["']/g;

async function* tsFiles(dir: string): AsyncGenerator<string> {
  for await (const e of Deno.readDir(dir)) {
    const p = join(dir, e.name);
    if (e.isDirectory) {
      if (e.name !== "tests" && !e.name.startsWith(".")) yield* tsFiles(p);
    } else if (e.name.endsWith(".ts") && !e.name.endsWith("_test.ts")) yield p;
  }
}

/** Top folder of iso-engine/ that a specifier points to, or null. */
function folderOf(file: string, spec: string): string | null {
  let abs: string;
  if (spec.startsWith("@iso-game/")) abs = join(GAME, spec.slice(10));
  else if (spec.startsWith(".")) abs = resolve(dirname(file), spec);
  else return null;
  const rel = relative(GAME, abs);
  return rel.startsWith("..") ? null : rel.split("/")[0];
}

/** `from` may import only `allowed` (plus itself); or must not import `banned`. */
const RULES: { from: string; only?: string[]; never?: string[] }[] = [
  { from: "core", only: [] },
  { from: "generators", only: ["map", "world", "core"] },
  { from: "map", never: ["features", "handlers", "tools", "runtime", "render"] },
  { from: "world", never: ["features", "handlers", "tools", "runtime"] },
  { from: "render", never: ["features"] },
  { from: "tools", never: ["features", "runtime"] },
];

Deno.test("iso-engine/ layers import only what the rules allow", async () => {
  const bad: string[] = [];
  for (const rule of RULES) {
    const dir = join(GAME, rule.from);
    for await (const file of tsFiles(dir)) {
      const text = await Deno.readTextFile(file);
      for (const m of text.matchAll(SPECIFIER)) {
        const to = folderOf(file, m[1]);
        if (!to || to === rule.from) continue;
        const off = rule.only ? !rule.only.includes(to) : rule.never!.includes(to);
        if (off) bad.push(`${relative(GAME, file)} -> ${to} (${m[1]})`);
      }
    }
  }
  assertEquals(bad, []);
});
