/**
 * A player opens the town of pale stone and lays it by hand: the research (paid with plans), two stone paths
 * dragged side by side (a street), blocks dragged along it (paid from the bag), built by a held click, and
 * people who move in. Shortcuts of the trial, and only these: the age is set to 6, the bag is filled, flat land
 * is chosen. The light server must run (serveur.ts).
 *   deno run -A --no-lock ville-joueur.ts <port> <folder of the pictures>
 */
import { checker, launch, wait } from "./lib.ts";
const [port, out] = Deno.args, t = checker("ville");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (x: any) => (t.fail(), console.log("RATE page", x.message)));
  p.on("response", (r: any) => r.status() >= 400 && console.log("MISSING", r.status(), r.url()));
  await p.evaluateOnNewDocument(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 90000 });
  await wait(6000);
  const state = <T>(f: (s: any, j: any, w: any) => T) => p.evaluate(`(${f})(__jeu.session.state, __jeu, __w3d)`) as Promise<T>;
  const dispatch = (a: unknown) => p.evaluate((a: unknown) => JSON.stringify((globalThis as any).__jeu.session.dispatch(a)), a);

  await state((s) => {
    s.age = 6;
    s.inventory.slots = Object.entries({ blueprint: 10, cutstone: 200, beam: 60, glass: 48, stone: 80, wood: 20 }).map(([id, n]) => ({ id, n }));
    s.time = Math.ceil(s.time / 1440) * 1440 + 180;
  });
  // flat dry land without trees: 15 x 7 tiles, the nearest one
  const land = await state((s, j, w) => {
    const cx = Math.round(w.player.pos.x), cy = Math.round(w.player.pos.z);
    for (let d = 2; d < 60; d++) {
      for (let dy = -d; dy <= d; dy++) {
        for (let dx = -d; dx <= d; dx++) {
          const x = cx + dx, y = cy + dy;
          let ok = true;
          for (let j2 = 0; j2 < 7 && ok; j2++) {
            for (let i = 0; i < 15 && ok; i++) {
              const g = j.works.groundOf([{ x: x + i, y: y + j2 }]), plant = w.world.plantAt(x + i, y + j2);
              ok = !!g && g.dry && g.slope < 0.3 && !plant?.tree && !s.placed.some((q: any) => q.cells.some((c: any) => c.x === x + i && c.y === y + j2));
            }
          }
          if (ok) return { x, y };
        }
      }
    }
    return null;
  });
  t.check("flat land found", !!land, land);
  const { x: X, y: Y } = land!;
  const refused = await dispatch({ type: "place", build: "townblock", x: X, y: Y, r: 0, cells: [{ x: X, y: Y }] });
  t.check("no block before the research", refused.includes("refused"), refused.slice(0, 120));
  await dispatch({ type: "research", unlock: "ville_pierre" });
  await p.waitForFunction(() => (globalThis as any).__jeu.session.state.unlocks.includes("ville_pierre"), { timeout: 90000 }).catch(() => {});
  t.check("research done and paid", await state((s) => s.unlocks.includes("ville_pierre") && !s.inventory.slots.some((q: any) => q.id === "blueprint" && q.n > 0)));

  await state((s, j, w) => (w.player.top.px = 46));
  await p.evaluate((x: number, y: number) => {
    const w = (globalThis as any).__w3d;
    w.player.pos.x = x, w.player.pos.z = y;
  }, X + 7, Y + 4);
  await wait(4000);
  /** The pixel of the middle of a tile on the screen. */
  const pixel = (x: number, y: number) => p.evaluate((x: number, y: number) => {
    const g = globalThis as any, w = g.__w3d, ground = g.__jeu.works.groundOf([{ x, y }]);
    const v = w.player.pos.clone().set(x + 0.5, w.world.groundAt(x + 0.5, y + 0.5)?.y ?? ground?.y ?? 0, y + 0.5).project(w.camera);
    const r = w.renderer.domElement.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }, x, y);
  const drag = async (x0: number, y0: number, x1: number, y1: number) => {
    const a = await pixel(x0, y0), z = await pixel(x1, y1);
    await p.mouse.move(a.x, a.y);
    await wait(400);
    await p.mouse.down();
    await wait(300);
    for (let i = 1; i <= 24; i++) await p.mouse.move(a.x + (z.x - a.x) * i / 24, a.y + (z.y - a.y) * i / 24), await wait(60);
    await wait(300);
    await p.mouse.up();
    await wait(500);
  };
  // the street: the path tool, stone, two strokes side by side
  for (const row of [4, 5]) {
    await state((_, j) => (j.setTool({ kind: "path" }), j.route.kind = "stone"));
    await drag(X + 1, Y + row, X + 13, Y + row);
  }
  const laid = await state((s) => Object.values(s.paths).filter((k) => k === "stone").length);
  t.check("street dragged by hand", laid >= 24, `${laid} tiles of stone`);
  // the blocks: taken in the build menu, dragged along the north side of the street
  await state((_, j) => (j.setTool(null), j.pickBuild("townblock")));
  await drag(X + 3, Y + 2, X + 10, Y + 2);
  const blocks = await state((s) => s.placed.filter((q: any) => q.build === "townblock").map((q: any) => ({ id: q.id, x: q.x, y: q.y, r: q.r, built: q.built })));
  t.check("one drag sets several blocks, fronts to the street", blocks.length >= 3 && blocks.every((q) => q.r === 0), blocks);
  await state((_, j) => j.setTool(null));
  await p.screenshot({ path: `${out}/joueur-chantier.png` as any });
  // built by the player's held click
  for (const q of blocks.slice(0, 3)) {
    const at = await pixel(q.x + 1, q.y + 1);
    await p.mouse.move(at.x, at.y);
    await wait(300);
    await p.mouse.down();
    await p.waitForFunction((id: number) => (globalThis as any).__jeu.session.state.placed.find((z: any) => z.id === id)?.built, { timeout: 40000 }, q.id).catch(() => {});
    await p.mouse.up();
  }
  const built = await state((s) => s.placed.filter((q: any) => q.build === "townblock" && q.built).length);
  t.check("built by holding the click", built >= 3, built);
  // nobody comes without a fire (a player has had one since the first age): taken in the menu, set and built by hand
  await state((s, j) => (s.inventory.slots.push({ id: "wood", n: 20 }, { id: "stone", n: 20 }, { id: "fiber", n: 20 }), j.pickBuild("campfire")));
  const spot = await pixel(X + 12, Y + 1);
  await p.mouse.move(spot.x, spot.y);
  await wait(500);
  await p.mouse.down();
  await p.mouse.up();
  await state((_, j) => j.setTool(null));
  await wait(300);
  await p.mouse.down();
  await p.waitForFunction(() => (globalThis as any).__jeu.session.state.placed.find((z: any) => z.build === "campfire")?.built, { timeout: 30000 }).catch(() => {});
  await p.mouse.up();
  // two minutes of the village pass at once
  for (let i = 0; i < 240; i++) await dispatch({ type: "tick", dt: 0.5 });
  await p.waitForFunction(() => {
    const s = (globalThis as any).__jeu.session.state;
    const ids = new Set(s.placed.filter((q: any) => q.build === "townblock").map((q: any) => q.id));
    return s.citizens.some((c: any) => ids.has(c.home));
  }, { timeout: 60000 }).catch(() => {});
  const live = await state((s) => {
    const ids = new Set(s.placed.filter((q: any) => q.build === "townblock").map((q: any) => q.id));
    return `${s.citizens.filter((c: any) => ids.has(c.home)).length} in the blocks, ${s.citizens.length} in the village, fire ${s.placed.some((q: any) => q.build === "campfire" && q.built)}`;
  });
  t.check("people live in the blocks", /^[1-9]/.test(live), live);
  await p.mouse.move(1500, 100);
  await wait(3000);
  await p.screenshot({ path: `${out}/joueur.png` as any });
  t.finish();
} finally {
  await b.close();
}
