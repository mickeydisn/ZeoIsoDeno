/**
 * Browser trial of the great viaduct with the real mouse. SET BY SCRIPT: a kept game of age 8 without its viaduct, a full bag,
 * two villages that trade by boat on the river, the end of the building site, the stations and the train (asked of the rules).
 * Done by the hand of a player: the viaduct in hand over dry land then over the river, its window, the rails up to both ends.
 *   deno run -A --no-lock --no-check viaduct.ts <port> <shots folder> <kept age8 .json.gz>
 */
import { type At, openGame, wait } from "./player.ts";
import { findViaductSite } from "./viaductSite.ts";

const [port = "8124", shots = ".", kept = "apps/game-rules/tests/checkpoints/age8.json.gz"] = Deno.args;
let bad = 0;
const check = (name: string, ok: boolean, info: unknown = "") => (ok || bad++, console.log(ok ? "OK  " : "FAIL", name, JSON.stringify(info)));
const site = findViaductSite()!, { at, west, east, ports } = site, p = await openGame(port, shots);
const state = (what: string) => p.ask(`(() => { const s = __jeu.session.state; return ${what}; })()`);
const said = () => p.ask("[...document.querySelectorAll('[class*=toast],[class*=msg],[class*=message]')].filter((e) => e.offsetWidth).map((e) => e.innerText).join(' / ').slice(0, 300)");
async function drag(a: At, b: At, shot = "") {
  await p.mouse(a.x + 0.5, a.y + 0.5);
  await p.page.mouse.down({ button: "left" });
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  for (let i = 1; i <= n; i++) await p.mouse(a.x + (b.x - a.x) * i / n + 0.5, a.y + (b.y - a.y) * i / n + 0.5);
  await wait(500);
  if (shot) await p.shot(shot);
  const tip = await p.ask("[...document.querySelectorAll('[class*=tip], .i2-aim, [class*=Tip]')].filter((e) => e.offsetWidth).map((e) => e.innerText).join(' / ').slice(0, 300)");
  await p.page.mouse.up({ button: "left" });
  await wait(500);
  return tip;
}
const stand = async (to: At) => (await p.ask(`__iso.scene.player.spawn(${to.x + 0.5}, ${to.y + 0.5})`), await wait(1500));
const away = () => p.page.mouse.move(800, 860);

try {
  await p.open();
  await p.importGame(kept, (g) => {
    const town = (id: number, name: string, to: At) => ({ id, name, biome: "forest", x: to.x, y: to.y, level: 1, stock: [], grows: [], acc: 0 });
    (g.unlocks as string[]).push("pont_pierre");
    Object.assign(g, {
      placed: [], nextId: 901,
      paths: {}, bridges: {}, earth: {}, ramps: {}, belts: undefined, rail: undefined, citizens: [], robots: undefined, trips: undefined,
      towns: [town(1, "Amont", ports[0]), town(2, "Aval", ports[1])], links: [{ id: 1, a: 1, b: 2, kind: "boat", item: "wood", acc: 0 }],
      inventory: { size: 60, slots: ["wood", "stone", "gravel", "rail", "sleeper", "steel", "iron_ingot", "plank", "locomotive", "wagon", "coal", "brick", "glass", "copper_ingot", "rope", "cutstone", "tool", "lime", "cement", "beam", "charcoal"].map((id) => ({ id, n: 600 })) },
      player: { ...(g.player as object), x: at.x - 6, y: at.y - 6 }, noFog: true,
    });
  });
  await wait(3500);
  await stand({ x: at.x - 5, y: at.y - 6 });
  // in hand: dry land, then the river
  await p.click('[data-tab="build"]');
  await wait(300);
  for (const cat of await p.ask("[...document.querySelectorAll('.i2-cat[data-cat]')].map((e) => e.dataset.cat).filter((c) => c !== 'search')")) {
    await p.click(`[data-cat="${cat}"]`);
    await wait(150);
    if (await p.ask("!!document.querySelector('[data-card=\"viaduct\"]')")) break;
  }
  console.log("card:", await p.ask("[...document.querySelectorAll('[data-card=\"viaduct\"]')].map((e) => [e.title, e.innerText].join(' | ')).join()"));
  await p.click('[data-card="viaduct"]');
  const hand = () => p.ask("({ why: __jeu.hand.why, note: __jeu.hand.note, turn: __jeu.hand.turn })");
  await p.mouse(at.x - 11.5, at.y - 6.5);
  await wait(500);
  await p.shot("in-hand-dry");
  console.log("dry:", await hand());
  await p.mouse(at.x + 0.5, at.y + 0.5);
  await wait(500);
  await p.shot("in-hand-river");
  const there = await hand();
  check("in hand over the river it says a good place", /Bonne place/.test(there.note) && !there.why, there);
  await p.page.mouse.down();
  await wait(60);
  await p.page.mouse.up();
  await wait(600);
  const laid = await state(`(() => { const p = s.placed.find((p) => p.build === "viaduct"); return p && { id: p.id, r: p.r, over: Object.keys(p.over ?? {}).length, x: Math.min(...p.cells.map((c) => c.x)), y: Math.min(...p.cells.map((c) => c.y)) }; })()`);
  check("it is placed over the river", laid?.over > 0 && laid.x === at.x - 2 && laid.y === at.y - 2, laid ?? await said());
  await p.page.keyboard.press("Escape");
  // its site over the river, stage by stage
  for (const stage of [1, 2, 3]) {
    await state(`(Object.assign(s.placed.find((p) => p.build === 'viaduct'), { built: false, progress: ${stage} / 4, stage: ${stage} }), 1)`);
    await wait(1500);
    await away();
    await p.shot(`site-${stage}`);
  }
  await state("(Object.assign(s.placed.find((p) => p.build === 'viaduct'), { built: true, progress: 1, stage: 3 }), 1)");
  await wait(1500);
  await away();
  await p.shot("alone");
  check("its deck is laid", (await state("Object.keys(s.decks ?? {}).length")) === 5);
  // its window
  await p.mouse(at.x + 0.5, at.y + 0.5, 1.5);
  await p.page.keyboard.press("KeyF");
  await wait(700);
  if (!await p.ask("/plus vite/.test(document.body.innerText)")) await p.page.mouse.click(...Object.values(await p.ask("({ x: __jeu.pointer.x, y: __jeu.pointer.y })")) as [number, number]), await wait(700);
  await p.shot("window");
  const words = await p.ask("[...document.querySelectorAll('.bx-line')].map((e) => e.innerText).join(' / ')");
  check("its window says what it gives and what is missing", /relie des rails aux deux bouts/i.test(words) && /24 cases/.test(words), words);
  await p.page.keyboard.press("Escape");
  await wait(300);
  for (let i = 0; i < 2; i++) await p.page.mouse.wheel({ deltaY: 120 }), await wait(200);
  await p.click('[data-tab="paths"]').catch(() => p.click("Chemins"));
  await wait(300);
  await p.click("Rails");
  // the line asks for no option: the high arches go on by themselves
  await stand({ x: at.x - 14, y: at.y - 5 });
  console.log("west tip:", await drag(west[0], west[1], "rails-drawn"), await said());
  await stand({ x: at.x + 14, y: at.y - 5 });
  console.log("east tip:", await drag(east[0], east[1]), await said());
  const made = await state(`({ rails: Object.values(s.paths).filter((t) => t === "rail").length, decks: Object.keys(s.decks).length, cut: s.links[0].cut })`);
  check("rails joined at both ends, the arches go on", made.rails >= 50 && made.decks > 10, made);
  await p.click('[data-hand="drop"]').catch(() => {});
  await away();
  await wait(1200);
  await p.shot("joined");
  const send = (a: unknown) => p.ask(`__jeu.session.dispatch(${JSON.stringify(a)}).filter((e) => e.type === "refused").map((e) => e.text).join()`);
  for (const ys of [[1, 2, 0, 3], [-1, -2, 0, -3]]) {
    for (const dy of ys) {
      const no = await send({ type: "rail", op: "station", x: (ys[0] > 0 ? west[0].x : east[0].x) + dy, y: at.y });
      if (!no) break;
      console.log("station", dy, no);
    }
  }
  const st = await state("s.rail?.stations.map((x) => x.id)");
  check("two stations", st?.length === 2);
  console.log("train:", await send({ type: "rail", op: "train", station: st[0], wagons: 1 }));
  const id = await state("s.rail.trains[0]?.id");
  console.log("schedule:", await send({ type: "rail", op: "schedule", id, stops: st.map((station: number) => ({ station, until: "time", seconds: 2 })) }));
  await stand({ x: at.x - 5, y: at.y - 6 });
  await away();
  const seen = () => p.ask(`(() => { const all = [...__iso.scene.list.wanted.values()]; const near = (t, r) => Math.abs(t.x - ${at.x}) < r && Math.abs(t.y - ${at.y}) < r;
    return { train: all.filter((t) => /^net:train:.*:[0-9]+$/.test(t.id) && near(t, 3)).length, boat: all.filter((t) => /^net:mover:1:/.test(t.id) && near(t, 2.6)).length }; })()`);
  let over = 0, under = 0, both = 0;
  const end = Date.now() + 110_000;
  while (Date.now() < end && both < 4) {
    const n = await seen();
    if (n.train >= 2 && n.boat) both++, await p.shot("train-and-boat");
    else if (n.train >= 2 && over++ < 4) await p.shot("train-over");
    else if (n.boat && under++ < 3) await p.shot("boat-under");
    await wait(120);
  }
  check("a real train runs over the viaduct", over + both > 0, { over, under, both });
  check("a real boat passes under it", under + both > 0);
} catch (e) {
  check("the trial ends", false, String((e as Error).stack ?? e).slice(0, 400));
  await p.shot("stopped").catch(() => {});
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')").catch(() => "?"), "errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
await p.browser.close().catch(() => {});
console.log(bad ? `${bad} FAIL` : "ALL GOOD");
Deno.exit(bad ? 1 : 0);
