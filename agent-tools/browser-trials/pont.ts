/**
 * A look at what takes hours to reach by playing: the state is SET BY SCRIPT here (a road bridge, poles behind a house),
 * it proves the drawing only, never that the game can be played.
 * deno run -A --no-lock --no-check pont.ts <port> <shots folder>
 */
import { type At, openGame, wait } from "./player.ts";
const [port = "8131", shots = "."] = Deno.args;
let bad = 0;
const check = (name: string, ok: boolean, info: unknown = "") => (ok || bad++, console.log(ok ? "OK  " : "RATE", name, JSON.stringify(info)));
const p = await openGame(port, shots);
try {
  await p.open();
  await p.newGame();
  await wait(2000);
  // the nearest straight water of 2 to 5 tiles between two dry banks
  const way: At[] | null = await p.ask(`(() => { const w = (x, y) => __iso.land().wetTile(x, y), h = __iso.scene.walk.pos, X = Math.floor(h.x), Y = Math.floor(h.y);
    for (let r = 2; r < 220; r++) for (let a = -r; a <= r; a++) for (const [i, j] of [[a, r], [a, -r], [r, a], [-r, a]]) for (const [u, v] of [[1, 0], [0, 1]]) {
      const t = Array.from({ length: 10 }, (_, k) => ({ x: X + i + k * u, y: Y + j + k * v })), wet = t.map((q) => w(q.x, q.y));
      if (wet.slice(0, 2).some(Boolean) || !wet[2] || !wet[3]) continue;
      const end = wet.indexOf(false, 2); if (end > 0 && end < 8 && !wet[end + 1]) return t.slice(0, end + 2);
    } return null; })()`);
  check("water to cross", !!way, way);
  if (way) {
    const [a, b] = [way[0], way.at(-1)!];
    await p.ask(`(() => { const s = __jeu.session.state, way = ${JSON.stringify(way)}, w = (q) => __iso.land().wetTile(q.x, q.y);
      Object.assign(s, { paths: { ...s.paths, ...Object.fromEntries(way.map((q) => [q.x + "," + q.y, "earth"])) }, bridges: { ...s.bridges, ...Object.fromEntries(way.filter(w).map((q) => [q.x + "," + q.y, true])) } });
      for (const q of way) __iso.land().hide(q.x, q.y);
      __iso.scene.player.spawn(${a.x} + .5, ${a.y} + .5); })()`);
    for (let i = 0; i < 4; i++) await p.page.mouse.wheel({ deltaY: -120 });
    await wait(4000);
    await p.shot("bridge");
    const keys = b.x > a.x ? ["KeyW", "KeyD"] : ["KeyW", "KeyA"];
    for (const k of keys) await p.page.keyboard.down(k);
    const lifts: number[] = [];
    let shot = false;
    for (let i = 0; i < 60; i++) {
      await wait(50);
      const q = await p.pos();
      lifts.push(await p.ask("__iso.scene.list.wanted.get('player')?.lift ?? 0"));
      if (!shot && Math.hypot(q.x - (a.x + b.x + 1) / 2, q.y - (a.y + b.y + 1) / 2) < 0.6) shot = true, await p.shot("crossing");
      if (Math.hypot(q.x - b.x - 0.5, q.y - b.y - 0.5) < 0.6) break;
    }
    for (const k of keys) await p.page.keyboard.up(k);
    check("he crosses on the planks", shot && Math.max(...lifts) > 0, { top: Math.max(...lifts), end: await p.pos() });
    // a wire in front of and behind a hut, on the near bank
    const poles = await p.ask(`(() => { const s = __jeu.session.state, R = __jeu.rules, pole = R.builds.find((b) => b.pole), hut = R.builds.find((b) => b.id === "hut"), h = s.home, l = __iso.land();
      const free = (x, y) => { for (let i = -1; i < 9; i++) for (let j = -1; j < 7; j++) if (l.wetTile(x + i, y + j) || l.levelAt(x + i, y + j) !== l.levelAt(x, y)) return false; return true; };
      let X = 0, Y = 0; find: for (let r = 6; r < 60; r++) for (let a = -r; a <= r; a++) for (const [i, j] of [[a, r], [a, -r], [r, a], [-r, a]]) { X = Math.floor(h.x) + i; Y = Math.floor(h.y) + j; if (free(X, Y)) break find; }
      for (let i = -1; i < 9; i++) for (let j = -1; j < 7; j++) l.hide(X + i, Y + j), __iso.scene.changed.hide.push([X + i, Y + j]);
      const put = (id, build, x, y, w, d) => ({ id, build, x, y, r: 0, cells: Array.from({ length: w * d }, (_, k) => ({ x: x + k % w, y: y + Math.floor(k / w) })), progress: 1, built: true, store: [] });
      s.placed.push(put(9001, hut.id, X + 2, Y + 2, 3, 3), put(9002, pole.id, X, Y + 5, 1, 1), put(9003, pole.id, X + 6, Y + 5, 1, 1), put(9004, pole.id, X + 6, Y, 1, 1), put(9005, pole.id, X, Y, 1, 1));
      __iso.scene.draw.sync(s, R); __iso.scene.player.spawn(X - 0.5, Y + 2.5);
      return { X, Y, pole: pole.id, radius: pole.pole.radius }; })()`);
    await wait(4000);
    check("wires", await p.ask("[...__iso.scene.list.wanted.keys()].filter((k) => k.startsWith('net:wire')).length") > 0, poles);
    await p.shot("wires");
  }
} catch (e) {
  check("the trial ends", false, (e as Error).message);
  await p.shot("stopped");
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')"), "errors:", [...new Set(p.errors)].slice(0, 8));
await p.browser.close();
console.log(bad ? `${bad} RATE` : "TOUT EST BON");
Deno.exit(bad ? 1 : 0);
