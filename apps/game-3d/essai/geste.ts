/**
 * A street in one gesture, with the mouse only: the town is opened, the stone path taken, "Boulevard" clicked,
 * one drag; then one drag of blocks a little away from it, which slide against the street. Same shortcuts as
 * ville-joueur.ts (age 6, full bag, flat land). The light server must run (serveur.ts).
 *   deno run -A --no-lock geste.ts <port> <folder of the pictures>
 */
import { checker, launch, wait } from "./lib.ts";
const [port, out] = Deno.args, t = checker("geste");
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
  // flat dry land without trees: 18 x 11 tiles, the nearest one
  const land = await state((s, j, w) => {
    const cx = Math.round(w.player.pos.x), cy = Math.round(w.player.pos.z);
    for (let d = 2; d < 90; d++) {
      for (let dy = -d; dy <= d; dy++) {
        for (let dx = -d; dx <= d; dx++) {
          const x = cx + dx, y = cy + dy;
          let ok = true;
          for (let j2 = 0; j2 < 11 && ok; j2++) {
            for (let i = 0; i < 18 && ok; i++) {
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
  await state((s, j) => (s.inventory.slots.push({ id: "stone", n: 400 }), j.setTool({ kind: "path" }), j.route.kind = "stone"));
  const middle = await pixel(X + 8, Y + 6);
  await p.mouse.move(middle.x, middle.y);
  await p.waitForSelector(".street-widths button[data-width='6']", { timeout: 30000 });
  await p.click(".street-widths button[data-width='6']");
  await drag(X + 2, Y + 6, X + 14, Y + 6);
  const laid = await state((s) => Object.values(s.paths).filter((k) => k === "stone").length);
  t.check("a boulevard in one drag", laid >= 70, `${laid} tiles of stone`);
  await state((_, j) => (j.setTool(null), j.pickBuild("townblock")));
  // the mouse stays two tiles short of the street: the blocks must touch it all the same
  await drag(X + 4, Y + 1, X + 11, Y + 1);
  const blocks = await state((s) => s.placed.filter((q: any) => q.build === "townblock").map((q: any) => {
    const touch = q.cells.some((c: any) => s.paths[`${c.x},${c.y + 1}`] === "stone");
    return { x: q.x, y: q.y, r: q.r, touch };
  }));
  t.check("the blocks snap against the street, fronts to it", blocks.length >= 2 && blocks.every((q) => q.touch && q.r === 0), blocks);
  await state((s, j) => {
    j.setTool(null);
    // built at once, for the picture (building by hand is proven by ville-joueur.ts)
    for (const q of s.placed) if (q.build === "townblock") q.built = true, q.progress = 1;
    s.time = Math.ceil(s.time / 1440) * 1440 + 180;
  });
  await p.mouse.move(1500, 100);
  await wait(9000);
  await p.screenshot({ path: `${out}/geste.png` as any });
  t.finish();
} finally {
  await b.close();
}
