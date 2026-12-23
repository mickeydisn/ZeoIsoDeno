/** The browser of the trials: Edge, its page errors, and the trial's own server. */
import puppeteer from "npm:puppeteer-core@23";
import { startTrial } from "./server.ts";

const EDGE = Deno.env.get("EDGE_PATH") ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
export const PORT = Number(Deno.env.get("PORT") ?? 8123);
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function withPage(view: { width: number; height: number; deviceScaleFactor?: number }, run: (open: (query: string) => Promise<Page>) => Promise<void>) {
  const stop = new AbortController();
  await startTrial(PORT, stop.signal);
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--force_high_performance_gpu", "--enable-gpu", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage();
    await page.setViewport(view);
    page.setDefaultNavigationTimeout(120_000);
    page.on("pageerror", (e) => console.log("PAGE ERROR", String(e)));
    page.on("console", (m) => ["error", "warn"].includes(m.type()) && console.log(m.type(), m.text(), m.location().url ?? ""));
    await run(async (query) => {
      await page.goto(`http://localhost:${PORT}/?${query}`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("body[data-ready]", { timeout: 90_000 });
      return page;
    });
  } finally {
    await browser.close();
    stop.abort();
  }
}
export type Page = Awaited<ReturnType<Awaited<ReturnType<typeof puppeteer.launch>>["newPage"]>>;
