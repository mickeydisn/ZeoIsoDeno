/**
 * Pictures of a corner of the town of pale stone: a new game is given ordinary builds and stone paths (nothing a
 * player could not lay), then photographed at the usual zoom by day and by night, and wider. The light server
 * must run (serveur.ts). Also prints the triangles drawn and the time of a frame.
 *   deno run -A --no-lock paris.ts <port> <folder of the pictures>
 */
import { launch, wait } from "./lib.ts";
const [port, out, prefix = "premier"] = Deno.args, base = `http://127.0.0.1:${port}/game-3d/?direct`;

/** [build, x, y, w, turn] from the middle of the square's boulevard. North is -y. */
const BUILDS: [string, number, number, number, number][] = [];
const row = (y: number, r: number, xs: number[], build = "townblock") => xs.forEach((x) => BUILDS.push([build, x, y, 3, r]));
// north of the boulevard: closed blocks side by side, the corners cut on the cross streets, courtyards inside
row(-6, 0, [-19, -16, -13, -5, -2, 1, 9, 12, 15]);
row(-6, 0, [-10, 4], "cornerblock");
row(-6, 1, [-7 - 0, 7], "cornerblock");
row(-11, 2, [-19, -16, -13, -10, -5, -2, 1, 4, 9, 12, 15]);
row(-17, 0, [-19, -16, -13, -10, -7, -4, -1, 2, 5, 8, 11, 14]);
// south of the boulevard, two rows back to back
row(4, 2, [-19, -16, -13, -10, 9, 12, 15]);
row(4, 2, [-7, 4], "cornerblock");
row(9, 0, [-19, -16, -13, -10, -5, -2, 1, 4, 9, 12, 15]);
BUILDS.push(
  ["townfountain", -1, 1, 2, 0], ["kiosk", -9, -2, 1, 0], ["postercolumn", 6, -2, 1, 0], ["postercolumn", -12, 2, 1, 0],
  ["cafetables", -17, -3, 1, 0], ["cafetables", -16, -3, 1, 0], ["cafetables", -4, -3, 1, 0], ["cafetables", 3, -3, 1, 0], ["cafetables", 10, -3, 1, 0],
  ["carriage", -12, 0, 2, 0], ["carriage", 6, 1, 2, 0], ["carriage", -5, -1, 2, 2], ["kiosk", 9, 3, 1, 0],
  ["carriage", -18, 1, 2, 0], ["carriage", 12, -1, 2, 2], ["carriage", -3, 5, 2, 0], ["carriage", -10, 13, 2, 0],
  ["kiosk", -18, -2, 1, 0], ["postercolumn", -4, 6, 1, 0], ["postercolumn", 15, 2, 1, 0], ["cafetables", -3, 4, 1, 0], ["cafetables", 2, 5, 1, 0], ["cafetables", 13, -3, 1, 0],
);

/** Stone streets: [x0, x1, y0, y1], ends included. */
const STREETS = [
  [-21, 19, -3, 3], // the boulevard and its wide pavements
  [-4, 3, -3, 7], // the square around the fountain
  [-21, 19, -14, -12], // the back street
  [-21, 19, 12, 14], // the south street
  [7, 8, -14, 14], [-7 - 0, -6, -14, -7], [-21, -20, -17, 14], [18, 19, -17, 14], // ordinary streets
];

const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (x: any) => console.log("RATE page", x.message));
  p.on("console", (m: any) => m.type() === "error" && console.log("RATE console", m.text().slice(0, 200)));
  await p.evaluateOnNewDocument(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.goto(base, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session, { timeout: 90000 });
  await wait(4000);
  await p.evaluate((builds: typeof BUILDS, streets: number[][]) => {
    const s = (globalThis as any).__jeu.session.state;
    // the town stands west of the arrival, away from the water; the walker is set just north of its fountain
    const cx = Math.round(s.player.x) - 12, cy = Math.round(s.player.y);
    const w = (globalThis as any).__w3d;
    s.player.x = cx, s.player.y = cy - 1;
    w.player.pos.x = cx, w.player.pos.z = cy - 1;
    s.age = 8;
    s.placed = s.placed.filter((q: any) => Math.abs(q.x - cx) > 22 || Math.abs(q.y - cy) > 20);
    for (const [x0, x1, y0, y1] of streets) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) s.paths[`${cx + x},${cy + y}`] = "stone";
    for (const [build, x, y, w, r] of builds) {
      const cells = [];
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) cells.push({ x: cx + x + i, y: cy + y + j }), delete s.paths[`${cx + x + i},${cy + y + j}`];
      s.placed.push({ id: s.nextId++, build, x: cx + x, y: cy + y, r, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    }
    // noon
    s.time = Math.ceil(s.time / 1440) * 1440 + 180;
  }, BUILDS, STREETS);
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip], [class^=zo-], .satellite-button { visibility: hidden }" });
  const shoot = async (name: string, ms: number) => {
    await wait(ms);
    await p.screenshot({ path: `${out}/${name}.png` as any });
    console.log("OK", name);
  };
  await shoot(prefix, 20000);
  await p.evaluate(() => ((globalThis as any).__w3d.player.top.px = 27));
  await shoot(`${prefix}-ciel`, 8000);
  const frame = await p.evaluate(() => new Promise<string>((done) => {
    let n = 0;
    const start = performance.now(), w = (globalThis as any).__w3d;
    const f = () => (++n < 60 ? requestAnimationFrame(f) : done(`${((performance.now() - start) / n).toFixed(1)} ms a frame, ${w.renderer.info.render.triangles} triangles`));
    requestAnimationFrame(f);
  }));
  console.log(frame);
  await p.evaluate(() => {
    const w = (globalThis as any).__w3d, s = (globalThis as any).__jeu.session.state;
    w.player.top.px = 64;
    s.time = Math.ceil(s.time / 1440) * 1440 + 900;
  });
  await shoot(`${prefix}-nuit`, 9000);
} finally {
  await b.close();
}
