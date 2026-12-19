/**
 * The docs catalog stays true: every path it names exists, and every folder
 * of libs/ and iso-game/ with code belongs to a module of the catalog.
 */
import { assertEquals } from "@std/assert";
import { DOC_GROUPS } from "../web/docs/catalog.ts";
import { buildModuleIndex, exportedNames, headerDoc } from "../moduleIndex.ts";

const ROOT = new URL("../../../", import.meta.url);
const modules = DOC_GROUPS.flatMap((g) => g.modules);

async function exists(rel: string): Promise<boolean> {
  try {
    await Deno.stat(new URL(rel, ROOT));
    return true;
  } catch {
    return false;
  }
}

Deno.test("every path of the catalog exists", async () => {
  const paths = modules.flatMap((m) => [m.path, ...m.features.flatMap((f) => f.where)]);
  const missing: string[] = [];
  for (const p of paths) if (!(await exists(p))) missing.push(p);
  assertEquals(missing, []);
});

Deno.test("every code folder belongs to a module", async () => {
  const index = await buildModuleIndex();
  const uncovered = index.folders
    .filter((f) => f.files.some((x) => !x.test))
    .map((f) => f.path)
    .filter((p) => !modules.some((m) => p === m.path || p.startsWith(`${m.path}/`)));
  assertEquals(uncovered, []);
});

Deno.test("header doc and exports are read from the source", () => {
  const src = `/// <reference lib="dom" />\n/**\n * First line\n * goes on.\n *\n * Details.\n */\nexport const A = 1;\nexport async function b() {}\nexport type C = string;\n`;
  assertEquals(headerDoc(src), "First line goes on.");
  assertEquals(exportedNames(src), ["A", "b", "C"]);
  assertEquals(headerDoc("import x from 'y';\n/** late */"), "");
});
