/**
 * Browser trial of the towns: a town on relief and one on the shore, founded from the Map window when the click
 * works (else put in the state), then grown by script; the night, the small map, the frames a second.
 * deno run -A --no-lock --no-check towns.ts <port> <shots folder>
 */
import { openGame, wait } from "./player.ts";
const [port = "8132", shots = "."] = Deno.args;
const p = await openGame(port, shots);

/** In the page: a village site near the camp with the most earth moved (relief), or with a port (shore). */
const SITE = `(shore) => { const l = __iso.land().land, s = __jeu.session.state, h = s.home;
  let best = null, score = 0;
  for (let dx = -200; dx <= 200; dx += 20) for (let dy = -200; dy <= 200; dy += 20) {
    const x = Math.floor(h.x) + dx, y = Math.floor(h.y) + dy;
    if (Math.hypot(dx, dy) < 110 || l.wetTile(x, y) || l.siteRefused({ x, y }, s)) continue;
    const g = l.townGrade({ id: 9, biome: "forest", x, y, people: 40, homes: 14, stock: [], grows: [] }, s);
    let water = 0; for (let k = 6; k < 24; k++) if (l.wetTile(x, y + k) || l.wetTile(x + k, y)) water++;
    const n = shore ? (water >= 6 ? water : 0) : g.change.length;
    if (n > score) score = n, best = { x, y, score: n, moved: g.change.length };
  } return best; }`;

async function look(name: string, at: { x: number; y: number }, people: number, homes: number, dy = 1): Promise<void> {
  await p.ask(`(() => { const s = __jeu.session.state;
    s.towns = [{ id: 1, name: "Essai", biome: "forest", level: 1, stock: [], grows: [], acc: 0, people: ${people}, homes: ${homes}, x: ${at.x}, y: ${at.y} }];
    __iso.scene.player.spawn(${at.x}, ${at.y + dy}); })()`);
  await wait(1500);
  await p.ask("__iso.scene.draw.sync(__jeu.session.state, __jeu.rules)");
  await wait(3500);
  await p.shot(name);
}

try {
  await p.open();
  await wait(2000);
  await p.newGame();
  await wait(2500);
  await p.ask(`(() => { const s = __jeu.session.state, r = __jeu.rules; s.age = 6; s.unlocks = r.unlocks.map((u) => u.id);
    s.inventory.slots = r.towns ? s.inventory.slots : ["wood", "stone", "plank", "brick", "bread", "rope"].map((id) => ({ id, n: 900 })).concat(s.inventory.slots).slice(0, Math.max(8, s.inventory.slots.length)); })()`);
  for (let i = 0; i < 2; i++) await p.page.mouse.wheel({ deltaY: 120 });
  const relief = await p.ask(`(${SITE})(false)`), shore = await p.ask(`(${SITE})(true)`);
  console.log("relief", JSON.stringify(relief), "shore", JSON.stringify(shore));
  await look("relief", relief, 40, 14);
  console.log("works", await p.ask("__iso.land().land.works().size"));
  await p.ask("__iso.scene.draw.sync(__jeu.session.state, __jeu.rules)");
  // two more houses: they rise behind a site
  await p.ask("__jeu.session.state.towns[0].homes = 17");
  await wait(2000);
  await p.shot("growing");
  await look("shore", shore, 40, 14);
  await p.ask("__jeu.session.state.time += __jeu.rules.settings.dayMinutes * 60 * 0.6");
  await wait(2500);
  await p.shot("night");
  console.log("fps", await p.ask("new Promise((done) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 2000 ? requestAnimationFrame(f) : done(Math.round(n / 2)); }; requestAnimationFrame(f); })"));
} catch (e) {
  console.log("RATE", (e as Error).message);
  await p.shot("stopped");
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')"), "errors:", [...new Set(p.errors)].slice(0, 8));
await p.browser.close();
