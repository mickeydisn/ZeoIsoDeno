/** Shared helpers of the browser trials of the 2D page: Edge without a window, checks, errors of the page. */
import puppeteer from "npm:puppeteer-core@23";

const EDGE = Deno.env.get("EDGE_PATH") ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
export const URL_GAME = `http://localhost:${Deno.env.get("PORT") ?? "8105"}/game-iso/indexIso.html`;
export const SHOTS = Deno.env.get("SHOTS") ?? Deno.makeTempDirSync({ prefix: "game-iso-" });

export const VIEWS = {
  desktop: { width: 1280, height: 720 },
  phone: { width: 390, height: 800, hasTouch: true, isMobile: true, deviceScaleFactor: 1 },
};

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const launch = () => puppeteer.launch({ executablePath: EDGE, headless: true });

let failed = 0;
export function check(name: string, ok: boolean, info: unknown = "") {
  if (!ok) failed++;
  console.log(ok ? "OK  " : "FAIL", name, info === "" ? "" : JSON.stringify(info));
}
export function finish() {
  console.log(failed ? `${failed} FAILED` : "ALL GOOD", "- screenshots:", SHOTS);
  if (failed) Deno.exitCode = 1;
}

/** A page with its own storage; its console errors are kept in `errors`. */
export async function openPage(browser: Awaited<ReturnType<typeof launch>>, view: keyof typeof VIEWS) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport(VIEWS[view]);
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !(m.location().url ?? "").endsWith("/apps/menu-3d.json")) errors.push(`${m.text()} ${m.location().url ?? ""}`);
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  const touch = view === "phone";
  /** A tap (touch) or a click on the first element of `selector`. */
  const press = async (selector: string) => {
    const element = await page.waitForSelector(selector, { visible: true, timeout: 15_000 });
    if (touch) await element!.tap();
    else await element!.click();
    await wait(250);
  };
  /** A tap or a click at a point of the window. */
  const pressAt = async (x: number, y: number) => {
    if (touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await wait(400);
  };
  const shot = (name: string) => page.screenshot({ path: `${SHOTS}/${view}-${name}.png` });
  const load = async () => {
    await page.goto(URL_GAME, { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.waitForSelector("body[data-ready]", { timeout: 90_000 });
    await wait(2500);
  };
  return { context, page, errors, press, pressAt, shot, load };
}
export type Session = Awaited<ReturnType<typeof openPage>>;
