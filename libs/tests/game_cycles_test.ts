/**
 * No file of libs/engine/game/ may import, at run time, a file that imports it back (directly or not). Type-only
 * imports (`import type`) are erased, so they do not count. Same idea as iso-game/tests/layers_test.ts.
 * To break a new loop: move the lookup or the table both files need into a file that imports neither.
 */
import { assert, assertEquals } from "jsr:@std/assert";
import { dirname, fromFileUrl, join, relative, resolve } from "jsr:@std/path";

const GAME = resolve(dirname(fromFileUrl(import.meta.url)), "../engine/game");
/** `import … from "x"`, `export … from "x"`, `import "x"`; group 1 is "type" when type-only, group 2 or 3 the file. */
const STATEMENT = /^[ \t]*(?:(?:import|export)(?:\s+(type)\b)?[^;"'=(]*?\bfrom\s*["']([^"']+)["']|import\s*["']([^"']+)["'])/gm;

async function* tsFiles(dir: string): AsyncGenerator<string> {
  for await (const e of Deno.readDir(dir)) {
    const p = join(dir, e.name);
    if (e.isDirectory) {
      if (e.name !== "tests") yield* tsFiles(p);
    } else if (e.name.endsWith(".ts") && !e.name.endsWith("_test.ts")) yield p;
  }
}

async function graph(): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  for await (const file of tsFiles(GAME)) {
    const to: string[] = [];
    for (const m of (await Deno.readTextFile(file)).matchAll(STATEMENT)) {
      if (m[1]) continue;
      const spec = m[2] ?? m[3];
      const abs = spec.startsWith("@iso-engine/game/") ? join(GAME, spec.slice(17)) : spec.startsWith(".") ? resolve(dirname(file), spec) : null;
      if (abs && !relative(GAME, abs).startsWith("..")) to.push(relative(GAME, abs));
    }
    out.set(relative(GAME, file), to);
  }
  return out;
}

/** Files that import each other in a loop (Tarjan), as sorted groups. */
function cycles(out: Map<string, string[]>): string[][] {
  const idx = new Map<string, number>(), low = new Map<string, number>();
  const stack: string[] = [], on = new Set<string>(), groups: string[][] = [];
  const visit = (v: string) => {
    idx.set(v, idx.size);
    low.set(v, idx.get(v)!);
    stack.push(v);
    on.add(v);
    for (const w of out.get(v) ?? []) {
      if (!idx.has(w)) visit(w), low.set(v, Math.min(low.get(v)!, low.get(w)!));
      else if (on.has(w)) low.set(v, Math.min(low.get(v)!, idx.get(w)!));
    }
    if (low.get(v) !== idx.get(v)) return;
    const group = stack.splice(stack.indexOf(v));
    for (const f of group) on.delete(f);
    if (group.length > 1) groups.push(group.sort());
  };
  for (const v of out.keys()) if (!idx.has(v)) visit(v);
  return groups;
}

Deno.test("libs/engine/game has no import cycle between files", async () => {
  const out = await graph();
  assert(out.size > 200 && [...out.values()].flat().length > 1000, "the imports were not read");
  assertEquals(cycles(out), [], "new import cycle");
});
