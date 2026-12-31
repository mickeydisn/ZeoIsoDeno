/**
 * Is the scrolling even? Walks and runs a save in headless Chrome and reads, for each picture, where the land and the
 * player are drawn against where the camera is: the error of rounding, and what is left of the time of the pictures.
 * Command: deno run -A --no-lock --no-check --config deno.json agent-tools/display-speed/scroll.ts <save.json>
 *          [--look=extra,light] [--zoom=1] [--go=run-up,walk-up,run-side,run-slant] [--seconds=3] [--effects] [--worker=<kept worker.js>] [--keep=<file>]
 *          [--mood={snow:1,season:3}] (forces the sky: rain, snow, fog, night, season, hour)
 * Output: a line per case, px of the page: `step` of the land each picture, `uneven` its distance from an even move (sd, max),
 * `rounding` the drawn place against the camera's, `player` his place on the screen (sd), then what a picture costs.
 * --keep writes the drawing worker served now, --worker serves one kept before: the two are measured in the same minute.
 */
import { fromFileUrl } from "jsr:@std/path@1";
import { canvasRatio, DEFINITIONS } from "../../iso-game/page/definition.ts";
import { LEVEL_PX } from "../../libs/engine/iso/view.ts";
import { launchBrowser, wait } from "../browser-trials/browser.ts";

const ROOT = fromFileUrl(new URL("../..", import.meta.url));
const option = (name: string, or: string) => Deno.args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? or;
const save = Deno.args.find((a) => !a.startsWith("--"));
if (!save) throw new Error("usage: scroll.ts <save.json> [--look=] [--zoom=] [--go=] [--seconds=] [--effects] [--worker=] [--keep=]");
const looks = option("look", "extra,light").split(","), zooms = option("zoom", "1").split(",").map(Number), seconds = Number(option("seconds", "3"));
const gos = option("go", "run-up,walk-up,run-side,run-slant").split(","), effects = Deno.args.includes("--effects");
const KEYS: Record<string, ("KeyW" | "KeyD")[]> = { up: ["KeyW"], side: ["KeyD"], slant: ["KeyW", "KeyD"] };

const file = JSON.parse(Deno.readTextFileSync(save)), kept = file.save ?? file.content.save, text = typeof kept === "string" ? kept : JSON.stringify(kept);
const id = JSON.parse(text).world.id as string, code = id.replace(/^bois-vallee-/, "");

/** Told after each picture: its time, the land and the player as drawn, and the land by the camera, px of the page. */
const PROBE = `{
  const p = this.picture, w = p.window, v = this.view, per = w ? screen.zoom / v.zoom : p.ratio, [cx, cy] = w?.whole ?? w?.from ?? [0, 0], k = w ? p.page.canvas.width / w.span[0] : 1;
  const [ax, ay] = (p.slide ?? [0, 0]).map((n) => n / k), on = p.slide && this.palette ? (n) => n : (n) => Math.round(n * k) / k, f = this.sprites.feet;
  const X = f && screen.x(f.x - .5, f.y - .5) - cx + ax, Y = f && screen.y(f.x - .5, f.y - .5, f.z) - cy + ay, who = f && (w ? [on(X), on(Y)] : [X, Y]);
  self.postMessage({ action: "probe", at: [now, (screen.ox - cx + ax) / per, (screen.oy - cy + ay) / per, p.css.w / 2 - (v.x - v.y) * 32 * v.zoom, p.css.h / 2 + ((v.x + v.y) * 16 + v.z * ${LEVEL_PX}) * v.zoom, who ? who[0] / per : 0, who ? who[1] / per : 0] });
}`;
const HOOK = /(times\w*\.mark\(\);\s*this\.present\(\);)/;

const l = Deno.listen({ hostname: "127.0.0.1", port: 0 }), port = (l.addr as Deno.NetAddr).port;
l.close();
const server = new Deno.Command(Deno.execPath(), { cwd: ROOT, args: ["run", "-A", "--no-lock", "--no-check", "--config", "deno.json", "agent-tools/browser-trials/serveur.ts", ROOT, String(port)], stdout: "null", stderr: "null" }).spawn();
const sd = (s: number[]) => {
  const m = s.reduce((a, v) => a + v, 0) / s.length;
  return Math.sqrt(s.reduce((a, v) => a + (v - m) ** 2, 0) / s.length);
};
const f2 = (v: number) => v.toFixed(2);

let browser: Awaited<ReturnType<typeof launchBrowser>> | undefined;
try {
  for (let i = 0; ; i++) {
    if (await fetch(`http://127.0.0.1:${port}/game-iso2/`).then((r) => r.body?.cancel().then(() => r.ok), () => false)) break;
    if (i > 80) throw new Error("the server did not start");
    await wait(500);
  }
  const url = `http://127.0.0.1:${port}/game-iso2/sceneWorker.ts`, own = option("worker", ""), worker = own ? Deno.readTextFileSync(own) : await (await fetch(url)).text();
  if (option("keep", "")) Deno.writeTextFileSync(option("keep", ""), worker);
  if (!HOOK.test(worker)) throw new Error("the drawing moved: HOOK finds nothing in sceneDrawer.ts");
  const sky = option("mood", ""), hooked = worker.replace(HOOK, (all) => all + PROBE);
  const probed = sky ? hooked.replace(/(list\w*)\.apply\(change, \w+\);?/, (all, list) => `${all};${list}.mood = { ...${list}.mood, ...${sky} };`) : hooked;
  if (sky && probed === hooked) throw new Error("the drawing moved: the sky is not forced");
  browser = await launchBrowser({ timeout: 120000, gpu: true, protocolTimeout: 240000 });
  for (const look of looks) {
    const definition = DEFINITIONS.find((d) => d.id === look);
    if (!definition) throw new Error(`unknown look ${look}`);
    const ctx = await browser.createBrowserContext(), page = await ctx.newPage();
    await page.setViewport({ width: 1728, height: 1000, deviceScaleFactor: 2 });
    page.on("pageerror", (e) => console.log("page error:", String(e).slice(0, 200)));
    await page.setRequestInterception(true);
    page.on("request", (r) => {
      if (!new URL(r.url()).pathname.endsWith("/sceneWorker.ts")) return void r.continue();
      r.respond({ status: 200, contentType: "text/javascript", headers: { "Cross-Origin-Embedder-Policy": "require-corp", "Cross-Origin-Opener-Policy": "same-origin" }, body: probed });
    });
    await page.evaluateOnNewDocument((id: string, code: string, text: string, look: string, on: boolean) => {
      const W = Worker, g = globalThis as any;
      g.__probe = [], g.__stats = [], g.__workers = [];
      g.Worker = class extends W {
        constructor(...a: any[]) {
          super(...(a as [any]));
          g.__workers.push(this);
          this.addEventListener("message", (e: any) => {
            if (e.data?.action === "probe") g.__probe.push(e.data.at);
            if (e.data?.action === "stats") g.__stats.push(e.data);
            if (e.data?.action === "failed") console.error(e.data.message);
          });
        }
      };
      if (sessionStorage.getItem("scroll")) return;
      sessionStorage.setItem("scroll", "1");
      localStorage.clear();
      localStorage.setItem(`iso2.zeoiso-partie-${id}-1`, text);
      localStorage.setItem("iso2.zeoiso-carte-bois-vallee", code);
      localStorage.setItem("iso2.zeoiso-cartes-bois-vallee", JSON.stringify([code]));
      localStorage.setItem("iso2.zeoiso-definition", look);
      localStorage.setItem("iso2.zeoiso-effets", JSON.stringify({ on }));
    }, id, code, text, look, effects);
    await page.goto(`http://127.0.0.1:${port}/game-iso2/`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction("document.body.dataset.ready === '1'", { timeout: 90000 });
    await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent!.trim().startsWith("Continuer"))?.click());
    await page.waitForFunction("__iso.scene.mode === 'player'", { timeout: 90000 });
    await wait(12000);
    const middle = await page.evaluate(() => {
      const g = globalThis as any, walk = g.__iso.scene.walk, cells = g.__jeu.session.state.placed.flatMap((q: any) => q.cells);
      walk.ground = { level: walk.ground.level, wet: () => false, solids: () => ({ discs: [], boxes: [] }) };
      g.__workers.forEach((w: any) => String(w) && w.postMessage({ action: "stats", on: true }));
      return ["x", "y"].map((k) => cells.reduce((a: number, q: any) => a + q[k], 0) / cells.length);
    });
    for (const zoom of zooms) {
      for (const go of gos) {
        const [pace, way] = go.split("-"), keys = [...(pace === "run" ? ["ShiftLeft" as const] : []), ...KEYS[way]];
        await page.evaluate((x: number, y: number, z: number) => {
          const g = globalThis as any;
          g.__iso.scene.walk.place(x, y), g.__iso.client.camera.zoomTo(z);
        }, middle[0], middle[1], zoom);
        await wait(3500);
        for (const k of keys) await page.keyboard.down(k);
        // the camera has caught up with him
        await wait(1200);
        await page.evaluate(() => ((globalThis as any).__probe.length = 0, (globalThis as any).__stats.length = 0, 0));
        await wait(seconds * 1000);
        const { probe, stats } = await page.evaluate(() => ({ probe: (globalThis as any).__probe as number[][], stats: (globalThis as any).__stats as Record<string, number>[] }));
        for (const k of keys) await page.keyboard.up(k);
        if (probe.length < 20) {
          console.log(`${look} zoom ${zoom} ${go}: only ${probe.length} pictures`);
          continue;
        }
        // along the way he goes; an even move: the mean speed of the pictures around, by their time
        const axis = way === "side" ? 1 : 2, along = probe.map((p) => p[axis]), camera = probe.map((p) => p[axis + 2]), t = probe.map((p) => p[0]);
        const uneven = (s: number[]) => s.slice(10, -10).map((_, j) => {
          const i = j + 10, speed = (s[i + 10] - s[i - 10]) / (t[i + 10] - t[i - 10]);
          return s[i] - s[i - 1] - speed * (t[i] - t[i - 1]);
        });
        const steps = along.slice(1).map((v, i) => v - along[i]), drawn = uneven(along), asked = uneven(camera), late = t.slice(1).filter((v, i) => v - t[i] > 25).length;
        const top = (s: number[]) => f2(Math.max(...s.map(Math.abs))), mean = (k: string) => f2(stats.reduce((a, s) => a + (Number(s[k]) || 0), 0) / Math.max(1, stats.length));
        console.log(`${look} zoom ${zoom} ${go}: ${probe.length} pictures, ${late} late | uneven sd ${f2(sd(drawn))} max ${top(drawn)} (camera alone sd ${f2(sd(asked))} max ${top(asked)})` +
          ` | rounding max ${f2(Math.max(...along.map((v, i) => Math.abs(v - camera[i]))))} | player sd ${f2(sd(probe.map((p) => p[5])))},${f2(sd(uneven(probe.map((p) => p[6]))))} | drawn ${mean("drawn")} baked ${mean("baked")} MB ${mean("screenMB")} | ms a second of the worker ${mean("spent")}`);
        console.log("   steps", steps.slice(20, 40).map(f2).join(" "));
      }
    }
    await ctx.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
Deno.exit(0);
