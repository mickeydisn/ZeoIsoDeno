/** Browser trial of building: place with the mouse, build with E (the paths and citizens part is out of date, see all.ts). deno run -A --no-lock construire.ts <port> <shots folder> */
import { checker, launch, wait } from "./lib.ts";
const [port, out] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await launch();
const { check, finish } = checker();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => console.log("ERREUR PAGE", e.message));
  p.on("console", (m: any) => m.type() === "error" && !/404/.test(m.text()) && console.log("CONSOLE", m.text().slice(0, 600)));
  const ev = (f: any, ...a: any[]): Promise<any> => p.evaluate(f, ...a);
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.png` as any });
  await p.goto(`http://127.0.0.1:${port}/game-world3d/`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: ".sidebar,.inspector,header.top{display:none!important}.workspace{display:block!important;height:100vh!important}.main,.scene{width:100vw!important;height:100vh!important}" });
  await p.waitForFunction(() => /: \d+ chunks,/.test(document.querySelector("#status")?.textContent ?? ""), { timeout: 45000 }).catch(() => console.log("pas fini"));
  await ev(() => (globalThis as any).__w3d.play());
  await p.waitForFunction(() => (globalThis as any).__jeu?.session, { timeout: 15000 });
  await wait(1500);
  // a full bag, and a player near a flat place with trees around
  const spot = await ev(() => {
    const g = globalThis as any, j = g.__jeu, s = j.session.state, pos = g.__w3d.player.pos, w = g.__w3d.world;
    s.inventory.slots = [["wood", 20], ["wood", 20], ["wood", 20], ["stone", 20], ["stone", 20], ["fiber", 20], ["rope", 10], ["tablet", 5]].map(([id, n]) => ({ id, n }));
    let best: any = null;
    for (let y = -40; y < 40; y++) for (let x = -40; x < 40; x++) {
      const X = Math.floor(pos.x) + x, Y = Math.floor(pos.z) + y, cells = [];
      for (let b = 0; b < 5; b++) for (let a = 0; a < 9; a++) cells.push({ x: X + a, y: Y + b });
      const q0 = j.works.groundOf(cells);
      if (!q0 || !q0.dry || q0.slope > 0.9) continue;
      let trees = 0;
      for (let b = -4; b < 9; b++) for (let a = 4; a < 13; a++) { if (a < 9 && b >= 0 && b < 5) continue; const q = w.plantAt(X + a, Y + b); if (q?.tree && Math.hypot(a - 7, b - 1) < 5) trees++; }
      const d = Math.hypot(x, y);
      if (trees >= 7 && (!best || d < best.d)) best = { x: X, y: Y, d, trees };
    }
    // the ground is cleared, as a player would
    if (best) for (let b = 0; b < 5; b++) for (let a = 0; a < 9; a++) if (w.plantAt(best.x + a, best.y + b)) s.harvested[`${best.x + a},${best.y + b}`] = null;
    j.syncTaken();
    if (best) g.__w3d.player.spawn(best.x + 4.5, best.y + 3.5);
    return best;
  });
  check("terrain plat avec arbres", !!spot, spot);
  if (!spot) Deno.exit(1);
  await wait(2000);
  const at = (x: number, z: number) => ev((x: number, z: number) => {
    const s = (globalThis as any).__w3d, T = s.camera.position.constructor, y = s.world.groundAt(x, z).y;
    const q = new T(x, y, z).project(s.camera), r = document.querySelector("canvas")!.getBoundingClientRect();
    return { x: ((q.x + 1) / 2) * r.width + r.left, y: ((1 - q.y) / 2) * r.height + r.top };
  }, x, z);
  // a site is built by holding the click on it
  const holdSite = async () => {
    const c: any = await p.evaluate(() => { const s = (globalThis as any).__jeu.site(); return s && { x: s.cells[0].x + 0.5, z: s.cells[0].y + 0.5 }; });
    if (!c) return;
    const q: any = await at(c.x, c.z);
    await p.mouse.move(q.x, q.y);
    await wait(200);
    await p.mouse.down();
  };
  const st = () => ev(() => JSON.parse(JSON.stringify((globalThis as any).__jeu.session.state)));
  const put = async (id: string, x: number, z: number, name = "") => {
    await p.keyboard.press("KeyB"); // a click on a building closes the window: B opens it again
    await wait(300);
    await p.click(`[data-build=${id}]`);
    const q = await at(x, z);
    await p.mouse.move(q.x, q.y);
    await wait(350);
    if (name) await shot(name);
    const n = (await st()).placed.length;
    await p.mouse.click(q.x, q.y);
    await wait(150);
    const s = await st();
    check(`pose ${id}`, s.placed.length === n + 1, s.placed.length === n + 1 ? "" : await ev(() => document.querySelector(".jeu-msg")!.textContent));
  };
  const X = spot.x, Y = spot.y;
  await put("campfire", X + 3.5, Y + 1.5, "01-fantome-vert");
  await put("hut", X + 1, Y + 1);
  await put("woodpile", X + 5.5, Y + 3.5);
  await put("gatherer", X + 8, Y + 1);
  await shot("02-chantiers");
  await p.keyboard.press("KeyB");
  await wait(300);
  await p.click("[data-build=slab]");
  const q = await at(X + 1, Y + 1);
  await p.mouse.move(q.x, q.y);
  await wait(350);
  await shot("03-fantome-rouge");
  await p.mouse.click(q.x, q.y, { button: "right" });
  for (const [x, z] of [[X + 3, Y + 2.5], [X + 6.5, Y + 2.5]]) {
    await ev((x: number, z: number) => (globalThis as any).__w3d.player.spawn(x, z), x, z);
    await wait(500);
    await holdSite();
    for (let i = 0; i < 40; i++) {
      await wait(400);
      if (await ev(() => !(globalThis as any).__jeu.site())) break;
    }
    await p.mouse.up();
  }
  await ev((x: number, z: number) => (globalThis as any).__w3d.player.spawn(x, z), X + 4.5, Y + 3.5);
  await wait(900);
  let s = await st();
  check("tout est bati en tenant E", s.placed.every((x: any) => x.built), s.placed.map((x: any) => [x.build, x.progress]));
  // paths with the mouse: hut -> post along the row under them, down to the pile
  await p.keyboard.press("KeyC");
  const drag = async (pts: number[][]) => {
    const a = await at(pts[0][0], pts[0][1]);
    await p.mouse.move(a.x, a.y);
    await wait(80);
    await p.mouse.down();
    for (const [x, z] of pts.slice(1)) {
      const c = await at(x, z);
      await p.mouse.move(c.x, c.y, { steps: 6 });
      await wait(120);
    }
    await p.mouse.up();
  };
  await drag([[X + 1.5, Y + 2.5], [X + 5.5, Y + 2.5], [X + 8.5, Y + 2.5]]);
  await p.keyboard.press("Escape");
  await p.keyboard.press("KeyB");
  s = await st();
  check("sentier trace", Object.keys(s.paths).length >= 7, Object.keys(s.paths).length);
  // the game goes faster until somebody works and brings wood
  const faster = (sec: number) => ev((n: number) => { for (let i = 0; i < n * 4; i++) (globalThis as any).__jeu.session.dispatch({ type: "tick", dt: 0.25 }); }, sec);
  let ok = false;
  for (let i = 0; i < 24 && !ok; i++) {
    await faster(5);
    s = await st();
    ok = s.citizens.some((c: any) => c.phase === "toDepot");
  }
  check("un habitant arrive, travaille et porte", ok, s.citizens.map((c: any) => [c.name, c.phase, c.why?.code]));
  await wait(1500);
  await shot("04-habitant-porteur");
  await faster(30);
  s = await st();
  check("la reserve se remplit", s.placed.find((x: any) => x.build === "woodpile").store.length > 0, s.placed.find((x: any) => x.build === "woodpile").store);
  const d = await at(X + 5.5, Y + 3.5);
  await p.mouse.move(d.x, d.y);
  await wait(400);
  await p.mouse.click(d.x, d.y);
  await wait(300);
  await shot("05-reserve-ouverte");
  await p.click(".depot [data-take]");
  await wait(200);
  check("prendre dans la reserve", (await st()).placed.find((x: any) => x.build === "woodpile").store.length === 0);
  await p.keyboard.press("Escape");
  await p.keyboard.press("KeyE");
  await wait(200);

  await ev(() => (globalThis as any).__jeu.session.dispatch({ type: "research", unlock: "hotte" }));
  await wait(300);
  await shot("06-recherche");
  check("recherche lancee", !!(await st()).research);
  await p.keyboard.press("KeyE");
  const f = await at(X + 3.5, Y + 1.5);
  await p.mouse.move(f.x, f.y);
  await wait(200);
  await p.mouse.click(f.x, f.y, { button: "right" });
  await wait(200);
  check("clic droit reprend le feu", !(await st()).placed.some((x: any) => x.build === "campfire"));
  const fps = await ev(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 > 3000 ? res(Math.round(n / 3)) : requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  console.log("IMAGES/S", fps);
  finish();
} finally { await b.close(); }
