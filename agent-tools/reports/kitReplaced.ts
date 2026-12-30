/**
 * Voxel kit models replaced by a later model of the same name in the merged tables (dead although imported). Read only.
 * Command: deno run -A --no-lock --no-check --config deno.json agent-tools/reports/kitReplaced.ts
 * Output: a line for each file and table with its replaced models, then the count.
 */
import { fromFileUrl } from "jsr:@std/path@1";
const root = fromFileUrl(new URL("../../libs/engine/generator/voxelBuilding/kits", import.meta.url));
type M = { parts: Record<string, unknown> };
const isModel = (v: unknown): v is M => !!v && typeof v === "object" && "parts" in (v as object);
const all: { where: string; key: string; v: M }[] = [];
const merged = new Set<unknown>(), mergedParts = new Set<unknown>(), mergedNames = new Set<string>();
async function walk(d: string) {
  for await (const e of Deno.readDir(d)) {
    const p = `${d}/${e.name}`;
    if (e.isDirectory) { await walk(p); continue; }
    if (!e.name.endsWith(".ts")) continue;
    for (const [n, rec] of Object.entries(await import(p))) {
      if (!rec || typeof rec !== "object") continue;
      const isMerged = ["QUARTER_MODELS", "HOME_MODELS", "RESEARCH_MODELS", "CRAFT_MODELS"].includes(n);
      const tables = n === "QUARTER_MODELS" ? Object.values(rec as object) : [rec];
      for (const t of tables) for (const [k, v] of Object.entries(t as object)) {
        if (!isModel(v)) continue;
        if (isMerged) { merged.add(v); mergedNames.add(k); Object.values(v.parts).forEach((f) => mergedParts.add(f)); }
        else all.push({ where: `${p.slice(root.length + 1)}:${n}`, key: k, v });
      }
    }
  }
}
await walk(root);
const dead = new Map<string, string[]>();
for (const x of all) if (!merged.has(x.v) && mergedNames.has(x.key)) {
  const reused = Object.values(x.v.parts).some((f) => mergedParts.has(f));
  (dead.get(x.where) ?? dead.set(x.where, []).get(x.where)!).push(x.key + (reused ? "(parts reused)" : ""));
}
for (const [w, k] of [...dead].sort()) console.log(w, k.length, k.join(" "));
console.log("models replaced:", [...dead.values()].flat().length, "of which parts not reused:", [...dead.values()].flat().filter((k) => !k.includes("(")).length);
