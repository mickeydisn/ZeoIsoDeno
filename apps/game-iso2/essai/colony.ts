/**
 * The colony after the launch, with the real mouse: the kept game of age 9 with the rocket gone and the hold's goods in a
 * reserve (GIVEN), then what a player does: the window "Partir", the cargo typed in, the flight, and on the moon the fire,
 * the hut, the quarry on its vein, the oven. The time of the rules is given too (`pass`), and the walk to the vein.
 *   deno run -A --no-lock --no-check colony.ts <port> <shots folder>
 */
import { figuresOf } from "../../../libs/engine/game/ending.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { type At, openGame, wait } from "./player.ts";

const [port = "8131", shots = "."] = Deno.args;
const KIT: [string, number][] = [["wood", 80], ["stone", 30], ["fiber", 16], ["brick", 20], ["iron_ingot", 20], ["hull", 5], ["ration", 20]];
const { rules } = checkRules(JSON.parse(await readGameText()));
const p = await openGame(port, shots);
const say = (ok: boolean, ...a: unknown[]) => console.log(ok ? "ok " : "BAD", ...a.map((x) => typeof x === "string" ? x : JSON.stringify(x)));
const state = async (): Promise<GameState> => JSON.parse(await p.ask("JSON.stringify(__jeu.session.state)"));
const pass = (seconds: number) => p.ask(`(() => { for (let t = 0; t < ${seconds}; t += 0.5) __jeu.session.update(0.5); })()`);
const said = () => p.ask("[...document.querySelectorAll('.jeu-message, .jeu-messages, [class*=toast], [class*=message]')].map((x) => x.innerText).join(' | ').slice(0, 200)");
const seen = (sel: string) => p.ask(`[...document.querySelectorAll(${JSON.stringify(sel)})].some((b) => b.offsetWidth)`);

async function takeCard(id: string): Promise<void> {
  if (!await seen('.i2-tab.on[data-tab="build"]')) await p.click('[data-tab="build"]'), await wait(200);
  for (const cat of await p.ask("[...document.querySelectorAll('[data-cat]')].map((b) => b.dataset.cat)")) {
    if (cat === "search") continue;
    await p.click(`[data-cat="${cat}"]`, 2), await wait(120);
    if (await p.ask(`!!document.querySelector('[data-card="${id}"]')`)) {
      await p.click(`[data-card="${id}"]`, 2), await wait(150);
      return;
    }
  }
  throw new Error(`no card ${id} in Bâtir`);
}

/** Places it at the first spot the page accepts, from `at` outwards, and holds the button until it stands. */
async function build(id: string, at: At): Promise<boolean> {
  await takeCard(id);
  const before = (await state()).nextId;
  let q: GameState["placed"][number] | undefined, why = "";
  const spots = Array.from({ length: 121 }, (_, i) => ({ x: (i % 11) - 5, y: Math.floor(i / 11) - 5 })).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  for (const d of spots) {
    await p.mouse(at.x + d.x + 0.5, at.y + d.y + 0.5), await wait(60);
    if (!await p.ask("!!__jeu.hand.tool")) break;
    if ((why = await p.ask("__jeu.hand.why || ''"))) continue;
    await p.page.mouse.down(), await wait(60), await p.page.mouse.up(), await wait(300);
    q = (await state()).placed.find((x) => x.id >= before && x.build === id);
    if (q) break;
  }
  await p.page.keyboard.press("Escape");
  if (!q) return say(false, id, "not placed:", why, await said()), false;
  const m = { x: q.cells.reduce((n, c) => n + c.x, 0) / q.cells.length + 0.5, y: q.cells.reduce((n, c) => n + c.y, 0) / q.cells.length + 0.5 };
  for (const up of [0.2, 0.7, 0]) {
    await p.mouse(m.x, m.y, up), await p.page.mouse.down();
    for (let i = 0; i < 160 && !(await state()).placed.find((x) => x.id === q!.id)?.built; i++) await wait(100);
    await p.page.mouse.up();
    if ((await state()).placed.find((x) => x.id === q!.id)?.built) return say(true, id, "built by hand at", m), true;
  }
  return say(false, id, "placed, not built", await said()), false;
}

try {
  await p.open(), await wait(800);
  await p.importGame("apps/game-rules/tests/checkpoints/age9.json.gz", (game) => {
    const g = game as unknown as GameState, depot = g.placed.find((q) => ["woodpile", "warehouse", "sortinghouse", "granary"].includes(q.build) && q.built)!;
    // the pad of the launch, beside the player
    const pad = rules.builds.find((b) => b.role === "launchpad")!, cells = Array.from({ length: 25 }, (_, i) => ({ x: Math.round(g.player!.x) + 40 + i % 5, y: Math.round(g.player!.y) + 40 + Math.floor(i / 5) }));
    g.placed.push({ id: g.nextId++, build: pad.id, ...cells[0], r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null } as never);
    g.ended = { time: g.time, figures: figuresOf(g, rules) };
    depot.store = [...KIT, ["rocket_fuel", 20] as [string, number]].map(([id, n]) => ({ id, n }));
  });
  await wait(2500), await p.shot("home");
  // the end screen of the launch, and its button; later on, the menu "Ville"
  if (await seen(".ln-travel")) await p.click(".ln-travel", 3), say(true, "the end screen leads to the planets");
  else {
    for (const tab of await p.ask("[...document.querySelectorAll('[data-tab]')].map((b) => b.dataset.tab)")) {
      if (!await seen("[data-card=travel]")) await p.click(`[data-tab="${tab}"]`, 1).catch(() => {}), await wait(250);
    }
    await p.click("[data-card=travel]", 2).catch((e) => say(false, String(e)));
  }
  await wait(400), await p.shot("travel");
  await p.click('.tv-card[data-world="lune"]', 3), await wait(200);
  if (await seen(".tv-kit")) await p.click(".tv-kit", 2), await wait(300);
  else for (const [id, n] of KIT) {
    await p.click(`.tv-n[data-item="${id}"]`, 2);
    await p.page.keyboard.down("Control"), await p.page.keyboard.press("KeyA"), await p.page.keyboard.up("Control");
    await p.page.keyboard.type(String(n)), await p.page.keyboard.press("Enter"), await wait(120);
  }
  await p.shot("cargo");
  await p.click(".dk-row .tv-go", 3), await wait(4000);
  say(true, "the window says:", await p.ask("(document.querySelector('[data-window=travel]')?.parentElement?.innerText ?? 'closed').slice(-160)"));
  let s = await state();
  say(s.planet === "lune", "flight:", { planet: s.planet, store: s.placed.slice(0, 2).map((q) => [q.build, q.store]) }, await said());
  if (await seen("[data-window=travel]")) await p.page.keyboard.press("Escape");
  await wait(2500), await p.shot("moon");
  say(true, "what the player reads:", await p.ask("(document.querySelector('.jeu-quests, .jeu-todo, [class*=quest]')?.innerText ?? '').replace(/\\s+/g, ' ')"));
  if (await seen(".i2-end, .ln-end")) say(false, "the end screen is still open");
  // the goods of the landing are in its reserve: the player takes them in the bag with its window
  const depot = s.placed.find((q) => q.store.length)!;
  await p.walkTo(depot.x - 0.5, depot.y + 1.5, 1.2);
  await p.mouse(depot.x + 0.5, depot.y + 0.5, 0.3), await p.page.mouse.down(), await wait(60), await p.page.mouse.up(), await wait(400), await p.shot("reserve");
  say(true, "its window:", await p.ask("[...document.querySelectorAll('[data-dialog=building] [data-item], [data-dialog=building] button')].map((b) => [b.tagName, JSON.stringify(b.dataset), b.innerText.slice(0, 20)].join(' ')).slice(0, 14)"));
  for (const [id] of [...KIT, KIT[0]]) {
    // a right click, or a click, on its picture: as the window says
    for (const sel of [`[data-take="${id}"]`, `[data-empty="${id}"]`, `[data-out="${id}"]`, `[data-item="${id}"]`]) if (await seen(`[data-dialog=building] ${sel}`)) { await p.click(`[data-dialog=building] ${sel}`, 1).catch(() => {}), await wait(150); break; }
  }
  if (await seen("[data-dialog=building]")) await p.page.keyboard.press("Escape");
  const bag = (await state()).inventory.slots.filter(Boolean).map((x) => [x.id, x.n]);
  say(bag.some(([id]) => id === "brick"), "in the bag:", bag);
  const me = await p.pos(), here = { x: Math.floor(me.x), y: Math.floor(me.y) };
  await build("campfire", { x: here.x + 2, y: here.y + 2 });
  await build("hut", { x: here.x + 4, y: here.y + 1 });
  const ores: { x: number; y: number; label: string; d: number }[] = await p.ask(`(() => { const l = __iso.land(), out = []; for (let x = -140; x <= 140; x++) for (let y = -140; y <= 140; y++) { const q = l.plantAt(${here.x} + x, ${here.y} + y); if (/ore_/.test(q?.label ?? "")) out.push({ x: ${here.x} + x, y: ${here.y} + y, label: q.label, d: Math.round(Math.hypot(x, y)) }); } return out.sort((a, b) => a.d - b.d); })()`);
  const vein = ores.find((o) => /copper/.test(o.label));
  say(!!vein, "nearest vein of selenite:", vein, "ores within 140 tiles:", ores.length, [...new Set(ores.map((o) => o.label))]);
  if (vein) {
    await p.ask(`__iso.scene.walk.place(${vein.x - 3}, ${vein.y - 3})`), await wait(2500), await p.shot("vein");
    await build("selenite_quarry", vein);
  }
  await p.ask(`__iso.scene.walk.place(${here.x}, ${here.y})`), await wait(800);
  await build("lens_oven", { x: here.x - 3, y: here.y + 2 });
  await pass(240), await wait(600);
  s = await state();
  say(s.citizens.length > 0, "after 4 min:", { people: s.citizens.length, jobs: s.citizens.map((z) => z.why?.code ?? z.phase), paths: Object.keys(s.paths).length, selenite: s.placed.flatMap((q) => q.store).filter((x) => x.id === "selenite"), done: s.done.filter((d) => /lune/.test(d)) });
  await p.shot("colony");
} catch (e) {
  console.log("STOPPED", String(e)), await p.shot("stopped").catch(() => {});
} finally {
  console.log("errors:", JSON.stringify([...new Set(p.errors)].slice(0, 6)));
  await p.browser.close().catch(() => {});
  Deno.exit(0);
}
