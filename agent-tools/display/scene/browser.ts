/** The browser of the drawing trial: its page errors, and the trial's own server. */
import type puppeteer from "npm:puppeteer-core@23";
import { launchBrowser, wait } from "../../shared/browser.ts";
import { startTrial } from "./server.ts";

export const PORT = Number(Deno.env.get("PORT") ?? 8123);
export { wait };

export async function withPage(view: { width: number; height: number; deviceScaleFactor?: number }, run: (open: (query: string) => Promise<Page>) => Promise<void>) {
  const stop = new AbortController();
  await startTrial(PORT, stop.signal);
  const browser = await launchBrowser({ gpu: true, args: ["--force_high_performance_gpu"] });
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
