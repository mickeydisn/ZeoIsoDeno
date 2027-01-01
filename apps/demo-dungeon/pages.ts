/**
 * Writes the games as plain files, for a host that only serves files (GitHub Pages):
 *
 *   deno run -A apps/demo-dungeon/pages.ts <folder>      (a new or empty one)
 *
 *   index.html                       leads to the games
 *   demo-dungeon/                    the page, its styles, its pictures, its script and its workers in one file each
 *   demo-dungeon/api/**.json         what the server answers (serve.ts), written once
 *   demo-quarter/, quarter-demo/     what was there until 29/12/2026: lead to the games
 *
 * Published only when the user asks: agent-tools/skills/publish-dungeon-page.md.
 */
import { deckPack, feastPack, foundryPack, haulPack, metroSounds, researchKits } from "./kits.ts";
import { DECK_IDS } from "./web/js/decks/decks.ts";
import { FEAST_IDS } from "./web/js/feast/places.ts";
import { HAUL_IDS } from "./web/js/haul/places.ts";

const ROOT = new URL("../../", import.meta.url).pathname;
const KITS = `${ROOT}iso-config/asset-voxel-building-kit`, RULES = `${ROOT}iso-config/game-rules`, SOUNDS = `${ROOT}iso-config/game-sounds`;
const WORKERS = ["packWorker", "fire/quarterWorker", "haul/haulWorker", "feast/feastWorker", "decks/arenaWorker", "horde/hordeWorker", "metro/metroWorker"];

async function bundle(name: string, out: string): Promise<void> {
  const to = `${out}/js/${name}.js`;
  const done = await new Deno.Command(Deno.execPath(), { cwd: ROOT, args: ["bundle", "--no-lock", "--minify", "--platform=browser", "-o", to, `apps/demo-dungeon/web/js/${name}.ts`], stderr: "piped" }).output();
  if (!done.success) throw new Error(new TextDecoder().decode(done.stderr));
  if (name !== "main") return;
  let text = await Deno.readTextFile(to);
  for (const w of WORKERS) {
    if (!text.includes(`./${w}.ts`)) throw new Error(`main.ts does not start ${w}`);
    text = text.replaceAll(`./${w}.ts`, `./${w}.js`);
  }
  await Deno.writeTextFile(to, text);
}

async function copy(from: string, to: string): Promise<void> {
  await Deno.mkdir(to, { recursive: true });
  for await (const { name, isFile } of Deno.readDir(from)) if (isFile) await Deno.copyFile(`${from}/${name}`, `${to}/${name}`);
}

const leads = (to: string) => `<!DOCTYPE html><html lang="fr"><meta charset="UTF-8"><meta http-equiv="refresh" content="0; url=${to}"><title>ZeoIso</title><a href="${to}">Les jeux</a></html>\n`;

export async function writePages(site: string): Promise<void> {
  const out = `${site}/demo-dungeon`, web = `${ROOT}apps/demo-dungeon/web`;
  for (const d of ["js/fire", "js/haul", "js/feast", "js/decks", "js/horde", "js/metro", "api/deck", "api/haul", "api/feast"]) await Deno.mkdir(`${out}/${d}`, { recursive: true });
  const answer = async (path: string, what: Promise<unknown>) => Deno.writeTextFile(`${out}/api/${path}.json`, JSON.stringify(await what));
  await Promise.all([
    ...["main", ...WORKERS].map((n) => bundle(n, out)),
    copy(`${web}/styles`, `${out}/styles`),
    copy(`${web}/img`, `${out}/img`),
    answer("kits", researchKits(KITS)),
    answer("foundry", foundryPack(RULES)),
    answer("sounds", metroSounds(SOUNDS)),
    ...HAUL_IDS.map((id) => answer(`haul/${id}`, haulPack(id, KITS, RULES))),
    ...FEAST_IDS.map((id) => answer(`feast/${id}`, feastPack(id, KITS))),
    ...DECK_IDS.map((id) => answer(`deck/${id}`, deckPack(id, KITS, RULES))),
  ]);
  const page = await Deno.readTextFile(`${web}/index.html`);
  if (!page.includes("./js/main.ts")) throw new Error("index.html does not load main.ts");
  await Deno.writeTextFile(`${out}/index.html`, page.replace("./js/main.ts", "./js/main.js"));
  await Deno.writeTextFile(`${site}/index.html`, leads("demo-dungeon/"));
  for (const old of ["demo-quarter", "quarter-demo"]) {
    await Deno.mkdir(`${site}/${old}`);
    await Deno.writeTextFile(`${site}/${old}/index.html`, leads("../demo-dungeon/"));
  }
  await Deno.writeTextFile(`${site}/.nojekyll`, "");
}

if (import.meta.main) {
  const [out] = Deno.args;
  if (!out) throw new Error("Which folder? deno run -A apps/demo-dungeon/pages.ts <folder>");
  try {
    if ([...Deno.readDirSync(out)].length) throw new Error(`${out} is not empty`);
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  await writePages(out);
  console.log(`The games are in ${out}`);
}
