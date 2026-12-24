/**
 * The windows of the buildings in the real page: a workshop at work, a post, a reserve; Ctrl + click fills and empties.
 *   deno run -A --no-lock machines.ts <port> <folder of the pictures>
 */
import puppeteer from "npm:puppeteer-core@23";
const [port, out] = Deno.args, wait = (n: number) => new Promise((r) => setTimeout(r, n));
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const check = (n: string, ok: boolean, info: unknown = "") => console.log(ok ? "OK  " : "RATE", n, ok ? "" : JSON.stringify(info));
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (x: any) => console.log("RATE page", x.message));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 45000 });
  await wait(3200);
  // a small camp put there at once: a hut, a workshop, a post and a reserve, one trail
  await p.evaluate(() => {
    const S = (globalThis as any).__jeu.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    const put = (id: number, build: string, x: number, y: number, more = {}) => s.placed.push({ id, build, x: X + x, y: Y + y, r: 0, cells: [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => ({ x: X + x + a, y: Y + y + b })), progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more });
    s.nextId = 500; s.age = 2; s.inventory.size = 30; s.inventory.slots = [{ id: "wood", n: 20 }, { id: "wood", n: 20 }, { id: "stone", n: 12 }];
    put(100, "hut", -5, -3); put(101, "carpenter", -2, -3); put(102, "gatherer", 1, -3, { supply: 9 }); put(103, "woodpile", 1, 1, { store: [{ id: "wood", n: 14 }, { id: "rope", n: 5 }] });
    for (let x = -5; x < 6; x++) s.paths[`${X + x},${Y - 1}`] = true;
    [["Ama", 101, "work"], ["Tolo", 102, "gather"], ["Kira", null, "idle"]].forEach(([name, job, phase], i) => { s.citizens.push({ id: 200 + i, name, home: 100, job, depot: null, phase, x: X, y: Y, carry: null, route: [], leg: 0, timer: 0, why: null }); if (job) s.placed.find((q: any) => q.id === job).worker = 200 + i; });
    S.dispatch({ type: "tick", dt: 0.1 });
  });
  await wait(800);
  const at = (id: number) => p.evaluate((id: number) => { const g = globalThis as any, w = g.__w3d, q = g.__jeu.session.state.placed.find((x: any) => x.id === id), k = w.world.tileShift / 2, V = w.camera.position.constructor, v = new V(q.x + 1 + k, (w.world.groundAt(q.x + 1 + k, q.y + 1 + k)?.y ?? 0) + 0.2, q.y + 1 + k).project(w.camera), r = document.querySelector("canvas")!.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }, id);
  const st = (id: number) => p.evaluate((id: number) => { const q = (globalThis as any).__jeu.session.state.placed.find((x: any) => x.id === id); return { input: q.input, store: q.store, cycle: q.cycle }; }, id);
  // like a hand: the place of the button, then the mouse (the window may be drawn again in between)
  const press = async (sel: string, { button = "left" as "left" | "right", hold = 60 } = {}) => {
    const q = await p.evaluate((sel: string) => { const e = document.querySelector(sel)!; e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
    await p.mouse.move(q.x, q.y); await p.mouse.down({ button }); await wait(hold); await p.mouse.up({ button });
  };
  const click = async (id: number, ctrl = false, button: "left" | "right" = "left") => { const q = await at(id); await p.mouse.move(q.x, q.y); await wait(200); if (ctrl) await p.keyboard.down("Control"); await p.mouse.click(q.x, q.y, { button }); if (ctrl) await p.keyboard.up("Control"); await wait(300); };
  await click(101, true); let q: any = await st(101); check("Ctrl + click fills the workshop", q.input.some((x: any) => x.id === "wood") || q.cycle !== undefined, q);
  await click(101); check("a click opens its window", await p.evaluate(() => !!document.querySelector(".jeu-bag:not([hidden]) .make")));
  await wait(4000); await p.screenshot({ path: `${out}/1-charpentier.png` as any });
  check("the bar of the batch moves", await p.evaluate(() => parseFloat((document.querySelector("[data-cycle]") as any).style.width) > 5));
  await press("[data-crew=\"2\"]", { hold: 1300 }); await wait(1500); const crew = await p.evaluate(() => (globalThis as any).__jeu.session.state.citizens.filter((z: any) => z.job === 101).length); const said = await p.evaluate(() => document.querySelector(".jeu-bag .bx-line.short")?.textContent ?? ""); // a builder finishes his site first
  check("+ sends a second person, or says why not", crew === 2 || said === "Il finit un chantier.", await p.evaluate(() => { const s = (globalThis as any).__jeu.session.state; return [s.citizens.map((z: any) => [z.name, z.job, z.phase, z.why?.code]), s.placed.find((x: any) => x.id === 101).conf, document.querySelector(".jeu-bag .health")?.textContent]; }));
  await press(".jeu-bag details.more summary"); await wait(200); await press("[data-set=\"stopAt:50\"]"); await wait(200); await press("[data-set=\"priority:2\"]"); await wait(300); const conf = await p.evaluate(() => (globalThis as any).__jeu.session.state.placed.find((x: any) => x.id === 101).conf); check("the settings are kept", conf.stopAt === 50 && conf.priority === 2 && conf.crew === 2, conf);
  await p.screenshot({ path: `${out}/4-equipe.png` as any });
  await p.keyboard.press("Escape"); await wait(250); await click(102); await wait(200); await p.screenshot({ path: `${out}/2-poste.png` as any });
  await p.keyboard.press("Escape"); await wait(250); await click(103); await wait(200); await p.screenshot({ path: `${out}/3-reserve.png` as any });
  await press("[data-sets]"); await wait(250); await press("[data-accept=wood]"); await wait(200); await press("[data-accept=wood]", { button: "right" }); await wait(300);
  const only = await p.evaluate(() => (globalThis as any).__jeu.session.state.placed.find((x: any) => x.id === 103).conf); check("a reserve takes only wood, and keeps 10", only?.only?.join() === "wood" && only?.keep?.wood === 10, only); await p.screenshot({ path: `${out}/5-reglages.png` as any });
  await p.keyboard.press("Escape"); await wait(250); await click(103, true, "right"); q = await st(103); check("Ctrl + right click empties the reserve", !q.store.length, q);
} finally { await b.close(); }
