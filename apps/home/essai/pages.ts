/**
 * Smoke trial: opens every page of the menu (APP_LINKS) in a browser and lists what goes wrong:
 * an exception of the page, an error in its console, a file it does not find.
 *
 *   deno task pages                        the site must run (deno task start)
 *   deno task pages http://localhost:8101  another address
 *
 * It clicks nothing. The sheet editor itself writes empty entries for new sheets when it opens: check `git status` after.
 * Edge or Chrome: EDGE_PATH, else the usual places.
 */
import puppeteer from "npm:puppeteer-core@23";
import { SERVER_PORT } from "@iso-engine/config/paths.ts";
import { APP_LINKS } from "../../../libs/web/appNav.ts";

const site = Deno.args[0] ?? `http://localhost:${SERVER_PORT}`;
const BROWSERS = [
  Deno.env.get("EDGE_PATH") ?? "",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];
const executablePath = BROWSERS.find((p) => {
  try {
    return p !== "" && Deno.statSync(p).isFile;
  } catch {
    return false;
  }
});
if (!executablePath) throw new Error("no browser found: set EDGE_PATH");

/** Pages that are not in the menu. */
const MORE = ["/home/docs.html", "/home/big-plan.html"];
/** What a page may say without being broken. */
const FINE = /favicon|GPU stall|WebGL.*performance/i;

const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox", "--use-angle=" + (Deno.build.os === "windows" ? "d3d11" : "swiftshader")] });
const queue = [...new Set(["/", ...APP_LINKS.map((a) => a.path), ...MORE])];
let bad = 0;

async function look(path: string) {
  const context = await browser.createBrowserContext(), page = await context.newPage(), found = new Set<string>();
  page.on("pageerror", (e) => found.add(`exception: ${(e as Error).message}`));
  page.on("console", (m) => m.type() === "error" && !FINE.test(m.text() + m.location().url) && found.add(`console: ${m.text()}`));
  page.on("response", (r) => r.status() >= 400 && !FINE.test(r.url()) && found.add(`${r.status()} ${r.url()}`));
  try {
    await page.goto(site + path, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForNetworkIdle({ idleTime: 1500, timeout: 25_000 }).catch(() => {});
    if (!(await page.evaluate(() => document.body.innerText.trim().length + document.querySelectorAll("canvas").length))) found.add("the page is empty");
  } catch (e) {
    found.add((e as Error).message);
  }
  await context.close();
  if (found.size) bad++;
  console.log(found.size ? "WRONG" : "ok   ", path, ...[...found].map((f) => `\n      ${f.slice(0, 220)}`));
}

try {
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let p = queue.shift(); p; p = queue.shift()) await look(p);
  }));
} finally {
  await browser.close();
}
console.log(bad ? `${bad} page(s) with problems` : "Every page opens.");
Deno.exit(bad ? 1 : 0);
