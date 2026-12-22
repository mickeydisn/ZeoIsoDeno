/** Browser trial of the player's screens. deno run -A ecrans.ts <group> [port] [shots folder] (serveur.ts already running). */
import { checker, launch, wait } from "./lib.ts";

const [group = "start", port = "8110", shots = "."] = Deno.args;
const { check, finish, fail } = checker(group);
const browser = await launch();
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 860 });
page.on("pageerror", (e: any) => (console.log("PAGE ERROR", e.message), fail()));
const url = `http://localhost:${port}/game-3d/`;
const shot = (name: string) => page.screenshot({ path: `${shots}/${name}.png` as `${string}.png` });
const click = (sel: string) => page.$eval(sel, (e: any) => e.click());
const clickText = (text: string) =>
  page.evaluate((t: string) => {
    const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.trim() === t && (x as HTMLElement).offsetParent);
    b?.click();
    return !!b;
  }, text);
const text = (sel: string) => page.$eval(sel, (e: any) => e.textContent ?? "");
const js = (code: string) => page.evaluate(code);

async function title() {
  await page.goto(url, { waitUntil: "load" });
  await page.waitForSelector(".zm-title:not([hidden])", { timeout: 120000 });
}

/** Title -> new game -> difficulty -> story skipped -> in the world. */
async function newGame(difficulty = "normal", name = "Zed") {
  await title();
  await clickText("Nouvelle partie");
  await clickText("Partie normale");
  await clickText("Oui, recommencer");
  await page.waitForSelector(".ng-panel", { visible: true });
  await click(`.ng-card[data-id="${difficulty}"]`);
  await page.$eval(".ng-name", (e: any, n: any) => (e.value = n), name);
  await click(".ng-go");
  await click(".zm-skip");
  await page.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player' && !globalThis.__w3d.busy", { timeout: 90000 });
  await wait(1500);
}

const groups: Record<string, () => Promise<void>> = {
  async start() {
    await title();
    await js("localStorage.clear()");
    await title();
    await clickText("Nouvelle partie");
    await clickText("Partie normale");
    await page.waitForSelector(".ng-panel", { visible: true });
    check("4 difficulty cards", (await page.$$(".ng-card")).length === 4);
    await click('.ng-card[data-id="hard"]');
    await page.$eval(".ng-name", (e: any) => (e.value = "Zed"));
    await shot("start-new");
    await click(".ng-go");
    await click(".zm-skip");
    await page.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player'", { timeout: 90000 });
    await wait(2000);
    check("difficulty in the state", await js("globalThis.__jeu.session.state.difficulty") === "hard");
    await js("globalThis.__jeu.session.save()");
    await title();
    check("where I was", (await text(".zm-meta")).includes("Zed"), await text(".zm-meta"));
    await shot("start-where");
    await js("Object.keys(localStorage).filter(k => k.startsWith('zeoiso-partie')).forEach(k => localStorage.setItem(k, '{broken'))");
    await title();
    check("damaged save screen", !!(await page.$(".er-box")));
    await shot("start-damaged");
  },
  async day() {
    await title();
    await js("localStorage.clear()");
    await newGame("normal");
    check("simple at the start: no weather, no needs", !(await page.$(".ds-weather")) && !(await page.$(".ds-need")));
    await click('.ds-speed[data-speed="0"]');
    const t0 = await js("globalThis.__jeu.session.state.time") as number;
    await wait(1500);
    check("pause stops the time", await js("globalThis.__jeu.session.state.time") === t0);
    await click('.ds-speed[data-speed="4"]');
    await wait(2000);
    const t1 = await js("globalThis.__jeu.session.state.time") as number;
    check("x4 goes faster", t1 - t0 > 4, t1 - t0);
    await js("(() => { const s = globalThis.__jeu.session.state; s.age = 4; s.needs = { food: 0.3, sleep: 1, warmth: 0.8, at: 1e9 }; })()");
    await wait(600);
    check("needs shown at a later age", (await page.$$(".ds-need")).length === 3);
    await shot("day");
  },
  async build() {
    await title();
    await js("localStorage.clear()");
    await newGame("easy");
    check("first minutes: no dock button", !(await page.$(".dk-btn")));
    await js(`(() => { const j = globalThis.__jeu, s = j.session.state; s.age = 3; s.unlocks.push(...j.rules.unlocks.filter(u => u.effects.stamp).map(u => u.id)); })()`);
    await wait(800);
    await click('.dk-btn[data-window="plans"]');
    await wait(300);
    check("plans window", !!(await page.$(".pl-capture")));
    await click(".pl-capture");
    await wait(600);
    check("quarter captured (or refused with words)", !!(await page.$(".pl-use")) || (await text(".dk-msg")).length > 0, await text(".dk-panel"));
    await shot("build-plans");
    await click(".dk-close");
    check("closed", !(await page.$(".pl-capture")));
  },
  async map() {
    await title();
    await js("localStorage.clear()");
    await newGame("easy");
    await js(`(() => { const j = globalThis.__jeu, s = j.session.state; s.age = 7; s.unlocks.push(...j.rules.unlocks.filter(u => u.effects.towns).map(u => u.id)); })()`);
    await wait(1500);
    await page.keyboard.press("KeyM");
    await wait(600);
    check("map opens with M", !!(await page.$(".mp-frame svg")), await text(".dk-dock"));
    await shot("map");
    await click(".dk-close");
    await wait(300);
    await shot("map-mini");
    await page.keyboard.press("KeyL");
    await wait(600);
    check("book opens with L", !!(await page.$(".bk-card")));
    await shot("book");
  },
  async launch() {
    await title();
    await js("localStorage.clear()");
    await newGame("easy");
    // fixture: the data of ages 4-9 is written elsewhere
    await js(`(() => { const j = globalThis.__jeu, s = j.session.state; j.rules.launch = { seconds: 30, needs: [{ id: 'wood', n: 5 }] };
      s.ended = { time: 4000, figures: { ages: { 1: 600 }, time: 4000, made: 1200, bestPerMin: 42, people: 30, buildings: 55, parts: 6, relics: 3, trades: 9, objectives: 12, handCrafts: 80 } };
      s.film = [{ t: 100, age: 1, builds: [['a', 0, 0]] }, { t: 4000, age: 9, builds: [['a', 0, 0], ['b', 6, 3], ['c', 2, 8]] }]; })()`);
    await wait(900);
    check("end screen", !!(await page.$(".ln-continue")), await text(".ln-end"));
    await shot("launch-end");
    await click(".ln-continue");
    await wait(400);
    await click('.dk-btn[data-window="launch"]');
    await wait(400);
    await shot("launch-window");
  },
};

await groups[group]();
await browser.close();
finish();
