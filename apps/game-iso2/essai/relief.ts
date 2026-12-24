/**
 * Browser trial of the relief: a hut on a slope, a big building on a cliff, a path along a hill, a town on relief.
 * The bag and the unlocks are filled by script; the buildings and the path are drawn with the real mouse.
 *   deno run -A --no-lock --no-check relief.ts <port> <shots folder>   (the server already runs: serveur.ts)
 */
import { type At, openGame, wait } from "./player.ts";
const [port = "8132", shots = "."] = Deno.args;
const p = await openGame(port, shots);

/** In the page: the first place near the player where `w` x `h` tiles get the wanted answer of the relief. */
const FIND = `(w, h, want) => { const l = __iso.land(), st = __jeu.session.state, at = __iso.scene.walk.pos, X = Math.floor(at.x), Y = Math.floor(at.y);
  for (let r = 3; r < 90; r++) for (let a = -r; a <= r; a++) for (const [i, j] of [[a, r], [a, -r], [r, a], [-r, a]]) {
    const cells = Array.from({ length: w * h }, (_, k) => ({ x: X + i + k % w, y: Y + j + Math.floor(k / w) }));
    if (l.land.blocked(cells) || st.placed.some((b) => b.cells.some((c) => cells.some((d) => Math.abs(c.x - d.x) < 3 && Math.abs(c.y - d.y) < 3)))) continue;
    const g = l.land.view.plot(cells, st, 0);
    const beside = () => !l.land.view.plot(cells.map((c) => ({ x: c.x - 2, y: c.y })), st, 0).refused;
    if (want === "slope" ? !g.refused && g.change.length >= 5 : g.refused === "grade_gap" && (want === "cliff" || beside())) return { x: X + i, y: Y + j, gap: g.gap, moved: g.change.length };
  } return null; }`;

async function goTo(at: At): Promise<void> {
  await p.ask(`__iso.scene.player.spawn(${at.x - 2.5}, ${at.y - 2.5})`);
  await wait(2500);
}

/** The hand emptied; Escape with nothing in hand would open the pause. */
const putAway = async () => void (await p.ask("!!__jeu.hand.tool") && await p.page.keyboard.press("Escape"));

/** A building in hand over a place: what is shown; with `build`, a click. */
async function ghost(name: string, w: number, h: number, want: string, build: boolean): Promise<void> {
  const id = await p.ask(`__jeu.rules.builds.find((b) => b.id === "${w > 2 ? "warehouse" : "hut"}")?.id`);
  const at = await p.ask(`(${FIND})(${w}, ${h}, "${want}")`);
  console.log(name, id, JSON.stringify(at));
  if (!at) return;
  await goTo(at);
  await p.ask(`__jeu.hand.pickBuild("${id}")`);
  // the mouse where the ghost covers the tiles found
  for (const [dx, dy] of [[0, 0], [1, 1], [-1, -1], [1, 0], [0, 1], [-1, 0], [0, -1]]) {
    await p.mouse(at.x + w / 2 + dx, at.y + h / 2 + dy);
    const a = await p.ask("__jeu.hand.placing()");
    if (a && a.x === at.x && a.y === at.y) break;
  }
  await wait(900);
  console.log(name, "why:", await p.ask("__jeu.hand.why"), "note:", await p.ask("__jeu.hand.note"));
  await p.shot(`${name}-preview`);
  if (build) {
    await p.page.mouse.down();
    await wait(80);
    await p.page.mouse.up();
    await wait(300);
    await putAway();
    await wait(1800);
    console.log(name, "placed:", await p.ask("__jeu.session.state.placed.length"), "banks:", await p.ask("__iso.scene.list.wanted ? [...__iso.scene.list.wanted.values()].filter((t) => /ground_(fill|cut)/.test(t.label ?? '')).length : -1"));
    await p.shot(`${name}-built`);
  } else await putAway();
}

try {
  await p.open();
  await wait(2000);
  await p.newGame();
  await wait(2500);
  await p.ask(`(() => { const s = __jeu.session.state, r = __jeu.rules; s.unlocks = r.unlocks.map((u) => u.id); s.age = 5;
    s.inventory.slots = ["wood", "stone", "fiber", "plank", "brick", "iron_plate", "rope", "clay"].map((id) => ({ id, n: 900 })).concat(s.inventory.slots).slice(0, Math.max(s.inventory.slots.length, 8)); })()`);
  for (let i = 0; i < 2; i++) await p.page.mouse.wheel({ deltaY: -120 });
  await wait(800);
  await ghost("hut", 2, 2, "slope", true);
  await ghost("big", 4, 4, "cliff", false);
  await ghost("near", 2, 2, "near", false);
  // a path along a hill
  const hill = await p.ask(`(() => { const l = __iso.land(), at = __iso.scene.walk.pos, X = Math.floor(at.x), Y = Math.floor(at.y);
    for (let r = 4; r < 60; r++) for (let a = -r; a <= r; a++) for (const [i, j] of [[a, r], [a, -r], [r, a], [-r, a]]) {
      const t = Array.from({ length: 8 }, (_, k) => [X + i + k, Y + j]), v = t.map(([x, y]) => l.levelAt(x, y));
      if (new Set(v).size >= 3 && t.every(([x, y]) => !l.land.wetTile(x, y) && [[0, 0], [1, 1], [2, 2], [-1, -1]].every(([u, w]) => !l.plantAt(x - u, y - w)?.tree))) return { x: X + i, y: Y + j };
    } return null; })()`);
  console.log("hill", JSON.stringify(hill));
  if (hill) {
    await goTo(hill);
    await p.page.keyboard.press("KeyC");
    await wait(300);
    await p.mouse(hill.x + 0.5, hill.y + 0.5);
    await p.page.mouse.down();
    for (let k = 1; k < 8; k++) await p.mouse(hill.x + k + 0.5, hill.y + 0.5);
    await wait(500);
    await p.shot("path-preview");
    await p.page.mouse.up();
    await putAway();
    await wait(1800);
    await p.shot("path");
  }
  // a village on relief
  const town = await p.ask(`(() => { const l = __iso.land().land, s = __jeu.session.state, at = __iso.scene.walk.pos;
    const site = l.townSite({ x: Math.floor(at.x) + 80, y: Math.floor(at.y) }, s, 200);
    if (!site) return null;
    s.towns = [{ id: 1, name: "Essai", biome: "forest", level: 1, stock: [], grows: [], acc: 0, people: 40, homes: 14, ...site }];
    return site; })()`);
  console.log("town", JSON.stringify(town));
  if (town) {
    await p.ask(`__iso.scene.player.spawn(${town.x - 3}, ${town.y - 3})`);
    await wait(1500);
    await p.ask("__iso.scene.draw.sync(__jeu.session.state, __jeu.rules)");
    for (let i = 0; i < 2; i++) await p.page.mouse.wheel({ deltaY: 120 });
    await wait(3000);
    console.log("town tiles moved:", await p.ask("__iso.land().land.works().size"));
    await p.shot("town");
  }
} catch (e) {
  console.log("RATE", (e as Error).message);
  await p.shot("stopped");
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')"), "errors:", [...new Set(p.errors)].slice(0, 8));
await p.browser.close();
