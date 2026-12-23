/**
 * The animals in the real game, by real clicks: a wild beast hunted, a pen stocked from its window, a stable beside a relay, wolves.
 *   deno run -A --no-lock betes.ts <port> <folder of the pictures>
 * Given by the trial (said): the age 2, the builds placed already built, fibres in the bag, the clock of the wolves.
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8119", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const { check, fail, finish } = checker("betes");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => (fail(), console.log("RATE page", e.message)));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 90000 });
  await wait(9000);
  const run = <T>(code: string) => p.evaluate(`(() => { const j = __jeu, w = __w3d, s = j.session.state, C = w.scene.children.find((o) => o.userData.prey); ${code} })()`) as Promise<T>;
  const shot = (name: string) => p.screenshot({ path: `${out}/${name}.png` });
  // the screen point of a place of the world
  const screen = (at: string) => run<{ x: number; y: number }>(`const v = ${at}; v.y += 0.2; v.project(w.camera); const r = document.querySelector("canvas").getBoundingClientRect(); return { x: (v.x + 1) / 2 * r.width + r.left, y: (1 - v.y) / 2 * r.height + r.top };`);
  const nearest = `C.userData.prey().filter((a) => a.label === "faune_gibier").sort((a, b) => a.where().distanceTo(w.player.pos) - b.where().distanceTo(w.player.pos))[0]`;

  // 1. hunting
  const found = await run<{ x: number; z: number } | null>(`const a = ${nearest}; return a ? { x: a.where().x, z: a.where().z } : null;`);
  check("a wild beast around", !!found, found);
  await run(`w.player.spawn(${found!.x} + 1.6, ${found!.z} + 1.2)`);
  await wait(3000);
  const aim = await screen(`(${nearest}).where()`);
  const meat = () => run<number>(`return s && j.session.state.inventory.slots.reduce((n, x) => n + (x && x.id === "meat" ? x.n : 0), 0)`);
  await p.mouse.move(aim.x, aim.y);
  await p.mouse.down();
  await wait(500);
  await shot("1-chasse");
  await wait(3000);
  await p.mouse.up();
  check("a held click on the beast gives meat", (await meat()) >= 3, await meat());

  // 2. a pen, stocked from its window
  const at = await run<{ x: number; y: number }>(`
    s.age = 2; s.unlocks.push("u_given"); w.player.spawn(w.player.pos.x, w.player.pos.z);
    const x = Math.floor(s.player.x) + 2, y = Math.floor(s.player.y);
    const put = (id, build, dx, dy, more) => s.placed.push({ id, build, x: x + dx, y: y + dy, r: 0, cells: [{ x: x + dx, y: y + dy }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more });
    put(901, "pen_goat", 0, 0, { heads: 0 }); put(902, "pen_fence", -1, 2); put(903, "relay", -3, -2); put(904, "stable", -4, 1, { heads: 0 });
    s.inventory.slots[0] = { id: "fiber", n: 20 }; s.inventory.slots[1] = { id: "fiber", n: 20 };
    j.syncWorks(0, true); return { x, y };`);
  await wait(2500);
  const k = await run<number>(`return w.world.tileShift`);
  const open = async (dx: number, dy: number) => {
    const c = await screen(`w.player.pos.clone().set(${at.x + dx + k}, w.world.groundAt(${at.x + dx + k}, ${at.y + dy + k}).y + 0.3, ${at.y + dy + k})`);
    await p.mouse.move(c.x, c.y);
    await wait(500);
    await p.mouse.down();
    await p.mouse.up();
    await wait(700);
  };
  const press = async (how: string) => {
    const at = await p.evaluate((h: string) => {
      const e = document.querySelector(`[data-change="${h}"]`);
      if (!e) return null;
      e.scrollIntoView({ block: "center" });
      const r = e.getBoundingClientRect();
      return r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    }, how);
    if (at) await p.mouse.click(at.x, at.y);
    await wait(900);
    return !!at;
  };
  // the cross of the window (Escape would open the pause)
  const close = async () => {
    const x = await p.evaluate(() => {
      const r = [...document.querySelectorAll("button[data-close]")].map((e) => e.getBoundingClientRect()).find((r) => r.width);
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    });
    if (x) await p.mouse.click(x.x, x.y);
    await wait(500);
  };
  await open(0, 0);
  check("the pen's window has its button", await press("buy"));
  await press("buy");
  await wait(2500);
  check("two pairs bought", await run<number>(`return j.session.state.placed.find((q) => q.id === 901).heads`) === 4);
  await shot("2-enclos-fiche");
  await close();
  await wait(2500);
  await shot("2-enclos");

  // 3. the stable makes the relay stronger
  await open(-4, 1);
  await shot("3-ecurie-fiche");
  check("the stable's window has its button", await press("buy"));
  check("the stable has its two horses", await run<number>(`return j.session.state.placed.find((q) => q.id === 904).heads`) === 2);
  await close();
  await open(-3, -2);
  const text = await p.evaluate(() => [...document.querySelectorAll(".bx-line")].map((e) => e.textContent).join(" | "));
  check("the relay's window says what the stable gives", /Attelage/.test(text), text);
  await shot("3-charrette-fiche");
  await close();
  await wait(2500);
  await shot("3-charrette");

  // 4. wolves: the pack of the evening is given
  // the game is younger than the peace of the wolves: the pack given here only waits, to be seen
  await run(`j.session.state.wolves = { day: 9999, pen: 901 };`);
  await wait(3000);
  await shot("4-loups");
  check("the pack is drawn", await run<boolean>(`return !!C.userData.shown`));
} finally {
  await b.close();
}
finish();
