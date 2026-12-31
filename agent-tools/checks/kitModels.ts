/**
 * Dead voxel kit models: replaced by a later model of the same name in the merged tables, or named nowhere. Read only.
 * Command: deno run -A --no-lock --no-check --config deno.json agent-tools/checks/kitModels.ts
 * Output: two lists on screen; the unnamed ones are candidates only, a name can be built at run time.
 */
import { fromFileUrl } from "jsr:@std/path@1";
const REPO = fromFileUrl(new URL("../..", import.meta.url)).replace(/\/$/, ""), KITS = `${REPO}/libs/engine/generator/voxelBuilding/kits`;
const MERGED = ["QUARTER_MODELS", "HOME_MODELS", "RESEARCH_MODELS", "CRAFT_MODELS"];

/** Every file under `dir`, but in the folders named in `skip`. */
async function* files(dir: string, skip: string[] = []): AsyncGenerator<string> {
  for await (const e of Deno.readDir(dir)) {
    const p = `${dir}/${e.name}`;
    if (!e.isDirectory) yield p;
    else if (!skip.includes(e.name)) yield* files(p, skip);
  }
}

// ---------- replaced ----------

type Model = { parts: Record<string, unknown> };
const isModel = (v: unknown): v is Model => !!v && typeof v === "object" && "parts" in (v as object);
const all: { where: string; key: string; v: Model }[] = [];
const merged = new Set<unknown>(), mergedParts = new Set<unknown>(), mergedNames = new Set<string>();
/** The merged tables, by the name shown in the second list. */
const tables: [string, Record<string, unknown>][] = [];
for await (const p of files(KITS)) {
  if (!p.endsWith(".ts")) continue;
  for (const [n, rec] of Object.entries(await import(p))) {
    if (!rec || typeof rec !== "object") continue;
    const isMerged = MERGED.includes(n);
    for (const t of n === "QUARTER_MODELS" ? Object.values(rec) : [rec]) {
      for (const [k, v] of Object.entries(t as object)) {
        if (!isModel(v)) continue;
        if (isMerged) merged.add(v), mergedNames.add(k), Object.values(v.parts).forEach((f) => mergedParts.add(f));
        else all.push({ where: `${p.slice(KITS.length + 1)}:${n}`, key: k, v });
      }
    }
  }
}
const dead = new Map<string, string[]>();
for (const x of all) {
  if (merged.has(x.v) || !mergedNames.has(x.key)) continue;
  const reused = Object.values(x.v.parts).some((f) => mergedParts.has(f));
  (dead.get(x.where) ?? dead.set(x.where, []).get(x.where)!).push(x.key + (reused ? "(parts reused)" : ""));
}
console.log("== Replaced in the merged tables ==");
for (const [w, k] of [...dead].sort()) console.log(w, k.length, k.join(" "));
const replaced = [...dead.values()].flat();
console.log("models replaced:", replaced.length, "of which parts not reused:", replaced.filter((k) => !k.includes("(")).length);

// ---------- unnamed ----------

const { QUARTER_MODELS } = await import(`${KITS}/quarters/quarters.ts`);
for (const [n, t] of Object.entries(QUARTER_MODELS)) tables.push([n, t as Record<string, unknown>]);
tables.push(["home", (await import(`${KITS}/homes/homes.ts`)).HOME_MODELS], ["research", (await import(`${KITS}/research/research.ts`)).RESEARCH_MODELS], ["craft", (await import(`${KITS}/crafts/crafts.ts`)).CRAFT_MODELS]);
let text = "";
for (const d of ["iso-config", "libs", "iso-game", "apps"]) {
  for await (const p of files(`${REPO}/${d}`, ["node_modules", "_archive", "tests", "kits", "asset-composer"])) {
    if (/\.(json|ts|js)$/.test(p)) text += await Deno.readTextFile(p);
  }
}
const named = (name: string) => new RegExp(`\\b${name}\\b`).test(text);
console.log("\n== Named nowhere (candidates) ==");
for (const [n, t] of tables) {
  console.log(n, Object.keys(t).length, "unnamed:", Object.keys(t).filter((k) => !named(k) && !named(k.replace(/\d.*$/, ""))).join(" "));
}
