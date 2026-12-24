/**
 * Browser trial of undoing the canals with the real mouse and keyboard: dug, filled with the right button, Ctrl Z,
 * Ctrl Y. Same start as canal.ts.
 *   deno run -A --no-lock --no-check canalUndo.ts <port> <shots folder> <kept age8 .json.gz>
 */
import { findSite } from "./canalSite.ts";
import { type At, openGame, wait } from "./player.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";

const [port = "8126", shots = ".", kept = "apps/game-rules/tests/checkpoints/age8.json.gz"] = Deno.args;
let bad = 0;
const check = (name: string, ok: boolean, info: unknown = "") => (ok || bad++, console.log(ok ? "OK  " : "FAIL", name, JSON.stringify(info)));
const site = findSite({} as GameState)!, p = await openGame(port, shots);
const { path, rail, canal, ports } = site;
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
  const count = () => state("({ canals: Object.keys(s.canals ?? {}).length, bridges: Object.keys(s.bridges).length, earth: JSON.stringify(Object.entries(s.earth ?? {}).sort()) })");
  const key = async (k: "z" | "y") => {
    await p.page.keyboard.down("Control");
    await p.page.keyboard.press(k);
    await p.page.keyboard.up("Control");
    await wait(800);
  };
  await p.click("Chemins");
  await wait(400);
  await p.click("Gravier");
  await drag(path[0], path[1]);
  const before = await count();
  await p.click("Canal");
  await wait(200);
  await drag(canal[0], canal[1]);
  const dug = await count();
  check("the canal is dug with the mouse", dug.canals >= 10 && dug.bridges === 1, dug);
  // past both ends: filling passes over what is no canal, and a sunk tile is picked a little aside
  const past = (a: At, b: At, n: number) => ({ x: a.x + Math.sign(a.x - b.x) * n, y: a.y + Math.sign(a.y - b.y) * n });
  // three tiles wide, so that the tile the pointer misses in the hollow is taken too
  await p.ask("__jeu.route.canalWidth = 3");
  console.log("fill tip:", await drag(past(canal[0], canal[1], 2), past(canal[1], canal[0], 2), "canal-fill", "right"));
  const filled = await count();
  console.log("left:", await state("Object.keys(s.canals ?? {})"));
  check("filled with the right button", filled.canals === 0 && filled.bridges === 0, filled);
  check("no ground of the map left in the save", filled.earth === before.earth, [before.earth, filled.earth]);
  await key("z");
  const back = await count();
  check("Ctrl Z digs it again", back.canals === dug.canals && back.bridges === 1, { ...back, said: await said() });
  await p.shot("canal-back");
  await key("y");
  check("Ctrl Y fills it again", (await count()).canals === 0);
  await key("z");
  await key("z");
  const none = await count();
  check("Ctrl Z twice: no canal, the ground as before", none.canals === 0 && none.earth === before.earth, none);
} catch (e) {
  check("the trial ends", false, String((e as Error).stack ?? e).slice(0, 400));
}
console.log("errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
await p.browser.close().catch(() => {});
console.log(bad ? `${bad} FAIL` : "ALL GOOD");
Deno.exit(bad ? 1 : 0);
