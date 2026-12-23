/**
 * Four pictures of the living network a second apart, then its frames per second:
 *   SHOTS=<folder> deno run -A --no-lock apps/game-iso2/essai/network/shots.ts
 */
import puppeteer from "npm:puppeteer-core@23";
import { startNetworkTrial } from "./server.ts";

const EDGE = Deno.env.get("EDGE_PATH") ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = Number(Deno.env.get("PORT") ?? 8128), SHOTS = Deno.env.get("SHOTS") ?? ".", wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// deno-lint-ignore no-explicit-any
type Trial = { trial: any };

// Edge's profile may still be busy when puppeteer deletes it: the run is over, it must not hang the browser slot
addEventListener("unhandledrejection", (e) => e.preventDefault());

const stop = new AbortController();
await startNetworkTrial(PORT, stop.signal);
const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--force_high_performance_gpu", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900 });
  page.on("pageerror", (e) => console.log("PAGE ERROR", String(e)));
  page.on("console", (m) => ["error", "warn"].includes(m.type()) && console.log(m.type(), m.text()));
  const open = async (query: string) => {
    await page.goto(`http://localhost:${PORT}/?${query}`, { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.waitForSelector("body[data-ready]", { timeout: 60_000 });
    await wait(4000);
  };
  // FOLK=1: 200 people by day, the fire by night, rain and snow, then the frames per second
  if (Deno.env.get("FOLK")) {
    for (const [name, query] of [["folk-day", "zoom=1&x=4&y=2&season=2"], ["folk-night", "zoom=1.6&x=3&y=3&night&season=3&snow=0.6"], ["folk-rain", "zoom=1&x=4&y=2&season=0&rain=0.8&fog=0.8"]]) {
      await open(`${query}&folk=200`);
      await page.screenshot({ path: `${SHOTS}/${name}.png` });
    }
    await open("zoom=0.55&x=5&y=3&folk=200&season=1");
    await page.evaluate(() => (globalThis as unknown as Trial).trial.scene.send("stats", { on: true }));
    await wait(8000);
    const got = await page.evaluate(() => (globalThis as unknown as Trial).trial.stats.slice(1));
    const mean = (k: string) => Math.round(got.reduce((a: number, s: Record<string, number>) => a + s[k], 0) / got.length * 100) / 100;
    console.log(`200 people: fps ${mean("fps")} (worst ${Math.max(...got.map((s: Record<string, number>) => s.worst))} ms) | sprites ${mean("sprites")} ms | drawn ${got.at(-1)?.drawn}`);
    await browser.close().catch(() => {});
    stop.abort();
    Deno.exit(0);
  }
  // RAMP=1: only the full train on the ramp, standing, then running
  if (Deno.env.get("RAMP")) {
    await open("zoom=0.55&x=4&y=8&hill&freeze");
    await page.screenshot({ path: `${SHOTS}/ramp-far.png` });
    await page.goto(`http://localhost:${PORT}/?zoom=0.55&x=4&y=8&hill`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("body[data-ready]", { timeout: 60_000 });
    for (let i = 1; i <= 2; i++) {
      await wait(1100);
      await page.screenshot({ path: `${SHOTS}/ramp-moving-${i}.png` });
    }
    await browser.close().catch(() => {});
    stop.abort();
    Deno.exit(0);
  }
  await open("zoom=1&x=4&y=4");
  for (let i = 1; i <= 4; i++) {
    await page.screenshot({ path: `${SHOTS}/live-${i}.png` });
    await wait(1000);
  }
  await open("zoom=1&x=6&y=8&hill");
  await page.screenshot({ path: `${SHOTS}/live-hill.png` });
  await open("zoom=0.55&x=6&y=12");
  await page.evaluate(() => (globalThis as unknown as Trial).trial.scene.send("stats", { on: true }));
  await wait(9000);
  await page.screenshot({ path: `${SHOTS}/live-whole.png` });
  const got = await page.evaluate(() => {
    const { stats, missing, failures, report } = (globalThis as unknown as Trial).trial;
    return { stats: stats.slice(1), missing, failures, report: report() };
  });
  const mean = (k: string) => Math.round(got.stats.reduce((a: number, s: Record<string, number>) => a + s[k], 0) / got.stats.length * 100) / 100;
  console.log(`fps ${mean("fps")} (worst ${Math.max(...got.stats.map((s: Record<string, number>) => s.worst))} ms) | worker ms: ground ${mean("ground")} sprites ${mean("sprites")} items ${mean("items")} | drawn ${got.stats.at(-1)?.drawn}`);
  console.log("page:", JSON.stringify(got.report));
  console.log("labels without a sheet:", got.missing.join(" ") || "none", "| failures:", got.failures.join(" ") || "none");
} finally {
  await browser.close().catch(() => {});
  stop.abort();
}
Deno.exit(0);
