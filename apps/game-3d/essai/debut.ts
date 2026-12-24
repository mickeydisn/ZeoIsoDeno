/**
 * The first minutes PLAYED with real keys and mouse only: a robot that reads little and does what the "to do"
 * line shows (walk, gather, place, build, craft, send people). It reads the state to know where things are on the
 * screen, and never writes it. The game is kept in the browser profile, so the next run goes on from it.
 *   deno run -A --no-lock debut.ts <port> <folder of pictures> <profile folder> <seconds> <speed 1|4> <prefix>
 */
import puppeteer from "npm:puppeteer-core@23";
import { wait } from "./lib.ts";

const [port, out, profile, seconds = "80", speed = "1", prefix = "avant"] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, userDataDir: profile, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const started = Date.now();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (x: any) => console.log("ERREUR", x.message));
  // the longest the page stayed frozen, seen from inside
  await p.evaluateOnNewDocument(() => {
    const g = globalThis as any;
    g.__freezes = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => g.__freezes.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ["longtask"] });
  });
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session, { timeout: 90000, polling: 100 });
  console.log("chargement_ms", Date.now() - started);
  let pictures = 0;
  for await (const e of Deno.readDir(out)) if (e.name.startsWith(prefix + "-")) pictures++;
  const shot = async (name = "") => await p.screenshot({ path: `${out}/${name || `${prefix}-${String(++pictures).padStart(2, "0")}`}.png` as any });
  const fresh = await p.evaluate(() => (globalThis as any).__jeu.session.state.time < 3);
  if (fresh) {
    await shot(prefix === "apres" ? "premiere-image" : `${prefix}-premiere`);
    await wait(2500);
    await shot();
  } else await wait(2500);

  /** Where things are: what the line shows, and its spot on the ground and on the screen. */
  const look = () => p.evaluate(() => {
    const j = (globalThis as any).__jeu, w = (globalThis as any).__w3d, S = j.session, s = S.state, t = j.tutorial.now, k = j.world.tileShift / 2;
    const text = (q: string) => [...document.querySelectorAll(q)].filter((e: any) => e.offsetParent !== null || e.getClientRects().length).map((e: any) => e.innerText.replace(/\s+/g, " ").trim()).filter(Boolean);
    let at: any = null;
    if (t?.place !== undefined) {
      const q = s.placed.find((x: any) => x.id === t.place);
      if (q) at = { x: q.cells.reduce((n: number, c: any) => n + c.x, 0) / q.cells.length + 0.5 + k, y: q.cells.reduce((n: number, c: any) => n + c.y, 0) / q.cells.length + 0.5 + k };
    } else if (t?.item) at = j.guide.spotOf(t.item, s, j.rules, j.view);
    const me = { x: w.player.pos.x, y: w.player.pos.z };
    const made = Object.values(s.stats.produced).reduce((a: any, c: any) => a + c, 0);
    return {
      time: Math.round(s.time), line: t?.line ?? "", have: t?.have, need: t?.need, key: t?.key ?? t?.guide?.keys?.[0], item: t?.item, place: t?.place, marks: t?.marks ?? [], step: t?.guide?.id ?? "", text: t?.guide?.text ?? "",
      at, me, made, built: s.placed.filter((q: any) => q.built && q.build !== "capsule").length, sites: s.placed.filter((q: any) => !q.built).length, placed: s.placed.length, people: s.citizens.length, done: s.done.length,
      card: text(".jeu-tuto"), boxes: text(".jeu-tuto, .jeu-outing:not([hidden]), .hp-card:not([hidden]):not(.quiet), .jeu-alerts:not([hidden]), .jeu-rank, .jeu-msg.show, .or-mini:not([hidden]), .zo-mini:not([hidden]), .jeu-advice:not([hidden])"), seen: [...text(".jeu-outing:not([hidden])"), ...text(".jeu-moment:not([hidden])"), ...text(".jeu-card:not([hidden])"), ...text(".jeu-tips:not([hidden]), .jeu-message:not([hidden])")],
    };
  });
  const screen = (at: { x: number; y: number }, up: number) => p.evaluate((at: any, up: number) => {
    const j = (globalThis as any).__jeu, q = j.guide.screen(at, up), r = j.canvas.getBoundingClientRect();
    return { x: q.x + r.left, y: q.y + r.top };
  }, at, up);

  /** Walks with the keys until `reach` tiles from the spot. */
  let side = 0;
  const walk = async (at: { x: number; y: number }, reach: number) => {
    for (let i = 0; i < 25; i++) {
      const me = await p.evaluate(() => { const q = (globalThis as any).__w3d.player.pos; return { x: q.x, y: q.z }; });
      const d = Math.hypot(at.x - me.x, at.y - me.y);
      if (d <= reach) return true;
      const to = await screen(at, 0), from = await screen(me, 0), dx = to.x - from.x, dy = to.y - from.y, max = Math.max(Math.abs(dx), Math.abs(dy));
      const keys = [...(Math.abs(dx) > max * 0.4 ? [dx > 0 ? "KeyD" : "KeyA"] : []), ...(Math.abs(dy) > max * 0.4 ? [dy > 0 ? "KeyS" : "KeyW"] : [])] as any[];
      for (const k of keys) await p.keyboard.down(k);
      await wait(Math.min(700, 80 + (d - reach) * 180));
      for (const k of keys) await p.keyboard.up(k);
      const now = await p.evaluate(() => { const q = (globalThis as any).__w3d.player.pos; return { x: q.x, y: q.z }; });
      if (Math.hypot(now.x - me.x, now.y - me.y) < 0.1) {
        const k = (["KeyA", "KeyW", "KeyD", "KeyS"] as const)[side++ % 4];
        await p.keyboard.down(k), await wait(500), await p.keyboard.up(k);
      }
    }
    return false;
  };
  /** Holds the button on the spot while something changes. */
  const holdOn = async (at: { x: number; y: number }, ms: number) => {
    const sum = async () => { const l = await look(); return `${l.made} ${l.built} ${l.done} ${l.line} ${l.have}`; };
    for (const up of [0.6, 0.2, 1.1]) {
      const before = await sum(), q = await screen(at, up);
      await p.mouse.move(q.x, q.y);
      await wait(120);
      await p.mouse.down();
      await wait(ms);
      await p.mouse.up();
      if (await sum() !== before) return true;
    }
    return false;
  };
  const click = async (selector: string) => {
    const e = await p.$(selector);
    const box = await e?.boundingBox();
    if (!box) return false;
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await wait(250);
    return true;
  };

  const speedTo = () => click(`.ds-speed[data-speed="${speed}"]`);
  await speedTo();
  let last = "", tries = 0, spot = 0, minute = -1;
  const log = async (line: string) => { console.log(line); await Deno.writeTextFile(`${out}/${prefix}.txt`, line + "\n", { append: true }); };
  while (Date.now() - started < Number(seconds) * 1000) {
    const l = await look();
    // one picture a minute of the game, with every box then on the screen
    if (Math.floor(l.time / 60) !== minute) {
      minute = Math.floor(l.time / 60);
      await shot(`${prefix}-min-${String(minute).padStart(2, "0")}`);
      await log(`MINUTE ${minute} t=${l.time}s bati=${l.built} gens=${l.people} :: ${l.boxes.length} boites : ${l.boxes.map((x: string) => x.slice(0, 80)).join(" | ")}`);
    }
    const key = `${l.line}|${l.built}|${l.people}|${l.seen.join("|").replace(/\d+/g, "#")}`;
    if (key !== last) {
      last = key, tries = 0;
      await log(`t=${l.time}s bati=${l.built} gens=${l.people} ramasse=${l.made} :: ${l.card.join(" / ").slice(0, 190)}${l.seen.length ? ` ;; VU: ${l.seen.join(" / ").slice(0, 160)}` : ""}`);
      await shot();
    } else if (++tries === 6) await log(`t=${l.time}s BLOQUE sur "${l.line}" (${l.text}, item ${l.item}, place ${l.place}, ${JSON.stringify(l.at)})`), await shot();

    const marks: string[] = l.marks;
    const build = marks.map((m) => /^\[data-build=(\w+)\]/.exec(m)?.[1]).find(Boolean);
    if (l.step === "walk") {
      await p.keyboard.down("KeyD"), await wait(1200), await p.keyboard.up("KeyD");
    } else if (build) {
      if (!await p.$(`.jeu-bag:not([hidden]) [data-build=${build}]`)) await p.keyboard.press("KeyB"), await wait(300);
      await click(`.jeu-bag:not([hidden]) [data-build=${build}]`);
      let placed = false;
      for (let i = 0; i < 8 && !placed; i++) {
        const [x, y] = [[760, 300], [520, 420], [760, 500], [520, 260], [860, 400], [420, 340], [640, 250], [640, 520], [960, 300], [360, 480], [900, 520], [380, 220]][spot++ % 12];
        await p.mouse.move(x, y), await wait(200), await p.mouse.click(x, y), await wait(300);
        placed = (await look()).placed > l.placed;
      }
      // no room here (trees, water): a few steps back toward the wreck
      if (!placed) {
        await p.mouse.click(640, 200, { button: "right" });
        const home = await p.evaluate(() => {
          const j = (globalThis as any).__jeu, q = j.session.state.placed[0], k = j.world.tileShift / 2;
          return { x: q.x + k + spotShift(), y: q.y + k + spotShift() };
          function spotShift() { return Math.random() * 8 - 4; }
        });
        await walk(home, 1.5);
      }
      await p.mouse.click(640, 200, { button: "right" });
    } else if (marks.some((m) => m.startsWith("[data-craft"))) {
      if (!await p.$(".jeu-bag:not([hidden])")) await p.keyboard.press("KeyE"), await wait(300);
      for (const m of marks) await click(`.jeu-bag:not([hidden]) ${m}`);
      await wait(600);
      await p.keyboard.press("Escape"), await wait(200);
    } else if (l.step === "crew" && l.at) {
      await walk(l.at, 3);
      const q = await screen(l.at, 0.8);
      await p.mouse.click(q.x, q.y), await wait(500);
      await shot();
      for (const m of marks) await click(m.startsWith("[data-crew") ? "[data-crew]:last-of-type" : m);
      await p.keyboard.press("Escape"), await wait(300);
    } else if (l.step === "path" && l.at) {
      await walk(l.at, 3);
      if (l.text !== "tuto_path_where") await p.keyboard.press("KeyV"), await wait(300);
      const points = await p.evaluate(() => {
        const j = (globalThis as any).__jeu, s = j.session.state, k = j.world.tileShift / 2;
        return ["hut", "gatherer", "woodpile"].map((id) => s.placed.find((q: any) => q.build === id)).filter(Boolean).map((q: any) => ({ x: q.cells[0].x + 0.5 + k, y: q.cells[0].y + 0.5 + k }));
      });
      for (let i = 1; i < points.length; i++) {
        const a = await screen(points[i - 1], 0), c = await screen(points[i], 0);
        await p.mouse.move(a.x, a.y), await wait(150), await p.mouse.down(), await p.mouse.move(c.x, c.y, { steps: 8 }), await wait(200), await p.mouse.up(), await wait(300);
      }
      await shot();
      await p.keyboard.press("Escape"), await wait(300);
    } else if (l.at) {
      if (await walk(l.at, l.item ? 2 : 2.8)) await holdOn(l.at, l.item ? 1500 : 2500);
    } else if (l.key && l.key !== "click" && marks.length) {
      for (const m of marks) await click(m);
    } else await wait(1500);
  }
  const end = await look();
  await log(`FIN t=${end.time}s bati=${end.built} gens=${end.people} ramasse=${end.made} fait=${end.done}`);
  const frozen = await p.evaluate(() => (globalThis as any).__freezes.filter((f: number[]) => f[1] > 200));
  console.log("gels_ms(debut,duree)", JSON.stringify(frozen));
  await p.goto("about:blank");
  await wait(800);
} finally {
  await b.close();
}
