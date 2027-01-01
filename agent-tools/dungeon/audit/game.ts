/**
 * The dungeon games in a headless browser: an own read-only server on a free port, the page with ?trial, places started by script.
 * Command: imported by scenes.ts and panels.ts. Output: a `Site` (server), open pages, and the helpers of inpage.js in them.
 */
import { Application } from "https://deno.land/x/oak/mod.ts";
import { fromFileUrl } from "jsr:@std/path@1";
import { launchBrowser, wait } from "../../shared/browser.ts";
import { freePort } from "../../shared/server.ts";
import type { Place } from "../../../apps/demo-dungeon/web/js/meta/places.ts";

export { wait };
export const ROOT = fromFileUrl(new URL("../../../", import.meta.url));
const HERE = fromFileUrl(new URL("./", import.meta.url));

export interface Site {
  url: string;
  // deno-lint-ignore no-explicit-any
  browser: any;
  close(): Promise<void>;
}
export interface View {
  width: number;
  height: number;
  phone?: boolean;
}
export const DESKTOP: View = { width: 960, height: 640 };

/** The game served on 127.0.0.1 only (its routes only read), and one headless browser. */
export async function openSite(): Promise<Site> {
  Deno.chdir(ROOT);
  const { demoDungeonRouter } = await import("../../../apps/demo-dungeon/serve.ts");
  const app = new Application(), stop = new AbortController(), port = freePort();
  app.use(demoDungeonRouter.routes());
  await new Promise<void>((ready) => {
    app.addEventListener("listen", () => ready());
    app.listen({ hostname: "127.0.0.1", port, signal: stop.signal });
  });
  const browser = await launchBrowser({ gpu: true, protocolTimeout: 120_000 });
  return {
    url: `http://127.0.0.1:${port}/demo-dungeon/?trial`,
    browser,
    close: async () => (await browser.close(), stop.abort()),
  };
}

export class Game {
  readonly errors: string[] = [];
  // deno-lint-ignore no-explicit-any
  private constructor(readonly page: any, private url: string) {
    page.on("pageerror", (e: Error) => this.errors.push(String(e.message).slice(0, 200)));
    // deno-lint-ignore no-explicit-any
    page.on("console", (m: any) => m.type() === "error" && this.errors.push(String(m.text()).slice(0, 200)));
  }

  /** A page of its own, with nothing kept from another visit; all places are open, no sound. */
  static async open(site: Site, view: View = DESKTOP): Promise<Game> {
    const context = await site.browser.createBrowserContext(), page = await context.newPage();
    await page.setViewport({ width: view.width, height: view.height, ...(view.phone && { isMobile: true, hasTouch: true }) });
    await page.evaluateOnNewDocument(() => {
      if (!localStorage.getItem("demo-dungeon:config")) localStorage.setItem("demo-dungeon:config", JSON.stringify({ sound: false, all: true }));
    });
    const game = new Game(page, site.url);
    await game.load();
    return game;
  }

  async load(): Promise<void> {
    await this.page.goto(this.url, { waitUntil: "domcontentloaded", timeout: 90_000 });
    await this.page.waitForFunction("!!window.trial", { timeout: 90_000, polling: 200 });
    for (const file of [`${HERE}../../panels/look.js`, `${HERE}inpage.js`]) await this.page.evaluate(await Deno.readTextFile(file));
    await wait(300);
  }

  // deno-lint-ignore no-explicit-any
  ask = (code: string): Promise<any> => this.page.evaluate(code);
  until = (code: string, ms = 45_000): Promise<unknown> => this.page.waitForFunction(code, { timeout: ms, polling: 150 });

  /** A place of one of the five games, made and walked into. `third`: seen from behind. */
  async place(place: Place, seed = 7, third = false): Promise<void> {
    const time = place.game === "mission" || place.game === "fire" ? "night" : "day";
    const pick = { size: "small", relief: "rough", level: "normal", time, seed, ...(third && { third: true }) };
    await this.ask(`trial.ui.create(${JSON.stringify(place)}, ${JSON.stringify(pick)})`);
    await this.enter();
  }
  /** What is being made is waited for, shown whole, and gone into. */
  async enter(): Promise<void> {
    await this.until("!trial.ui.ready.hidden", 90_000);
    await this.ask("trial.view.skip(); trial.ui.start()");
    await wait(600);
  }
}
