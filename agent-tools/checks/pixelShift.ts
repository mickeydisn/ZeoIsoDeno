/**
 * Do blocks shift against one another while walking? Walks a save in headless Chrome, takes consecutive frames, and
 * compares the still blocks of each pair with the one move of the whole picture (pixelShift.py, needs numpy and Pillow).
 * Command: deno run -A --no-lock --no-check --config deno.json agent-tools/checks/pixelShift.ts <save.json>
 *          [--look=extra,light] [--zoom=0.5,0.75,1] [--seconds=3] [--out=<folder outside the repo>] [--worker=<drawing worker kept by scroll.ts --keep>]
 * Output: one line per look and zoom, "OK" or "SHIFT ... by (dx,dy) px"; exit code 1 if not all OK. Frames in <out>.
 */
import { fromFileUrl } from "jsr:@std/path@1";
import { canvasRatio, DEFINITIONS } from "../../iso-game/page/definition.ts";
import { launchBrowser, wait } from "../browser-trials/browser.ts";

const ROOT = fromFileUrl(new URL("../..", import.meta.url));
const option = (name: string, or: string) => Deno.args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? or;
const save = Deno.args.find((a) => !a.startsWith("--"));
if (!save) throw new Error("usage: pixelShift.ts <save.json> [--look=extra,light] [--zoom=0.5,0.75,1] [--seconds=3] [--out=<folder>]");
const looks = option("look", "extra,light").split(","), zooms = option("zoom", "0.5,0.75,1").split(",").map(Number), seconds = Number(option("seconds", "3"));
const out = option("out", "") || await Deno.makeTempDir({ prefix: "pixelShift-" });
Deno.mkdirSync(out, { recursive: true });
const worker = option("worker", "") && Deno.readTextFileSync(option("worker", ""));

const file = JSON.parse(Deno.readTextFileSync(save)), kept = file.save ?? file.content.save;
const text = typeof kept === "string" ? kept : JSON.stringify(kept);
const id = JSON.parse(text).world.id as string, code = id.replace(/^bois-vallee-/, "");

const l = Deno.listen({ hostname: "127.0.0.1", port: 0 }), port = (l.addr as Deno.NetAddr).port;
l.close();
const server = new Deno.Command(Deno.execPath(), { cwd: ROOT, args: ["run", "-A", "--no-lock", "--no-check", "--config", "deno.json", "agent-tools/browser-trials/serveur.ts", ROOT, String(port)], stdout: "null", stderr: "null" }).spawn();
let browser: Awaited<ReturnType<typeof launchBrowser>> | undefined, failed = false;
try {
  for (let i = 0; ; i++) {
    if (await fetch(`http://127.0.0.1:${port}/game-iso2/`).then((r) => r.body?.cancel().then(() => r.ok), () => false)) break;
    if (i > 80) throw new Error("the server did not start");
    await wait(500);
  }
  browser = await launchBrowser({ timeout: 120000, gpu: true, protocolTimeout: 240000 });
  for (const look of looks) {
    const definition = DEFINITIONS.find((d) => d.id === look);
    if (!definition) throw new Error(`unknown look ${look}: ${DEFINITIONS.map((d) => d.id).join(", ")}`);
    const ctx = await browser.createBrowserContext(), page = await ctx.newPage();
    // one px of the screenshot for one of the page's canvas, on a screen of ratio 2: else the capture resamples
    await page.setViewport({ width: 1200, height: 800, deviceScaleFactor: canvasRatio(definition, 2) });
    if (worker) {
      await page.setRequestInterception(true);
      page.on("request", (r) => {
        if (!new URL(r.url()).pathname.endsWith("/sceneWorker.ts")) return void r.continue();
        r.respond({ status: 200, contentType: "text/javascript", headers: { "Cross-Origin-Embedder-Policy": "require-corp", "Cross-Origin-Opener-Policy": "same-origin" }, body: worker });
      });
    }
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.evaluateOnNewDocument((id: string, code: string, text: string, look: string) => {
      if (sessionStorage.getItem("shift")) return;
      sessionStorage.setItem("shift", "1");
      localStorage.clear();
      localStorage.setItem(`iso2.zeoiso-partie-${id}-1`, text);
      localStorage.setItem("iso2.zeoiso-carte-bois-vallee", code);
      localStorage.setItem("iso2.zeoiso-cartes-bois-vallee", JSON.stringify([code]));
      localStorage.setItem("iso2.zeoiso-definition", look);
      localStorage.setItem("iso2.zeoiso-effets", JSON.stringify({ on: false }));
    }, id, code, text, look);
    await page.goto(`http://127.0.0.1:${port}/game-iso2/`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction("document.body.dataset.ready === '1'", { timeout: 90000 });
    await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent!.trim().startsWith("Continuer"))?.click());
    await page.waitForFunction("__iso.scene.mode === 'player'", { timeout: 90000 });
    await wait(12000);
    // to the middle of the city, through everything; only the map is shown (no panel, no small map)
    await page.evaluate(() => {
      const g = globalThis as any, walk = g.__iso.scene.walk, cells = g.__jeu.session.state.placed.flatMap((q: any) => q.cells);
      walk.place(cells.reduce((a: number, q: any) => a + q.x, 0) / cells.length, cells.reduce((a: number, q: any) => a + q.y, 0) / cells.length);
      walk.ground = { level: walk.ground.level, wet: () => false, solids: () => ({ discs: [], boxes: [] }) };
      const map = [...document.querySelectorAll("canvas")].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
      map.id ||= "map";
      const style = document.createElement("style");
      style.textContent = `body * { visibility: hidden !important } #${map.id} { visibility: visible !important }`;
      document.head.append(style);
    });
    for (const zoom of zooms) {
      await page.evaluate((z: number) => (globalThis as any).__iso.client.camera.zoomTo(z), zoom);
      await wait(5000);
      const frames: string[] = [];
      for (const key of ["KeyW", "KeyS"] as const) {
        await page.keyboard.down(key);
        for (const end = performance.now() + seconds * 500; performance.now() < end;) {
          frames.push(`${out}/${look}-${zoom}-${String(frames.length).padStart(3, "0")}.png`);
          await page.screenshot({ path: frames.at(-1) as `${string}.png` });
        }
        await page.keyboard.up(key);
        // no pair across a turn
        frames.push("");
        await wait(500);
      }
      const py = await new Deno.Command("python3", { args: [`${ROOT}agent-tools/checks/pixelShift.py`, `${look} zoom ${zoom}`, ...frames], stderr: "inherit" }).output();
      console.log(new TextDecoder().decode(py.stdout).trim());
      if (!py.success) failed = true;
    }
    await ctx.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
console.log("frames:", out);
Deno.exit(failed ? 1 : 0);
