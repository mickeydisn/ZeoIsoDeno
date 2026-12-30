/**
 * A colony after the launch, with the real mouse and the real keys: a kept game with its hold full (colony_run.ts writes
 * it before each flight), then what a player does: "Partir", the button of the first camp, the flight, the camp, the post on
 * its vein, the oven, its goods, the parts made by hand, the beacon, and the goals after it. Given: only time (`pass`).
 *   deno run -A --no-lock --no-check colony.ts <port> <shots folder> <kept game .json.gz> [lune|oceane]
 */
import type { GameState } from "../../../libs/engine/game/types.ts";
import { Chores } from "./chores.ts";
import { type At, openGame, wait } from "./player.ts";

const [port = "8131", shots = ".", kept = "", planet = "lune"] = Deno.args;
const OWN = {
  lune: { ore: "selenite", post: "selenite_quarry", oven: "lens_oven", made: "moon_lens", part: "moon_cell" },
  oceane: { ore: "coral", post: "coral_post", oven: "lime_kiln", made: "lime", part: "sea_glass" },
}[planet as "lune" | "oceane"];
const T0 = Date.now(), p = await openGame(port, shots);
const log = (...a: unknown[]) => console.log(Math.round((Date.now() - T0) / 1000), ...a.map((x) => typeof x === "string" ? x : JSON.stringify(x)));
const say = (ok: boolean, ...a: unknown[]) => log(ok ? "ok " : "BAD", ...a);
const state = async (): Promise<GameState> => JSON.parse(await p.ask("JSON.stringify(__jeu.session.state)"));
const seen = (sel: string) => p.ask(`[...document.querySelectorAll(${JSON.stringify(sel)})].some((b) => b.offsetWidth)`);
/** The card of the planet, as the player reads it. */
const card = () => p.ask("(document.querySelector('.goal')?.parentElement?.innerText ?? '').replace(/\\s+/g, ' ')");
let spot: At = { x: 0, y: 0 };
const chores = new Chores(p, T0 + 285000, () => Promise.resolve(spot), log);

/** The window of the flights, found in the tabs. */
async function toRockets(): Promise<void> {
  for (const tab of await p.ask("[...document.querySelectorAll('[data-tab]')].map((b) => b.dataset.tab)")) if (!await seen("[data-card=travel]")) await p.click(`[data-tab="${tab}"]`, 1).catch(() => {}), await wait(250);
  await p.click("[data-card=travel]", 3), await wait(400);
}

const SPOTS = Array.from({ length: 225 }, (_, i) => ({ x: (i % 15) - 7, y: Math.floor(i / 15) - 7 })).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
/** Out of a reserve or a workshop with its window: what the bag lacks of `cost`. */
async function takeOut(cost: { id: string; n: number }[]): Promise<void> {
  for (const c of cost) {
    for (let i = 0; i < 4 && await p.have(c.id) < c.n; i++) {
      const q = (await state()).placed.find((x) => x.built && x.store.some((y) => y.id === c.id && y.n > 0));
      if (!q) break;
      await chores.window(q);
      const k = q.store.filter((y) => y.n > 0).findIndex((y) => y.id === c.id) + 1;
      await p.click(`[data-dialog=building] [data-empty="${c.id}"], [data-dialog=building] .ui-grid > :nth-child(${k})`, 2), await wait(150);
      await p.page.keyboard.press("Escape"), await wait(100);
    }
    if (await p.have(c.id) < c.n) throw new Error(`${await p.have(c.id)} of ${c.n} ${c.id}`);
  }
}

/** Its goods out of the reserve, its card, the first free place from `at` outwards, the button held. */
async function build(id: string, at: At): Promise<GameState["placed"][number]> {
  await takeOut(await p.ask(`__jeu.rules.builds.find((b) => b.id === "${id}").cost`));
  await p.walkTo(at.x + 0.5, at.y + 0.5, 3.5);
  const before = (await state()).nextId;
  if (!await seen('.tab.on[data-tab="build"]')) await p.click('[data-tab="build"]'), await wait(200);
  for (const cat of await p.ask("[...document.querySelectorAll('[data-cat]')].map((b) => b.dataset.cat)")) {
    if (cat === "search" || await p.ask(`!!document.querySelector('[data-card="${id}"]')`)) continue;
    await p.click(`[data-cat="${cat}"]`, 2), await wait(120);
  }
  await p.click(`[data-card="${id}"]`, 2), await wait(150);
  let why = "";
  for (const d of SPOTS) {
    await p.mouse(at.x + d.x + 0.5, at.y + d.y + 0.5);
    if ((why = await p.onLand() ? await p.ask("__jeu.hand.why || ''") : "under the menus")) continue;
    await p.page.mouse.down(), await wait(60), await p.page.mouse.up(), await wait(300);
    const q = (await state()).placed.find((x) => x.id >= before && x.build === id);
    if (!q) continue;
    await p.page.keyboard.press("Escape");
    say(await p.work(q.id, 40), id, "at", { x: q.x, y: q.y }, "|", await card());
    return q;
  }
  await p.page.keyboard.press("Escape");
  await p.shot(`no-${id}`);
  throw new Error(`${id} is not placed: ${why}`);
}

try {
  await p.open(), await wait(800);
  await p.importGame(kept), await wait(2500);
  if (await seen("[data-do=travel]")) await p.click("[data-do=travel]", 3), say(true, "the end screen leads to the planets");
  else {
    log("at home it says:", await p.ask("(document.querySelector('.jeu-todo, [class*=todo]')?.innerText ?? '').replace(/\\s+/g, ' ')"));
    await toRockets();
  }
  await wait(400), await p.click(`.tv-card[data-world="${planet}"]`, 3), await wait(200), await p.click(".tv-kit", 3), await wait(300);
  await p.shot("cargo"), await p.click(".dk-row .tv-go", 3), await wait(4000);
  const s = await state();
  say(s.planet === planet, "flight:", s.placed.map((q) => [q.build, q.store]));
  if (await seen("[data-window=travel]")) await p.page.keyboard.press("Escape");
  await wait(1500), await p.shot("landing"), log("it says:", await card());

  const depot = s.placed.find((q) => q.store.length)!, near = (x: number, y: number): At => ({ x: depot.x + x, y: depot.y + y });
  await build("campfire", near(3, 0));
  await build("hut", near(2, 3));
  await build("hut", near(5, 3));
  await build("relay", near(5, -2));
  await build(OWN.oven, near(1, -4));
  const me = await p.pos(), veins: At[] = await p.ask(`(() => { const l = __iso.land(), out = []; for (let x = -60; x <= 60; x++) for (let y = -60; y <= 60; y++) { const q = l.plantAt(${Math.floor(me.x)} + x, ${Math.floor(me.y)} + y); if (/ore_copper/.test(q?.label ?? "")) out.push({ x: q.x, y: q.y }); } return out.sort((a, b) => Math.hypot(a.x - ${me.x}, a.y - ${me.y}) - Math.hypot(b.x - ${me.x}, b.y - ${me.y})); })()`);
  say(veins.length > 0, "nearest vein:", veins[0], "of", veins.length);
  const post = await build(OWN.post, veins[0]);
  await p.shot("post");
  await chores.window(post), log("the post's window:", await p.ask("document.querySelector('[data-dialog=building]')?.innerText.replace(/\\s+/g, ' ').slice(0, 200)")), await p.shot("post-window"), await p.page.keyboard.press("Escape");
  // its crew is far and small: the player digs too, pours in the oven, and keeps the button on it
  const made = async () => (await state()).stats.produced[OWN.made] ?? 0, oven = (await state()).placed.find((q) => q.build === OWN.oven)!, m = chores.middle(oven);
  for (let round = 0; round < 6 && await made() < 30 && chores.left(90) > 0; round++) {
    await p.gather(OWN.ore, 40, 40);
    for (let i = 0; i < 4 && await p.have(OWN.ore) > 0 && await made() < 30; i++) {
      await chores.window(oven), await p.click(`[data-dialog=building] [data-pour="${OWN.ore}"]`, 3), await wait(200);
      if (!round && !i) await p.shot("poured");
      await p.click(`[data-dialog=building] [data-empty="${OWN.made}"]`, 1).catch(() => {});
      await p.page.keyboard.press("Escape"), await wait(150);
      const before = await made(), t0 = (await state()).time;
      await p.mouse(m.x, m.y, 0.4), await p.page.mouse.down(), await wait(900);
      if (!round && !i) await p.shot("help"), log("held:", await p.ask("__jeu.session.state.placed.find((q) => q.id === " + oven.id + ").helped > __jeu.session.state.time"), await card());
      await wait(7000), await p.page.mouse.up();
      const now = await state(), rate = ((now.stats.produced[OWN.made] ?? 0) - before) / (now.time - t0);
      log("in", Math.round(now.time - t0), "s:", (now.stats.produced[OWN.made] ?? 0) - before, "made,", rate.toFixed(3), "a second; crew", now.citizens.filter((z) => z.job === oven.id && z.phase === "work").length, "window:", await seen("[data-dialog=building]"));
      await p.pass(50);
    }
    const now = await state();
    log("post:", { store: now.placed.find((x) => x.id === post.id)!.store, crew: now.citizens.filter((z) => z.job === post.id).length }, "people", now.citizens.length, "made", await made(), "|", await card());
  }
  await takeOut([{ id: OWN.made, n: 30 }]);
  if (planet === "lune") await takeOut([{ id: "iron_ingot", n: 10 }]);
  else await takeOut([{ id: "sand", n: 10 }]);
  await chores.get([{ id: OWN.part, n: 10 }]), say(true, "ten parts made by hand |", await card());
  await build(`flag_${planet}`, near(0, 4)), await wait(800), await p.shot("beacon");
  await build("hut", near(8, 3)), await wait(500);
  for (let i = 0; i < 12 && !(await state()).done.includes(`c_${planet}`); i++) await p.pass(20), await wait(200);
  await wait(500);
  await p.shot("colony");
  const end = await state();
  if (chores.left(15) > 0 && end.done.includes(`c_${planet}`)) {
    await toRockets(), await p.click('.tv-card[data-world="home"]', 3), await wait(200), await p.click(".dk-row .tv-go", 3), await wait(4000);
    if (await seen("[data-window=travel]")) await p.page.keyboard.press("Escape");
    await wait(1200), await p.shot("home-again"), say(!(await state()).planet, "home again, it says:", await p.ask("(document.querySelector('.jeu-todo, [class*=todo]')?.innerText ?? '').replace(/\\s+/g, ' ')"));
  }
  log("done:", end.done.filter((d) => d.endsWith(planet)), "produced", end.stats.produced, "|", await card());
} catch (e) {
  log("STOPPED", String(e)), await p.shot("stopped").catch(() => {});
} finally {
  await Deno.writeTextFile(`${shots}/state.json`, JSON.stringify({ save: await p.ask("JSON.stringify(__jeu.session.state)").catch(() => "") })).catch(() => {});
  log("errors:", [...new Set(p.errors)].slice(0, 6));
  await p.browser.close().catch(() => {});
  Deno.exit(0);
}
