/**
 * Cleaner: the module dependency check of the whole repo.
 *
 *   deno run --allow-read .agent/cleaner/check-deps.ts          violations only (exit 1 if any)
 *   deno run --allow-read .agent/cleaner/check-deps.ts --all    every module -> module edge, with counts
 *   deno run --allow-read .agent/cleaner/check-deps.ts -v       same, with up to 6 example files per edge
 *
 * A "module" is: libs/engine/<domain>, libs/web, libs/server, libs/tests,
 * iso-game/<layer>, iso-3d/<part>, libs/3d-engine, libs/3d-web, apps/<app>, iso-config, or a root file.
 * The rules are the ones of SKILL-clean-structure.md, section 3.
 * Read-only: it never writes a file.
 */

const ROOT = decodeURIComponent(new URL("../../", import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1");
const ALIAS: Record<string, string> = {
  "@iso-game/": "iso-game/",
  "@iso-web/": "apps/game-iso/web/",
  "@iso-engine/": "libs/engine/",
};
const SKIP_DIRS = [".git", "img", "node_modules", "world_data", "documents", "__archive__", "_archive", ".agent"];

const files: string[] = [];
async function walk(dir: string) {
  for await (const e of Deno.readDir(ROOT + dir)) {
    const p = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory) {
      if (!SKIP_DIRS.includes(e.name)) await walk(p);
    } else if (/\.(ts|tsx|js|mjs|html)$/.test(e.name)) files.push(p);
  }
}

function norm(p: string) {
  const out: string[] = [];
  for (const s of p.split("/")) {
    if (s === "..") out.pop();
    else if (s !== "." && s !== "") out.push(s);
  }
  return out.join("/");
}

function moduleOf(p: string): string {
  const s = p.split("/");
  const sub = (x?: string) => (!x || x.includes(".") ? "(root)" : x);
  if (s[0] === "libs") return s[1] === "engine" ? `libs/engine/${sub(s[2])}` : `libs/${s[1]}`;
  if (s[0] === "iso-game") return `iso-game/${sub(s[1])}`;
  if (s[0] === "iso-3d") return `iso-3d/${sub(s[1])}`;
  if (s[0] === "apps") return `apps/${s[1]}`;
  if (s[0] === "iso-config") return "iso-config";
  return `(root)/${s[0]}`;
}

const isTest = (f: string) => /(^|\/)tests\//.test(f) || /_test\.ts$/.test(f);

/** The 2D apps that may show a 3D preview, through libs/3d-web only (owner's choice, 19/12/2026). */
const VOXEL_APPS = ["apps/asset-voxel-env", "apps/asset-voxel-building", "apps/asset-voxel-rigger"];
const is3d = (m: string) => m.startsWith("iso-3d/") || m.startsWith("libs/3d-");

/** R17: where `import ... from "three"` is allowed. */
function threeAllowed(a: string): boolean {
  return a.startsWith("iso-3d/") || a === "libs/3d-web" || VOXEL_APPS.includes(a);
}

/** Returns the broken rule, or null. `a`, `b` are modules; `f` the importing file. */
function rule(a: string, b: string, f: string): string | null {
  const top = (m: string) => m.split("/")[0];
  // R16: the 2D never needs the 3D. Only the voxel editors may use libs/3d-web (optional preview).
  if (is3d(b) && !is3d(a)) {
    // The one exception (STRUCTURE-GOAL.md): the composition root loads iso-3d/serve3d.ts, only if it is there.
    if (f === "webServer.ts" && b.startsWith("iso-3d/")) return null;
    return VOXEL_APPS.includes(a) && b === "libs/3d-web" ? null : "R16 2D never imports 3D";
  }
  // R16: inside the 3D side.
  if (a === "libs/3d-engine" && !(b.startsWith("libs/engine/") || b === "libs/3d-engine")) return "R16 3d-engine imports libs/engine only";
  if (a === "libs/3d-web" && !(b.startsWith("libs/engine/") || b === "libs/3d-engine" || b === "libs/web")) return "R16 3d-web imports engine, 3d-engine, web only";
  if (top(a) === "iso-3d") {
    if (top(b) === "apps") return "R16 iso-3d never imports a 2D app";
    if (top(b) === "iso-game" && !["iso-game/protocol", "iso-game/runtime"].includes(b)) return "R16 iso-3d reaches the game through protocol/runtime";
    return top(b) === "iso-config" && !isTest(f) ? "R6 no import of iso-config" : null;
  }
  // R1: libs/ never imports iso-game/, iso-3d/, iso-config/ or apps/.
  if (top(a) === "libs" && ["iso-game", "iso-3d", "iso-config", "apps"].includes(top(b))) return "R1 libs is generic";
  // R2: libs/engine imports nothing outside libs/engine.
  if (a.startsWith("libs/engine/") && !b.startsWith("libs/engine/")) return "R2 engine is pure";
  // R3: iso-game imports only iso-game and libs/engine.
  if (top(a) === "iso-game" && !(top(b) === "iso-game" || b.startsWith("libs/engine/"))) {
    return top(b) === "iso-config" && isTest(f) ? null : "R3 game imports engine only";
  }
  // R4: an app never imports another app.
  if (top(a) === "apps" && top(b) === "apps") return "R4 no app -> app";
  // R5: only the game pages reach iso-game, and only protocol/ + runtime/.
  // game-world runs the same engine in a top-down editor view (apps/game-world/.agent/MASTER-PLAN.md).
  if (top(a) === "apps" && top(b) === "iso-game") {
    const gameApp = a === "apps/game-iso" || a === "apps/game-world";
    if (gameApp && ["iso-game/protocol", "iso-game/runtime"].includes(b)) return null;
    if (gameApp && isTest(f)) return null;
    return "R5 only game-iso, game-world (and iso-3d) reach the game, through protocol/runtime";
  }
  // R6: code never imports iso-config (it is read at run time through the config store).
  if (b === "iso-config" && !isTest(f)) return "R6 no import of iso-config";
  // R7: libs/web and libs/server never import each other.
  if ((a === "libs/web" && b === "libs/server") || (a === "libs/server" && b === "libs/web")) return "R7 web/server split";
  // R8: inside libs/engine, a domain imports only domains of a LOWER layer.
  if (a.startsWith("libs/engine/") && b.startsWith("libs/engine/")) {
    const la = ENGINE_LAYER[a.slice(12)], lb = ENGINE_LAYER[b.slice(12)];
    if (la === undefined || lb === undefined) return a.endsWith("(root)") || a.endsWith("tests") ? null : "R8 engine domain without a layer";
    if (lb >= la) return `R8 engine layer ${la} may not import layer ${lb}`;
  }
  return null;
}

/** The layers of libs/engine (SKILL-clean-structure.md, section 2.2). Lower = more basic. */
const ENGINE_LAYER: Record<string, number> = {
  core: 0,
  iso: 1,
  raster: 1,
  config: 2,
  asset: 3,
  map: 3,
  game: 3,
  generator: 4,
  world: 5,
  registry: 6,
};

const re =
  /(?:import|export)\s[^'"]*?from\s*["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']|import\s+["']([^"']+)["']|new URL\(\s*["']([^"']+)["']\s*,\s*import\.meta\.url|src=["']([^"'#?]+\.(?:ts|js))["']/g;

/** Every module -> module edge, and the broken ones by rule. Keys: `[rule] a -> b`; values: `file  =>  target`. */
export async function scan(): Promise<{ edges: Map<string, Set<string>>; bad: Map<string, Set<string>> }> {
  files.length = 0;
  await walk("");
  const edges = new Map<string, Set<string>>();
  const bad = new Map<string, Set<string>>();
  for (const f of files) {
    const txt = await Deno.readTextFile(ROOT + f);
    for (const m of txt.matchAll(re)) {
      const spec = m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5];
      if (!spec) continue;
      if (/^three(\/|$)/.test(spec) && !threeAllowed(moduleOf(f))) {
        const k = `[R17 three.js only in iso-3d, libs/3d-web, voxel editors] ${moduleOf(f)} -> three`;
        if (!bad.has(k)) bad.set(k, new Set());
        bad.get(k)!.add(`${f}  =>  ${spec}`);
        continue;
      }
      let target: string | null = null;
      for (const [a, t] of Object.entries(ALIAS)) if (spec.startsWith(a)) target = t + spec.slice(a.length);
      if (!target && spec.startsWith(".")) target = norm(f.replace(/[^/]*$/, "") + spec);
      if (!target) continue;
      const a = moduleOf(f), b = moduleOf(target);
      if (a === b) continue;
      const key = `${a} -> ${b}`;
      if (!edges.has(key)) edges.set(key, new Set());
      edges.get(key)!.add(`${f}  =>  ${target}`);
      const r = rule(a, b, f);
      if (r) {
        const k = `[${r}] ${key}`;
        if (!bad.has(k)) bad.set(k, new Set());
        bad.get(k)!.add(`${f}  =>  ${target}`);
      }
    }
  }
  return { edges, bad };
}

/** The broken imports as flat lines `file  =>  target` (or `=>  three`), sorted. */
export async function brokenImports(): Promise<string[]> {
  const { bad } = await scan();
  return [...new Set([...bad.values()].flatMap((s) => [...s]))].sort();
}

if (import.meta.main) {
  const { edges, bad } = await scan();
  const verbose = Deno.args.includes("-v");
  const print = (m: Map<string, Set<string>>) => {
    for (const k of [...m.keys()].sort()) {
      const s = [...m.get(k)!];
      console.log(`${k}  (${s.length})`);
      if (verbose || m === bad) for (const x of s.slice(0, 6)) console.log(`    ${x}`);
    }
  };

  if (Deno.args.includes("--all") || verbose) print(edges);
  else {
    print(bad);
    console.log(`\n${bad.size} broken module links, ${[...bad.values()].reduce((n, s) => n + s.size, 0)} imports.`);
    if (bad.size) Deno.exit(1);
  }
}
