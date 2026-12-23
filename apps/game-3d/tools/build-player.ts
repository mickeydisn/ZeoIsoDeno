/**
 * The player version of the game, as a static folder: title screen, game, saves in the browser. No editor, no server.
 *
 *   deno task build:player          -> dist-player/
 *   deno task build:player --zip    -> dist-player/ and dist-player.zip (itch.io)
 *
 * The same code as the site (apps/game-3d/web): a small adapter answers the server's addresses with files (../player/).
 */
import * as esbuild from "npm:esbuild@0.20.2";
import { denoPlugins } from "jsr:@luca/esbuild-deno-loader@^0.11.1";
import { playerData } from "./playerData.ts";
import { zip } from "./zip.ts";
import { PEOPLE_DIR } from "@iso-engine/config/paths.ts";

const ROOT = new URL("../../../", import.meta.url);
const OUT = new URL("dist-player/", ROOT);
const WEB = "apps/game-3d/web/";
/** The map of the page (apps/game-3d/web/main.ts). */
const MAP = "bois-vallee";

async function write(name: string, text: string): Promise<void> {
  const url = new URL(name, OUT);
  await Deno.mkdir(new URL("./", url), { recursive: true });
  await Deno.writeTextFile(url, text);
}

async function bundle(entry: string): Promise<string> {
  const result = await esbuild.build({
    plugins: [...denoPlugins({ configPath: decodeURIComponent(new URL("deno.json", ROOT).pathname).replace(/^\/([A-Za-z]:)/, "$1") })],
    entryPoints: [new URL(entry, ROOT).href],
    write: false,
    bundle: true,
    minify: !Deno.args.includes("--readable"), // readable names, for the profiles
    format: "esm",
  });
  return result.outputFiles[0].text;
}

/** The page: the site's own, with the built script, and the styles it asks for copied beside it. */
async function page(): Promise<void> {
  let html = await Deno.readTextFile(new URL(`${WEB}index.html`, ROOT));
  for (const [, href] of [...html.matchAll(/<link rel="stylesheet" href="\.\/([^"]+)">/g)]) {
    const from = href.startsWith("lib/") ? `libs/web/${href.slice(4)}` : WEB + href;
    await write(href, await Deno.readTextFile(new URL(from, ROOT)));
  }
  if (!html.includes('src="./main.ts"')) throw new Error("index.html: the script of the page was not found");
  html = html.replace('src="./main.ts"', 'src="./main.js"');
  await write("index.html", html);
}

/** The texture pack of the buildings, when it has been built (tools/texture-pack.py). */
async function textures(): Promise<void> {
  const from = new URL(`${WEB}textures/`, ROOT), to = new URL("textures/", OUT);
  const files = await Array.fromAsync(Deno.readDir(from)).catch(() => []);
  if (files.length) await Deno.mkdir(to, { recursive: true });
  for (const f of files) await Deno.copyFile(new URL(f.name, from), new URL(f.name, to));
}

/** The people: meshes, clips and textures, served as they are (../player/peopleFiles.ts). */
async function people(): Promise<void> {
  const from = new URL(`${PEOPLE_DIR}/`, ROOT), to = new URL("people/", OUT);
  await Deno.mkdir(to, { recursive: true });
  for await (const f of Deno.readDir(from)) await Deno.copyFile(new URL(f.name, from), new URL(f.name, to));
}

async function scripts(): Promise<void> {
  const main = await bundle("apps/game-3d/player/entry.ts");
  // a static host does not serve .ts: the worker of the world is built beside the page
  if (!main.includes('"./worker.ts"')) throw new Error("the worker of the world was not found in the bundle");
  await write("main.js", main.replaceAll('"./worker.ts"', '"./worker.js"').replaceAll('"./soundWorker.ts"', '"./soundWorker.js"').replaceAll('"./landWorker.ts"', '"./landWorker.js"'));
  await write("landWorker.js", await bundle(`${WEB}landWorker.ts`));
  await write("worker.js", await bundle(`${WEB}worker.ts`));
  await write("soundWorker.js", await bundle(`${WEB}soundWorker.ts`));
}

async function listFiles(dir: URL, prefix = ""): Promise<{ name: string; data: Uint8Array }[]> {
  const out: { name: string; data: Uint8Array }[] = [];
  for await (const e of Deno.readDir(dir)) {
    if (e.isDirectory) out.push(...await listFiles(new URL(`${e.name}/`, dir), `${prefix}${e.name}/`));
    else out.push({ name: prefix + e.name, data: await Deno.readFile(new URL(e.name, dir)) });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

const kb = (n: number) => `${(n / 1024).toFixed(0)} KB`;

if (import.meta.main) {
  await Deno.remove(OUT, { recursive: true }).catch(() => {});
  await page();
  await scripts();
  await textures();
  await people();
  for (const [file, text] of Object.entries(await playerData(MAP))) await write(`data/${file}`, text);
  esbuild.stop();

  const files = await listFiles(OUT);
  const total = files.reduce((n, f) => n + f.data.length, 0);
  console.log(`dist-player/: ${files.length} files, ${(total / 1048576).toFixed(2)} MB. Heaviest:`);
  for (const f of [...files].sort((a, b) => b.data.length - a.data.length).slice(0, 5)) console.log(`  ${kb(f.data.length).padStart(8)}  ${f.name}`);
  if (Deno.args.includes("--zip")) {
    const bytes = await zip(files);
    await Deno.writeFile(new URL("dist-player.zip", ROOT), bytes);
    console.log(`dist-player.zip: ${(bytes.length / 1048576).toFixed(2)} MB`);
  }
  Deno.exit(0);
}
