/**
 * Sound trial in a browser (Edge without a window): the music of the 9 ages, the launch, the ambience and all the
 * effects are rendered offline; each one must be under 1 at its peak, not silent, without NaN. No server needed.
 *   deno run -A --no-lock apps/game-3d/essai/son.ts [folder for the WAV files]
 */
import { checker, launch } from "./lib.ts";

const out = Deno.args[0] ?? await Deno.makeTempDir({ prefix: "zeoiso-son-" });
await Deno.mkdir(out, { recursive: true });
const bundle = `${out}/sonPage.js`;
const built = await new Deno.Command(Deno.execPath(), {
  args: ["bundle", "--no-lock", "--platform", "browser", "-o", bundle, new URL("./sonPage.ts", import.meta.url).href],
}).output();
if (!built.success) throw new Error(new TextDecoder().decode(built.stderr));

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
} finally {
  await browser.close();
  await Deno.remove(bundle);
}
console.log("WAV:", out);
t.finish();
