/**
 * A look at the buildings of later ages in the running game: levels, stock, moving parts, lights, by day and by night; then
 * the wild beasts and a hunt with the real mouse. The buildings are SET BY SCRIPT: it proves the drawing, not the play.
 * deno run -A --no-lock --no-check batiments.ts <port> <shots folder>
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
  // --- the beasts first: the game as it is
  const herd = await p.ask(`(() => { const s = __iso.scene, me = s.walk.pos; return s.beasts.prey.map((q) => ({ x: q.x, y: q.y, label: q.label, d: Math.round(Math.hypot(q.x - me.x, q.y - me.y)) })).sort((a, b) => a.d - b.d); })()`);
  check("wild beasts near the start", herd.length > 0, { n: herd.length, nearest: herd[0] });
  let taken = false;
  for (const b of herd.slice(0, 4)) {
    if (taken || !await p.walkTo(b.x + 0.5, b.y + 0.5, 1.6)) continue;
    for (let i = 0; i < 2; i++) await p.page.mouse.wheel({ deltaY: -120 });
    await wait(900);
    const live = () => p.ask(`(() => { const q = __iso.scene.beasts.prey.find((q) => q.x === ${b.x} && q.y === ${b.y}); return q ? q.at : null; })()`);
    await p.shot("beast");
    for (let i = 0; i < 50; i++) {
      const at: At | null = await live();
      if (!at) break;
      await p.mouse(at.x, at.y, 0.2);
      if (!i) await p.page.mouse.down();
      if (i === 3) await p.shot("aimed");
    }
    await p.shot("hunted");
    await p.page.mouse.up();
    taken = await p.have("meat") + await p.have("hide") > 0;
  }
  check("a beast is hunted with the mouse", taken, { meat: await p.have("meat"), hide: await p.have("hide") });
  // --- the buildings, by script
  const made = await p.ask(`(() => { const s = __jeu.session.state, R = __jeu.rules, l = __iso.land(), h = s.home, scene = __iso.scene;
    const flat = (X, Y) => { for (let i = 0; i < 16; i += 2) for (let j = 0; j < 13; j += 2) if (l.land.wetTile(X + i, Y + j)) return false; return true; };
    let X = 0, Y = 0; find: for (let r = 10; r < 160; r += 2) for (let a = -r; a <= r; a += 2) for (const [i, j] of [[a, r], [a, -r], [r, a], [-r, a]]) { X = Math.floor(h.x) + i; Y = Math.floor(h.y) + j; if (flat(X, Y)) break find; }
    for (let i = -2; i < 18; i++) for (let j = -2; j < 15; j++) l.hide(X + i, Y + j), scene.changed.hide.push([X + i, Y + j]);
    const want = ["tas_de_bois", "tas_de_bois", "tas_de_bois", "hutte_tipi", "four_pain", "four_pain", "moulin_vent", "forge", "bas_fourneau", "scierie_vapeur", "poste_pierres", "mine_fer"];
    let id = 9000, x = X, y = Y, row = 0; const out = [];
    want.forEach((model, k) => { const def = R.builds.find((b) => b.building === model || (b.buildings ?? []).includes(model)); if (!def) return void out.push(["no rule", model]);
      const { w, h } = scene.models.size(model); if (x + w > X + 16) x = X, y += row + 1, row = 0; row = Math.max(row, h);
      const cap = def.capacity ?? def.workshop?.outCap ?? 20, full = [0, 1, 1, 0, 0, 1, 0.5, 1, 1, 1, 0.5, 1][k];
      s.placed.push({ id: ++id, build: def.id, x, y, r: 0, cells: Array.from({ length: w * h }, (_, q) => ({ x: x + q % w, y: y + Math.floor(q / w) })), progress: 1, built: true, age: def.age, level: [1, 2, 3, 3, 1, 2, 1, 1, 2, 1, 2, 1][k], store: full ? [{ id: def.workshop?.out[0]?.id ?? "wood", n: cap * full }] : [], input: [] });
      out.push([id, model]); x += w + 1; });
    // for the look only: all at work
    const flows = scene.update; const ids = s.placed.filter((q) => q.id > 9000).map((q) => q.id);
    __jeu.session.tick = () => []; __jeu.session.update = () => [];
    Object.defineProperty(scene, "busy", { get: () => new Set(ids), set() {} });
    scene.draw.sync(s, R); scene.player.spawn(X + 7.5, Y - 1);
    return { X, Y, out }; })()`);
  console.log(JSON.stringify(made));
  await p.ask(`__iso.scene.camera.lookAt({ x: ${made.X} + 7, y: ${made.Y} + 5 }, 9999)`);
  await wait(4000);
  await p.shot("day");
  await wait(230);
  await p.shot("day-moved");
  for (let i = 0; i < 3; i++) await p.page.mouse.wheel({ deltaY: -120 });
  await wait(1500);
  await p.shot("day-near");
  // the clock goes to the night; the label of an outing whose place is behind the quest card
  for (let i = 0; i < 400 && await p.ask("__iso.scene.shown.night") < 1; i++) await p.ask("void (__jeu.session.state.time += 6)"), await wait(30);
  check("night", await p.ask("__iso.scene.shown.night") >= 1);
  check("the outing label leaves the quest card free", await p.ask(`(() => { __jeu.screen.outing = () => {}; const t = __jeu.screen.trips;
    t.update({ kind: "hunt", verb: "catch", hold: 1, reward: { id: "meat", n: 3 } }, { x: 10, y: 100, width: 1600, height: 900 }, 0, "Viande");
    const a = t.root.getBoundingClientRect(), b = document.querySelector(".jeu-tuto").getBoundingClientRect(); return a.width > 0 && (a.left >= b.right || a.top >= b.bottom); })()`));
  await wait(1500);
  await p.shot("night-near");
  for (let i = 0; i < 4; i++) await p.page.mouse.wheel({ deltaY: 120 });
  await wait(1500);
  await p.shot("night");
  await p.ask(`__iso.scene.camera.lookAt({ x: ${made.X} + 7, y: ${made.Y} - 12 }, 9999)`);
  await wait(2500);
  await p.shot("night-land");
} catch (e) {
  check("the trial ends", false, (e as Error).message);
  await p.shot("stopped");
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')"), "errors:", [...new Set(p.errors)].slice(0, 5));
await p.browser.close();
console.log(bad ? `${bad} RATE` : "TOUT EST BON");
Deno.exit(bad ? 1 : 0);
