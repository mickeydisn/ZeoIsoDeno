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
  const said = () => js("document.querySelector('.jeu-msg')?.textContent ?? ''");
  const crew = () => js("globalThis.__jeu.session.state.citizens.filter((z) => z.job === globalThis.__cut).length");
  /** Where a tile is on the screen. */
  const screen = (t: { x: number; y: number }) => js(`(() => { const w = globalThis.__w3d, k = w.world.tileShift / 2, x = ${t.x} + k, z = ${t.y} + k,
    V = w.camera.position.constructor, v = new V(x, w.world.groundAt(x, z)?.y ?? 0, z).project(w.camera), r = document.querySelector('canvas').getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; })()`);
  /** Holds the left button from a tile to another, slowly: the game reads the mouse once per frame. */
  async function drag(from: { x: number; y: number }, to: { x: number; y: number }) {
    const a = await screen(from);
    await page.mouse.move(a.x, a.y);
    await wait(900);
    check("the drag starts on the ground", await js(`document.elementFromPoint(${a.x}, ${a.y})?.tagName`) === "CANVAS");
    await page.mouse.down();
    await wait(600);
    const b = await screen(to);
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await wait(1200);
    await page.mouse.up();
    await wait(900);
  }
  const tick = (seconds: number) => js(`(() => { for (let i = 0; i < ${seconds * 4}; i++) globalThis.__jeu.session.dispatch({ type: 'tick', dt: 0.25 }); })()`);
  const why = (id: number) => js(`globalThis.__why(${id})`);
  const sheet = async (id: number) => (await js(`globalThis.__jeu.hud.openDepot(${id})`), await wait(1200));
  // never Escape blindly: with nothing open it opens the pause menu, which covers every later click
  const shut = async () => (await js("(() => { globalThis.__jeu.setTool(null); globalThis.__jeu.hud.closePanel(); })()"), await wait(600));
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
  // the hut is put by the mouse in a straight, free line with the workshop (above, below or right), on the ground of the screen
  const spots = await js(`(() => { const j = globalThis.__jeu, s = j.session.state, w = globalThis.__w3d, c = s.placed.find((p) => p.id === globalThis.__cut);
    const taken = new Set(s.placed.flatMap((p) => p.cells.map((t) => t.x + ',' + t.y)));
    const free = (x, y) => !taken.has(x + ',' + y) && !j.works.blocked([{ x, y }]);
    const seen = (x, y) => { const k = w.world.tileShift / 2, V = w.camera.position.constructor, v = new V(x + k, w.world.groundAt(x + k, y + k)?.y ?? 0, y + k).project(w.camera), r = document.querySelector('canvas').getBoundingClientRect();
      return document.elementFromPoint(r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height)?.tagName === 'CANVAS'; };
    const out = [];
    for (let d = 5; d < 13; d++) for (const [ux, uy] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) for (const side of [0, 1]) {
      const at = { x: c.x + ux * d + (uy ? side : 0), y: c.y + uy * d + (ux ? side : 0) };
      let ok = seen(at.x, at.y);
      for (let a = 0; a < 2 && ok; a++) for (let b = 0; b < 2; b++) ok = ok && free(at.x + a, at.y + b);
      for (let n = 1; n <= d + 1 && ok; n++) { const x = c.x + ux * n + (uy ? side : 0), y = c.y + uy * n + (ux ? side : 0); ok = seen(x, y) && (n < 2 || n >= d || free(x, y)); }
      if (ok) out.push(at);
    }
    return out.slice(0, 5); })()`);
  check("free places for the hut", spots.length > 0, spots);
  for (const spot of spots) {
    if (await huts()) break;
    const q = await screen(spot);
    await page.mouse.move(q.x, q.y);
    await wait(900);
    await page.mouse.down();
    await wait(2500);
    await page.mouse.up();
    await wait(600);
  }
  check("hut placed by the mouse", await huts() > 0, await js("globalThis.__jeu.session.state.placed.map((p) => p.build + ' ' + p.built)"));
  await shut();
  // given: the site finished at once if the held click did not finish it, then time
  await js("globalThis.__jeu.session.state.placed.forEach((p) => { p.built = true; p.progress = 1; delete p.due; })");
  for (let i = 0; i < 20 && !(await js("globalThis.__jeu.session.state.citizens.some((z) => z.job === globalThis.__cut)")); i++) await tick(15);
  check("somebody comes to live in the hut", await js("globalThis.__jeu.session.state.citizens.length > 0"), await js("globalThis.__jeu.session.state.citizens"));
  await sheet(await js("globalThis.__cut"));
  console.log("state after the worker:", await why(0));
  check("the red reason changed: nobody is no longer said", !(await why(0)).includes("Personne ne travaille"));
  await page.screenshot({ path: `${out}/1-habitant.png` as `${string}.png` });

  // 2. no trail: the button takes the path tool; a drag with the mouse lays the trail, the worker comes, the red goes
  const paths = () => js("Object.keys(globalThis.__jeu.session.state.paths).length");
  const trail = await js("[...document.querySelectorAll('.jeu-bag .bx-change.fix')].map((b) => b.textContent).join()");
  check("the button says to lay a trail", trail === "Tracer un sentier", trail);
  if (await press(".jeu-bag", "Tracer un sentier")) {
    check("the sheet closes, the path tool is in hand", await js("globalThis.__jeu.tool?.kind === 'path' && !document.querySelector('.jeu-bag').getClientRects().length"));
    // the straight line between the two walls that face each other
    const [from, to] = await js(`(() => { const s = globalThis.__jeu.session.state, R = globalThis.__jeu.rules;
      const hut = s.placed.find((p) => R.builds.find((b) => b.id === p.build)?.houses), c = s.placed.find((p) => p.id === globalThis.__cut);
      const near = hut.cells.flatMap((a) => c.cells.map((b) => [a, b])).filter(([a, b]) => a.x === b.x || a.y === b.y)
        .sort((p, q) => Math.abs(p[0].x - p[1].x) + Math.abs(p[0].y - p[1].y) - Math.abs(q[0].x - q[1].x) - Math.abs(q[0].y - q[1].y))[0];
      if (!near) return [null, null];
      const [a, b] = near, step = { x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) };
      return [{ x: a.x + step.x, y: a.y + step.y }, { x: b.x - step.x, y: b.y - step.y }]; })()`);
    check("the two buildings face each other", !!from);
    const n = await paths();
    await drag(from ?? { x: 0, y: 0 }, to ?? { x: 0, y: 0 });
    check("a trail is laid by the drag", await paths() > n, { from, to, said: await said() });
    await page.screenshot({ path: `${out}/2-sentier.png` as `${string}.png` });
    await shut();
    for (let i = 0; i < 20 && !(await crew()); i++) await tick(15);
    check("the worker comes by the trail", await crew() === 1, await js("globalThis.__jeu.session.state.citizens.map((z) => [z.job, z.why?.code])"));
    await sheet(await js("globalThis.__cut"));
    const now = await why(0);
    console.log("state after the trail:", now);
    check("the red about the people and the trail is gone", !/Personne ne travaille|Pas de sentier/.test(now), now);
    await page.screenshot({ path: `${out}/3-ouvrier.png` as `${string}.png` });
    await shut();
  }

  // 2b. somebody free (given: stone in the workshop and a second citizen): "Ajouter un habitant" sends him at once
  await js(`(() => { const s = globalThis.__jeu.session.state, c = s.placed.find((p) => p.id === globalThis.__cut); c.input = [{ id: 'stone', n: 12 }]; c.conf = { ...c.conf, crew: 1 };
    s.citizens = [...s.citizens.filter((z) => z.job === c.id).slice(0, 1), { ...s.citizens[0], id: 900, name: 'Bis', job: null, phase: 'idle', why: null, carry: null }]; })()`);
  await tick(1);
  console.log("state free:", await js("JSON.stringify(globalThis.__jeu.session.state.citizens.map((z) => [z.job, z.phase, z.why?.code]))"));
  await sheet(await js("globalThis.__cut"));
  if (await press(".jeu-bag", "Ajouter un habitant")) {
    await tick(10);
    check("a second worker has the job", await crew() === 2, await js("globalThis.__jeu.session.state.citizens.map((z) => [z.job, z.why?.code])"));
  }
  await shut();

  // 3. switched off: "Rallumer"
  await js("globalThis.__jeu.session.dispatch({ type: 'configure', id: globalThis.__cut, set: { off: true } })");
  await tick(2);
  await sheet(await js("globalThis.__cut"));
  if (await press(".jeu-bag", "Rallumer")) check("switched on again", await js("!globalThis.__jeu.session.state.placed.find((p) => p.id === globalThis.__cut).conf?.off"));
  await shut();

  // 4. empty entrance: "Remplir" from the bag (given: trails all around, a reserve, a relay with its porter)
  await js(`(() => { const j = globalThis.__jeu, s = j.session.state, c = s.placed.find((p) => p.id === globalThis.__cut);
    globalThis.__put(j.rules.builds.find((b) => b.role === 'depot').id, 0, 4);
    for (let i = -8; i < 8; i++) for (const dy of [2, 3]) s.paths[(c.x + i) + ',' + (c.y + dy)] = true;
    const relay = globalThis.__put(j.rules.builds.find((b) => b.role === 'relay').id, 3, 4);
    s.citizens.push({ ...s.citizens[0], id: 901, name: 'Porteur', job: relay, phase: 'work', why: null, carry: null });
    c.input = []; j.session.dispatch({ type: 'tick', dt: 1 }); })()`);
  await tick(20);
  await js("globalThis.__jeu.session.state.placed.find((p) => p.id === globalThis.__cut).input = []");
  await tick(1);
  // given: the player stands beside the workshop (the bag fills from close by only)
  await js("(() => { const w = globalThis.__w3d, c = globalThis.__jeu.session.state.placed.find((p) => p.id === globalThis.__cut), k = w.world.tileShift / 2; w.player.pos.x = c.x + k, w.player.pos.z = c.y - 1 + k; })()");
  await wait(1500);
  await sheet(await js("globalThis.__cut"));
  console.log("state:", await why(0));
  console.log("state fill:", await js("JSON.stringify([globalThis.__jeu.session.state.player, globalThis.__jeu.session.state.placed.filter((p) => p.id === globalThis.__cut).map((c) => [c.x, c.y, c.input, c.cycle]), [...document.querySelectorAll('.jeu-bag .bx-change, .jeu-bag .health')].map((e) => e.textContent), globalThis.__jeu.session.state.inventory.slots.find((x) => x.id === 'stone'), globalThis.__jeu.session.state.citizens.map((z) => [z.job, z.why?.code])])"));
  await press(".jeu-bag", "Remplir");
  check("the entrance holds stone", await js("globalThis.__jeu.session.state.placed.find((p) => p.id === globalThis.__cut).input.some((x) => x.id === 'stone' && x.n > 0) || globalThis.__jeu.session.state.placed.find((p) => p.id === globalThis.__cut).cycle !== undefined"));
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
    // a free tile (the first run clicked on taken ground: that was the "sol déjà pris")
    const free = await js(`(() => { const j = globalThis.__jeu, s = j.session.state, taken = new Set(s.placed.flatMap((p) => p.cells.map((c) => c.x + ',' + c.y)));
      const around = [];
      for (let dx = -16; dx <= 16; dx++) for (let dy = -16; dy <= 16; dy++) if (Math.abs(dx) + Math.abs(dy) > 3) around.push([dx, dy]);
      for (const [dx, dy] of around.sort((a, b) => Math.hypot(...a) - Math.hypot(...b))) {
        const x = Math.round(s.player.x) + dx, y = Math.round(s.player.y) + dy, cells = [];
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) cells.push({ x: x + a, y: y + b });
        const w = globalThis.__w3d, k = w.world.tileShift / 2, V = w.camera.position.constructor, v = new V(x + k, w.world.groundAt(x + k, y + k)?.y ?? 0, y + k).project(w.camera), r = document.querySelector('canvas').getBoundingClientRect();
        if (document.elementFromPoint(r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height)?.tagName !== 'CANVAS') continue;
        if (cells.every((c) => !taken.has(c.x + ',' + c.y) && !s.paths[c.x + ',' + c.y]) && !j.works.blocked(cells)) return { x, y };
      } return null; })()`);
    check("a free tile is found", !!free);
    const q = await screen(free ?? { x: 0, y: 0 });
    await page.mouse.move(q.x, q.y);
    await wait(900);
    await page.mouse.down();
    await wait(200);
    await page.mouse.up();
    await wait(900);
    console.log("state hut click:", await js(`JSON.stringify([document.elementFromPoint(${q.x}, ${q.y})?.tagName, !!globalThis.__jeu.armed, globalThis.__jeu.session.state.placed.map((p) => p.build)])`));
    console.log("free tile", JSON.stringify(free), "said:", await said());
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
