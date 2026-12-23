/**
 * Goes on from age 2 to age 3 with the real mouse and keys. A run lasts 5 minutes at most: the profile folder keeps the
 * save (age1.ts makes it). A step that fails is told, and the next one that does not need it is tried.
 * deno run -A --no-lock --no-check age2.ts <port> <shots folder> <profile folder>
 */
import { type At, openGame, wait } from "./player.ts";
import { Chores } from "./chores.ts";
const [port = "8131", shots = ".", profile] = Deno.args, END = Date.now() + 265_000;
const p = await openGame(port, shots, profile), log = (...a: unknown[]) => console.log(`${Math.round((Date.now() - END + 265_000) / 1000)}s`, ...a);
let bad = 0;

/** The free flat ground near the camp for a building, or the ground that has what a post takes. */
async function spot(build: string): Promise<At> {
  const at = await p.ask(`(() => { const s = __jeu.session.state, l = __iso.land(), def = __jeu.rules.builds.find((b) => b.id === "${build}"), h = s.home, X = Math.floor(h.x), Y = Math.floor(h.y), k = (x, y) => x + "," + y;
    const shut = new Set(s.placed.flatMap((p) => p.cells.map((c) => k(c.x, c.y)))); for (const q of Object.keys(s.paths)) shut.add(q);
    const gives = (q) => { let best = null, top = -1; for (const r of __jeu.rules.harvest) { if (!r.gives || r.sheet !== q.sheet) continue; const n = r.label === undefined ? 0 : r.label === q.label ? 1e4 : r.label.endsWith("*") && q.label.startsWith(r.label.slice(0, -1)) ? r.label.length : -1; if (n > top) top = n, best = r; } return best?.gives.id ?? ""; };
    const e = def.extractor, R = e ? 60 : 24, near = {};
    if (e && !["meat", "hide"].includes(e.item)) for (let x = -R - 6; x <= R + 6; x++) for (let y = -R - 6; y <= R + 6; y++) { const q = l.plantAt(X + x, Y + y); if (q && (e.item === "resin" ? /pine/.test(q.label) : gives(q) === e.item)) near[k(x, y)] = 1; }
    let best = null, d = 1e9;
    for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) { const far = Math.hypot(x, y); if (far < 5 || far >= d) continue;
      let ok = true; for (let i = -2; i <= 3 && ok; i++) for (let j = -2; j <= 3 && ok; j++) ok = !shut.has(k(X + x + i, Y + y + j)) && !l.land.wetTile(X + x + i, Y + y + j) && Math.abs(l.groundAt(X + x + i, Y + y + j) - l.groundAt(X + x, Y + y)) < (e ? 2 : 1);
      if (!ok) continue;
      if (Object.keys(near).length || e && !["meat", "hide"].includes(e.item)) { let n = 0; for (let i = -e.radius; i <= e.radius; i++) for (let j = -e.radius; j <= e.radius; j++) if (Math.hypot(i, j) <= e.radius && near[k(x + i, y + j)]) n++; if (n < (e.need ?? 1)) continue; }
      d = far, best = { x: X + x, y: Y + y }; }
    return best; })()`);
  if (!at) throw new Error(`no place for ${build} near the camp`);
  return at;
}
const c = new Chores(p, END, spot, log);

/** A straight water of 2 to 6 tiles that he can walk to, the nearest one. */
const water = (): Promise<At[] | null> => p.ask(`(() => { const w = (x, y) => __iso.land().land.wetTile(x, y), h = __iso.scene.walk.pos, X = Math.floor(h.x), Y = Math.floor(h.y);
  for (let r = 2; r < 90; r++) for (let a = -r; a <= r; a++) for (const [i, j] of [[a, r], [a, -r], [r, a], [-r, a]]) for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const t = Array.from({ length: 10 }, (_, k) => ({ x: X + i + k * u, y: Y + j + k * v })), wet = t.map((q) => w(q.x, q.y));
    if (wet[0] || wet[1] || !wet[2] || !wet[3]) continue;
    const end = wet.indexOf(false, 2); if (end > 0 && end < 9 && !wet[end + 1] && Math.hypot(t[0].x - X, t[0].y - Y) < Math.hypot(t[end].x - X, t[end].y - Y)) return t.slice(0, end + 2);
  } return null; })()`);
const bridges = (): Promise<number> => p.ask("Object.keys(__jeu.session.state.bridges ?? {}).length");
const built = (id: string, n = 1) => async () => (await c.all(id)).length >= n;
const top = (id: string): Promise<number> => p.ask(`Math.max(1, ...__jeu.session.state.placed.filter((q) => q.build === "${id}").map((q) => q.level ?? 1))`);
const seen = (key: string) => p.ask(`!!sessionStorage.getItem("essai-${key}")`);
const mark = (key: string) => p.ask(`sessionStorage.setItem("essai-${key}", "1")`);

try {
  log("opens", await p.open(), "ms");
  await wait(1500);
  await p.click("Continuer");
  await p.playing();
  await wait(1500);
  await p.shot("start");
  const steps: [string, () => Promise<boolean>, () => Promise<unknown>][] = [
    ["windows: orders, production, journal", () => seen("windows"), async () => {
      for (const [key, name] of [["KeyO", "orders"], ["KeyP", "production"], ["KeyJ", "journal"]]) await p.page.keyboard.press(key), await wait(600), await p.shot(name), await p.page.keyboard.press("Escape"), await wait(250);
      await mark("windows");
    }],
    ["the log bridge is found out", () => c.has("pont"), () => c.research("pont")],
    ["a bridge over the river", async () => await bridges() > 0, async () => {
      const way = await water();
      if (!way) throw new Error("no narrow water near");
      const a = way[0], b = way.at(-1)!;
      await c.get([{ id: "wood", n: 2 * way.length }]);
      if (!await p.walkTo(a.x + 0.5, a.y + 0.5, 1.2)) throw new Error(`no way to the river ${JSON.stringify(a)}`);
      log("river", a, b, "tiles of path:", await c.path({ x: a.x + 0.5, y: a.y + 0.5 }, { x: b.x + 0.5, y: b.y + 0.5 }, "bridge-ghost"));
      await wait(1500);
      await p.shot("bridge");
      log("on the other bank:", await p.walkTo(b.x + 0.5, b.y + 0.5, 0.6), await p.pos());
      await p.shot("other-bank");
    }],
    ["two more huts and their people", async () => await built("hut", 3)() && await p.ask("__jeu.session.state.citizens.length") > 4, async () => {
      while ((await c.all("hut")).length < 3) await c.make("hut");
      for (let i = 0; i < 60 && await p.ask("__jeu.session.state.citizens.length") < 5; i++) await p.pass(5), await wait(100);
      await wait(1500);
      await p.shot("hamlet");
    }],
    ["carpenter", built("carpenter"), () => c.make("carpenter")],
    ["stone cutter", built("stonecutter"), () => c.make("stonecutter")],
    ["a hut of level 2", async () => await top("hut") > 1, async () => {
      await c.get([{ id: "plank", n: 6 }, { id: "cutstone", n: 4 }]);
      await c.window(await c.near("hut"));
      await p.shot("hut-window");
      await p.click("[data-change=level]", 3);
      await wait(1500);
      await p.page.keyboard.press("Escape");
      await wait(500);
      await p.shot("hut-level-2");
    }],
    ["wooden cabin", built("cabane_a"), () => c.make("cabane_a")],
    ["relay", built("relay"), () => c.make("relay")],
    ["seeds, sowing", () => c.has("semailles"), () => c.research("semailles")],
    ["field", built("field"), async () => { await c.make("field"); await p.pass(60); await wait(1500); await p.shot("field-grows"); }],
    ["rope maker", built("ropewalk"), () => c.make("ropewalk")],
    ["engraver", built("engraver"), () => c.make("engraver")],
    ["hearth", built("hearth"), () => c.make("hearth")],
    ["cooking, smoking", () => c.has("fumage"), () => c.research("fumage")],
    ["hunter", built("hunter"), () => c.make("hunter")],
    ["smokehouse", built("smokehouse"), () => c.make("smokehouse")],
    ["breeding", () => c.has("elevage"), () => c.research("elevage")],
    ["goat pen", built("pen_goat"), () => c.make("pen_goat")],
    ["baked clay, coal", async () => await c.has("terre_cuite") && await c.has("charbon"), async () => { await c.research("terre_cuite"); await c.research("charbon"); }],
    ["coal mine", built("coalmine"), () => c.make("coalmine")],
    ["grinder", built("grinder"), () => c.make("grinder")],
    ["mines, tar", () => c.has("goudron"), () => c.research("goudron")],
    ["resin post on the pines", built("resintap"), () => c.make("resintap")],
    ["kiln", built("kiln"), () => c.make("kiln")],
    ["iron mine", built("ironmine"), () => c.make("ironmine")],
    ["bloomery", built("smelter_iron"), () => c.make("smelter_iron")],
    ["loom", async () => await c.has("tissage") && await built("loom")(), async () => { await c.research("tissage"); await c.make("loom"); }],
    ["tar pit", built("tarpit"), () => c.make("tarpit")],
    ["great hall", () => p.ask("__jeu.session.state.age > 2"), async () => { await c.research("halle"); await c.make("hall"); }],
  ];
  for (const [name, done, go] of steps) {
    if (await done()) continue;
    if (c.left(25) < 0) {
      log("time is over, the next run goes on at:", name);
      break;
    }
    // a visitor's gift or trade, as a player takes it
    if (await p.click("[data-yes]", 0.3).then(() => true, () => false)) await wait(300), log("a visitor's card is taken");
    log("...", name);
    try {
      await go();
      if (!await done()) throw new Error("not done");
      log("OK  ", name);
    } catch (e) {
      if (/time is over/.test((e as Error).message)) {
        log("not finished in this run:", name);
        break;
      }
      bad++;
      log("RATE", name, (e as Error).message.slice(0, 400));
      await p.shot(`failed-${name.replace(/\W+/g, "-")}`);
      for (let i = 0; i < 2; i++) await p.page.keyboard.press("Escape"), await wait(200);
      if (await p.ask("[...document.querySelectorAll('button')].some((b) => b.textContent.startsWith('Sauver et revenir') && b.offsetWidth)")) await p.page.keyboard.press("Escape"), await wait(300);
    }
  }
} catch (e) {
  bad++;
  log("RATE", (e as Error).message);
  await p.shot("stopped").catch(() => {});
}
log("state", await p.ask("(({ age, time, tools, unlocks, placed, citizens, inventory }) => JSON.stringify({ age, time: Math.round(time), tools, unlocks, placed: placed.map((p) => p.build + (p.built ? '' : '*') + (p.level > 1 ? p.level : '')).join(), citizens: citizens.map((z) => z.job ? 'work' : 'free').join(), bag: inventory.slots.filter((x) => x.id).map((x) => x.id + x.n).join() }))(__jeu.session.state)").catch(() => "?"));
for (let i = 0; i < 4 && !await p.ask("[...document.querySelectorAll('button')].some((b) => b.textContent.startsWith('Sauver et revenir') && b.offsetWidth)"); i++) await p.page.keyboard.press("Escape"), await wait(400);
await p.click("Sauver et revenir au titre", 4).catch(() => log("not saved by the menu"));
await wait(500);
log("missing pictures:", await p.ask("[...__iso.missing].join(' ')").catch(() => "?"), "errors:", [...new Set(p.errors)].slice(0, 8));
await p.browser.close();
Deno.exit(bad ? 1 : 0);
