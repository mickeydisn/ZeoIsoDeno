/** What the screen trials share: the browser page and a few player moves. Arguments: <group> [port] [shots folder]. */
import { checker, launch, wait } from "./lib.ts";

export { wait };
export const [group = "start", port = "8110", shots = "."] = Deno.args;
export const { check, finish, fail } = checker(group);
export const browser = await launch();
export const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 860 });
page.on("pageerror", (e: any) => (console.log("PAGE ERROR", e.message, String(e.stack).split("\n").slice(0, 8).join(" | ")), fail()));
export const url = `http://localhost:${port}/game-3d/`;
export const shot = (name: string) => page.screenshot({ path: `${shots}/${name}.png` as `${string}.png` });
export const click = (sel: string) => page.$eval(sel, (e: any) => e.click());
export const clickText = (text: string) =>
  page.evaluate((t: string) => {
    const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.trim() === t && (x as HTMLElement).offsetParent);
    b?.click();
    return !!b;
  }, text);
export const text = (sel: string) => page.$eval(sel, (e: any) => e.textContent ?? "");
export const js = (code: string) => page.evaluate(code);
export const playing = () => page.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player' && !globalThis.__w3d.busy", { timeout: 90000 });

export async function title() {
  await page.goto(url, { waitUntil: "load" });
  await page.waitForSelector(".zm-title:not([hidden])", { timeout: 120000 });
}

/** Title -> new game -> difficulty -> story skipped -> in the world. */
export async function newGame(difficulty = "normal", name = "Zed") {
  await title();
  await clickText("Nouvelle partie");
  await clickText("Partie normale");
  await page.waitForSelector(".ng-panel", { visible: true });
  await click(`.ng-card[data-id="${difficulty}"]`);
  await page.$eval(".ng-name", (e: any, n: any) => (e.value = n), name);
  await page.waitForSelector(".ng-go:not([disabled])", { timeout: 60000 });
  await click(".ng-go");
  await click(".zm-skip");
  await playing();
  await wait(1500);
}

/** Puts the game at age `age` with every research, and much of every item in the bag. */
export const advance = (age: number) => js(`(() => { const j = globalThis.__jeu, s = j.session.state; s.age = ${age}; s.unlocks = j.rules.unlocks.map(u => u.id); s.inventory = { size: j.rules.items.length, slots: j.rules.items.map(i => ({ id: i.id, n: 500 })) }; })()`);
