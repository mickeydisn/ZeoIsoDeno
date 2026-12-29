/**
 * Writes the demonstrator as plain files, for a host that only serves files (GitHub Pages):
 *
 *   deno run -A apps/demo-quarter/pages.ts <folder>      (a new or empty one)
 *
 *   index.html                 leads to the demonstrator
 *   quarter-demo/              the old address: leads to the new one
 *   demo-quarter/              its page, its styles, and its three scripts in one file each
 *   data/*.json                what the server answers, asked once here of the read-only server (phone.ts)
 *   img/asset-opti/            the sheets the quarters and their ground may draw, no other
 *   img/asset-reduced/4, 6/    the same made smaller for pixel art (reduce.ts); data/api_asset-config.json says which
 *
 * The scripts ask for "/api/..." and "/img/...": `SHIM`, put before each of them, leads these to the files, wherever
 * the site is ("/ZeoIsoDeno/" on GitHub). .github/workflows/pages.yml runs this at each push.
 */
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { assetImageSrc, assetSrcPath } from "@iso-engine/asset/sheetConfig.ts";
import { ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import type { BuildDef } from "@iso-engine/game/types.ts";
import { SAILS } from "@iso-engine/generator/building/grow/sails.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { servePhone } from "./phone.ts";
import { type Reduced, reduceSheets } from "./reduce.ts";

const ROOT = new URL("../../", import.meta.url).pathname;
const SCRIPTS = ["main", "sceneWorker", "growWorker"];
/** What the scripts ask of the server. */
const RULES = "/game-rules/api/state", BUILDINGS = "/building-config/api/buildings", MAPS = "/generator-map/api/state", PLANTS = "/asset-voxel-env/api/state";
/** The map of the demonstrator (main.ts). */
const MAP = "bois-vallee";
/** Folders of sheets the land may draw from, by names made in the code: taken whole, they are small. */
const LAND = ["life", "voxel-env", "environement", "structure", "items"];

/** The file of an answer of the server. */
export const dataFile = (path: string): string => `data/${path.slice(1).replaceAll("/", "_")}.json`;

/**
 * Runs first in each script: a request to the root of the host goes to the folder of the site instead, and an answer of
 * the server is read from its file. "no-store" becomes "no-cache": asked again, sent again only when it changed.
 */
export const SHIM = `{const site=new URL("../../",import.meta.url),ask=globalThis.fetch.bind(globalThis);` +
  `globalThis.fetch=(what,how)=>{if(typeof what!=="string")return ask(what,how);const u=new URL(what,site);` +
  `if(u.origin===site.origin&&!u.pathname.startsWith(site.pathname+"data/")){let p=u.pathname;` +
  `if(site.pathname!=="/"&&p.startsWith(site.pathname))p=p.slice(site.pathname.length-1);` +
  `const file=/\\/api\\//.test(p)?"data/"+p.slice(1).replaceAll("/","_")+".json":p.slice(1);u.href=new URL(file,site).href}` +
  `return ask(u.href,how?.cache==="no-store"?{...how,cache:"no-cache"}:how)}}\n`;

/** The groups of sheets a quarter of these configs, or the land under it, may draw. */
export function sheetsOf(all: TypeAssetGroupConfig[], configs: BuildingConfig[]): TypeAssetGroupConfig[] {
  const words = new Set((JSON.stringify(configs).match(/[\w-]+/g) ?? []).flatMap((w) => [w, w.replace(/_(NE|NW|SE|SW|N|E|S|W)$/, "")]));
  return all.filter((g) => LAND.includes(g.src.split("/")[0]) || (g.images ?? []).some((i) => words.has(i.label) || SAILS.kits.some((k) => i.label.startsWith(`3d-${k}_`))));
}

async function bundle(name: string, out: string): Promise<void> {
  const to = `${out}/demo-quarter/js/${name}.js`;
  const done = await new Deno.Command(Deno.execPath(), { cwd: ROOT, args: ["bundle", "--no-lock", "--minify", "--platform=browser", "-o", to, `apps/demo-quarter/web/js/${name}.ts`], stderr: "piped" }).output();
  if (!done.success) throw new Error(new TextDecoder().decode(done.stderr));
  let text = await Deno.readTextFile(to);
  for (const s of SCRIPTS) text = text.replaceAll(`"./${s}.ts"`, `"./${s}.js"`);
  await Deno.writeTextFile(to, SHIM + text);
}

/** The answers of the server, cut to what the demonstrator reads. */
async function answers(): Promise<{ files: Map<string, unknown>; groups: TypeAssetGroupConfig[] }> {
  const port = 8096, stop = new AbortController();
  // not waited for: once stopped, it does not always say so
  servePhone(port, { hostname: "127.0.0.1", signal: stop.signal }).catch(() => {});
  // deno-lint-ignore no-explicit-any
  const ask = async (path: string): Promise<any> => {
    for (let tries = 0;; tries++) {
      try {
        const r = await fetch(`http://127.0.0.1:${port}${path}`);
        if (!r.ok) throw new Error(`${path}: status ${r.status}`);
        return await r.json();
      } catch (e) {
        if (tries > 50 || !(e instanceof TypeError)) throw e;
        await new Promise((ready) => setTimeout(ready, 100)); // it is still starting
      }
    }
  };
  try {
    const [rules, buildings, maps, plants, sheets] = await Promise.all([RULES, BUILDINGS, MAPS, PLANTS, ASSET_CONFIG_URL].map(ask));
    const named = new Set<string>();
    JSON.parse(rules.game, (_k, v: Partial<BuildDef> | null) => (v?.grows?.config && named.add(v.grows.config), v));
    const configs = (buildings as BuildingConfig[]).filter((c) => named.has(c.id)), groups = sheetsOf(sheets, configs);
    if (configs.length !== named.size) throw new Error(`Buildings missing: ${[...named].filter((n) => !configs.some((c) => c.id === n)).join(", ")}`);
    return { files: new Map<string, unknown>([[RULES, rules], [BUILDINGS, configs], [MAPS, { ...maps, configs: { [MAP]: maps.configs[MAP] } }], [PLANTS, plants], [ASSET_CONFIG_URL, groups]]), groups };
  } finally {
    stop.abort();
  }
}

export async function writePages(out: string): Promise<{ sheets: number; mb: number; reduced: Reduced }> {
  for (const d of ["demo-quarter/js", "demo-quarter/styles", "data"]) await Deno.mkdir(`${out}/${d}`, { recursive: true });
  const [{ files, groups }] = await Promise.all([answers(), ...SCRIPTS.map((s) => bundle(s, out))]);
  const web = `${ROOT}apps/demo-quarter/web`, page = await Deno.readTextFile(`${web}/index.html`);
  await Deno.writeTextFile(`${out}/demo-quarter/index.html`, page.replace("./js/main.ts", "./js/main.js"));
  await Deno.copyFile(`${web}/styles/demo.css`, `${out}/demo-quarter/styles/demo.css`);
  await Deno.writeTextFile(`${out}/index.html`, `<!DOCTYPE html><html lang="fr"><meta charset="UTF-8"><meta http-equiv="refresh" content="0; url=demo-quarter/"><title>ZeoIso</title><a href="demo-quarter/">Les quartiers</a></html>\n`);
  // its address until 29/12/2026
  await Deno.mkdir(`${out}/quarter-demo`);
  await Deno.writeTextFile(`${out}/quarter-demo/index.html`, `<!DOCTYPE html><meta charset="UTF-8"><meta http-equiv="refresh" content="0; url=../demo-quarter/"><a href="../demo-quarter/">Les quartiers</a>\n`);
  await Deno.writeTextFile(`${out}/.nojekyll`, "");
  const sheets = new Set(groups.flatMap((g) => (g.images ?? []).map((i) => assetSrcPath(assetImageSrc(g, i)))));
  let bytes = 0;
  for (const src of sheets) {
    await Deno.mkdir(`${out}/${src.slice(0, src.lastIndexOf("/"))}`, { recursive: true });
    await Deno.copyFile(`${ROOT}${src}`, `${out}/${src}`);
    bytes += (await Deno.stat(`${out}/${src}`)).size;
  }
  // the groups of `files` are these: what is made smaller is said in them
  const reduced = await reduceSheets(ROOT, out, groups);
  for (const [path, value] of files) await Deno.writeTextFile(`${out}/${dataFile(path)}`, JSON.stringify(value));
  return { sheets: sheets.size, mb: Math.round(bytes / 1e6), reduced };
}

if (import.meta.main) {
  const [out] = Deno.args;
  if (!out) throw new Error("Which folder? deno run -A apps/demo-quarter/pages.ts <folder>");
  try {
    if ([...Deno.readDirSync(out)].length) throw new Error(`${out} is not empty`);
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  const done = await writePages(out);
  const { count, mb, seconds } = done.reduced;
  console.log(`${done.sheets} sheets, ${done.mb} MB in ${out}; ${count} made smaller in ${seconds} s: ${Object.entries(mb).map(([n, v]) => `1/${n} ${v} MB`).join(", ")}`);
  Deno.exit(0);
}
