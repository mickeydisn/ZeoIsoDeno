/** Proofs by clicks. deno run -A preuves.ts <end|moon|oceane|views> [port] [shots folder] (serveur.ts already running). */
import { advance, browser, check, click, clickText, finish, group, js, newGame, page, playing, shot, shots, text, title, url, wait } from "./ecransCommun.ts";

const state = "globalThis.__jeu.session.state";
const count = () => js(`${state}.placed.length`) as Promise<number>;
const shown = (sel: string) => js(`(() => { const e = document.querySelector('${sel}'); return !!e && e.getClientRects().length > 0; })()`) as Promise<boolean>;

/** A finished game at home, with a pad and a well filled reserve. */
async function afterRocket() {
  await title();
  await js("localStorage.clear()");
  await newGame("easy");
  await advance(9);
  await js(`(() => { const j = globalThis.__jeu, s = ${state}, pad = j.rules.builds.find(b => b.role === 'launchpad'), depot = j.rules.builds.find(b => b.role === 'depot');
    s.ended = { time: s.time, figures: { ages: {}, time: s.time, made: 1, bestPerMin: 1, people: 1, buildings: 2, parts: 1, relics: 0, trades: 0, objectives: 0, handCrafts: 0 } };
    localStorage.setItem('zeoiso-fin-vue', s.ended.time + ':' + s.ended.figures.made);
    const x = Math.round(s.player.x) + 8, y = Math.round(s.player.y);
    s.placed.push({ id: s.nextId++, build: pad.id, x, y, r: 0, cells: [{ x, y }], built: true, progress: 1, store: [], input: [], worker: null, supply: null });
    s.placed.push({ id: s.nextId++, build: depot.id, x, y: y + 9, r: 0, cells: [{ x, y: y + 9 }], built: true, progress: 1, store: [{ id: j.rules.travel.item, n: 300 }, { id: 'wood', n: 100 }], input: [], worker: null, supply: null }); })()`);
  await wait(1500);
}

async function go(world: string) {
  await click('.dk-btn[data-window="travel"]');
  await wait(600);
  await click(`.tv-card[data-world="${world}"]`);
  await wait(400);
  await click(".tv-go");
  await wait(9000);
}

/** Takes a building from the bag and puts it down by a click near the player: the real moves. */
async function build(id: string): Promise<boolean> {
  const before = await count();
  for (let r = 0; r < 16 && (await count()) === before; r++) {
    if (!(await shown(".jeu-bag"))) {
      await page.keyboard.press("KeyE");
      await wait(500);
    }
    const cell = await page.$(`.jeu-bag .cell[data-build="${id}"]`);
    if (!cell) return console.log("no cell for", id), false;
    await cell.click();
    await wait(300);
    if (await shown(".jeu-bag")) await page.keyboard.press("KeyE");
    const a = (r % 8) * Math.PI / 4, d = r < 8 ? 170 : 300;
    await page.mouse.move(700 + d * Math.cos(a), 430 + d * 0.6 * Math.sin(a));
    await wait(400);
    await page.mouse.down();
    await page.mouse.up();
    await wait(500);
    await page.keyboard.press("Escape");
    await wait(200);
    if (await shown(".zm-pause")) await clickText("Reprendre");
  }
  const after = await count();
  if (after > before) await js(`(() => { const s = ${state}; for (let i = 0; i < 40; i++) globalThis.__jeu.session.dispatch({ type: 'work', id: s.placed.at(-1)?.id ?? 0, dt: 5 }); })()`);
  return after > before;
}

/** Real buildings on a planet: a fire, a house, a workshop of the planet; then time passes until it has made something. */
async function settle(planet: string) {
  await go(planet);
  check(`${planet}: there`, (await js(`${state}.planet`)) === planet);
  check(`${planet}: no capsule, no prompt about it`, (await js(`!${state}.placed.some(p => globalThis.__jeu.rules.builds.find(b => b.id === p.build)?.salvage) && !(document.querySelector('.jeu-prompt:not([hidden])')?.textContent ?? '').includes('capsule')`)) as boolean);
  check(`${planet}: the card gives its goals`, (await page.$$(".jeu-tuto .goal")).length >= 3, await text(".jeu-tuto"));
  await advance(9);
  const def = await js(`(() => { const j = globalThis.__jeu, b = j.rules.builds; return {
    relay: b.find(x => !x.planet && x.role === 'relay')?.id, fire: b.find(x => !x.planet && /fire|campfire|foyer/.test(x.id))?.id, house: b.find(x => !x.planet && x.houses)?.id,
    shop: b.find(x => x.planet === '${planet}' && x.workshop)?.id }; })()`) as { relay: string; fire: string; house: string; shop: string };
  check(`${planet}: fire, house and a workshop of the planet put down from the bag`, (await build(def.fire)) && (await build(def.house)) && (await build(def.house)) && (await build(def.shop)) && (await build(def.relay)), JSON.stringify(def));
  // what the workshop takes goes into the reserve, then time passes
  const made = await js(`(() => { const j = globalThis.__jeu, s = ${state}, w = j.rules.builds.find(b => b.id === '${def.shop}').workshop;
    const depot = s.placed.find(p => j.rules.builds.find(b => b.id === p.build)?.role === 'depot');
    depot.store.push(...w.in.map(x => ({ id: x.id, n: 200 })), { id: 'ration', n: 200 }, { id: 'bread', n: 200 });
    // people only walk on paths: every free tile round the camp, one by one
    const taken = new Set(s.placed.flatMap(p => p.cells.map(c => c.x + ',' + c.y)));
    const xs = s.placed.map(p => p.x), ys = s.placed.map(p => p.y);
    for (let x = Math.min(...xs) - 2; x <= Math.max(...xs) + 4; x++) for (let y = Math.min(...ys) - 2; y <= Math.max(...ys) + 4; y++)
      if (!taken.has(x + ',' + y)) j.session.dispatch({ type: 'path', tiles: [{ x, y }], on: true });
    for (let i = 0; i < 6000; i++) j.session.dispatch({ type: 'tick', dt: 0.25 });
    const now = j.session.state;
    return { out: w.out[0].id, n: now.stats.produced[w.out[0].id] ?? 0, people: now.citizens.length, why: now.citizens.map(c => [c.phase, c.job, c.why?.code].join(' ')), site: now.placed.map(p => [p.id, p.build, p.built, p.worker, p.x, p.y, p.input.map(i => i.id + i.n).join('+')].join(' ')), conf: now.time }; })()`) as { n: number };
  check(`${planet}: the workshop works`, made.n > 0, JSON.stringify(made));
  await wait(2000);
  await shot(`planete-${planet}`);
}

const groups: Record<string, () => Promise<void>> = {
  async street() {
    await title();
    await js('localStorage.clear()');
    await newGame('easy');
    // walls, bench, fountain and lamps of age 4 then of age 9, already built, round the player
    for (const age of [4, 9]) {
      await advance(age);
      const put = await js(`(() => { const j = globalThis.__jeu, s = ${state};
        const ids = j.rules.builds.filter(b => /banc|bench|fontaine|fountain|lamp|wall|mur|palissade/.test(b.id) && (b.age ?? 1) <= ${age}).map(b => b.id);
        s.placed = s.placed.filter(p => j.rules.builds.find(b => b.id === p.build)?.salvage);
        ids.slice(0, 10).forEach((id, i) => { const x = Math.round(s.player.x) - 7 + (i % 5) * 3, y = Math.round(s.player.y) + 3 + Math.floor(i / 5) * 3;
          s.placed.push({ id: s.nextId++, build: id, x, y, r: 0, cells: [{ x, y }], built: true, progress: 1, age: ${age}, store: [], input: [], worker: null, supply: null }); });
        if (${age} === 9) j.session.dispatch({ type: 'path', tiles: Array.from({ length: 16 }, (_, k) => ({ x: Math.round(s.player.x) - 8 + k, y: Math.round(s.player.y) + 1 })), on: true, kind: 'stone' });
        return ids.join(' ') + ' | paths ' + Object.values(${state}.paths).map(p => typeof p === 'string' ? p : p.kind).join(' ').slice(0, 60); })()`);
      await clickText('Passer le tuto');
      await wait(3000);
      check(`street furniture of age ${age}`, String(put).length > 10, put);
      await shot(`rue-age${age}`);
    }
  },
  async sounds() {
    const errors: string[] = [];
    page.on('console', (m: any) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e: any) => errors.push(e.message));
    page.on('response', (r: any) => r.status() >= 400 && console.log('BAD URL', r.status(), r.url()));
    await page.evaluateOnNewDocument("globalThis.__long = []; new PerformanceObserver(l => l.getEntries().forEach(e => __long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true })");
    const t0 = performance.now();
    await page.goto(url + 'sons.html', { waitUntil: 'load' });
    await page.waitForFunction("/sounds,/.test(document.getElementById('state').textContent) && !/rendering/.test(document.getElementById('state').textContent)", { timeout: 240000, polling: 1000 });
    const state = await text('#state');
    check('sons.html: every sound computed', true, state + ' | ' + ((performance.now() - t0) / 1000).toFixed(0) + ' s, ' + (await page.$$('tr')).length + ' rows');
    check('sons.html: no console error', !errors.length, errors.join(' | ').slice(0, 300));
    const long = await js('__long') as number[];
    check('sons.html: longest time the page is blocked', Math.max(0, ...long) < 500, Math.max(0, ...long) + ' ms, ' + long.length + ' long tasks');
    await shot('sons');
  },
  async extra() {
    let t0 = performance.now();
    await title();
    check('title screen shown', true, ((performance.now() - t0) / 1000).toFixed(1) + ' s first load');
    t0 = performance.now();
    await title();
    check('title screen again', true, ((performance.now() - t0) / 1000).toFixed(1) + ' s with cache');
    await js('localStorage.clear()');
    await title();
    await clickText('Nouvelle partie');
    await clickText('Partie normale');
    await page.waitForSelector('.ng-panel', { visible: true });
    check('skill cards', (await page.$$('.ng-card')).length > 4, await text('.ng-panel'));
    await shot('competences');
    await click('.ng-go');
    await click('.zm-skip');
    await playing();
    await advance(6);
    await wait(2500);
    check('phase name in the banner', /Aube|Matin|Jour|Soir|Nuit/.test(await text('.ds-root')), await text('.ds-root'));
    await click('.dk-btn[data-window="book"]');
    await wait(800);
    check('book: levels of making', await js("(() => { const h = [...document.querySelectorAll('.dk-panel h3')].find(e => e.textContent.startsWith('Niveaux de fabrication')); h?.scrollIntoView(); return !!h; })()") as boolean);
    await wait(800);
    await shot('livre-niveaux');
  },
  async end() {
    await title();
    await js("localStorage.clear()");
    await newGame("easy");
    await advance(9);
    await js(`(() => { const j = globalThis.__jeu, s = ${state}, def = j.rules.builds.find(b => b.role === 'launchpad'); j.rules.launch.seconds = 6;
      const needs = [...(j.rules.parts ?? []).map(p => ({ id: p.fixed, n: 1 })), ...j.rules.launch.needs];
      const x = Math.round(s.player.x) + 8, y = Math.round(s.player.y);
      s.placed.push({ id: s.nextId++, build: def.id, x, y, r: 0, cells: [{ x, y }], built: true, progress: 1, store: needs, input: [], worker: null, supply: null }); })()`);
    await wait(1200);
    await click('.dk-btn[data-window="launch"]');
    await wait(600);
    await click(".ln-go");
    await wait(300);
    await click(".ln-yes");
    await wait(1200);
    check("countdown: no tutorial card nor mouse prompt", !!(await page.$(".ln-count")) && !(await shown(".jeu-tuto")) && !(await shown(".jeu-prompt")));
    await shot("lancement");
    await page.waitForSelector(".ln-continue", { timeout: 60000 });
    await wait(1500);
    const session = await page.createCDPSession();
    await session.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: Deno.realPathSync(shots) });
    await click(".ln-keep");
    await wait(2500);
    let head: number[] = [];
    try {
      head = [...Deno.readFileSync(`${shots}/zeoiso-village.png`).slice(0, 4)];
    } catch { /* no file */ }
    check("Garder une image writes a PNG", head.join() === "137,80,78,71", head.join());
    const t = (await js(`${state}.time`)) as number;
    await click(".ln-continue");
    await wait(2500);
    check("Continuer la partie: back in the game, time goes on", !(await shown(".ln-end")) && ((await js(`${state}.time`)) as number) > t);
    await click('.dk-btn[data-window="launch"]');
    await wait(700);
    check("a second launch is not offered", !(await page.$(".ln-go")), await text(".dk-panel"));
    await shot("second-lancement");
    await click(".dk-close");
    await wait(400);
    await js(`(() => { const j = globalThis.__jeu, def = j.rules.builds.find(b => b.role === 'fire'), s = ${state};
      s.placed.push({ id: s.nextId++, build: def.id, x: Math.round(s.player.x) - 8, y: Math.round(s.player.y), r: 0, cells: [{ x: Math.round(s.player.x) - 8, y: Math.round(s.player.y) }], built: true, progress: 1, store: [], input: [], worker: null, supply: null }); })()`);
    await page.waitForSelector(".dk-card:not([hidden]) .ad-plan", { timeout: 30000 });
    const before = await count();
    await click(".dk-card .ad-plan");
    await wait(2000);
    check("Prévoir... puts a site down", (await count()) > before, await text(".dk-card"));
    await shot("prevoir");
  },
  async moon() {
    await afterRocket();
    await settle("lune");
    await go("home");
    check("coming back: home", !(await js(`${state}.planet`)));
    await go("lune");
    check("going again: the moon kept its buildings", ((await count()) as number) >= 5, await count());
  },
  async oceane() {
    await afterRocket();
    await settle("oceane");
    const kept = await js(`${state}.placed.map(p => p.build).join()`);
    await js("globalThis.__jeu.session.save()");
    await title();
    await clickText("Continuer");
    await playing();
    await wait(4000);
    check("Oceane: saved and loaded again", (await js(`${state}.planet`)) === "oceane" && (await js(`${state}.placed.map(p => p.build).join()`)) === kept, kept);
    await shot("oceane-rechargee");
    await clickText('Vue du ciel');
    await wait(9000);
    await shot('oceane-ciel');
  },
  async views() {
    await title();
    await js("localStorage.clear()");
    await newGame("easy");
    await advance(4);
    const at = () => js(`JSON.stringify(${state}.player)`);
    const start = await at();
    await page.keyboard.down("KeyD");
    await wait(1500);
    await page.keyboard.up("KeyD");
    await wait(600);
    check("player mode: a key moves the character", (await js("globalThis.__w3d.mode")) === "player" && (await at()) !== start, `${start} ${await at()}`);
    await clickText("Vue du ciel");
    await page.waitForFunction("globalThis.__w3d.mode === 'satellite' && !globalThis.__w3d.busy", { timeout: 30000 });
    await wait(3000);
    check("satellite view", true);
    await shot("vue-satellite");
    await page.keyboard.press("Escape");
    await playing();
    check("Escape takes control back", (await js("globalThis.__w3d.mode")) === "player");
    await clickText("Passer le tuto");
    await wait(2000);
    check("mini-map in the corner", await shown(".mp-mini"));
    await click(".mp-mini");
    await wait(800);
    const wide = await js("document.querySelector('.mp-canvas').toDataURL()");
    const box = (await (await page.$(".mp-canvas"))!.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel({ deltaY: -600 });
    await wait(800);
    check("the wheel zooms the map", (await js("document.querySelector('.mp-canvas').toDataURL()")) !== wide);
    await click(".dk-close");
    await advance(9);
    // a town and a link with nothing to take: it must be seen as blocked
    await js(`(() => { const j = globalThis.__jeu, s = ${state};
      s.towns = [{ id: 1, name: 'Roc', biome: j.rules.biomes[0].id, x: Math.round(s.player.x) - 40, y: Math.round(s.player.y) - 30, level: 1, stock: [], grows: [], acc: 0 }];
      s.links = [{ id: 2, a: 1, b: 0, kind: j.rules.links[0].id, item: 'ration', acc: 0 }]; })()`);
    await click(".mp-mini");
    await wait(1200);
    check("a blocked link says why", !!(await page.$(".mp-blocked")), await text(".mp-side"));
    await shot("liaison-bloquee");
    await click(".dk-close");
    await page.keyboard.press("Escape");
    await wait(900);
    await shot("menu-pause");
    console.log("menu buttons:", await js("[...document.querySelectorAll('.zm-layer button')].filter(b => b.offsetParent).map(b => b.textContent.trim() + (b.title ? ' [' + b.title + ']' : '')).join(' / ')"));
    const made = await js(`JSON.stringify([${state}.age, ${state}.towns.length, ${state}.links.length])`);
    check("save by hand, from the menu", await clickText("Sauver et revenir au titre"));
    await wait(1200);
    await title();
    await clickText("Continuer");
    await playing();
    await wait(2500);
    check("reloaded: same age, town and link", (await js(`JSON.stringify([${state}.age, ${state}.towns.length, ${state}.links.length])`)) === made, made);
  },
};

await groups[group]();
await browser.close();
finish();
