/**
 * Browser trial: a road follows the mouse (a U, a loop, erasing), then crosses a river, narrow and wide.
 *   deno run -A libre.ts <port> <shots folder>          (serveur.ts already running)
 * Given by the trial: a new game (tutorial skipped); for the river: the bridge and street researches, wood and stone, the player set on the bank.
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8110", out = "."] = Deno.args;
const { check, finish, fail } = checker("libre");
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
  // always the same valley, with its river
  await page.$eval(".ng-code", (e: any) => (e.value = "V-7K4M2P", e.dispatchEvent(new Event("change"))));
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
  const free = `const j = globalThis.__jeu, s = j.session.state, w = globalThis.__w3d, k = w.world.tileShift / 2;
    const seen = (x, y) => { const V = w.camera.position.constructor, v = new V(x + k, w.world.groundAt(x + k, y + k)?.y ?? 0, y + k).project(w.camera), r = document.querySelector('canvas').getBoundingClientRect();
      const a = r.left + (v.x + 1) / 2 * r.width, b = r.top + (1 - v.y) / 2 * r.height; return a > 90 && a < 1080 && b > 90 && b < 620 && document.elementFromPoint(a, b)?.tagName === 'CANVAS'; };
    const wet = (x, y) => j.works.groundOf([{ x, y }])?.dry === false;
    const free = (x, y) => !wet(x, y) && !j.works.blocked([{ x, y }]) && !s.placed.some((p) => p.cells.some((c) => c.x === x && c.y === y));
    const px = Math.round(s.player.x), py = Math.round(s.player.y);`;
  const paths = () => js("Object.keys(globalThis.__jeu.session.state.paths)") as Promise<string[]>;
  async function drag(name: string, points: number[][], button: "left" | "right" = "left") {
    const a = await screen({ x: points[0][0], y: points[0][1] });
    await page.mouse.move(a.x, a.y);
    await wait(700);
    await page.mouse.down({ button });
    await wait(300);
    for (const [x, y] of points.slice(1)) {
      const b = await screen({ x, y });
      await page.mouse.move(b.x, b.y, { steps: 25 });
      await wait(250);
    }
    await wait(700);
    await page.screenshot({ path: `${out}/${name}.png` as `${string}.png` });
    await page.mouse.up({ button });
    await wait(700);
  }

  // 1. a U drawn with the mouse stays a U
  const at = await js(`(() => { ${free} for (let d = 0; d < 9; d++) for (const y of [py + d, py - d]) for (let x = px - 9; x < px + 3; x++) {
    let ok = seen(x, y) && seen(x + 6, y) && seen(x, y + 4) && seen(x + 6, y + 4);
    for (let a = 0; a <= 6 && ok; a++) for (let b = 0; b <= 4; b++) ok = ok && free(x + a, y + b);
    if (ok) return { x, y }; } return null; })()`);
  check("free ground found", !!at, at);
  const { x, y } = at, has = (l: string[], a: number, b: number) => l.includes(`${x + a},${y + b}`);
  await page.keyboard.press("KeyC");
  await wait(500);
  if (!await js("globalThis.__jeu.tool?.kind === 'path'")) await js("globalThis.__jeu.setTool({ kind: 'path' })");
  await drag("1-u", [[x, y], [x, y + 4], [x + 6, y + 4], [x + 6, y]]);
  let laid = await paths();
  check("the U is laid as drawn", has(laid, 0, 2) && has(laid, 3, 4) && has(laid, 6, 1) && !has(laid, 3, 0), laid.join(" "));
  check("no more tiles than the U", laid.length <= 17, laid.length);
  await drag("2-boucle", [[x + 6, y], [x, y]]);
  laid = await paths();
  check("closed into a loop", has(laid, 3, 0) && laid.length <= 22, laid.length);
  await drag("3-efface", [[x + 2, y + 4], [x + 4, y + 4]], "right");
  laid = await paths();
  check("the right button erases only what it goes over", !has(laid, 3, 4) && has(laid, 0, 4) && has(laid, 6, 4), laid.length);

  // 2. over the river
  const bank = await js(`(() => { ${free} let best = null;
    for (let x = px - 60; x < px + 60; x++) for (let y = py - 60; y < py + 60; y++) for (const [ux, uy] of [[1, 0], [0, 1]]) {
      const c = (n, m) => [x + ux * n + uy * m, y + uy * n + ux * m];
      let n = 2; while (n < 14 && wet(...c(n, 0))) n++;
      if (n < 5 || n > 12) continue;
      let ok = true; for (const m of [-1, 0, 1]) ok = ok && [0, 1, n, n + 1].every((q) => free(...c(q, m)));
      const d = Math.hypot(x - px, y - py); if (ok && (!best || d < best.d)) best = { a: c(0, 0), b: c(n + 1, 0), n: n - 2, d }; }
    return best; })()`);
  check("a river to cross", !!bank, bank);
  await js(`(() => { const j = globalThis.__jeu, s = j.session.state; s.paths = {}; s.bridges = {}; s.player.x = ${bank.a[0]}; s.player.y = ${bank.a[1]};
    const k = globalThis.__w3d.world.tileShift / 2; globalThis.__w3d.player.pos.x = ${bank.a[0]} + k; globalThis.__w3d.player.pos.z = ${bank.a[1]} + k; })()`);
  await wait(3000);
  // the river is wider than the view: the wheel, as a player does
  await page.mouse.move(640, 300);
  for (let i = 0; i < 12; i++) await page.mouse.wheel({ deltaY: 240 }), await wait(80);
  await wait(1500);
  await drag("4-sans-pont", [bank.a, bank.b]);
  const said = await js("document.querySelector('.jeu-msg')?.textContent ?? ''");
  check("without the research: says what to look for", /pont/i.test(said) && !(await paths()).length, said);
  await js(`(() => { const s = globalThis.__jeu.session.state; s.unlocks.push('pont'); s.inventory.slots = [{ id: 'wood', n: 20 }, { id: 'wood', n: 20 }]; })()`);
  await wait(500);
  await drag("5-pont-trace", [bank.a, bank.b]);
  const bridges = await js("Object.keys(globalThis.__jeu.session.state.bridges).length");
  check("the bridge is laid", bridges === bank.n, `${bridges} of ${bank.n}`);
  await wait(1500);
  await page.screenshot({ path: `${out}/6-pont.png` as `${string}.png` });
} catch (e) {
  console.log("STOPPED", (e as Error).message);
  fail();
} finally {
  await browser.close();
  finish();
}
