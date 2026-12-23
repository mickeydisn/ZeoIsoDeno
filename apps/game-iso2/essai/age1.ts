/**
 * Plays age 1 of the iso game with the real mouse and keys, up to the clan's totem (age 2). A run lasts 5 minutes at most:
 * the profile folder keeps the save, the next run goes on. The clock of the rules is only pushed while waiting for the workers.
 * deno run -A --no-lock --no-check age1.ts <port> <shots folder> <profile folder>
 */
import { type At, openGame, wait } from "./player.ts";
const [port = "8131", shots = ".", profile] = Deno.args, END = Date.now() + 265_000;
const p = await openGame(port, shots, profile), log = (...a: unknown[]) => console.log(`${Math.round((Date.now() - END + 265_000) / 1000)}s`, ...a);

const count = (build: string): Promise<number> => p.ask(`__jeu.session.state.placed.filter((p) => p.build === "${build}" && p.built).length`);
const has = (kind: "tools" | "unlocks", id: string): Promise<boolean> => p.ask(`__jeu.session.state.${kind}.includes("${id}")`);
const site = (build: string) => p.ask(`__jeu.session.state.placed.find((p) => p.build === "${build}" && !p.built) ?? null`);

/** Seconds left in this run, but `keep`. */
const left = (keep: number) => Math.max(1, (END - Date.now()) / 1000 - keep);

/** What to have in the bag; a rope and a vial are made. */
async function get(cost: Record<string, number>): Promise<void> {
  const rope = Math.max(0, (cost.rope ?? 0) - await p.have("rope")), vial = Math.max(0, (cost.tablet ?? 0) - await p.have("tablet"));
  const raw = { wood: cost.wood ?? 0, stone: (cost.stone ?? 0) + vial, fiber: (cost.fiber ?? 0) + 3 * rope + vial };
  for (const [item, n] of Object.entries(raw)) if (await p.have(item) < n && !await p.gather(item, n, Math.min(200, left(20)))) throw new Error(`cannot gather ${n} ${item}: ${await p.have(item)}`);
  if (rope && !await p.craft("rope", "matter", rope)) throw new Error("no rope made");
  if (vial) {
    await near("slab");
    if (!await p.craft("tablet", "know", vial)) throw new Error("no vial made");
  }
}
async function near(build: string): Promise<void> {
  const at = await p.ask(`__jeu.session.state.placed.find((p) => p.build === "${build}" && p.built)`);
  if (!await p.walkTo(at.x + 0.5, at.y + 0.5, 3)) throw new Error(`no way to ${build}`);
}
async function make(build: string, category: string, cost: Record<string, number>, at: At): Promise<void> {
  if (!await site(build)) {
    await get(cost);
    if (!await p.walkTo(at.x + 0.5, at.y + 0.5, 4)) log("no way to the place of", build, at, await p.pos());
    const placed = await p.build(build, category, at, build);
    if (!placed?.id) throw new Error(`${build} is not placed: ${placed}`);
  }
  const s = await site(build);
  if (s && !await p.work(s.id, Math.min(60, left(15)), `${build}-site`)) throw new Error(`${build} is not built: ${JSON.stringify(await site(build))}`);
  await p.shot(`${build}-built`);
}
async function tool(id: string, cost: Record<string, number>): Promise<void> {
  await get(cost);
  await near("slab");
  if (!await p.craft(id, "tools")) throw new Error(`${id} is not made`);
}
async function research(id: string, vials: number): Promise<void> {
  if (!await p.ask("!!__jeu.session.state.research")) {
    await get({ tablet: vials });
    await p.page.keyboard.press("KeyT");
    await wait(500);
    await p.shot(`research-${id}`);
    await p.click("Chercher"); // the window opens on the next useful one
    await wait(200);
    await p.page.keyboard.press("Escape");
  }
  for (let i = 0; i < 40 && !await has("unlocks", id); i++) await p.pass(5), await wait(200);
  if (!await has("unlocks", id)) throw new Error(`${id} is not found out`);
}
/** Drags a path from one building to another. */
async function path(from: string, to: string): Promise<void> {
  const [a, b] = await p.ask(`["${from}", "${to}"].map((id) => __jeu.session.state.placed.find((p) => p.build === id && p.built))`);
  const mid = (q: any) => ({ x: q.cells.reduce((n: number, c: At) => n + c.x, 0) / q.cells.length + 0.5, y: q.cells.reduce((n: number, c: At) => n + c.y, 0) / q.cells.length + 0.5 });
  const m = mid(a), n = mid(b);
  await p.walkTo((m.x + n.x) / 2, (m.y + n.y) / 2, 2);
  await p.page.keyboard.press("KeyC");
  await wait(200);
  await p.mouse(m.x, m.y);
  await p.page.mouse.down();
  for (let i = 1; i <= 6; i++) await p.mouse(m.x + (n.x - m.x) * i / 6, m.y + (n.y - m.y) * i / 6);
  await p.shot(`path-${from}-${to}`);
  await p.page.mouse.up();
  await wait(300);
  await p.page.keyboard.press("Escape");
}

let bad = 0;
try {
  log("opens", await p.open(), "ms");
  await wait(1500);
  if (await p.ask("[...document.querySelectorAll('button')].some((b) => b.textContent === 'Continuer' && !b.disabled)")) await p.click("Continuer"), await p.playing();
  else {
    // a player also takes another map when the first has no stone or no wood in sight
    for (let i = 0; i < 8; i++) {
      await p.newGame();
      await wait(1200);
      const [stones, trees] = await p.ask("(() => { const l = __iso.land(), p = __iso.scene.walk.pos; let n = 0, t = 0; for (let x = -20; x <= 20; x++) for (let y = -20; y <= 20; y++) { const q = l.plantAt(Math.floor(p.x) + x, Math.floor(p.y) + y); if (q && /^vox_(stone_small|rockSmall)/.test(q.label)) n++; if (q && q.tree && !/pine|bush|fern|reed|cactus/.test(q.label)) t++; } return [n, t]; })()");
      log("map", await p.ask("Object.keys(localStorage).filter((k) => /partie/.test(k)).join()"), "within 20 tiles: loose stones", stones, "trees that give wood", trees);
      if (stones >= 10 && trees >= 15 || i === 7) break;
      await p.page.keyboard.press("Escape");
      await wait(500);
      await p.click("Sauver et revenir au titre");
      await wait(1200);
    }
    await p.shot("start");
  }
  await wait(1500);
  const camp: At = await p.ask("(({ x, y }) => ({ x: Math.floor(x), y: Math.floor(y) }))(__jeu.session.state.home)"), at = (x: number, y: number) => ({ x: camp.x + x, y: camp.y + y });
  log("home", camp, "player", await p.pos(), "capsule", await p.ask("__jeu.session.state.placed.find((p) => p.build === 'capsule')?.cells[0] ?? null"));
  const paths = () => p.ask("Object.keys(__jeu.session.state.paths).length"), filled = () => p.ask("__jeu.session.state.placed.some((p) => p.build === 'woodpile' && p.store.length)");
  const steps: [string, () => Promise<boolean>, () => Promise<void>][] = [
    ["the capsule is searched", async () => !await p.ask("__jeu.session.state.placed.some((p) => p.build === 'capsule')"), async () => void await p.work((await p.ask("__jeu.session.state.placed.find((p) => p.build === 'capsule')")).id, 30, "capsule")],
    ["slab", async () => await count("slab") > 0, () => make("slab", "camp", { stone: 3 }, at(-3, 2))],
    ["axe", () => has("tools", "axe"), () => tool("axe", { wood: 2, stone: 1, rope: 1 })],
    ["pickaxe", () => has("tools", "pickaxe"), () => tool("pickaxe", { wood: 2, stone: 2, rope: 1 })],
    ["knife", () => has("tools", "knife"), () => tool("knife", { wood: 1, stone: 1, fiber: 2 })],
    ["campfire", async () => await count("campfire") > 0, () => make("campfire", "camp", { wood: 3, stone: 2 }, at(-3, -2))],
    ["hut", async () => await count("hut") > 0, () => make("hut", "home", { wood: 10, fiber: 6, stone: 4 }, at(-7, 0))],
    ["woodpile", async () => await count("woodpile") > 0, () => make("woodpile", "camp", { wood: 4 }, at(-7, 6))],
    ["gatherer", async () => await count("gatherer") > 0, async () => {
      const spot = await p.ask(`(() => { const l = __iso.land(); let best = null, d = 1e9; for (let x = -30; x <= 30; x++) for (let y = -30; y <= 30; y++) { const X = ${camp.x} + x, Y = ${camp.y} + y; let n = 0; for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const q = l.plantAt(X + a, Y + b); if (q && q.tree && !/bush/.test(q.label) && Math.hypot(a, b) <= 5) n++; } const e = Math.hypot(x + 7, y - 6); if (n >= 7 && n < 20 && e < d && !l.land.wetTile(X, Y)) d = e, best = { x: X, y: Y }; } return best; })()`);
      if (!spot) throw new Error("no wood near the camp");
      await make("gatherer", "gather", { wood: 5, rope: 2 }, spot);
    }],
    ["a citizen came", async () => await p.ask("__jeu.session.state.citizens.length") > 0, async () => {
      await near("campfire");
      for (let i = 0; i < 40 && !await p.ask("__jeu.session.state.citizens.length"); i++) await p.pass(5), await wait(150);
      await wait(2000);
      await p.shot("citizen");
    }],
    ["paths", async () => await paths() > 3, async () => {
      await path("hut", "gatherer");
      await path("gatherer", "woodpile");
      if (await paths() < 4) throw new Error(`only ${await paths()} tiles of path`);
    }],
    ["the post works", filled, async () => {
      for (let i = 0; i < 40 && !await filled(); i++) {
        await p.pass(4);
        await wait(300);
        if (i === 8) await p.shot("workers");
      }
      await p.shot("woodpile-filled");
    }],
    ["En ligne and Copier", async () => await count("woodpile") > 2 || await count("totem") > 0, async () => {
      await get({ wood: 8 });
      await p.walkTo(camp.x - 6, camp.y + 9, 3);
      const before = await p.ask("__jeu.session.state.placed.length");
      await p.click('[data-tab="build"]');
      await wait(200);
      await p.click('[data-cat="camp"]');
      await wait(150);
      await p.click('[data-card="woodpile"]');
      await wait(200);
      await p.click("En ligne");
      await p.mouse(camp.x - 6.5, camp.y + 9.5);
      await p.page.mouse.down();
      for (let k = 1; k <= 4; k++) await p.mouse(camp.x - 6.5 + k * 0.5, camp.y + 9.5);
      await p.shot("row");
      await p.page.mouse.up();
      await wait(400);
      log("in line:", await p.ask("__jeu.session.state.placed.length") - before, "placed, in hand", await p.ask("__jeu.hand.held()"));
      await p.click("Copier");
      const hut = await p.ask("__jeu.session.state.placed.find((q) => q.build === 'hut')"), on = await p.ask(`__iso.scene.camera.screenOf({ x: ${hut.x} + 0.5, y: ${hut.y} + 0.5 })`);
      await p.mouse(hut.x + 0.5, hut.y + 0.5);
      await p.page.mouse.click(on.x, on.y);
      await wait(400);
      log("Copier on the hut, in hand:", await p.ask("__jeu.hand.held()"));
      await p.shot("copied");
      await p.click("Ranger");
      for (const q of await p.ask("__jeu.session.state.placed.filter((q) => q.build === 'woodpile' && !q.built)")) await p.work(q.id, 60, "row-site");
    }],
    ["hotte", () => has("unlocks", "hotte"), () => research("hotte", 5)],
    ["school", async () => await count("school") > 0, () => make("school", "town", { wood: 15, stone: 8, rope: 4, tablet: 3 }, at(-12, 2))],
    ["totem", async () => await count("totem") > 0 || await p.ask("__jeu.session.state.age") > 1, () => make("totem", "camp", { wood: 28, stone: 10, rope: 5, tablet: 5 }, at(-12, -4))],
    ["age 2", async () => await p.ask("__jeu.session.state.age") > 1, async () => {
      await wait(2000);
      await p.shot("age-2");
    }],
  ];
  for (const [name, done, go] of steps) {
    if (await done()) continue;
    if (Date.now() > END - 25_000) {
      log("time is over, the next run goes on at:", name);
      break;
    }
    log("...", name);
    await go();
    if (await done()) log("OK  ", name);
    else {
      bad++;
      log("RATE", name);
      await p.shot(`failed-${name.replace(/\W+/g, "-")}`);
      break;
    }
  }
} catch (e) {
  bad++;
  log("RATE", (e as Error).message);
  await p.shot("stopped").catch(() => {});
}
log("state", await p.ask("(({ age, time, tools, unlocks, placed, citizens, inventory }) => JSON.stringify({ age, time: Math.round(time), tools, unlocks, placed: placed.map((p) => p.build + (p.built ? '' : '*')).join(), citizens: citizens.length, bag: inventory.slots.map((s) => s.id + s.n).join() }))(__jeu.session.state)").catch(() => "?"));
for (let i = 0; i < 4 && !await p.ask("[...document.querySelectorAll('button')].some((b) => b.textContent.startsWith('Sauver et revenir') && b.offsetWidth)"); i++) await p.page.keyboard.press("Escape"), await wait(400); // the open windows close first
await p.click("Sauver et revenir au titre", 4).catch(() => log("not saved by the menu"));
await wait(500);
log("missing pictures:", await p.ask("[...__iso.missing].join(' ')").catch(() => "?"), "errors:", [...new Set(p.errors)].slice(0, 8));
await p.browser.close();
Deno.exit(bad ? 1 : 0);
