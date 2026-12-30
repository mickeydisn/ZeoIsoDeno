/**
 * The same walk in a dungeon of the demo: pictures a second, late ones, drawing time and vertical jolts. Server already running.
 * Command: deno run -A --no-lock --no-check agent-tools/display-speed/dungeonWalk.ts <out folder> [url of /demo-dungeon/]
 * Output: one line of figures and dun.png in the folder.
 */
import { launchBrowser, wait } from "../browser-trials/browser.ts";
const [out, url = "http://localhost:8152/demo-dungeon/"] = Deno.args;
if (!out) throw new Error("usage: dungeonWalk.ts <out folder> [url]");
Deno.mkdirSync(out, { recursive: true });
const browser = await launchBrowser({ gpu: true });
const kill = setTimeout(() => { console.log("TIMEOUT"); browser.close(); Deno.exit(1); }, 70000);
const page = await browser.newPage();
page.on("pageerror", (e: any) => console.log("ERR", String(e.message).slice(0, 200)));
await page.setViewport({ width: 1728, height: 1000, deviceScaleFactor: 2 });
await page.goto(`${url}?trial`, { waitUntil: "load" }); await wait(2500);
{
  await page.evaluate(() => (document.querySelector(".main.go.dungeon") ?? document.querySelector(".main.go") as any).click());
  await wait(500);
  await page.evaluate(() => ([...document.querySelectorAll("button")].filter((b) => b.textContent!.includes("Points")).at(-1) as any)?.click());
  await wait(6000);
  await page.evaluate(() => { const b = [...document.querySelectorAll("button.main.go")].find((b) => b.textContent!.includes("parti")) as any; b?.click(); });
  await wait(2500);
  const r = await page.evaluate(async () => {
    const v = (globalThis as any).trial.view, log: number[][] = [];
    if (!v.at) return null;
    const draw = v.draw.bind(v); let took = 0; v.draw = () => { const t = performance.now(); draw(); took = performance.now() - t; };
    const own = v.frame; let t0 = performance.now(), i = 0; const stop = t0 + 9000;
    // walks about by itself: another way each time it is stopped
    const ways = [[0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7], [1, 0], [0, 1], [-1, 0], [0, -1]]; let w = 0, last = { ...v.at };
    await new Promise<void>((done) => { const f = () => { v.herd && (v.herd.arena.hero.life = 99); if (++i % 20 === 0) { if (Math.hypot(v.at.x - last.x, v.at.y - last.y) < 0.4) w = (w + 1) % 8; last = { ...v.at }; } v.way = ways[w]; log.push([performance.now(), v.look.x, v.look.y, v.look.z, v.at.x, v.at.y, v.at.z, v.zoom, took]); performance.now() < stop ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); });
    return log;
  });
  if (!r) { console.log("did not get in", await page.evaluate(() => document.body.innerText.slice(0, 300))); await page.screenshot({ path: `${out}/dun.png` }); }
  else {
  const L = r.slice(30), dt = L.slice(1).map((x, i) => x[0] - L[i][0]), z = L.slice(1).map((x, i) => (x[3] - L[i][3]) * x[7] * 0.87), j = z.slice(1).map((x, i) => Math.abs(x - z[i])), sj = [...j].sort((a, b) => a - b);
  const levels = new Set(L.map((x) => x[6].toFixed(1))).size, far = L.reduce((n, x, i) => i ? n + Math.hypot(x[4] - L[i - 1][4], x[5] - L[i - 1][5]) : 0, 0);
  console.log("pictures/s", (1000 / (dt.reduce((a, b) => a + b) / dt.length)).toFixed(0), "late>25ms", dt.filter((x) => x > 25).length, "draw ms max", Math.max(...L.map((x) => x[8])).toFixed(1), "| tiles", far.toFixed(0), "heights", levels, "| vertical px/picture max", Math.max(...z.map(Math.abs)).toFixed(1), "jolt p99", sj[Math.floor(sj.length * .99)].toFixed(2), "max", Math.max(...j).toFixed(2));
  await page.screenshot({ path: `${out}/dun.png` });
  }
}
clearTimeout(kill); await browser.close();
