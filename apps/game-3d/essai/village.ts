/**
 * A second town seen for real: founded with its cart, lived 10 minutes of game, then reached from the list
 * of places of the window "Ville". Shortcuts of the trial: the research, the age and the goods are given.
 *   deno run -A --no-lock village.ts <port> <folder of the pictures>
 */
import { checker, launch, wait } from "./lib.ts";
const [port, out] = Deno.args, t = checker("village");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (x: any) => (t.fail(), console.log("RATE page", x.message)));
  await p.evaluateOnNewDocument(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 120000 });
  await wait(6000);
  // people at the camp first (shortcut of the trial: homes set already built), so that six can leave
  await p.evaluate(() => {
    const j = (globalThis as any).__jeu, s = j.session.state, at = s.home ?? s.player;
    for (let i = 0; i < 8; i++) {
      const x = Math.round(at.x) + 4 + i * 4, y = Math.round(at.y) + 6, cells = [0, 1].flatMap((dx) => [0, 1].map((dy) => ({ x: x + dx, y: y + dy })));
      s.placed.push({ id: s.nextId++, build: "hut", x, y, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    }
// nobody comes without a fire
    s.placed.push({ id: s.nextId++, build: "campfire", x: Math.round(at.x) + 2, y: Math.round(at.y) + 4, r: 0, cells: [{ x: Math.round(at.x) + 2, y: Math.round(at.y) + 4 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
        // (the state is a new one after each action: always read it from the session)
    for (let i = 0; i < 3000 && j.session.state.citizens.length < 12; i++) j.session.dispatch({ type: "tick", dt: 1 });
  });
  const founded = await p.evaluate(() => {
    const j = (globalThis as any).__jeu, s = j.session.state;
    s.age = 6;
    s.unlocks = j.session.rules.unlocks.map((u: any) => u.id);
    s.inventory.size = 40;
    s.inventory.slots = ["plank", "cutstone", "rope"].map((id) => ({ id, n: 20 }));
    const home = s.home ?? s.player, why: Record<string, number> = {};
    for (let d = 50; d < 140; d += 10) {
      for (let a = 0; a < 12; a++) {
        const x = Math.round(home.x + Math.cos(a / 2) * d), y = Math.round(home.y + Math.sin(a / 2) * d);
        if (!j.works.groundOf([{ x: x - 8, y }, { x, y }, { x: x + 8, y }, { x, y: y - 8 }, { x, y: y + 8 }])?.dry) continue;
        const said = j.session.dispatch({ type: "foundTown", x, y, biome: "forest", name: "Beaubois" });
        for (const e of said) why[e.reason ?? e.type] = (why[e.reason ?? e.type] ?? 0) + 1;
        if (j.session.state.towns?.length) return { x, y, said: said.map((e: any) => e.type), why };
      }
    }
    return { x: 0, y: 0, why, people: s.citizens.length, now: j.session.state.citizens.length, none: true };
  });
  t.check("town founded on dry land", !!founded && !("none" in founded), founded);
  const town = await p.evaluate(() => {
    const j = (globalThis as any).__jeu;
    for (let i = 0; i < 600; i++) j.session.dispatch({ type: "tick", dt: 1 });
    return j.session.state.towns[0];
  });
  t.check("10 minutes later it is a village", town.people >= 16, town);
  const button = async (text: string) => {
    const ok = await p.evaluate((text: string) => {
      const list = [...document.querySelectorAll("button")].filter((b) => (b as HTMLElement).innerText.includes(text) && (b as HTMLElement).offsetParent);
      (list.at(-1) as HTMLElement | undefined)?.click();
      return list.length > 0;
    }, text);
    t.check(`button "${text}"`, ok);
    await wait(1200);
  };
  // noon, so that the pictures can be judged
  await p.evaluate(() => {
    const j = (globalThis as any).__jeu;
    j.session.state.time = Math.ceil(j.session.state.time / 1440) * 1440 + 300;
    j.session.dispatch({ type: "tick", dt: 1 });
  });
  await button("Ville");
  await p.screenshot({ path: `${out}/fenetre-lieux.png` as any });
  await button("Y aller");
  await button("✕");
  await p.evaluate(() => ((globalThis as any).__w3d.player.top.px = 30));
  await wait(15000);
  await p.screenshot({ path: `${out}/village.png` as any });
  // blocks of flats along a paved street of the camp: shops, terraces, passers-by (set already built)
  await p.evaluate(() => {
    const j = (globalThis as any).__jeu, w = (globalThis as any).__w3d, s = j.session.state;
    const x = Math.round(w.player.pos.x), y = Math.round(w.player.pos.z);
    const home = s.home ?? s.player, X = Math.round(home.x), Y = Math.round(home.y);
    w.player.pos.x = X, w.player.pos.z = Y, w.player.top.px = 48;
    w.player.top.look?.(w.player.pos.clone().set(X + 6, j.works.groundOf([{ x: X, y: Y }])?.y ?? x - x + y - y, Y + 4));
    for (let i = -2; i < 16; i++) for (let k = 4; k < 6; k++) s.paths[`${X + i},${Y + k}`] = "stone";
    for (const [n, at] of [0, 5, 10].entries()) {
      const cells = [];
      for (let a = 0; a < 4; a++) for (let d = 0; d < 4; d++) cells.push({ x: X + at + d, y: Y + a });
      s.placed.push({ id: 9000 + n, build: "townblock", x: X + at, y: Y, cells, r: 0, progress: 1, built: true, store: [], input: [], worker: null, supply: null, age: 6 });
    }
    s.city = { know: 0, done: 0, next: 1e9, ...s.city, rank: 4 };
    // the evening (21 h): the shops are lit
    s.time = Math.ceil(s.time / 1440) * 1440 + 840;
    j.session.dispatch({ type: "tick", dt: 1 });
  });
  await wait(12000);
  await p.screenshot({ path: `${out}/rues.png` as any });
} finally {
  await b.close();
  t.finish();
}
