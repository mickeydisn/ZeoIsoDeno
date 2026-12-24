/**
 * Browser trial of the canals and the high bridges with the real mouse. The start is SET BY SCRIPT (age 8, a full bag, two
 * villages that trade by boat on the river, no other building); every line is then drawn by the hand of a player: a path,
 * a canal across it, the rails on a high bridge over the river. The station and the train are asked of the rules.
 *   deno run -A --no-lock --no-check canal.ts <port> <shots folder> <kept age8 .json.gz>
 */
import { findSite } from "./canalSite.ts";
import { type At, openGame, wait } from "./player.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";

const [port = "8126", shots = ".", kept = "apps/game-rules/tests/checkpoints/age8.json.gz"] = Deno.args;
let bad = 0;
const check = (name: string, ok: boolean, info: unknown = "") => (ok || bad++, console.log(ok ? "OK  " : "FAIL", name, JSON.stringify(info)));
const site = findSite({} as GameState)!, p = await openGame(port, shots);
const { rail, path, canal, ports } = site, deck = { x: (canal[0].x + rail[0].x) / 2 + 6, y: rail[0].y };
const state = (what: string) => p.ask(`(() => { const s = __jeu.session.state; return ${what}; })()`);
/** Drags the button from the middle of one tile to that of another, by steps as a hand does. */
async function drag(a: At, b: At, shot = "", button: "left" | "right" = "left") {
  await p.mouse(a.x + 0.5, a.y + 0.5);
  await p.page.mouse.down({ button });
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  for (let i = 1; i <= n; i++) await p.mouse(a.x + (b.x - a.x) * i / n + 0.5, a.y + (b.y - a.y) * i / n + 0.5);
  await wait(500);
  if (shot) await p.shot(shot);
  const tip = await p.ask("[...document.querySelectorAll('[class*=tip], .i2-aim, [class*=Tip]')].filter((e) => e.offsetWidth).map((e) => e.innerText).join(' / ').slice(0, 300)");
  await p.page.mouse.up({ button });
  await wait(500);
  return tip;
}
const stand = async (at: At) => (await p.ask(`__iso.scene.player.spawn(${at.x + 0.5}, ${at.y + 0.5})`), await wait(1800));
const said = () => p.ask("[...document.querySelectorAll('[class*=toast],[class*=msg],[class*=message]')].filter((e) => e.offsetWidth).map((e) => e.innerText).join(' / ').slice(0, 300)");

try {
  await p.open();
  await p.importGame(kept, (g) => {
    const town = (id: number, name: string, at: At) => ({ id, name, biome: "forest", x: at.x, y: at.y, level: 1, stock: [], grows: [], acc: 0 });
    (g.unlocks as string[]).push("pont_pierre");
    Object.assign(g, {
      placed: [], paths: {}, bridges: {}, earth: {}, ramps: {}, belts: undefined, rail: undefined, citizens: [], robots: undefined, trips: undefined,
      towns: [town(1, "Amont", ports[0]), town(2, "Aval", ports[1])], links: [{ id: 1, a: 1, b: 2, kind: "boat", item: "wood", acc: 0 }],
      inventory: { size: 60, slots: ["wood", "stone", "gravel", "rail", "sleeper", "steel", "iron_ingot", "plank", "locomotive", "wagon", "coal"].map((id) => ({ id, n: 400 })) },
      player: { ...(g.player as object), x: path[0].x - 2.5, y: path[0].y + 4.5 }, noFog: true,
    });
  });
  await wait(4000);
  await stand({ x: path[0].x - 3, y: canal[0].y });
  await p.shot("before");
  // the strip of the paths: gravel, then the canal
  await p.click("Chemins");
  await wait(400);
  await p.click("Gravier");
  console.log("path tip:", await drag(path[0], path[1]));
  check("a path laid by hand", Object.keys(await state("s.paths")).length >= 8, await said());
  await p.click("Canal");
  await wait(200);
  const tip = await drag(canal[0], canal[1], "canal-drawn");
  console.log("canal tip:", tip);
  const dug = await state("({ canals: Object.keys(s.canals ?? {}).length, bridges: Object.keys(s.bridges), decks: s.decks })");
  check("the canal is dug with the mouse", dug.canals >= 10, dug);
  check("its bridge is made by itself", dug.bridges.length === 1, dug.bridges);
  await wait(1500);
  await p.page.mouse.move(800, 860);
  await p.shot("canal-dug");
  // refused in dry land: red, and the words
  console.log("dry tip:", await drag({ x: path[0].x + 3, y: canal[0].y + 3 }, { x: path[0].x + 6, y: canal[0].y + 3 }, "canal-dry"));
  await p.page.mouse.move(800, 860);
  // the rails on a high bridge
  await stand({ x: Math.round((rail[0].x + rail[1].x) / 2), y: rail[0].y - 3 });
  await p.page.mouse.move(800, 450);
  for (let i = 0; i < 2; i++) await p.page.mouse.wheel({ deltaY: 120 }), await wait(200);
  await wait(1200);
  await p.click("Rails");
  await wait(200);
  console.log("low rail tip:", await drag(rail[0], rail[1], "rail-low-drawn", "left").catch(String));
  const low = await state("({ bridges: Object.keys(s.bridges).length, decks: Object.keys(s.decks ?? {}).length, cut: s.links[0].cut })");
  check("a low bridge first: it stops the boat", low.bridges > 2 && low.cut === true, low);
  await p.click("Pont bas");
  await wait(200);
  console.log("high rail tip:", await drag(rail[0], rail[1], "rail-high-drawn"));
  const high = await state("({ bridges: Object.keys(s.bridges).length, decks: s.decks, cut: s.links[0].cut, ramps: Object.keys(s.ramps ?? {}).length })");
  check("drawn over again as high: raised, and the boat goes again", Object.keys(high.decks ?? {}).length >= 3 && !high.cut, { ...high, said: await said() });
  await p.click('[data-hand="drop"]').catch(() => {});
  const send = (a: unknown) => p.ask(`__jeu.session.dispatch(${JSON.stringify(a)}).filter((e) => e.type === "refused").map((e) => e.text).join()`);
  // a station stands on a flat rail, the train behind it
  for (const xs of [[4, 5, 6, 3, 7, 8, 2], [-1, -2, -3, -4, 0]]) {
    for (const dx of xs) {
      const no = await send({ type: "rail", op: "station", x: (dx > 1 ? rail[0].x : rail[1].x) + dx, y: rail[0].y });
      if (!no) break;
      console.log("station", dx, no);
    }
  }
  const st = await state("s.rail?.stations.map((x) => x.id)");
  if (st?.length === 2) {
    console.log("train:", await send({ type: "rail", op: "train", station: st[0], wagons: 1 }));
    const id = await state("s.rail.trains[0]?.id");
    if (id !== undefined) console.log("schedule:", await send({ type: "rail", op: "schedule", id, stops: st.map((station: number) => ({ station, until: "time", seconds: 2 })) }));
  }
  await p.page.mouse.move(800, 860);
  await wait(1500);
  await p.shot("bridge");
  // the boat, as drawn, under the deck, and the train over it
  const boat = () => p.ask("(() => { const b = [...__iso.scene.list.wanted.values()].find((t) => /^net:mover:1:/.test(t.id)); return b && { x: b.x, y: b.y, label: b.label, dir: b.dir }; })()");
  console.log("boat", JSON.stringify(await boat()), "movers", JSON.stringify(await p.ask("[...__iso.scene.list.wanted.keys()].filter((k) => /mover|train|car/.test(k)).slice(0, 12)")));
  const decks = Object.keys(high.decks ?? {}).map((k) => k.split(",").map(Number));
  let under = 0, both = 0;
  for (let i = 0; i < 900 && both < 3 && under < 16; i++) {
    const b = await boat();
    if (b && decks.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < 1.6)) {
      const cars = await p.ask(`[...__iso.scene.list.wanted.values()].filter((t) => /^net:train/.test(t.id) && Math.abs(t.x - ${decks[0][0]}) < 5 && Math.abs(t.y - ${decks[0][1]}) < 2).length`);
      if (cars) both++;
      under++;
      await p.shot(cars ? "boat-and-train" : "boat-under");
    }
    await wait(150);
  }
  check("a boat passes under the high rail bridge", under > 0, { under, both });
} catch (e) {
  check("the trial ends", false, String((e as Error).stack ?? e).slice(0, 400));
  await p.shot("stopped").catch(() => {});
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')").catch(() => "?"), "errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
await p.browser.close().catch(() => {});
console.log(bad ? `${bad} FAIL` : "ALL GOOD");
Deno.exit(bad ? 1 : 0);
