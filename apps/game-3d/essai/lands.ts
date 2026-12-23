/**
 * Every way to start a game, by real clicks: three new games, back and "Continuer", a reload, the free game,
 * "Mes parties". Says which land is under the game each time, and puts the three starts side by side.
 *   deno run -A --no-lock lands.ts <port> <folder of pictures>
 */
import puppeteer from "npm:puppeteer-core@23";
import { checker, launch, wait } from "./lib.ts";

const [port, out] = Deno.args;
const { check, fail, finish } = checker("lands");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (x: any) => (console.log("ERREUR", x.message), fail()));
  const shown = () => p.evaluate(() => (globalThis as any).__jeu.worldId().replace("bois-vallee-", ""));
  const click = async (text: string) => {
    await p.waitForFunction((t: string) => [...document.querySelectorAll("button")].some((e: any) => e.textContent.trim() === t && !e.disabled && e.getClientRects().length), { timeout: 90000, polling: 200 }, text);
    const found = await p.evaluateHandle((t: string) => [...document.querySelectorAll("button")].find((e: any) => e.textContent.trim() === t && e.getClientRects().length), text);
    await (found as any).click();
  };
  const title = () => p.waitForFunction(() => [...document.querySelectorAll("button")].some((e: any) => e.textContent.trim() === "Nouvelle partie" && e.getClientRects().length), { timeout: 90000, polling: 200 });
  const shot = (name: string) => p.screenshot({ path: `${out}/${name}.png` as any });
  const back = async () => {
    await wait(500);
    await p.keyboard.press("Escape");
    await click("Sauver et revenir au titre");
    await title();
    await wait(1500);
  };
  await p.goto(`http://127.0.0.1:${port}/game-3d/`, { waitUntil: "domcontentloaded" });
  await title();
  await wait(3000);
  await shot("title-first");

  const codes: string[] = [];
  for (let i = 1; i <= 3; i++) {
    await click("Nouvelle partie");
    await click("Partie normale");
    await p.waitForFunction(() => (document.querySelector(".ng-go") as any)?.disabled === false, { timeout: 90000, polling: 200 });
    await shot(`picker-${i}`);
    const asked = await p.evaluate(() => (document.querySelector(".ng-code") as HTMLInputElement).value);
    const started = Date.now();
    await (await p.$(".ng-go"))!.click();
    await wait(500);
    if (await p.$(".zm-skip")) await (await p.$(".zm-skip"))!.click();
    await p.waitForFunction(() => (globalThis as any).__jeu.session, { timeout: 90000, polling: 200 });
    await wait(9000);
    await shot(`start-${i}`);
    codes.push(await shown());
    check(`new game ${i}: the land chosen is the one played`, codes[i - 1] === asked, { asked, shown: codes[i - 1], ms: Date.now() - started });
    await back();
  }
  check("three new games, three lands", new Set(codes).size === 3, codes);
  await shot("title-after");
  // the far view fills in as the ground around is drawn
  await wait(8000);
  await shot("title-after-late");
  await click("Continuer");
  await wait(2000);
  check("Continuer keeps the last land", await shown() === codes[2], await shown());
  await back();

  await click("Nouvelle partie");
  await click("Tout débloqué (pour tester)");
  await wait(9000);
  await shot("free");
  const free = await shown();
  check("the free game has a land of its own", !codes.includes(free) && free !== "vallee495", free);
  await back();
  check("after the free game, the title is back on the game in progress", await shown() === codes[2], await shown());
  await click("Continuer « Tout débloqué »");
  await wait(2000);
  check("Continuer « Tout débloqué » opens the free land", await shown() === free, await shown());
  await back();

  await p.reload({ waitUntil: "domcontentloaded" });
  await title();
  await wait(3000);
  check("after a reload, the game in progress and its land", await shown() === codes[2], await shown());
  await click("Mes parties");
  await wait(2500);
  await shot("games");
  await (await p.$(`.ng-game[data-code="${codes[0]}"] .ng-play`))!.click();
  await wait(4000);
  check("Mes parties opens the land asked", await shown() === codes[0], await shown());
  await shot("first-again");

  const pictures = [1, 2, 3].map((i) => Deno.readFileSync(`${out}/start-${i}.png`)).map((d) => "data:image/png;base64," + btoa(Array.from(d, (c) => String.fromCharCode(c)).join("")));
  const sheet = await b.newPage();
  await sheet.setViewport({ width: 1928, height: 360 });
  await sheet.setContent(`<body style="margin:0;background:#fff;display:flex;gap:4px">${pictures.map((u) => `<img src="${u}" width="640" height="360">`).join("")}</body>`);
  await wait(800);
  await sheet.screenshot({ path: `${out}/trois-parties.png` as any });
  finish();
} finally {
  await b.close();
}
