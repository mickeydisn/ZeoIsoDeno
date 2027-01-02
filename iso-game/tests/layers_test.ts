/**
 * Import rules between the top folders of iso-game/ (see .agent/AGENT.md).
 * Rules the tree does not meet yet are the target of Phase 13: their imports
 * are listed in PHASE_13 below. The test fails if a *new* one appears, and also
 * when a listed one is gone (delete it from the list: the rule got tighter).
 *
 *   deno test -A iso-game/tests/layers_test.ts
 */
import { assertEquals } from "@std/assert";
import { dirname, fromFileUrl, join, relative as relativeOs, resolve } from "jsr:@std/path@1";

/** Relative path with "/" on every system (Windows gives "\\"), as the rules and lists below are written. */
const relative = (from: string, to: string) => relativeOs(from, to).replaceAll("\\", "/");

const GAME = resolve(dirname(fromFileUrl(import.meta.url)), "..");
const SPECIFIER =
  /(?:^|\n)\s*(?:import|export)(?:\s+type)?[^;"']*?\bfrom\s+["']([^"']+)["']/gm;

async function* tsFiles(dir: string): AsyncGenerator<string> {
  for await (const e of Deno.readDir(dir)) {
    const p = join(dir, e.name);
    if (e.isDirectory) {
      if (e.name !== "tests" && !e.name.startsWith(".")) yield* tsFiles(p);
    } else if (e.name.endsWith(".ts") && !e.name.endsWith("_test.ts")) yield p;
  }
}

/** Top folder of iso-game/ that a specifier points to, or null. */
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
  {
    from: "map",
    never: [
      "features",
      "handlers",
      "tools",
      "runtime",
      "render",
      // Phase 13 target: the model is the bottom layer.
      "world",
      "generators",
    ],
  },
  // Protocol exposes core data types and the action catalog from map.
  { from: "protocol", only: ["map", "core"] },
  { from: "page", only: ["protocol"] },
  { from: "world", never: ["features", "handlers", "tools", "runtime"] },
  { from: "render", never: ["features"] },
  { from: "tools", never: ["features", "runtime"] },
];

/** Imports that break a rule today (Review_02, 4.1). Remove when fixed. */
const PHASE_13: string[] = [];

type Edge = { from: string; to: string; spec: string };

/** `import … from "x"` / `export … from "x"`; group 1 is "type" when type-only. */
const STATEMENT =
  /\b(?:import|export)(?:\s+(type)\b)?[^;"']*?\bfrom\s+["']([^"']+)["']/g;

/**
 * Every runtime import between two files of iso-game/ (paths relative to it).
 * Type-only imports are erased at run time, so they cannot make a cycle.
 */
async function allEdges(): Promise<Edge[]> {
  const edges: Edge[] = [];
  for await (const file of tsFiles(GAME)) {
    const text = await Deno.readTextFile(file);
    for (const m of text.matchAll(STATEMENT)) {
      if (m[1]) continue;
      const spec = m[2];
      let abs: string;
      if (spec.startsWith("@iso-game/")) abs = join(GAME, spec.slice(10));
      else if (spec.startsWith(".")) abs = resolve(dirname(file), spec);
      else continue;
      const rel = relative(GAME, abs);
      if (rel.startsWith("..")) continue;
      edges.push({ from: relative(GAME, file), to: rel, spec });
    }
  }
  return edges;
}

Deno.test("iso-game/ layers import only what the rules allow", async () => {
  const bad: string[] = [];
  for (const rule of RULES) {
    const dir = join(GAME, rule.from);
    for await (const file of tsFiles(dir)) {
      const text = await Deno.readTextFile(file);
      for (const m of text.matchAll(SPECIFIER)) {
        const to = folderOf(file, m[1]);
        if (!to || to === rule.from) continue;
        const off = rule.only
          ? !rule.only.includes(to)
          : rule.never!.includes(to);
        if (off) bad.push(`${relative(GAME, file)} -> ${to} (${m[1]})`);
      }
    }
  }
  const fresh = bad.filter((b) => !PHASE_13.includes(b));
  const fixed = PHASE_13.filter((b) => !bad.includes(b));
  assertEquals(fresh, [], "new import breaks a layer rule");
  assertEquals(fixed, [], "fixed: remove these from PHASE_13");
});

/** Files that import each other in a loop (Tarjan), as sorted groups. */
export function cycles(edges: Edge[]): string[][] {
  const out = new Map<string, Set<string>>();
  const resolveTo = (to: string) => to.endsWith(".ts") ? to : null;
  for (const e of edges) {
    const t = resolveTo(e.to);
    if (!t || t === e.from) continue;
    if (!out.has(e.from)) out.set(e.from, new Set());
    out.get(e.from)!.add(t);
  }
  let n = 0;
  const idx = new Map<string, number>(), low = new Map<string, number>();
  const stack: string[] = [], on = new Set<string>(), groups: string[][] = [];
  const visit = (v: string) => {
    idx.set(v, n);
    low.set(v, n);
    n++;
    stack.push(v);
    on.add(v);
    for (const w of out.get(v) ?? []) {
      if (!idx.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v)!, low.get(w)!));
      } else if (on.has(w)) low.set(v, Math.min(low.get(v)!, idx.get(w)!));
    }
    if (low.get(v) === idx.get(v)) {
      const g: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        on.delete(w);
        g.push(w);
      } while (w !== v);
      if (g.length > 1) groups.push(g.sort());
    }
  };
  for (const v of out.keys()) if (!idx.has(v)) visit(v);
  return groups.sort((a, b) => a[0].localeCompare(b[0]));
}

/** Import loops that exist today (none since 22/12/2026). Never add to it. */
const KNOWN_CYCLE_FILES: string[] = [];

/** The layers, lowest first: a runtime import only goes down (a type-only import is erased, it may look up). */
const ORDER = ["core", "map", "world", "generators", "render", "tools", "features", "handlers", "runtime"];

Deno.test("iso-game/ runtime imports only go down the layers", async () => {
  const up = (await allEdges()).filter((e) => {
    const from = ORDER.indexOf(e.from.split("/")[0]), to = ORDER.indexOf(e.to.split("/")[0]);
    return from >= 0 && to > from;
  });
  assertEquals(up.map((e) => `${e.from} -> ${e.to}`), [], "new import of a higher layer");
});

Deno.test("iso-game/ has no import cycle between files", async () => {
  const inCycle = cycles(await allEdges()).flat().sort();
  const fresh = inCycle.filter((f) => !KNOWN_CYCLE_FILES.includes(f));
  const fixed = KNOWN_CYCLE_FILES.filter((f) => !inCycle.includes(f));
  assertEquals(fresh, [], "new import cycle");
  assertEquals(fixed, [], "fixed: remove these from KNOWN_CYCLE_FILES");
});
