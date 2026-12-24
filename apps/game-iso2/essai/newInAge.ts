/**
 * What an age brings, done once with the real mouse from the kept game of the robot (apps/game-rules/tests/checkpoints/):
 * each research, tool and building of the age, then its great work. GIVEN by the trial, never by the player: the
 * materials in the bag, the walk to the place (the player is put beside it) and the time of the research.
 *   deno run -A --no-lock --no-check newInAge.ts <port> <shots folder> <age> [part, as 1/2] [only these, ids by commas]
 * One line per action: `ok` or `BAD`, what it did, what the player read. Under 4 minutes; from part 2 on, the researches are given.
 */
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { placesOf } from "../../../libs/engine/game/conf.ts";
import type { BuildDef, GameState, Placed, Stack } from "../../../libs/engine/game/types.ts";
import { readGameText, readRules } from "../../../libs/server/rules/gameRules.ts";
import { TextLineStream } from "jsr:@std/streams@1/text-line-stream";
import { type At, openGame, wait } from "./player.ts";
import { Chores } from "./chores.ts";

const [port = "8131", shots = ".", ageText = "2", partText = "1/1", onlyText = ""] = Deno.args, T0 = Date.now(), LIMIT = 245;
const age = Number(ageText), [part, parts] = partText.split("/").map(Number), only = onlyText.split(",").filter(Boolean);
const { rules } = checkRules(JSON.parse(await readGameText()));
/** Where a building fits, asked of the robot of the rules (its own program). */
const robot = new Deno.Command("deno", { args: ["run", "-A", "--no-lock", "--no-check", "apps/game-rules/tools/spots.ts"], stdin: "piped", stdout: "piped" }).spawn();
const asks = robot.stdin.getWriter(), answers = robot.stdout.pipeThrough(new TextDecoderStream()).pipeThrough(new TextLineStream()).getReader();
async function spotOf(state: GameState, build: string): Promise<{ cells: At[]; road: At[]; cost: Stack[] } | null> {
  await asks.write(new TextEncoder().encode(JSON.stringify({ state, build }) + "\n"));
  return JSON.parse((await answers.read()).value ?? "null");
}
/** The rules file of this age alone: its tools. */
const own = JSON.parse(Object.entries(await readRules()).find(([n]) => parseInt(n.slice(3)) === age)![1]);
const p = await openGame(port, shots), left = () => LIMIT - (Date.now() - T0) / 1000;
const c = new Chores(p, T0 + LIMIT * 1000, () => Promise.reject(new Error("no place asked")), () => {});
const CODE = /\b[a-z0-9]+_[a-z0-9_]+\b|undefined|NaN|\[object|\{\w+\}/;
const say = (ok: boolean, what: string, ...a: unknown[]) => console.log(ok ? "ok " : "BAD", `${Math.round(LIMIT - left())}s`, what, ...a.map((x) => typeof x === "string" ? x : JSON.stringify(x)));
const words = (sel: string): Promise<string> => p.ask(`(document.querySelector(${JSON.stringify(sel)})?.innerText ?? "").replace(/\\s+/g, " ")`);
const read = (text: string) => CODE.test(text) ? `RAW WORD ${text.match(CODE)![0]} in: ${text.slice(0, 200)}` : `« ${text.slice(0, 170)} »`;
const state = async (): Promise<GameState> => JSON.parse(await p.ask("JSON.stringify(__jeu.session.state)"));
/** The bag holds just this (given). */
const give = (cost: Stack[]) => p.ask(`(() => { const s = __jeu.session.state; s.inventory = { ...s.inventory, slots: ${JSON.stringify(cost.map((x) => ({ id: x.id, n: x.n })))} }; })()`);
const put = (at: At) => p.ask(`__iso.scene.walk.place(${at.x}, ${at.y})`).then(() => wait(700));
/** Researches given. */
const know = (ids: string[]) => p.ask(`(() => { const s = __jeu.session.state; for (const u of ${JSON.stringify(ids)}) if (!s.unlocks.includes(u)) s.unlocks.push(u); })()`);
const missing = (): Promise<string[]> => p.ask("[...__iso.missing]");
const find = async (id: number): Promise<Placed | undefined> => (await state()).placed.find((q) => q.id === id);
const middle = (cells: At[]) => ({ x: cells.reduce((n, q) => n + q.x, 0) / cells.length + 0.5, y: cells.reduce((n, q) => n + q.y, 0) / cells.length + 0.5 });

/** Every page of "Bâtir" until the card is there. */
async function takeCard(id: string): Promise<string> {
  if (!await p.ask("!!document.querySelector('.i2-tab.on[data-tab=\"build\"]')")) await p.click('[data-tab="build"]'), await wait(200);
  for (const cat of await p.ask("[...document.querySelectorAll('[data-cat]')].map((b) => b.dataset.cat)")) {
    if (cat === "search") continue; // it hides the others
    await p.click(`[data-cat="${cat}"]`, 2);
    await wait(120);
    if (!await p.ask(`!!document.querySelector('[data-card="${id}"]')`)) continue;
    const card = await p.ask(`document.querySelector('[data-card="${id}"]').innerText.replace(/\\s+/g, " ")`);
    await p.click(`[data-card="${id}"]`, 2);
    await wait(150);
    return card || "(no word)";
  }
  throw new Error("no card in Bâtir");
}

/** The rules' clock runs `seconds` at once, by half seconds (given). */
const pass = (seconds: number) => p.ask(`(() => { for (let t = 0; t < ${seconds}; t += 0.5) __jeu.session.update(0.5); })()`);

/** The window of the researches, the card, "Chercher"; then the time of the school. */
async function research(id: string): Promise<void> {
  await p.page.keyboard.press("KeyT");
  await wait(300);
  if (!await p.ask(`!!document.querySelector('[data-start="${id}"]')`)) await p.click("[data-all]", 1).catch(() => {}), await wait(200);
  await p.click(`[data-id="${id}"]`, 1).catch(() => {});
  await wait(150);
  const card = await words("[data-dialog=research], .jeu-research, [class*=research]");
  await p.click(`[data-start="${id}"]`, 3);
  await wait(150);
  await p.page.keyboard.press("Escape");
  const from = await p.ask("__jeu.session.state.time");
  let known = false;
  for (let i = 0; i < 40 && !known; i++) await pass(15), await wait(40), known = await c.has(id);
  const time = Math.round(await p.ask("__jeu.session.state.time") - from);
  if (!known) await p.shot(`${id}-notfound`);
  say(known, id, known ? `found out in ${time} s of game` : `NOT found out after ${time} s: ${JSON.stringify(await p.ask("__jeu.session.state.research ?? null"))}`, read(card));
}

/** Other places to try: along the water, or round about. */
const around = (mid: At, shore: boolean): Promise<At[]> => p.ask(`(() => { const l = __iso.land(), wet = (x, y) => l.land.wetTile(x, y), out = [], X = Math.floor(${mid.x}), Y = Math.floor(${mid.y}), R = ${shore ? 45 : 14};
  for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) { const a = X + x, b = Y + y; if (wet(a, b) || ${shore} && !(wet(a + 2, b) || wet(a - 2, b) || wet(a, b + 2) || wet(a, b - 2))) continue; if ((x + 99) % 3 || (y + 99) % 3) continue; out.push({ x: a + 0.5, y: b + 0.5, d: Math.hypot(x, y) }); }
  return out.sort((p, q) => p.d - q.d).slice(0, 40); })()`);

/** The path tool dragged over these tiles. */
async function drag(road: At[]): Promise<number> {
  const tiles = () => p.ask("Object.keys(__jeu.session.state.paths).length"), before = await tiles();
  await p.page.keyboard.press("KeyC");
  await wait(150);
  await p.mouse(road[0].x + 0.5, road[0].y + 0.5);
  await p.page.mouse.down();
  for (const t of road) await p.mouse(t.x + 0.5, t.y + 0.5);
  await p.page.mouse.up();
  await wait(200);
  await p.page.keyboard.press("Escape");
  return await tiles() - before;
}

async function building(def: BuildDef): Promise<void> {
  const told: string[] = [], s = await state();
  const spot = await spotOf(s, def.id);
  if (!spot) return say(false, def.id, "the robot finds no place on this land (not the page)");
  const mid = middle(spot.cells);
  await put({ x: mid.x, y: mid.y - Math.max(1.5, spot.cells.length ** 0.5 / 2 + 1.2) });
  await give(def.stages?.length ? def.stages[0].cost : spot.cost);
  const card = await takeCard(def.id);
  if (CODE.test(card)) told.push(read(card));
  const before = s.nextId;
  await p.mouse(mid.x, mid.y);
  await wait(150);
  const why = await p.ask("__jeu.hand.why || ''");
  await p.page.mouse.down(), await wait(60), await p.page.mouse.up(), await wait(350);
  let q = (await state()).placed.find((x) => x.id >= before && x.build === def.id);
  for (const at of q ? [] : await around(mid, !!def.needWater)) {
    // refused there: he tries other places, like a player who moves the mouse until it is green
    if (left() < 20) break;
    await put({ x: at.x, y: at.y - (def.needWater ? 0 : 2) });
    await p.mouse(at.x, at.y);
    await wait(120);
    if (!await p.ask("!!__jeu.hand.tool") || await p.ask("__jeu.hand.why || ''")) continue;
    await p.page.mouse.down(), await wait(60), await p.page.mouse.up(), await wait(350);
    q = (await state()).placed.find((x) => x.id >= before && x.build === def.id);
    if (q) break;
  }
  await p.page.keyboard.press("Escape");
  if (!q && await p.ask("!!document.querySelector('[data-dialog=building]')")) await p.page.keyboard.press("Escape");
  if (!q) return await p.shot(`${def.id}-refused`), say(false, def.id, `not placed: ${why || await p.ask("[...document.querySelectorAll('.jeu-message, .jeu-messages, [class*=toast]')].map((x) => x.innerText).join(' | ')")}`);
  let done = false;
  for (let stage = 1; stage <= Math.max(1, def.stages?.length ?? 1); stage++) {
    if (stage > 1) await give(def.stages![stage - 1].cost);
    done = await holdOn(q, () => def.stages?.length ? stage : 0);
    if (def.stages?.length && !done) {
      const now = await find(q.id);
      told.push(`stage ${now?.stage}/${def.stages.length} ${Math.round((now?.progress ?? 0) * 100)} %`);
    }
  }
  if (!done && def.fete) done = await feast(q, told);
  if (!done) return await p.shot(`${def.id}-notbuilt`), say(false, def.id, "placed, not built:", (await find(q.id))?.progress ?? "", read(await words("[data-dialog=building]")), told.join("; "));
  const moved = !q.cells.some((x) => spot.cells.some((y) => x.x === y.x && x.y === y.y));
  const laid = spot.road.length && !moved ? await drag(spot.road) : 0;
  let crew = "";
  if (placesOf(def) || def.porters) {
    const at = async () => (await state()).citizens.filter((z) => z.job === q.id || z.depot === q.id && z.job !== null).length;
    for (let i = 0; i < 6 && !await at(); i++) await pass(4), await wait(60);
    crew = await at() ? `, ${await at()} at work` : ", NOBODY comes";
    if (crew.includes("NOBODY")) {
      const now = await state(), own = now.placed.find((x) => x.id === q!.id);
      crew += ` (${JSON.stringify({ why: [...new Set(now.citizens.filter((z) => z.job === null).map((z) => `${z.phase} ${z.why?.code}`))], supply: own?.supply, empty: own?.empty })})`;
    }
  }
  let text = "";
  try {
    await openWindow(q);
    if (crew.includes("NOBODY")) {
      const fix = await p.ask("document.querySelector('[data-dialog=building] button.fix')?.textContent ?? ''");
      if (fix) {
        await p.click("[data-dialog=building] button.fix", 2).catch(() => {});
        for (let i = 0; i < 4; i++) await pass(4), await wait(60);
        if (/à côté/.test(fix)) crew += await outpost(q);
        crew += `, button « ${fix} » -> ${(await state()).citizens.filter((z) => z.job === q.id).length}`;
      } else crew += ", no button to repair";
    }
    text = await words("[data-dialog=building]");
    if (def.ageUp || crew.includes("NOBODY")) await p.shot(`${def.id}-window`);
  } catch (e) {
    // an ornament, a mill or a store of light has no window: the bubble under the mouse says what it is
    const bubble: string = await p.ask(`[...document.querySelectorAll("div, section")].filter((x) => x.offsetWidth && x.innerText?.startsWith(${JSON.stringify(def.name)})).map((x) => x.innerText.replace(/\\s+/g, " ")).sort((a, b) => a.length - b.length)[0] ?? ""`);
    if (def.role === "decor") text = `(an ornament: no window) ${bubble}`;
    else if (!def.workshop && !def.extractor && bubble) text = `(no window, its bubble) ${bubble}`;
    else text = `NO WINDOW ${(e as Error).message}`, await p.shot(`${def.id}-nowindow`);
  }
  await p.page.keyboard.press("Escape");
  const ok = !/-> 0|no button/.test(crew) && !text.startsWith("NO WINDOW") && !CODE.test(text) && !told.some((t) => t.startsWith("RAW"));
  say(ok, def.id, `placed${why ? ` (beside: ${why})` : ""}, built, path ${laid}/${spot.road.length}${crew}`, read(text), told.join("; "));
}

/** A post far from the village: the button of its window gives a hut, then a reserve, each put next to it. */
async function outpost(q: Placed): Promise<string> {
  let told = "";
  for (let turn = 0; turn < 4; turn++) {
    const tool = await p.ask("__jeu.hand.tool?.kind === 'build' ? __jeu.hand.tool.id : ''");
    if (!tool) break;
    const def = rules.builds.find((b) => b.id === tool)!, before = (await state()).nextId;
    await give(def.cost);
    let made: Placed | undefined;
    for (const at of await around({ x: q.x, y: q.y }, false)) {
      if (Math.hypot(at.x - q.x, at.y - q.y) < 4) continue;
      await p.mouse(at.x, at.y), await wait(150);
      if (await p.ask("__jeu.hand.why || ''")) continue;
      await p.page.mouse.down(), await wait(60), await p.page.mouse.up(), await wait(350);
      made = (await state()).placed.find((x) => x.id >= before && x.build === tool);
      if (made) break;
    }
    // an Escape with an empty hand opens the pause, and the clicks went to its menu
    if (await p.ask("!!__jeu.hand.tool")) await p.page.keyboard.press("Escape"), await wait(150);
    if (!made) return `${told}, ${tool} NOT PLACED`;
    // placed from afar: he comes near it to build, like at any other site
    await put({ x: middle(made.cells).x, y: middle(made.cells).y - 2 });
    told += `, ${tool} built ${await holdOn(made, () => 0)}`;
    for (let i = 0; i < 75 && !(await state()).citizens.some((z) => z.job === q.id); i++) await pass(4), await wait(60);
    if ((await state()).citizens.some((z) => z.job === q.id)) break;
    await openWindow(q);
    told += ` (new home: ${JSON.stringify((await state()).citizens.filter((z) => z.home === made!.id).map((z) => [z.phase, z.why?.code, Math.round(Math.hypot(z.x - q.x, z.y - q.y))]))}) then « ${await p.ask("document.querySelector('[data-dialog=building] button.fix')?.textContent ?? document.querySelector('[data-dialog=building]')?.innerText.slice(0, 160).replace(/\\s+/g, ' ')")} »`;
    await p.click("[data-dialog=building] button.fix", 2).catch(() => {}), await wait(200);
  }
  return told;
}

/** The great work waits for the feast of the town: what the player reads on the card, on the site and in the window of the town, then the wait itself (its time is given). */
async function feast(q: Placed, told: string[]): Promise<boolean> {
  await p.shot("feast-asked");
  const card = () => p.ask("(document.querySelector('.jeu-todo, [class*=todo], .jeu-quests')?.innerText ?? '').replace(/\\s+/g, ' ')");
  const age = (await state()).age, from = await p.ask("__jeu.session.state.time");
  told.push(`asked: ${read(await card())}`);
  const m = middle(q.cells);
  await p.mouse(m.x, m.y, 0.2), await wait(700);
  told.push(`site: ${read(await p.ask("(document.querySelector('.jeu-tip, .tip, [class*=tooltip]')?.innerText ?? '').replace(/\\s+/g, ' ')"))}`);
  for (let i = 0; i < 90 && !(await find(q.id))?.built; i++) {
    await pass(15), await wait(120);
    if (i === 6) await p.shot("feast-half"), told.push(`later: ${read(await card())}`);
  }
  const now = await state(), done = !!now.placed.find((x) => x.id === q.id)?.built;
  told.push(`feast: ${Math.round((now.time - from) / 60)} min of game, age ${age} -> ${now.age}`);
  await wait(1200), await p.shot("feast-done");
  return done;
}

/** The button held on a site until it stands, or until its stage is over. */
async function holdOn(q: Placed, stage: () => number): Promise<boolean> {
  const m = middle(q.cells), front = { x: Math.min(...q.cells.map((c) => c.x)) + 0.5, y: Math.min(...q.cells.map((c) => c.y)) + 0.5 };
  for (const [at, up] of [[m, 0.2], [front, 0.1], [m, 0.7], [front, 0]] as const) {
    // a tall neighbour drawn over the site opened its window instead: close it, then aim lower
    if (await p.ask("!!document.querySelector('[data-dialog=building]')")) await p.page.keyboard.press("Escape"), await wait(200);
    await p.mouse(at.x, at.y, up);
    await p.page.mouse.down();
    let last = -1, still = 0;
    for (let i = 0; i < 400 && still < 25; i++) {
      await wait(100);
      const now = await p.ask(`(() => { const x = __jeu.session.state.placed.find((x) => x.id === ${q.id}); return x ? [x.progress, x.built, x.stage ?? 0] : [1, true, 0]; })()`);
      if (now[1]) return await p.page.mouse.up(), await wait(150), true;
      still = now[0] === last ? still + 1 : 0, last = now[0];
      const n = rules.builds.find((b) => b.id === q.build)!.stages?.length;
      if (n && stage() && now[0] >= stage() / n - 1e-6) return await p.page.mouse.up(), false;
    }
    await p.page.mouse.up();
  }
  return false;
}

async function openWindow(q: Placed): Promise<void> {
  const m = middle(q.cells);
  // an Escape too many opened the pause: closed first
  for (let i = 0; i < 3 && await p.ask("document.body.innerText.includes('Le temps du jeu est arr')"); i++) await p.page.keyboard.press("Escape"), await wait(200);
  for (const [up, side] of [[0.2, 0], [0.8, 0], [1.4, 0], [0, 0], [0.4, 0.8], [0.4, -0.8], [1, 0.8], [1, -0.8]]) {
    await p.mouse(m.x + side, m.y - side, up); // beside too: a tree in front takes the click
    await wait(100);
    await p.page.mouse.down(), await wait(60), await p.page.mouse.up(), await wait(300);
    if (await p.ask("!!document.querySelector('[data-dialog=building]')")) return;
  }
  throw new Error("a click does not open it");
}

/** The launch pad filled from the bag by its buttons (the goods are given), then the start, and what the page says at the end. */
async function launch(): Promise<void> {
  const pad = (await state()).placed.find((q) => rules.builds.find((b) => b.id === q.build)?.role === "launchpad" && q.built)!;
  const needs: Stack[] = [...(rules.parts ?? []).map((x) => ({ id: x.fixed, n: 1 })), ...rules.launch!.needs], held = () => find(pad.id).then((q) => q!.store.reduce((n, x) => n + x.n, 0));
  await openWindow(pad);
  for (let i = 0; i < needs.length; i += 6) {
    await give(needs.slice(i, i + 6)), await wait(300);
    await p.click(needs.length - i > 1 ? "[data-dialog=building] [data-load=all]" : `[data-dialog=building] [data-load="${needs[i].id}"]`, 3), await wait(200);
  }
  await p.shot("pad-full");
  const full = await held();
  await p.click("[data-dialog=building] [data-launch]", 3), await wait(300);
  for (let i = 0; i < 30 && !await p.ask("!!__jeu.session.state.ended"); i++) await pass(3), await wait(200);
  await wait(1500);
  await p.shot("launched");
  say(await p.ask("!!__jeu.session.state.ended"), "launch", `${full} of ${needs.reduce((n, c) => n + c.n, 0)} loaded with the buttons;`, read(await p.ask("[...document.querySelectorAll('[class*=end], [class*=film]')].map((x) => x.innerText).join(' | ')")));
}

/** A step that fails is told; the next one is tried. */
async function step(what: string, run: () => Promise<void>): Promise<void> {
  if (left() < 14) return say(false, what, "NOT TRIED: time is over");
  try {
    // an Escape too many opened the pause
    if (await p.ask("[...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Reprendre' && b.offsetWidth)")) await p.click("Reprendre", 2), await wait(200);
    await run();
  } catch (e) {
    say(false, what, String(e).slice(0, 220));
    await p.shot(`${what}-stopped`).catch(() => {});
    await p.page.mouse.up().catch(() => {});
    for (let i = 0; i < 2; i++) await p.page.keyboard.press("Escape");
  }
}

try {
  await p.open();
  await wait(800);
  await p.importGame(`apps/game-rules/tests/checkpoints/age${age}.json.gz`);
  await wait(2500);
  await p.shot(`age${age}`);
  say(true, "loaded", { age: (await state()).age, people: (await state()).citizens.length }, "quests:", read(await words(".jeu-quests, .jeu-todo, [class*=quest]")));
  const news = rules.unlocks.filter((u) => (u.age ?? 1) === age && !u.auto); // the others come by themselves
  await know(rules.unlocks.filter((u) => (u.age ?? 1) < age).map((u) => u.id)); // what the robot left behind it
  if (part === 1) {
    // a try of a few things only: the other researches are given
    if (only.length) await know(news.filter((u) => !only.includes(u.id)).map((u) => u.id));
    const todo = [...news], had = new Set((await state()).unlocks);
    for (let turn = 0; todo.length && turn < 40; turn++) {
      const i = todo.findIndex((u) => (u.needs ?? []).every((n) => had.has(n)));
      if (i < 0) break;
      const [u] = todo.splice(i, 1);
      if (!had.has(u.id) && (!only.length || only.includes(u.id))) await step(u.id, async () => {
        await give(u.cost);
        await research(u.id);
      });
      had.add(u.id);
    }
    for (const tool of own.items.filter((t: { id: string; tool?: unknown }) => t.tool)) {
      if (only.length && !only.includes(tool.id)) continue;
      await step(tool.id, async () => {
        const rec = rules.recipes.find((r) => r.out.id === tool.id)!, table = (await state()).placed.find((q) => q.build === rec.at && q.built);
        if (table) await put({ x: middle(table.cells).x, y: middle(table.cells).y - 2 });
        await give(rec.in);
        await p.page.keyboard.press("KeyE");
        await wait(300);
        for (const page of await p.ask("[...document.querySelectorAll('[data-page]')].map((b) => b.dataset.page)")) {
          if (await p.ask(`!!document.querySelector('[data-craft="${rec.id}"]')`)) break;
          await p.click(`[data-page="${page}"]`, 1).catch(() => {}), await wait(150);
        }
        await p.click(`[data-craft="${rec.id}"]`, 3);
        const has = () => p.ask(`(() => { const s = __jeu.session.state; return s.tools.includes("${tool.id}") || s.inventory.slots.some((x) => x.id === "${tool.id}"); })()`);
        for (let i = 0; i < 40 && !await has(); i++) await pass(3), await wait(40); // the time it takes to make
        await p.page.keyboard.press("Escape");
        say(await has(), tool.id, "made in the bag window at", rec.at);
      });
    }
  } else await know(news.map((u) => u.id));
  // those that come by themselves in this age wait for something this kept game has not done: given, or their cards stay shut
  await know(rules.unlocks.filter((u) => (u.age ?? 1) === age && u.auto).map((u) => u.id));
  const builds = rules.builds.filter((b) => b.age === age && !b.salvage && !b.planet).sort((a, b) => Number(!!a.ageUp) - Number(!!b.ageUp)), size = Math.ceil(builds.length / parts);
  const mine = only.length ? builds.filter((b) => only.includes(b.id)) : builds.slice((part - 1) * size, part * size);
  for (const def of mine) await step(def.id, () => building(def));
  if (mine.some((b) => b.role === "launchpad")) await step("launch", launch);
  await p.shot("end");
  const s = await state();
  say(true, "end", { age: s.age, done: s.done.filter((d) => rules.objectives.some((o) => o.id === d)).length }, "quests:", read(await words(".jeu-quests, .jeu-todo, [class*=quest]")), "pictures missing:", await missing());
} catch (e) {
  console.log("STOPPED", String(e));
  await p.shot("stopped").catch(() => {});
} finally {
  console.log("errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
  robot.kill();
  await p.browser.close().catch(() => {});
  Deno.exit(0);
}
