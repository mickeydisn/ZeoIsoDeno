/**
 * The ways up of the paths in the real page. The state is SET BY SCRIPT (paths laid over natural steps): it proves
 * the drawing and the walk, not that the game can be played.
 * deno run -A --no-lock --no-check climbTrial.ts <port> <shots folder>
 */
import { openGame, wait } from "./player.ts";
const [port = "8128", shots = "."] = Deno.args;
const p = await openGame(port, shots);
const KINDS = ["earth", "planks", "gravel", "stone", "flagstone", "asphalt"];
try {
  await p.open();
  await p.newGame();
  await wait(2000);
  // for each kind a run of 6 tiles over a natural step, along x for one and along y for the next, with a side arm
  const lines: { kind: string; t: number[][]; axis: number; levels: number[] }[] = await p.ask(`(() => { const l = __iso.land(), h = __iso.scene.walk.pos, X = Math.floor(h.x), Y = Math.floor(h.y), out = [], used = [];
    const kinds = ${JSON.stringify(KINDS)};
    for (let r = 4; r < 160 && out.length < kinds.length; r++) for (let a = -r; a <= r; a += 2) for (const [i, j] of [[a, r], [a, -r], [r, a], [-r, a]]) {
      if (out.length >= kinds.length) break;
      const axis = out.length % 2, x = X + i, y = Y + j, t = Array.from({ length: 6 }, (_, k) => axis ? [x, y + k] : [x + k, y]), v = t.map(([u, w]) => l.levelAt(u, w));
      const steps = v.slice(1).map((n, k) => Math.abs(n - v[k]));
      if (Math.max(...steps) !== 1 || t.some(([u, w]) => l.land.wetTile(u, w)) || used.some(([u, w]) => Math.hypot(u - x, w - y) < 9)) continue;
      used.push([x, y]); out.push({ kind: kinds[out.length], t, axis, levels: v });
    } return out; })()`);
  console.log("lines", JSON.stringify(lines.map((l) => [l.kind, l.axis, l.t[0], l.levels])));
  await p.ask(`(() => { const s = __jeu.session.state, paths = { ...s.paths }, lines = ${JSON.stringify(lines)}, l = __iso.land();
    for (const { kind, t, axis } of lines) { const arm = axis ? [t[3][0] + 1, t[3][1]] : [t[3][0], t[3][1] + 1];
      for (const [x, y] of [...t, arm]) paths[x + "," + y] = kind, l.hide(x, y), __iso.scene.changed.hide.push([x, y]); }
    s.paths = paths; __iso.scene.draw.sync(s, __jeu.rules); })()`);
  for (let i = 0; i < 4; i++) await p.page.mouse.wheel({ deltaY: -120 }), await wait(150);
  for (const { kind, t, axis, levels } of lines) {
    const at = axis ? [t[0][0] + 2.5, t[0][1] + 3] : [t[0][0] + 3, t[0][1] + 2.5];
    await p.ask(`__iso.scene.player.spawn(${at[0]}, ${at[1]})`);
    await wait(3000);
    await p.page.screenshot({ path: `${shots}/${kind}.png`, clip: { x: 500, y: 200, width: 600, height: 450 } });
    console.log(kind, "seen", levels.join(" "));
  }
  // he walks the first one: its height must follow without a jump
  const first = lines[2];
  await p.ask(`__iso.scene.player.spawn(${first.t[0][0] + 0.5}, ${first.t[0][1] + 0.5})`);
  await wait(2000);
  const heights: number[] = [];
  for (const k of ["KeyW", "KeyD"]) await p.page.keyboard.down(k);
  for (let i = 0; i < 40; i++) {
    await wait(60);
    heights.push(await p.ask("(() => { const q = __iso.scene.walk.pos, s = __iso.scene.list.wanted.get('player'); const x = q.x - 0.5, y = q.y - 0.5, l = __iso.land(), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, z = (m, n) => l.levelAt(m, n); return Math.round(((z(i, j) * (1 - a) + z(i + 1, j) * a) * (1 - b) + (z(i, j + 1) * (1 - a) + z(i + 1, j + 1) * a) * b + (s?.lift ?? 0)) * 100) / 100; })()"));
    if (i === 8) await p.page.screenshot({ path: `${shots}/walking.png`, clip: { x: 500, y: 200, width: 600, height: 450 } });
  }
  for (const k of ["KeyW", "KeyD"]) await p.page.keyboard.up(k);
  console.log("heights", heights.join(" "));
} catch (e) {
  console.log("STOPPED", String(e));
  await p.shot("stopped").catch(() => {});
}
console.log("missing:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')").catch(() => "?"), "errors:", JSON.stringify([...new Set(p.errors)].slice(0, 6)));
await p.browser.close().catch(() => {});
Deno.exit(0);
