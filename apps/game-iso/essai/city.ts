/**
 * Browser trial of the city on the 2D game page: on 3 maps (3 terrain seeds), a click grows a
 * city with the real buildings, then a picture is taken. Exit code 1 when a page has an error or
 * a city has no building. Look at the pictures.
 *
 *   deno run -A --no-lock apps/game-iso/essai/city.ts [port] [pictures folder]
 */
import puppeteer from "npm:puppeteer-core@23";
import { startServer } from "./lightServer.ts";

const port = Number(Deno.args[0] ?? 8103);
const out = Deno.args[1] ?? Deno.makeTempDirSync({ prefix: "zeoiso-ville-" });
/** Map configs of iso-config/generator-map/, each with its own seed. */
const MAPS = ["default", "default-max", "bois-vallee"];

/** Where Edge is installed (or set the EDGE_PATH variable). */
const EDGE = Deno.env.get("EDGE_PATH") ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const check = (name: string, ok: boolean, info: unknown) => {
  if (!ok) bad++;
  console.log(ok ? "OK  " : "FAIL", name, JSON.stringify(info));
};

const stop = new AbortController();
await startServer(port, stop.signal);
const browser = await puppeteer.launch({ executablePath: EDGE, headless: true });
try {
  for (const name of MAPS) {
    const context = await browser.createBrowserContext(); // a clean browser database
    const page = await context.newPage();
    await page.setViewport({ width: 1600, height: 900 });
    const errors: string[] = [], lines: string[] = [];
    page.on("response", (r) => void (r.status() >= 400 && console.log(r.status(), r.url())));
    page.on("requestfailed", (r) => console.log("request failed", r.url()));
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => (m.type() === "error" && !m.location().url?.endsWith("favicon.ico") ? errors : lines).push(m.text()));
    page.on("workercreated", (w) => w.on("console", (e: unknown) => {
      const m = e as { type(): string; text(): string };
      (m.type() === "error" ? errors : lines).push(m.text());
    }));
    // The trial sends the worker the click itself: keep the worker the page creates.
    await page.evaluateOnNewDocument(() => {
      const Real = globalThis.Worker;
      globalThis.Worker = class extends Real {
        constructor(url: string | URL, options?: WorkerOptions) {
          super(url, options);
          (globalThis as unknown as { __worker: Worker }).__worker = this;
        }
      };
    });
    const buildings = page.waitForResponse((r) => r.url().endsWith("/building-config/api/buildings"), { timeout: 90000 }).catch(() => null);
    await page.goto(`http://127.0.0.1:${port}/game-iso/indexIso.html?map=${name}`, { waitUntil: "load" });
    await buildings; // the worker is ready a little after it has the buildings
    await wait(8000);
    await page.screenshot({ path: `${out}/${name}-before.png` });
    await page.evaluate(() => (globalThis as unknown as { __worker: Worker }).__worker.postMessage({ action: "gridClick", x: 0, y: 0 }));
    console.log(lines.slice(0, 15));
    for (let i = 0; i < 90 && !lines.some((l) => l.includes("[City]")); i++) await wait(1000);
    await wait(4000);
    await page.screenshot({ path: `${out}/${name}-city.png` });
    const city = lines.find((l) => l.includes("[City]")) ?? "no city";
    check(`${name}: a city with buildings`, /\[City\] [1-9]/.test(city), city);
    check(`${name}: no error on the page`, errors.length === 0, errors.slice(0, 3));
    await context.close();
  }
} finally {
  await browser.close();
  stop.abort(); // our own server only
}
console.log(`pictures: ${out}`);
console.log(bad ? `${bad} FAIL` : "ALL GREEN");
Deno.exitCode = bad ? 1 : 0;
