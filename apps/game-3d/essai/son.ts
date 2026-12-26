/**
 * Sound trial in a browser (Edge without a window): the music of the 9 ages, the launch, the ambience and all the
 * effects are rendered offline, and every sound of iso-config/game-sounds is computed in a worker; each one must be under 1 at its peak, not silent, without NaN. No server needed.
 *   deno run -A --no-lock apps/game-3d/essai/son.ts [folder for the WAV files]
 */
import { SOUND_CONF_DIR } from "@iso-engine/config/paths.ts";
import { checker, launch } from "./lib.ts";

const out = Deno.args[0] ?? await Deno.makeTempDir({ prefix: "zeoiso-son-" });
await Deno.mkdir(out, { recursive: true });
async function build(entry: string, name: string): Promise<string> {
  const file = `${out}/${name}`;
  const built = await new Deno.Command(Deno.execPath(), {
    args: ["bundle", "--no-lock", "--platform", "browser", "-o", file, new URL(entry, import.meta.url).href],
  }).output();
  if (!built.success) throw new Error(new TextDecoder().decode(built.stderr));
  return file;
}
const bundle = await build("./sonPage.ts", "sonPage.js");
const workerFile = await build("../web/soundWorker.ts", "soundWorker.js");
const dir = new URL(`../../../${SOUND_CONF_DIR}/`, import.meta.url), files: Record<string, unknown> = {};
for await (const e of Deno.readDir(dir)) files[e.name.replace(".json", "")] = JSON.parse(await Deno.readTextFile(new URL(e.name, dir)));

const t = checker("son");
const browser = await launch();
try {
  const page = await browser.newPage();
  page.on("pageerror", (e: unknown) => (console.log("page:", String(e)), t.fail()));
  await page.addScriptTag({ content: await Deno.readTextFile(bundle), type: "module" });
  await page.waitForFunction(() => "trials" in globalThis);
  const names = await page.evaluate(() => Object.keys((globalThis as any).trials));
  for (const name of names) {
    const r = await page.evaluate((n: string) => (globalThis as any).trials[n](), name);
    const ok = r.peak < 1 && r.peak > 0.01 && r.rms > 0.002 && r.nan === 0;
    t.check(name, ok, `peak ${r.peak.toFixed(3)}, rms ${r.rms.toFixed(4)}, NaN ${r.nan}`);
    await Deno.writeFile(`${out}/${name}.wav`, Uint8Array.from(atob(r.wav), (c) => c.charCodeAt(0)));
  }
  const m = await page.evaluate((s: string, f: Record<string, unknown>) => (globalThis as any).recorded(s, f), await Deno.readTextFile(workerFile), files);
  t.check("every sound rendered and played", m.sounds === Object.keys(files).filter((n) => !/^(ins|morceau)-/.test(n)).length && !m.bad.length, `${m.sounds} sounds ${m.bad.join("; ")}`);
  t.check("memory under 40 MB", m.bytes < 40e6, `${(m.bytes / 1048576).toFixed(1)} MB`);
  t.check("the page never stands still 8 ms for the sounds", m.handling < 8 && m.firstPlay < 8, `filing ${m.handling.toFixed(1)} ms, first play ${m.firstPlay.toFixed(1)} ms, timer gap ${m.block.toFixed(1)} ms`);
  console.log(`rendering: ${(m.total / 1000).toFixed(1)} s of work, ${(m.wall / 1000).toFixed(1)} s in all, longest sound ${m.longest.toFixed(0)} ms (in the worker)`);
} finally {
  await browser.close();
  await Deno.remove(bundle);
  await Deno.remove(workerFile);
}
console.log("WAV:", out);
t.finish();
