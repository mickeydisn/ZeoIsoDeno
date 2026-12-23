/** Browser trial of the player's screens. deno run -A ecrans.ts <group> [port] [shots folder] (serveur.ts already running). */
import { checker, launch, wait } from "./lib.ts";

const [group = "start", port = "8110", shots = "."] = Deno.args;
const { check, finish, fail } = checker(group);
const browser = await launch();
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 860 });
page.on("pageerror", (e: any) => (console.log("PAGE ERROR", e.message, String(e.stack).split("\n").slice(0, 8).join(" | ")), fail()));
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
  await page.waitForSelector(".ng-panel", { visible: true });
  await click(`.ng-card[data-id="${difficulty}"]`);
  await page.$eval(".ng-name", (e: any, n: any) => (e.value = n), name);
  await page.waitForSelector(".ng-go:not([disabled])", { timeout: 60000 });
  await click(".ng-go");
  await click(".zm-skip");
  await page.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player' && !globalThis.__w3d.busy", { timeout: 90000 });
  await wait(1500);
}

/** Names of the visible panels that cover one another. */
const overlaps = () => js(`(() => {
  const sel = ['.ds-root', '.jeu-tuto', '.tu-card', '.jeu-quests', '.zo-button', '.zo-chip', '.mp-mini', '.dk-dock', '.dk-card', '.hp-card', '.jeu-hotbar', '.jeu-msg', '.jeu-help'];
  const boxes = sel.flatMap((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent && e.getClientRects().length && getComputedStyle(e).opacity !== '0').map((e) => [s, e.getBoundingClientRect()])).filter(([, r]) => r.width > 2 && r.height > 2);
  const out = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [a, p] = boxes[i], [b, q] = boxes[j];
    if (a !== b && p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) out.push(a + ' / ' + b);
  }
  return out.join(', ');
})()`) as Promise<string>;

/** Puts the game at age `age` with every research, and much of every item in the bag. */
const advance = (age: number) => js(`(() => { const j = globalThis.__jeu, s = j.session.state; s.age = ${age}; s.unlocks = j.rules.unlocks.map(u => u.id); s.inventory = { size: j.rules.items.length, slots: j.rules.items.map(i => ({ id: i.id, n: 500 })) }; })()`);
const clickGround = async (x = 900, y = 520) => {
  await page.mouse.move(x, y);
  await wait(500);
  await page.mouse.down();
  await page.mouse.up();
  await wait(800);
};

const groups: Record<string, () => Promise<void>> = {
  async start() {
    await title();
    await js("localStorage.clear()");
    await title();
    await clickText("Nouvelle partie");
    await clickText("Partie normale");
    await page.waitForSelector(".ng-panel", { visible: true });
    const cards = await js(`[...document.querySelectorAll('.ng-card')].filter(c => c.getBoundingClientRect().right <= innerWidth && c.getBoundingClientRect().width > 100).length`);
    check("4 difficulty cards inside the screen", cards === 4, cards);
    await click('.ng-swatch[data-color="#8a3b2f"]');
    await wait(500);
    check("portrait drawn", await js("(document.querySelector('.ng-portrait')?.src ?? '').length > 2000") as boolean);
    await shot("1-nouvelle-partie");
    await click(".ng-go");
    await click(".zm-skip");
    await page.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player' && !globalThis.__w3d.busy", { timeout: 90000 });
    await wait(2500);
    check("the body chosen is the one in the world", await js("globalThis.__w3d.player.opts.species") === "Astronaute");
    await shot("astronaute");
  },
  async day() {
    await title();
    await js("localStorage.clear()");
    await newGame("normal");
    await advance(4);
    await js("globalThis.__jeu.session.state.needs = { food: 0.3, sleep: 1, warmth: 0.9, at: 1e9 }");
    for (const [w, h] of [[1280, 720], [1600, 900], [1920, 1080]]) {
      await page.setViewport({ width: w, height: h });
      await wait(2500);
      const o = await overlaps();
      check(`no panel over another at ${w}x${h}`, !o, o);
      await shot(`2-bandeau-${w}`);
    }
  },
  async map() {
    await title();
    await js("localStorage.clear()");
    await newGame("easy");
    await advance(3);
    await wait(800);
    await page.keyboard.press("KeyM");
    await wait(2500);
    check("map opens with M", !!(await page.$(".mp-canvas")));
    check("canvas inside its column", await js("(() => { const c = document.querySelector('.mp-canvas').getBoundingClientRect(), l = document.querySelector('.mp-left').getBoundingClientRect(), s = document.querySelector('.mp-side').getBoundingClientRect(); return c.left >= l.left - 1 && c.right <= l.right + 1 && c.right <= s.left; })()") as boolean);
    await shot("3-carte");
    await advance(9);
    await wait(1500);
    await shot("carte-age9");
    const before = await js("JSON.stringify(globalThis.__jeu.session.state.inventory)");
    check("a village to trade with", !!(await page.$(".mp-trade")));
    // trade is done on the spot: an unknown place of the player checks no distance
    if (await page.$(".mp-trade")) await js("(() => { const j = globalThis.__jeu, s = j.session.state, b = document.querySelector('.mp-trade'); s.player = null; s.inventory = { size: 30, slots: j.rules.neighbours.find(v => v.id === b.dataset.id).wants.map(w => ({ ...w })) }; b.click(); })()");
    await wait(600);
    check("trade done", await js("JSON.stringify(globalThis.__jeu.session.state.inventory)") !== before, await text(".dk-msg"));
    await advance(9);
    await wait(600);
    // a town takes people from the camp (10 at least): given here
    await js(`(() => { const s = globalThis.__jeu.session.state; s.citizens = Array.from({ length: 12 }, (_, i) => ({ id: s.nextId++, name: 'H' + i, home: 0, job: null, depot: null, phase: 'idle', x: s.player?.x ?? 0, y: s.player?.y ?? 0, carry: null, route: [], leg: 0, timer: 0, why: null })); })()`);
    // a town far enough, clicked on the map
    const box = await (await page.$(".mp-canvas"))!.boundingBox();
    for (const [fx, fy] of [[0.2, 0.2], [0.8, 0.25], [0.2, 0.8], [0.75, 0.75], [0.5, 0.1]]) {
      if (await js("globalThis.__jeu.session.state.towns?.length > 0")) break;
      await page.mouse.click(box!.x + box!.width * fx, box!.y + box!.height * fy);
      await wait(600);
      if (await page.$(".mp-found:not([disabled])")) await click(".mp-found");
      await wait(600);
    }
    check("town founded", await js("globalThis.__jeu.session.state.towns?.length > 0") as boolean, await text(".dk-msg"));
    if (await page.$(".mp-link")) await click(".mp-link");
    await wait(800);
    check("link made", await js("globalThis.__jeu.session.state.links?.length > 0") as boolean, await text(".dk-msg"));
    await click('.mp-tabs [data-layer="coverage"]');
    await wait(800);
    check("layer and the list of what stands still", !!(await page.$(".mp-side h3")), await text(".mp-side"));
    await shot("carte-couche");
    // a workshop with nothing to work on: it is listed, and "Y aller" leads there
    await js(`(() => { const j = globalThis.__jeu, s = j.session.state, def = j.rules.builds.find(b => b.workshop);
      const x = Math.round(s.player?.x ?? 0) + 10, y = Math.round(s.player?.y ?? 0) + 4;
      s.placed.push({ id: s.nextId++, build: def.id, x, y, r: 0, cells: [{ x, y }], built: true, progress: 1, store: [], input: [], worker: null, supply: null }); })()`);
    await wait(2500);
    await click('.mp-tabs [data-layer="production"]');
    await wait(1200);
    check("a blockage is listed with Y aller", !!(await page.$(".mp-go")), await text(".mp-side"));
    await shot("carte-blocage");
    if (await page.$(".mp-go")) await click(".mp-go");
    await wait(800);
    await click(".dk-close");
    await page.keyboard.press("KeyE");
    await wait(900);
    for (const cell of await page.$$(".jeu-bag .cell[data-build]")) {
      await cell.hover();
      await wait(150);
      if ((await text(".jeu-bag .info-box")).includes("par minute")) break;
    }
    check("rates per minute in a tooltip", (await text(".jeu-bag")).includes("par minute"), await js("document.querySelector('.jeu-bag .info-box')?.textContent ?? ''"));
    await shot("debits");
  },
  async build() {
    await title();
    await js("localStorage.clear()");
    await newGame("easy");
    check("first minutes: no dock button", !(await page.$(".dk-btn")));
    await advance(3);
    await wait(1000);
    const sites = () => js("globalThis.__jeu.session.state.placed.length") as Promise<number>;
    for (const [button, what] of [[".pl-ghost", "single ghost building"], [".pl-prefab", "prefab by a click"]]) {
      await click('.dk-btn[data-window="plans"]');
      await wait(600);
      const n = await sites();
      await click(button);
      for (const [x, y] of [[1000, 300], [350, 500], [900, 650], [500, 250]]) {
        await clickGround(x, y);
        if (await sites() > n) break;
        await click('.dk-btn[data-window="plans"]');
        await wait(400);
        await click(button);
      }
      check(what, await sites() > n, await sites() - n);
      if (await page.$(".dk-close")) await click(".dk-close");
    }
    await shot("4-chantiers");
  },
  async launch() {
    await title();
    await js("localStorage.clear()");
    await newGame("easy");
    await advance(9);
    // the pad already built and loaded, far enough from the camp
    await js(`(() => { const j = globalThis.__jeu, s = j.session.state, def = j.rules.builds.find(b => b.role === 'launchpad'); j.rules.launch.seconds = 5;
      const needs = [...(j.rules.parts ?? []).map(p => ({ id: p.fixed, n: 1 })), ...j.rules.launch.needs];
      const x = Math.round(s.player.x) + 8, y = Math.round(s.player.y);
      s.placed.push({ id: s.nextId++, build: def.id, x, y, r: 0, cells: [{ x, y }], built: true, progress: 1, store: needs, input: [], worker: null, supply: null }); })()`);
    await wait(1200);
    await click('.dk-btn[data-window="launch"]');
    await wait(600);
    await shot("lancement");
    await click(".ln-go");
    await wait(300);
    check("asks to confirm in the game", !!(await page.$(".ln-yes")));
    await click(".ln-yes");
    await wait(800);
    check("countdown", !!(await page.$(".ln-count")), await text(".dk-panel"));
    await wait(3500);
    await shot("decollage");
    await page.waitForSelector(".ln-continue", { timeout: 60000 });
    await wait(1500);
    await shot("5-fin");
    check("end screen: 4 big figures and the timelapse", (await page.$$(".ln-big > div")).length === 4 && !!(await page.$(".ln-film canvas")));
    await click(".ln-travel");
    await wait(800);
    check("Partir vers... from the end screen", !!(await page.$(".tv-card")));
    await shot("partir-vers");
  },
  async comfort() {
    await title();
    await js("localStorage.clear()");
    await title();
    await clickText("Nouvelle partie");
    await clickText("Partie normale");
    await page.waitForSelector(".ng-panel", { visible: true });
    await click('.ng-swatch[data-color="#3d5a80"]');
    await click('.ng-swatch[data-color="#58a05a"]');
    await click(".ng-go");
    await click(".zm-skip");
    await page.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player' && !globalThis.__w3d.busy", { timeout: 90000 });
    await page.setViewport({ width: 1280, height: 720 });
    await wait(2500);
    // checked before the game is pushed on: a game at age 4 with everything has finished its tutorial
    check("no help card while the tutorial speaks", await js("!document.querySelector('.hp-card:not([hidden]):not(.quiet)')") as boolean);
    await advance(4);
    await wait(2500);
    const small = () => js(`[...document.querySelectorAll('.jeu-tuto *, .hp-card *, .jeu-help *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18).map(e => e.textContent.trim().slice(0, 20)).join(', ')`) as Promise<string>;
    check("tutorial text 18 px at least", !(await small()), await small());
    await shot("couleurs-brouillard");
    await clickText("Passer le tuto");
    await wait(3000);
    check("help card after the tutorial", !!(await page.$(".hp-card:not([hidden]):not(.quiet)")));
    check("help text 18 px at least", !(await small()), await small());
    check("help card over nothing", !(await overlaps()), await overlaps());
    await shot("aide");
    await page.keyboard.press("Escape");
    await wait(600);
    await clickText("Paramètres");
    await wait(800);
    await click("#zs-calm");
    check("calm setting applied", await js("document.documentElement.classList.contains('calm')") as boolean);
    await page.$eval("#zs-shapes", (e: any) => e.scrollIntoView({ block: "center" }));
    await shot("reglages");
  },
  async travel() {
    await title();
    await js("localStorage.clear()");
    await newGame("easy");
    await advance(9);
    // prepared: the rocket has left, a pad and a full reserve stand at home
    await js(`(() => { const j = globalThis.__jeu, s = j.session.state, pad = j.rules.builds.find(b => b.role === 'launchpad'), depot = j.rules.builds.find(b => b.role === 'depot');
      s.ended = { time: s.time, figures: { ages: {}, time: s.time, made: 1, bestPerMin: 1, people: 1, buildings: 2, parts: 1, relics: 0, trades: 0, objectives: 0, handCrafts: 0 } };
      localStorage.setItem('zeoiso-fin-vue', s.ended.time + ':' + s.ended.figures.made);
      const x = Math.round(s.player.x) + 8, y = Math.round(s.player.y);
      s.placed.push({ id: s.nextId++, build: pad.id, x, y, r: 0, cells: [{ x, y }], built: true, progress: 1, store: [], input: [], worker: null, supply: null });
      s.placed.push({ id: s.nextId++, build: depot.id, x, y: y + 6, r: 0, cells: [{ x, y: y + 6 }], built: true, progress: 1, store: [{ id: j.rules.travel.item, n: 200 }, { id: 'wood', n: 100 }], input: [], worker: null, supply: null }); })()`);
    const home = await js("globalThis.__jeu.session.state.placed.map(p => p.build).join()") as string;
    await wait(1500);
    await click('.dk-btn[data-window="travel"]');
    await wait(600);
    await click('.tv-card[data-world="lune"]');
    await wait(400);
    await page.$eval('.tv-n[data-item="wood"]', (e: any) => (e.value = "20", e.dispatchEvent(new Event("change"))));
    await wait(400);
    await shot("6-partir");
    await click(".tv-go");
    await wait(9000);
    check("on the moon", await js("globalThis.__jeu.session.state.planet") === "lune", await text(".dk-msg"));
    check("the moon has its own map", await js("globalThis.__w3d.world.conf?.world.seed === String(globalThis.__jeu.session.state.seed)") as boolean);
    await shot("lune");
    check("the objectives are those of the moon", await js("globalThis.__jeu.rules.objectives.length > 0 && globalThis.__jeu.rules.objectives.every(o => o.planet === 'lune')") as boolean);
    // build something there
    const built = await js(`(() => { const s = globalThis.__jeu.session.state; const n = s.placed.length;
      globalThis.__jeu.session.dispatch({ type: 'path', tiles: [{ x: 1, y: 3 }, { x: 2, y: 3 }], on: true }); return Object.keys(globalThis.__jeu.session.state.paths).length; })()`) as number;
    check("a path laid on the moon", built > 0, built);
    await js("globalThis.__jeu.session.save()");
    await title();
    await clickText("Continuer");
    await page.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player'", { timeout: 90000 });
    await wait(5000);
    check("reloaded: still on the moon", await js("globalThis.__jeu.session.state.planet") === "lune");
    await click('.dk-btn[data-window="travel"]');
    await wait(600);
    await click('.tv-card[data-world="home"]');
    await wait(400);
    await click(".tv-go");
    await wait(8000);
    check("home again, the first town as before", await js("!globalThis.__jeu.session.state.planet && globalThis.__jeu.session.state.placed.map(p => p.build).join()") === home, home);
    await shot("retour");
    await click('.dk-btn[data-window="travel"]');
    await wait(600);
    await click('.tv-card[data-world="oceane"]');
    await wait(400);
    await click(".tv-go");
    await wait(9000);
    check("Oceane loads too", await js("globalThis.__jeu.session.state.planet") === "oceane", await text(".dk-msg"));
    await shot("oceane");
  },
  async errors() {
    await title();
    await js("window.dispatchEvent(new ErrorEvent('error', { error: new Error('essai'), message: 'essai' }))");
    await wait(300);
    check("crash screen", !!(await page.$(".er-box")), await text(".er-box"));
    await shot("erreur-crash");
    await page.evaluateOnNewDocument("HTMLCanvasElement.prototype.getContext = () => null");
    await page.goto(url, { waitUntil: "load" });
    await wait(3000);
    check("WebGL missing screen", (await text("body")).includes("WebGL"));
    await shot("erreur-webgl");
  },
};

await groups[group]();
await browser.close();
finish();
