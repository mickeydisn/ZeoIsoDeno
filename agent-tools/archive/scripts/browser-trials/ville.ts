/**
 * Browser trial of STORY_001 6.6: the City editor's preview, replay forward and back, variations. Nothing is saved
 * (no config button is pressed).
 *   deno run -A --no-lock ville.ts     (server of serveur.ts)
 */
import { check, finish, launch, openPage, URL_GAME, wait } from "./outils.ts";

const browser = await launch();
const s = await openPage(browser, "desktop");
await s.page.goto(new URL("/generator-city/", URL_GAME).href, { waitUntil: "domcontentloaded" });
await s.page.waitForSelector("#map");
await wait(8000);

const picture = () => s.page.$eval("#map", (c) => (c as HTMLCanvasElement).toDataURL());
const info = () => s.page.$eval("#rpInfo", (e) => e.textContent ?? "");
const steps = () => s.page.$eval("#rpSlider", (e) => Number((e as HTMLInputElement).max));

const terrain = await picture();
const box = (await (await s.page.$("#map"))!.boundingBox())!;
await s.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
for (let i = 0; i < 60 && await steps() === 0; i++) await wait(1000);
await wait(3000);
check("a tap grows a city (preview)", await steps() > 0 && terrain !== await picture(), await steps());
await s.shot("07-city");

await s.press("#rpLast");
await wait(800);
const last = await picture();
await s.press("#rpFirst");
await wait(800);
const first = await picture();
check("replay: first step differs from the last", first !== last);
await s.press("#rpNext");
await s.press("#rpNext");
await wait(500);
const forward = await info();
await s.press("#rpPrev");
await wait(500);
check("replay forward and back", forward !== await info(), [forward, await info()]);
await s.press("#rpLast");
await wait(500);

await s.page.$eval("#secVariations", (e) => (e as HTMLDetailsElement).open = true);
await s.press("#btnVariations");
for (let i = 0; i < 120 && (await s.page.$$("#variations > *")).length < 6; i++) await wait(1000);
check("variations: the 6 places around", (await s.page.$$("#variations > *")).length === 6, (await s.page.$$("#variations > *")).length);
await s.shot("07-variations");

check("no console error", s.errors.length === 0, s.errors.slice(0, 8));
await browser.close();
finish();
