/**
 * Browser trial: a trail dragged with the mouse goes round what is in the way, and says so when no way exists.
 *   deno run -A contour.ts <port> <shots folder>          (serveur.ts already running)
 * Given by the trial: a new game (tutorial skipped), a wall of built woodpiles beside the player, then a closed ring.
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8110", out = "."] = Deno.args;
const { check, finish, fail } = checker("contour");
const browser = await launch();
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  page.on("pageerror", (e: any) => (console.log("PAGE ERROR", e.message), fail()));
  const js = (code: string) => page.evaluate(code) as Promise<any>;
  const clickText = (text: string) =>
    page.evaluate((t: string) => ([...document.querySelectorAll("button")].find((x) => x.textContent?.trim() === t && (x as HTMLElement).offsetParent) as HTMLElement | undefined)?.click(), text);
  await page.goto(`http://localhost:${port}/game-3d/`, { waitUntil: "load" });
  await page.waitForSelector(".zm-title:not([hidden])", { timeout: 120000 });
  await js("localStorage.clear()");
  await clickText("Nouvelle partie");
  await clickText("Partie normale");
  await page.waitForSelector(".ng-go:not([disabled])", { timeout: 60000 });
  await page.$eval(".ng-go", (e: any) => e.click());
  await page.$eval(".zm-skip", (e: any) => e.click());
  await page.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player' && !globalThis.__w3d.busy", { timeout: 90000 });
  await wait(1500);
  await clickText("Passer le tuto");
  await wait(1000);
  check("first minutes: no town button", !(await page.$('.dk-btn[data-window="city"]')));

  const screen = (t: { x: number; y: number }) => js(`(() => { const w = globalThis.__w3d, k = w.world.tileShift / 2, x = ${t.x} + k, z = ${t.y} + k,
    V = w.camera.position.constructor, v = new V(x, w.world.groundAt(x, z)?.y ?? 0, z).project(w.camera), r = document.querySelector('canvas').getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; })()`);
  // a row of free ground beside the player: two ends 8 tiles apart, seen on the screen
  const at = await js(`(() => { const j = globalThis.__jeu, s = j.session.state, w = globalThis.__w3d, k = w.world.tileShift / 2;
    const seen = (x, y) => { const V = w.camera.position.constructor, v = new V(x + k, w.world.groundAt(x + k, y + k)?.y ?? 0, y + k).project(w.camera), r = document.querySelector('canvas').getBoundingClientRect();
      return document.elementFromPoint(r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height)?.tagName === 'CANVAS'; };
    const free = (x, y) => !j.works.blocked([{ x, y }]) && !s.placed.some((p) => p.cells.some((c) => c.x === x && c.y === y));
    const px = Math.round(s.player.x), py = Math.round(s.player.y);
    for (let dy = 0; dy < 8; dy++) for (const y of [py + dy, py - dy]) for (let x = px - 9; x < px + 2; x++) {
      let ok = seen(x, y) && seen(x + 8, y);
      for (let a = 0; a <= 8 && ok; a++) for (let b = -3; b <= 3; b++) ok = ok && free(x + a, y + b);
      if (ok) return { x, y };
    } return null; })()`);
  check("free ground found", !!at, at);
  const { x, y } = at;
  const put = (cells: [number, number][]) => js(`(() => { const j = globalThis.__jeu, s = j.session.state, b = j.rules.builds.find((q) => q.role === 'depot');
    for (const [a, c] of ${JSON.stringify(cells)}) s.placed.push({ id: s.nextId++, build: b.id, x: ${x} + a, y: ${y} + c, r: 0, cells: [{ x: ${x} + a, y: ${y} + c }], built: true, progress: 1, store: [], input: [], worker: null, supply: null }); })()`);
  const paths = () => js("Object.keys(globalThis.__jeu.session.state.paths)") as Promise<string[]>;
  async function drag(name: string) {
    await js("globalThis.__jeu.setTool({ kind: 'path' })");
    const a = await screen({ x, y }), b = await screen({ x: x + 8, y });
    await page.mouse.move(a.x, a.y);
    await wait(900);
    await page.mouse.down();
    await wait(600);
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await wait(1500);
    await page.screenshot({ path: `${out}/${name}.png` as `${string}.png` });
    await page.mouse.up();
    await wait(900);
    await js("globalThis.__jeu.setTool(null)");
  }

  // 1. a wall across: the trail goes round it
  await put([[4, -1], [4, 0], [4, 1]]);
  await wait(900);
  await drag("1-contour");
  const laid = new Set(await paths());
  check("both ends are joined", laid.has(`${x},${y}`) && laid.has(`${x + 8},${y}`), [...laid].join(" "));
  check("nothing laid on the wall", ![-1, 0, 1].some((c) => laid.has(`${x + 4},${y + c}`)));

  // 2. the end closed in: no way, said, nothing laid
  await js("globalThis.__jeu.session.state.paths = {}");
  await put([[7, -1], [7, 0], [7, 1], [9, -1], [9, 0], [9, 1], [8, -1], [8, 1]]);
  await wait(900);
  await drag("2-pas-de-chemin");
  const said = await js("document.querySelector('.jeu-msg')?.textContent ?? ''");
  check("no way: one short sentence", said === "Pas de chemin possible.", said);
  check("no way: nothing laid", (await paths()).length === 0, await paths());

  // 3. the town window shows pictures
  await wait(500);
  await page.$eval('.dk-btn[data-window="city"]', (e: any) => e.click());
  await wait(1500);
  check("conditions as pictures", !!(await page.$(".dk-ask img")));
  await page.screenshot({ path: `${out}/3-ville.png` as `${string}.png` });
} catch (e) {
  console.log("STOPPED", (e as Error).message);
  fail();
} finally {
  await browser.close();
  finish();
}
