/**
 * Browser trial of the great viaduct with the real mouse. SET BY SCRIPT: a kept game of age 8, a full bag, two villages that
 * trade by boat, the viaduct finished on flat land, the stations and the train (asked of the rules). Drawn by the hand of a
 * player: the rails up to both ends, the canal through the middle arch.
 *   deno run -A --no-lock --no-check viaduct.ts <port> <shots folder> <kept age8 .json.gz>
 */
import { type At, openGame, wait } from "./player.ts";
import { findViaductSite } from "./viaductSite.ts";

const [port = "8124", shots = ".", kept = "apps/game-rules/tests/checkpoints/age8.json.gz"] = Deno.args;
let bad = 0;
const check = (name: string, ok: boolean, info: unknown = "") => (ok || bad++, console.log(ok ? "OK  " : "FAIL", name, JSON.stringify(info)));
const site = findViaductSite()!, { at, south, north, canal, ports } = site, p = await openGame(port, shots);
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
    const cells = Array.from({ length: 25 }, (_, i) => ({ x: at.x - 2 + i % 5, y: at.y - 2 + Math.floor(i / 5) }));
    Object.assign(g, {
      placed: [{ id: 900, build: "viaduct", x: cells[0].x, y: cells[0].y, r: 1, cells, progress: 1, built: true, stage: 3, store: [], input: [], worker: null, supply: null }], nextId: 901,
      paths: {}, bridges: {}, earth: {}, ramps: {}, belts: undefined, rail: undefined, citizens: [], robots: undefined, trips: undefined,
      towns: [town(1, "Amont", ports[0]), town(2, "Aval", ports[1])], links: [{ id: 1, a: 1, b: 2, kind: "boat", item: "wood", acc: 0 }],
      inventory: { size: 60, slots: ["wood", "stone", "gravel", "rail", "sleeper", "steel", "iron_ingot", "plank", "locomotive", "wagon", "coal"].map((id) => ({ id, n: 600 })) },
      player: { ...(g.player as object), x: at.x - 6, y: at.y - 6 }, noFog: true,
    });
  });
  await wait(3500);
  await stand({ x: at.x - 5, y: at.y - 4 });
  await away();
  await p.shot("alone");
  check("an old save opens with its deck laid", (await state("Object.keys(s.decks ?? {}).length")) === 5);
  for (let i = 0; i < 2; i++) await p.page.mouse.wheel({ deltaY: 120 }), await wait(200);
  await p.click("Chemins");
  await wait(300);
  await p.click("Rails");
  // too short first: refused, the missing tiles lit
  await stand({ x: at.x - 4, y: at.y - 8 });
  console.log("short tip:", await drag({ x: at.x, y: at.y - 9 }, south[1], "too-short"));
  check("too short is refused", !(await state(`s.paths["${at.x},${at.y - 3}"]`)), await said());
  await p.click("Pont bas");
  await stand({ x: at.x - 5, y: at.y - 14 });
  console.log("south tip:", await drag(south[0], south[1], "rails-drawn"), await said());
  await stand({ x: at.x - 5, y: at.y + 14 });
  console.log("north tip:", await drag(north[0], north[1]), await said());
  await p.click("Canal");
  await stand({ x: at.x, y: at.y - 5 });
  console.log("canal tip:", await drag(canal[0], canal[1], "canal-drawn"), await said());
  const made = await state(`({ rails: Object.values(s.paths).filter((t) => t === "rail").length, decks: Object.keys(s.decks).length, water: s.canals?.["${at.x},${at.y}"], cut: s.links[0].cut })`);
  check("rails joined at both ends, water under the middle arch", made.rails >= 50 && made.decks > 10 && made.water !== undefined, made);
  await p.click('[data-hand="drop"]').catch(() => {});
  await away();
  await wait(1200);
  await p.shot("joined");
  const send = (a: unknown) => p.ask(`__jeu.session.dispatch(${JSON.stringify(a)}).filter((e) => e.type === "refused").map((e) => e.text).join()`);
  for (const ys of [[1, 2, 0, 3], [-1, -2, 0, -3]]) {
    for (const dy of ys) {
      const no = await send({ type: "rail", op: "station", x: at.x, y: (dy > 0 || ys[0] > 0 ? south[0].y : north[0].y) + dy });
      if (!no) break;
      console.log("station", dy, no);
    }
  }
  const st = await state("s.rail?.stations.map((x) => x.id)");
  check("two stations", st?.length === 2);
  console.log("train:", await send({ type: "rail", op: "train", station: st[0], wagons: 1 }));
  const id = await state("s.rail.trains[0]?.id");
  console.log("schedule:", await send({ type: "rail", op: "schedule", id, stops: st.map((station: number) => ({ station, until: "time", seconds: 2 })) }));
  await stand({ x: at.x - 6, y: at.y - 4 });
  await away();
  const seen = () => p.ask(`(() => { const all = [...__iso.scene.list.wanted.values()]; const near = (t, r) => Math.abs(t.x - ${at.x}) < r && Math.abs(t.y - ${at.y}) < r;
    return { train: all.filter((t) => /^net:train:.*:[0-9]+$/.test(t.id) && near(t, 3)).length, boat: all.filter((t) => /^net:mover:1:/.test(t.id) && near(t, 2.6)).length }; })()`);
  let over = 0, under = 0, both = 0;
  const end = Date.now() + 130_000;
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
