/**
 * Browser trial of the works on the water with the real mouse, one part a run (a browser run lasts 5 minutes at most).
 * SET BY SCRIPT: a kept game of age 8 with a full bag and nothing laid (canalSite.ts says where).
 *   canal: a canal 3 wide across a path, Ctrl Z, Ctrl Y, filled again. rail: a high rail bridge, Ctrl Z, Ctrl Y, a train
 *   on its slopes. road: a high road bridge and the cart that takes it; low bridges of each kind of way.
 *   deno run -A --no-lock --no-check ouvrages.ts <part> <port> <shots folder>
 */
import { findSite } from "./canalSite.ts";
import { type At, openGame, wait } from "./player.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";

const [part = "canal", port = "8124", shots = ".", kept = "apps/game-rules/tests/checkpoints/age8.json.gz"] = Deno.args;
let bad = 0;
const check = (name: string, ok: boolean, info: unknown = "") => (ok || bad++, console.log(ok ? "OK  " : "FAIL", name, JSON.stringify(info)));
const site = findSite({} as GameState)!, p = await openGame(port, shots);
const { rail, path, canal, ports } = site;
const state = (what: string) => p.ask(`(() => { const s = __jeu.session.state; return ${what}; })()`);
const send = (a: unknown) => p.ask(`__jeu.session.dispatch(${JSON.stringify(a)}).filter((e) => e.type === "refused").map((e) => e.text).join()`);
async function drag(a: At, b: At, button: "left" | "right" = "left", shot = "") {
  await p.mouse(a.x + 0.5, a.y + 0.5);
  await p.page.mouse.down({ button });
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  for (let i = 1; i <= n; i++) await p.mouse(a.x + (b.x - a.x) * i / n + 0.5, a.y + (b.y - a.y) * i / n + 0.5);
  await wait(500);
  if (shot) await p.shot(shot);
  await p.page.mouse.up({ button });
  await wait(600);
}
const stand = async (at: At) => (await p.ask(`__iso.scene.player.spawn(${at.x + 0.5}, ${at.y + 0.5})`), await wait(1800));
const said = () => p.ask("[...document.querySelectorAll('[class*=toast],[class*=msg],[class*=message]')].filter((e) => e.offsetWidth).map((e) => e.innerText).join(' / ').slice(0, 200)");
const away = async (name: string) => (await p.page.mouse.move(800, 860), await wait(1200), await p.shot(name));
const key = async (k: string) => {
  await p.page.keyboard.down("Control");
  await p.page.keyboard.press(k);
  await p.page.keyboard.up("Control");
  await wait(900);
};
/** What the works have written in the state. */
const works = () => state("({ paths: Object.keys(s.paths).length, canals: Object.keys(s.canals ?? {}).length, banks: Object.keys(s.banks ?? {}).length, bridges: Object.keys(s.bridges).length, decks: Object.keys(s.decks ?? {}).length, earth: Object.keys(s.earth ?? {}).length, ramps: Object.keys(s.ramps ?? {}).length })");
const zoomOut = async () => {
  await p.page.mouse.move(800, 450);
  for (let i = 0; i < 2; i++) await p.page.mouse.wheel({ deltaY: 120 }), await wait(200);
  await wait(1000);
};
const town = (id: number, name: string, at: At) => ({ id, name, biome: "forest", x: at.x, y: at.y, level: 1, stock: [], grows: [], acc: 0 });
const mid = Math.round((rail[0].x + rail[1].x) / 2);

try {
  await p.open();
  await p.importGame(kept, (g) => {
    (g.unlocks as string[]).push("pont_pierre");
    Object.assign(g, {
      placed: [], paths: {}, bridges: {}, earth: {}, ramps: {}, belts: undefined, rail: undefined, citizens: [], robots: undefined, trips: undefined,
      towns: part === "road" ? [town(1, "Ouest", rail[0]), town(2, "Est", rail[1])] : [],
      links: part === "road" ? [{ id: 1, a: 1, b: 2, kind: "cart", item: "wood", acc: 0 }] : [],
      inventory: { size: 60, slots: ["wood", "stone", "gravel", "rail", "sleeper", "steel", "iron_ingot", "plank", "locomotive", "wagon", "coal", "cutstone", "concrete"].map((id) => ({ id, n: 500 })) },
      player: { ...(g.player as object), x: path[0].x - 2.5, y: path[0].y + 4.5 }, noFog: true,
    });
  });
  await wait(3500);
  if (part === "canal") {
    await stand({ x: path[0].x - 3, y: canal[0].y });
    await p.click("Chemins");
    await wait(400);
    await p.click("Gravier");
    await drag(path[0], path[1]);
    const bare = await works();
    await p.click("Canal");
    for (let i = 0; i < 2; i++) await wait(200), await p.click('[data-hand="width"]');
    await drag(canal[0], canal[1], "left", "wide-drawn");
    const dug = await works();
    check("a canal 3 wide is dug with the mouse", dug.canals >= 27 && dug.bridges >= 3, { ...dug, said: await said() });
    await away("wide-dug");
    await key("z");
    const undone = await works();
    check("Ctrl Z fills it back: no water, no bridge, no bank left, the path stays", !undone.canals && !undone.bridges && !undone.banks && undone.paths === bare.paths, { bare, undone, said: await said() });
    await away("wide-undone");
    await key("y");
    const again = await works();
    check("Ctrl Y digs it again", again.canals === dug.canals && again.bridges === dug.bridges, { again, said: await said() });
    // the right button fills what is drawn over
    for (const dy of [0, 1, -1]) await drag({ x: canal[0].x, y: canal[0].y + dy }, { x: canal[1].x, y: canal[1].y + dy }, "right");
    const filled = await works();
    check("filled again by hand", !filled.canals && !filled.bridges && !filled.banks && filled.paths === bare.paths, { bare, filled, said: await said() });
    await away("wide-filled");
  }
  if (part === "rail") {
    await stand({ x: mid, y: rail[0].y - 3 });
    await zoomOut();
    await p.click("Chemins");
    await wait(400);
    await p.click("Rails");
    await p.click("Pont bas");
    await wait(200);
    await drag(rail[0], rail[1]);
    const made = await works();
    check("a high rail bridge by hand", made.decks >= 3 && made.ramps > 0, { ...made, said: await said() });
    await away("high-rail");
    await key("z");
    const undone = await works();
    check("Ctrl Z takes it off: no rail, deck, ramp or earth left", !undone.paths && !undone.bridges && !undone.decks && !undone.ramps && !undone.earth, { undone, said: await said() });
    await away("high-rail-undone");
    await key("y");
    const again = await works();
    check("Ctrl Y lays it again", again.decks === made.decks && again.earth === made.earth, { made, again, said: await said() });
    await p.click('[data-hand="drop"]').catch(() => {});
    for (const xs of [[4, 5, 6, 3, 7, 8, 2], [-1, -2, -3, -4, 0]]) {
      for (const dx of xs) if (!await send({ type: "rail", op: "station", x: (dx > 1 ? rail[0].x : rail[1].x) + dx, y: rail[0].y })) break;
    }
    const st = await state("s.rail?.stations.map((x) => x.id)");
    check("two stations", st?.length === 2);
    await send({ type: "rail", op: "train", station: st[0], wagons: 1 });
    const id = await state("s.rail.trains[0]?.id");
    await send({ type: "rail", op: "schedule", id, stops: st.map((station: number) => ({ station, until: "time", seconds: 2 })) });
    await stand({ x: mid - 9, y: rail[0].y - 3 });
    await p.page.mouse.move(800, 860);
    const ramps: string[] = await state("Object.keys(s.ramps)"), deck: string[] = await state("Object.keys(s.decks)");
    const cars = () => p.ask("[...__iso.scene.list.wanted.values()].filter((t) => /^net:train:.*:[0-9]+$/.test(t.id)).map((t) => ({ x: t.x, y: t.y }))");
    const on = (list: string[], c: At) => list.includes(`${Math.round(c.x)},${Math.round(c.y)}`);
    let slope = 0, over = 0;
    for (const end = Date.now() + 100_000; Date.now() < end && (slope < 3 || over < 1);) {
      const now: At[] = await cars();
      if (slope < 3 && now.filter((c) => on(ramps, c) && c.x < mid).length >= 2) slope++, await p.shot("train-on-slope"), await wait(500);
      else if (over < 1 && now.filter((c) => on(deck, c)).length >= 2) over++, await p.shot("train-on-deck");
      await wait(120);
    }
    check("a train runs on the slope", slope > 0, { slope, over });
  }
  if (part === "road") {
    await stand({ x: mid, y: rail[0].y - 3 });
    await zoomOut();
    await p.click("Chemins");
    await wait(400);
    await p.click("Gravier");
    await p.click("Pont bas");
    await wait(200);
    await drag(rail[0], rail[1]);
    const made = await works();
    check("a high road bridge by hand", made.decks >= 3, { ...made, said: await said() });
    await p.click('[data-hand="drop"]').catch(() => {});
    await away("high-road");
    const decks: string[] = await state("Object.keys(s.decks ?? {})"), graded: string[] = await state("Object.keys(s.earth ?? {})");
    const cart = () => p.ask("(() => { const t = [...__iso.scene.list.wanted.values()].find((t) => t.id === 'net:mover:1'); return t && { x: t.x, y: t.y, z: t.z, lift: t.lift }; })()");
    let slope = 0, over = 0;
    for (const end = Date.now() + 80_000; Date.now() < end && (slope < 2 || over < 2);) {
      const c = await cart();
      const k = c && `${Math.round(c.x)},${Math.round(c.y)}`;
      if (k && decks.includes(k) && over < 2) over++, console.log("cart on deck", JSON.stringify(c)), await p.shot("cart-on-bridge"), await wait(700);
      else if (k && graded.includes(k) && slope < 2) slope++, console.log("cart on slope", JSON.stringify(c)), await p.shot("cart-on-slope"), await wait(700);
      await wait(150);
    }
    check("the cart takes the slope and the high bridge", slope > 0 && over > 0, { slope, over });
    // the families: a low bridge of each kind of way, a few rows apart
    await state("(Object.assign(s, { paths: {}, bridges: {}, decks: {}, ramps: {}, earth: {}, links: [] }), 1)");
    for (const [i, kind] of ["earth", "planks", "gravel", "flagstone", "asphalt", "rail"].entries()) {
      const y = rail[0].y - 6 + i * 3, line = Array.from({ length: rail[1].x - rail[0].x - 14 }, (_, k) => ({ x: rail[0].x + 7 + k, y }));
      const paths = Object.fromEntries(line.map((t) => [`${t.x},${t.y}`, kind]));
      const wet = line.filter((t) => true).map((t) => `${t.x},${t.y}`);
      await state(`(() => { const wet = ${JSON.stringify(wet)}.filter((k) => __iso.land().land.wetTile(...k.split(",").map(Number)));
        s.paths = { ...s.paths, ...${JSON.stringify(paths)} }; s.bridges = { ...s.bridges, ...Object.fromEntries(wet.map((k) => [k, true])) }; return wet.length; })()`);
    }
    for (const age of [8, 4]) {
      await state(`(s.age = ${age}, s.time += 0.01, 1)`);
      await wait(2500);
      await away(`families-age${age}`);
    }
  }
} catch (e) {
  check("the trial ends", false, String((e as Error).stack ?? e).slice(0, 400));
  await p.shot("stopped").catch(() => {});
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')").catch(() => "?"), "errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
await p.browser.close().catch(() => {});
console.log(bad ? `${bad} FAIL` : "ALL GOOD");
Deno.exit(bad ? 1 : 0);
