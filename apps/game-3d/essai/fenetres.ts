/**
 * Browser trial of the game's windows (research, production, map, book, town, trains, a building): a game at age 7
 * with a small broken chain, a picture of each window, the words it shows at opening, and the bar of tools left free.
 *   deno run -A fenetres.ts <port> <shots folder>          (serveur.ts already running)
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8110", out = "."] = Deno.args;
const { check, finish, fail } = checker("fenetres");
const browser = await launch();
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
page.on("pageerror", (e: any) => (console.log("PAGE ERROR", e.message), fail()));
const js = (code: string) => page.evaluate(code) as Promise<any>;
const clickText = (text: string) =>
  page.evaluate((t: string) => ([...document.querySelectorAll("button")].find((x) => x.textContent?.trim() === t && (x as HTMLElement).offsetParent) as HTMLElement | undefined)?.click(), text);

/** The words with a letter that are really seen in `sel` (not scrolled away, not covered). */
const words = (sel: string) => js(`(() => {
  const root = document.querySelector('${sel}'), seen = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    for (const m of n.textContent.matchAll(/\\S+/g)) {
      if (!/\\p{L}/u.test(m[0])) continue;
      const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const q = r.getClientRects()[0]; if (!q) continue;
      const at = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
      if (at && (at === n.parentElement || n.parentElement.contains(at))) seen.push(m[0]);
    }
  }
  for (const s of root.querySelectorAll('select')) if (s.offsetParent && s.getBoundingClientRect().top < innerHeight) seen.push(...(s.selectedOptions[0]?.textContent ?? '').split(/\\s+/).filter((w) => /\\p{L}/u.test(w)));
  return seen.length;
})()`) as Promise<number>;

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
// age 7, half of the researches, a little of each item; a quarry without a reserve near, a cutter without stone, rails
await js(`(() => { const j = globalThis.__jeu, s = j.session.state, R = j.rules; s.age = 7;
  s.unlocks = R.unlocks.filter((u) => (u.age ?? 1) <= 2).map((u) => u.id);
  if (s.unlocks.length === 0 || s.unlocks.length === R.unlocks.length) s.unlocks = R.unlocks.slice(0, 8).map((u) => u.id);
  s.inventory = { size: 40, slots: R.items.slice(0, 12).map((i) => ({ id: i.id, n: 40 })) };
  const x = Math.round(s.player.x) + 6, y = Math.round(s.player.y);
  const put = (def, dx, dy) => { const p = { id: s.nextId++, build: def.id, x: x + dx, y: y + dy, r: 0, cells: [{ x: x + dx, y: y + dy }], built: true, progress: 1, store: [], input: [], worker: null, supply: null }; s.placed.push(p); return p; };
  put(R.builds.find((b) => b.extractor) ?? R.builds.find((b) => b.role === 'post'), 0, 0);
  globalThis.__cutter = put(R.builds.find((b) => b.workshop?.out.some((o) => o.id === 'cutstone')) ?? R.builds.find((b) => b.workshop), 3, 0).id;
  for (let i = 0; i < 12; i++) s.paths[(x + i) + ',' + (y + 5)] = 'rail';
  j.session.dispatch({ type: 'rail', op: 'station', x, y: y + 5, name: 'Camp' });
  j.session.dispatch({ type: 'rail', op: 'station', x: x + 11, y: y + 5, name: 'Mine' });
  j.session.dispatch({ type: 'tick', dt: 1 }); })()`);
await wait(2500);

const counts: Record<string, number> = {};
async function look(name: string, sel: string, open: () => Promise<unknown>, close: () => Promise<unknown>) {
  await open();
  await wait(1500);
  const there = await js(`!!document.querySelector('${sel}')?.getClientRects().length`);
  check(`${name} opens`, there);
  if (there) {
    counts[name] = await words(sel);
    // nothing of the window under the bar of tools
    const under = await js(`(() => { const bar = document.querySelector('.jeu-hotbar'); if (!bar?.getClientRects().length) return ''; const b = bar.getBoundingClientRect(), w = document.querySelector('${sel}').getBoundingClientRect();
      if (!(w.left < b.right && b.left < w.right && w.top < b.bottom && b.top < w.bottom)) return '';
      const at = document.elementFromPoint((Math.max(w.left, b.left) + Math.min(w.right, b.right)) / 2, (Math.max(w.top, b.top) + Math.min(w.bottom, b.bottom)) / 2);
      return bar.contains(at) ? 'bar over the window' : ''; })()`);
    check(`${name}: not covered by the bar`, !under, under);
    await page.screenshot({ path: `${out}/${name}.png` as `${string}.png` });
  }
  await close();
  await wait(500);
}
const key = (k: any) => () => page.keyboard.press(k);
const dock = (id: string) => () => page.$eval(`.dk-btn[data-window="${id}"]`, (e: any) => e.click());
const esc = () => page.$eval(".dk-close", (e: any) => e.click());
await look("savoir", ".zr-panel", key("KeyT"), () => page.$eval(".zr-x", (e: any) => e.click()));
await look("production", ".jeu-flows", key("KeyP"), key("KeyP"));
await look("carte", ".dk-panel", key("KeyM"), esc);
await look("livre", ".dk-panel", dock("book"), esc);
await look("ville", ".dk-panel", dock("city"), esc);
await look("trains", ".dk-panel", dock("trains"), esc);
await look("batiment", ".jeu-bag .right, .jeu-bag", () => js("globalThis.__jeu.hud.openDepot(globalThis.__cutter)"), key("KeyE"));
console.log("WORDS", JSON.stringify(counts));
await browser.close();
finish();
