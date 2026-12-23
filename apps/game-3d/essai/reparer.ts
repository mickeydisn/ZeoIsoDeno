/**
 * Browser trial: every repair button of the game's windows is CLICKED with the mouse, then the state is read.
 *   deno run -A reparer.ts <port> <shots folder>          (serveur.ts already running)
 * What the trial gives itself: a new game at age 2 (tutorial skipped), a full bag, buildings put already built,
 * the game's time pushed by ticks; age 7, every research and two stations on laid rails for the trains; one part marked found.
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8110", out = "."] = Deno.args;
const { check, finish, fail } = checker("reparer");
const browser = await launch();
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  page.on("pageerror", (e: any) => (console.log("PAGE ERROR", e.message), fail()));
  const js = (code: string) => page.evaluate(code) as Promise<any>;
  const clickText = (text: string) =>
    page.evaluate((t: string) => ([...document.querySelectorAll("button")].find((x) => x.textContent?.trim() === t && (x as HTMLElement).offsetParent) as HTMLElement | undefined)?.click(), text);
  /** A real click of the mouse on the button of `scope` with this text; says if it was there. */
  async function press(scope: string, text: string): Promise<boolean> {
    const at = await page.evaluate((scope: string, text: string) => {
      const el = [...document.querySelectorAll(`${scope} button`)].find((x) => x.textContent?.trim() === text && (x as HTMLElement).offsetParent) as HTMLElement | undefined;
      el?.scrollIntoView({ block: "nearest" });
      const r = el?.getBoundingClientRect();
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    }, scope, text);
    check(`button "${text}" is there`, !!at);
    if (at) await page.mouse.click(at.x, at.y);
    await wait(900);
    return !!at;
  }
  const tick = (seconds: number) => js(`(() => { for (let i = 0; i < ${seconds * 4}; i++) globalThis.__jeu.session.dispatch({ type: 'tick', dt: 0.25 }); })()`);
  const why = (id: number) => js(`globalThis.__why(${id})`);
  const sheet = async (id: number) => (await js(`globalThis.__jeu.hud.openDepot(${id})`), await wait(1200));
  const shut = async () => (await page.keyboard.press("Escape"), await wait(600));
  const mini = () => js("(() => { const e = document.querySelector('.mp-mini'); return !!e && e.getClientRects().length > 0; })()");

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
  // given: age 2, a full bag, a cutter and a campfire already built beside the player, no hut
  await js(`(async () => { const j = globalThis.__jeu, s = j.session.state, R = j.rules; s.age = 2;
    s.inventory = { size: 40, slots: ['wood', 'stone', 'fiber', 'rope', 'plank'].map((id) => ({ id, n: 200 })) };
    const x = Math.round(s.player.x) + 4, y = Math.round(s.player.y) - 2;
    globalThis.__put = (build, dx, dy) => { const s = j.session.state, p = { id: s.nextId++, build, x: x + dx, y: y + dy, r: 0, cells: [[0,0],[1,0],[0,1],[1,1]].map(([a, b]) => ({ x: x + dx + a, y: y + dy + b })), built: true, progress: 1, store: [], input: [], worker: null, supply: null }; s.placed.push(p); return p.id; };
    globalThis.__put('campfire', -3, 0);
    globalThis.__cut = globalThis.__put(R.builds.find((b) => b.workshop?.in[0]?.id === 'stone').id, 0, 0);
    j.session.dispatch({ type: 'tick', dt: 1 }); })()`);
  await js("globalThis.__why = () => document.querySelector('.jeu-bag .health')?.textContent ?? ''");
  await wait(1500);

  // 1. no bed: "Poser une hutte" puts a hut in hand; placed, somebody comes and takes the post
  check("small map shown with no window", await mini());
  await sheet(await js("globalThis.__cut"));
  check("small map hidden while the sheet is open", !(await mini()));
  console.log("state before:", await why(0));
  if (await press(".jeu-bag", "Poser une hutte")) {
    check("a hut is in hand", await js("globalThis.__jeu.tool?.kind") === "build", await js("globalThis.__jeu.tool?.id"));
    await shut();
    check("small map back after closing", await mini());
  }
  const huts = () => js("globalThis.__jeu.session.state.placed.filter((p) => globalThis.__jeu.rules.builds.find((b) => b.id === p.build)?.houses).length");
  await js("globalThis.__jeu.pickBuild(globalThis.__jeu.tool?.id ?? 'hut')");
  for (const [x, y] of [[420, 430], [380, 300], [850, 520], [300, 560]]) {
    if (await huts()) break;
    await page.mouse.move(x, y);
    await wait(600);
    await page.mouse.down();
    await wait(2500);
    await page.mouse.up();
    await wait(600);
  }
  check("hut placed by the mouse", await huts() > 0, await js("globalThis.__jeu.session.state.placed.map((p) => p.build + ' ' + p.built)"));
  await page.keyboard.press("Escape");
  // given: the site finished at once if the held click did not finish it, then time
  await js("globalThis.__jeu.session.state.placed.forEach((p) => { p.built = true; p.progress = 1; delete p.due; })");
  for (let i = 0; i < 20 && !(await js("globalThis.__jeu.session.state.citizens.some((z) => z.job === globalThis.__cut)")); i++) await tick(15);
  check("a worker arrives and takes the post", await js("globalThis.__jeu.session.state.citizens.some((z) => z.job === globalThis.__cut)"), await js("globalThis.__jeu.session.state.citizens"));
  await sheet(await js("globalThis.__cut"));
  console.log("state after the worker:", await why(0));
  check("the red reason changed: nobody is no longer said", !(await why(0)).includes("Personne ne travaille"));
  await page.screenshot({ path: `${out}/1-habitant.png` as `${string}.png` });

  // 1b. somebody free: "Ajouter un habitant" must send one at once
  for (let i = 0; i < 20 && !(await js("globalThis.__jeu.session.state.citizens.some((z) => z.job === null)")); i++) await tick(15);
  await shut();
  await sheet(await js("globalThis.__cut"));
  const crew = () => js("globalThis.__jeu.session.state.citizens.filter((z) => z.job === globalThis.__cut).length");
  if (await press(".jeu-bag", "Ajouter un habitant")) {
    await tick(2);
    check("a second worker has the job", await crew() === 2, await js("globalThis.__jeu.session.state.citizens.map((z) => [z.job, z.why?.code])"));
  }

  // 2. no trail: the button takes the path tool; a drag lays the trail
  const trailText = await js("[...document.querySelectorAll('.jeu-bag .bx-change.fix')].map((b) => b.textContent).join()");
  console.log("button now:", trailText);
  if (trailText === "Tracer un sentier" && await press(".jeu-bag", "Tracer un sentier")) {
    check("the path tool is in hand", await js("globalThis.__jeu.tool?.kind") === "path");
    await shut();
    const n = await js("Object.keys(globalThis.__jeu.session.state.paths).length");
    await js("globalThis.__jeu.setTool({ kind: 'path' })");
    await page.mouse.move(520, 420);
    await page.mouse.down();
    await page.mouse.move(760, 420, { steps: 12 });
    await page.mouse.up();
    await wait(900);
    check("a trail is laid", await js("Object.keys(globalThis.__jeu.session.state.paths).length") > n);
    await page.keyboard.press("Escape");
  } else check("a trail button shows when there is no trail", false, trailText);

  // 3. switched off: "Rallumer"
  await js("globalThis.__jeu.session.dispatch({ type: 'configure', id: globalThis.__cut, set: { off: true } })");
  await tick(2);
  await sheet(await js("globalThis.__cut"));
  if (await press(".jeu-bag", "Rallumer")) check("switched on again", await js("!globalThis.__jeu.session.state.placed.find((p) => p.id === globalThis.__cut).conf?.off"));
  await shut();

  // 4. empty entrance: "Remplir" from the bag (given: trails all around, a reserve)
  await js(`(() => { const j = globalThis.__jeu, s = j.session.state, c = s.placed.find((p) => p.id === globalThis.__cut);
    globalThis.__put(j.rules.builds.find((b) => b.role === 'depot').id, 0, 4);
    for (let i = -8; i < 8; i++) for (const dy of [2, 3]) s.paths[(c.x + i) + ',' + (c.y + dy)] = true;
    c.input = []; j.session.dispatch({ type: 'tick', dt: 1 }); })()`);
  await tick(20);
  await js("globalThis.__jeu.session.state.placed.find((p) => p.id === globalThis.__cut).input = []");
  await tick(1);
  await sheet(await js("globalThis.__cut"));
  console.log("state:", await why(0));
  if (await press(".jeu-bag", "Remplir")) check("the entrance holds stone", await js("globalThis.__jeu.session.state.placed.find((p) => p.id === globalThis.__cut).input.some((x) => x.id === 'stone' && x.n > 0) || globalThis.__jeu.session.state.placed.find((p) => p.id === globalThis.__cut).cycle !== undefined"));
  await shut();

  // 5. town: "Poser une hutte" arms a ghost site (the order's "Donner" is clicked by city.ts)
  await js("globalThis.__jeu.session.state.placed = globalThis.__jeu.session.state.placed.filter((p) => !globalThis.__jeu.rules.builds.find((b) => b.id === p.build)?.houses)");
  await js("globalThis.__jeu.session.state.citizens = []");
  await page.$eval('.dk-btn[data-window="city"]', (e: any) => e.click());
  await wait(1500);
  check("small map hidden while the town is open", !(await mini()));
  const placed = await js("globalThis.__jeu.session.state.placed.length");
  if (await press(".dk-root", "Poser une hutte")) {
    check("the town window leaves the way", await js("!document.querySelector('.dk-panel')?.getClientRects().length"));
    for (const [x, y] of [[420, 430], [380, 300], [850, 520], [300, 560]]) {
      await page.mouse.move(x, y);
      await wait(600);
      await page.mouse.down();
      await wait(200);
      await page.mouse.up();
      await wait(900);
      console.log("state said:", await js("document.querySelector('.jeu-msg')?.textContent"));
      if (await js("globalThis.__jeu.session.state.placed.length") > placed) break;
    }
    check("a hut site is laid", await js("globalThis.__jeu.session.state.placed.length") > placed);
  }
  check("small map back after the town", await mini());

  // 6. trains (given: age 7, rails, two stations)
  await js(`(() => { const j = globalThis.__jeu, s = j.session.state; s.age = 7; s.unlocks = j.rules.unlocks.map((u) => u.id);
    s.inventory = { size: j.rules.items.length, slots: j.rules.items.map((i) => ({ id: i.id, n: 200 })) };
    const x = Math.round(s.player.x) - 6, y = Math.round(s.player.y) + 8;
    for (let i = 0; i < 14; i++) s.paths[(x + i) + ',' + y] = 'rail';
    globalThis.__says = [j.session.dispatch({ type: 'rail', op: 'station', x, y, name: 'Camp' }), j.session.dispatch({ type: 'rail', op: 'station', x: x + 13, y, name: 'Mine' })]; })()`);
  await wait(900);
  check("two stations given", await js("globalThis.__jeu.session.state.rail?.stations.length") === 2, await js("globalThis.__says"));
  await page.$eval('.dk-btn[data-window="trains"]', (e: any) => e.click());
  await wait(1200);
  if (await press(".dk-root", "Poser un train")) check("a train is there", await js("globalThis.__jeu.session.state.rail.trains.length") === 1, await js("document.querySelector('.dk-msg').textContent"));
  if (await press(".dk-root .dk-next", "Faire la navette")) check("the train has its line", await js("globalThis.__jeu.session.state.rail.trains[0].stops.length") === 2);
  await page.screenshot({ path: `${out}/3-trains.png` as `${string}.png` });
  await page.$eval(".dk-close", (e: any) => e.click());

  // 7. book (given: the first part of the capsule marked found)
  const name = await js("(() => { const j = globalThis.__jeu, p = j.rules.parts[0]; j.session.state.found = { ...(j.session.state.found ?? {}), [p.id]: 1 }; return p.name; })()");
  await page.$eval('.dk-btn[data-window="book"]', (e: any) => e.click());
  await wait(1200);
  check("the found card shows its name", await js(`[...document.querySelectorAll('.bk-card:not(.unknown) b')].some((b) => b.textContent === ${JSON.stringify(name)})`), name);
  await page.screenshot({ path: `${out}/4-livre.png` as `${string}.png` });
} catch (e) {
  console.log("STOPPED", (e as Error).message);
  fail();
} finally {
  await browser.close();
  finish();
}
