/**
 * The crashed capsule in the real page: the tutorial starts with "Ta capsule", the player holds the work key (E)
 * beside it, the capsule goes and the bag gets its pieces; the first picture (800 px wide) is kept.
 *   deno run -A --no-lock capsule.ts <port> <folder of the pictures>
 */
import { checker, launch, wait } from "./lib.ts";
const [port, out] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await launch();
const c = checker();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 800, height: 450 });
  p.on("pageerror", (x: any) => c.check("page sans erreur", false, x.message));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-tuto:not([hidden])"), { timeout: 60000 });
  await wait(3000);
  const card = () => p.evaluate(() => ({ title: document.querySelector(".jeu-tuto .head b")?.textContent, text: document.querySelector(".jeu-tuto p")?.textContent, keys: [...document.querySelectorAll(".jeu-tuto kbd")].map((k) => k.textContent) }));
  const st = () => p.evaluate(() => { const s = (globalThis as any).__jeu.session.state; return { capsule: s.placed.filter((q: any) => q.build === "capsule").length, bag: Object.fromEntries(["nail", "rope", "torch", "bread", "fiber"].map((id) => [id, s.inventory.slots.filter((x: any) => x.id === id).reduce((n: number, x: any) => n + x.n, 0)])), done: s.done }; });
  const at = (x: number, z: number) => p.evaluate((x: number, z: number) => {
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
  let k: any = await card(), s: any = await st();
  c.check("depart : la capsule est a cote du joueur", s.capsule === 1, s);
  c.check("le tutoriel commence par la capsule", k.title === "Ta capsule" && /fouiller/.test(k.text ?? ""), k);
  c.check("la carte montre le clic", k.keys.includes("Clic"), k);
  // the wreck is drawn as a capsule (not the stakes of a building site), with its smoke
  const drawn = await p.evaluate(() => {
    const names: string[] = [];
    let tris = 0;
    (globalThis as any).__w3d.scene.traverse((o: any) => {
      if (o.name === "capsule") names.push(o.name), tris += o.geometry.index.count / 3;
    });
    return { n: names.length, tris };
  });
  c.check("la capsule est dessinee en capsule", drawn.n === 1 && drawn.tris > 600, drawn);
  await p.screenshot({ path: `${out}/depart-800.png` as any });
  await holdSite();
  await wait(11000); // the search takes 8 s
  await p.mouse.up();
  await wait(800);
  s = await st(); k = await card();
  c.check("la capsule a disparu", s.capsule === 0, s);
  c.check("le sac a recu les objets", s.bag.nail >= 4 && s.bag.rope >= 2 && s.bag.torch >= 2 && s.bag.bread >= 3, s.bag);
  c.check("la quete m_capsule est faite", s.done.includes("m_capsule"), s.done);
  c.check("le tutoriel passe a la suite", k.title !== "Ta capsule", k);
  await p.screenshot({ path: `${out}/apres-fouille-800.png` as any });
} finally {
  await b.close();
  c.finish();
}
