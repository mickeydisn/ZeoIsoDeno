/**
 * The sheets the people are judged on: the validated three, the naked bodies, the outlines of the trades, the trades
 * from near and at the game's height, a village at the game's zoom, the survivor.
 * serveur.ts runs with ZEO_ENTRY=apps/game-3d/essai/peoplePage.ts.
 *   deno run -A --no-lock peopleSheets.ts <port> <folder> <sheet...>   (valides corps silhouettes metiers village survivant)
 */
import { launch, wait } from "./lib.ts";

const [port = "8112", out = ".", ...asked] = Deno.args;
await Deno.mkdir(out, { recursive: true });

const TRADES = ["cook", "scholar", "smith", "farmer", "fisher", "carrier", "builder", "none", "miner"];
const WORDS = ["cuisinier", "savant", "forgeron", "fermier", "pêcheur", "porteur", "bâtisseur", "sans métier", "mineur"];
const SHAPES = ["plain", "broad", "lean", "round", "short", "old", "teen", "bent"];
const FORMS = ["normal", "large", "mince et grand", "ventre rond", "petit trapu", "vieux", "adolescent", "courbé"];
const SEXES = ["male", "female"];
const who = (sex: string, trade: string, v = 0) => ({ look: { sex, trade, age: 1, v } });
// the first of the farmers are the validated lumberjack and gatherer: the straw hats come after them
const trades = () => SEXES.map((sex) => TRADES.map((t) => who(sex, t, t === "farmer" ? 1 : 0)));
/** The three the author said yes to, the straw hats of the other trade shifted out: entry 0 of their trade. */
const validated = [{ ...who("male", "miner") }, { look: { sex: "male", trade: "farmer", age: 1, v: 0 }, load: 1 }, who("female", "farmer")];

const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  p.on("console", (m: any) => m.type() === "error" && !m.text().includes("404") && console.log("CONSOLE", m.text().slice(0, 900)));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  // only the village needs a game running: the boards are drawn from the menu page
  const game = asked.includes("village");
  await p.goto(`http://127.0.0.1:${port}/game-3d/${game ? "?direct" : ""}`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction((g: boolean) => (globalThis as any).__board && (!g || ((globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy)), { timeout: 120000, polling: 500 }, game);

  const board = async (name: string, rows: unknown[][], pixels: number, words: string[], opts: Record<string, unknown> = {}) => {
    const data = await p.evaluate((r: any, n: number, w: string[], o: any) => (globalThis as any).__board(r, n, w, o), rows, pixels, words, opts) as string;
    await Deno.writeFile(`${out}/${name}.png`, Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
    console.log("written", name);
  };

  for (const sheet of asked) {
    if (sheet === "valides") await board("valides-4", [validated], 270, ["mineur", "bûcheron", "cueilleuse"], { tilt: 0.62, ground: 0x352820, cast: true });
    if (sheet === "trois") {
      const three = [who("male", "cook"), who("female", "scholar"), validated[1], who("female", "farmer", 1), who("male", "scholar")];
      const rows = [["walk", 0.3], ["idle", 0.2]].map(([clip, cycle]) => three.map((s, i) => (i === 2 && clip === "walk" ? { ...s, clip: "carry", cycle, load: 1 } : { ...s, clip, cycle, load: 0 })));
      await board("metiers-4", rows, 270, ["cuisinier", "savante", "bûcheron validé", "fermière", "savant"], { tilt: 0.62, ground: 0x352820, cast: true });
    }
    if (sheet === "quatre") {
      const four = [who("female", "smith"), who("male", "builder"), validated[1], who("female", "carrier"), who("male", "fisher")];
      const rows = [["walk", 0.3], ["idle", 0.2]].map(([clip, cycle]) => four.map((s, i) => (i === 2 && clip === "walk" ? { ...s, clip: "carry", cycle, load: 1 } : { ...s, clip, cycle, load: 0 })));
      await board("metiers-4b", rows, 270, ["forgeronne", "bâtisseur", "bûcheron validé", "porteuse", "pêcheur"], { tilt: 0.62, ground: 0x352820, cast: true });
    }
    if (sheet === "forge") {
      const her = who("female", "smith"), turned = [["idle", 0.2], ["walk", 0.3]].map(([clip, cycle]) => ({ ...her, clip, cycle }));
      await board("forge-face", [[turned[0]]], 420, ["de face"], { tilt: 0.12, ground: 0x3c332a, cast: true });
      await board("forge-jeu", [[...turned, validated[1]]], 270, ["au repos", "en marche", "le bûcheron validé"], { tilt: 0.62, ground: 0x3c332a, cast: true });
    }
    // one or a few trades very close, seen from above and behind too: what pierces shows here
    if (sheet.startsWith("near:")) {
      const list = sheet.slice(5).split(",").map((s) => s.split("."));
      const rows = [0, 2.6].map((turn) => list.map(([sex, trade]) => ({ ...who(sex, trade, trade === "farmer" ? 1 : 0), clip: "idle", cycle: 0.2, turn })));
      await board("near", rows, 420, list.map(([sex, trade]) => `${trade} ${sex}`), { tilt: 0.7, ground: 0x3c332a });
    }
    // the eight trades of the model picture, each alone, to lay beside its drawing
    if (sheet === "eight") {
      const list = [["female", "smith"], ["male", "cook"], ["female", "scholar"], ["male", "fisher"], ["female", "farmer"], ["male", "builder"], ["female", "carrier"], ["male", "miner"]];
      await board("eight", [list.map(([sex, trade]) => ({ ...who(sex, trade, trade === "farmer" ? 1 : 0), clip: "idle", cycle: 0.2 }))], 260, [], { tilt: 0.35, ground: 0x3c332a, cast: true });
    }
    // matt or not: the ten of the model picture at the game's size (dry, rain, from behind), then close
    if (sheet === "matte") {
      const list = [["female", "farmer"], ["female", "smith"], ["male", "fisher"], ["female", "scholar"], ["male", "cook"], ["male", "miner"], ["male", "builder"], ["female", "carrier"], ["male", "farmer"], ["male", "none"]];
      const row = list.map(([sex, trade]) => ({ ...who(sex, trade, trade === "farmer" ? 1 : 0), clip: "idle", cycle: 0.2 }));
      const far = { tilt: 0.75, ground: 0x39402a, cast: true, asGame: true };
      await board("matte-dry", [row], 72, [], far);
      await board("matte-rain", [row], 72, [], { ...far, wet: 1 });
      await board("matte-back", [row], 72, [], { ...far, face: 2.5 });
      await board("matte-near", [row.slice(0, 5), row.slice(5)], 220, [], { tilt: 0.6, ground: 0x39402a, cast: true });
    }
    // the walk and the gestures: eight pictures of a cycle, from the side and from the front, at game size and near
    if (sheet === "marche") {
      const cycle = (sex: string, trade: string, clip: string, load = 0) => Array.from({ length: 8 }, (_, i) => ({ ...who(sex, trade, trade === "farmer" ? 1 : 0), clip, cycle: i / 8, load }));
      const shot = async (name: string, sex: string, trade: string, clip: string, face: number, load = 0) => await board(name, [cycle(sex, trade, clip, load)], 110, [], { tilt: 0.55, ground: 0x39402a, cast: true, face });
      await shot("marche-1", "female", "scholar", "walk", 1.57);
      await shot("marche-2", "female", "scholar", "walk", 0);
      await shot("marche-3", "male", "builder", "walk", 1.57);
      await shot("marche-4", "female", "carrier", "walk", 0.35);
      await shot("marche-5", "male", "miner", "swing", 1.1);
      await shot("marche-6", "female", "farmer", "swing", 1.1);
      await shot("marche-7", "female", "smith", "hammer", 1.1);
      await shot("marche-8", "male", "fisher", "gather", 1.1);
    }
    // ten of a group, close: every face different
    if (sheet === "visages") {
      const ten = [["female", "farmer", 1], ["female", "smith", 0], ["female", "scholar", 0], ["female", "carrier", 0], ["female", "cook", 0], ["male", "miner", 0], ["male", "cook", 0], ["male", "builder", 0], ["male", "fisher", 0], ["male", "none", 0]] as const;
      const row = ten.map(([sex, trade, v]) => ({ ...who(sex, trade, v), clip: "idle", cycle: 0.2 }));
      await board("visages", [row.slice(0, 5), row.slice(5)], 260, [], { tilt: 0.3, ground: 0x39402a, face: 0.15 });
    }
    // the faceted man beside the model: walking seen as the model is, turned, then at the game's size
    if (sheet === "facettes") {
      const him = { look: { sex: "male", trade: "none", age: 1, v: 0 }, clip: "walk", cycle: 0.3 };
      await board("facet-near", [[him]], 520, [], { tilt: 0.6, ground: 0x2a2119, cast: true, face: -0.45 });
      await board("facet-turn", [[him, him, him, him].map((s, i) => ({ ...s, clip: i === 3 ? "idle" : "walk" }))], 200, [], { tilt: 0.6, ground: 0x2a2119, cast: true, face: 2.5 });
      const moves = ["idle", "walk", "carry", "swing", "hammer", "gather"].map((clip) => ({ ...him, clip, cycle: 0.45, load: clip === "carry" ? 1 : 0 }));
      await board("facet-moves", [moves], 180, [], { tilt: 0.75, ground: 0x2a2119, cast: true, face: 0.6 });
      await board("facet-small", [[him, { ...him, look: { ...him.look, facet: false } }]], 56, [], { tilt: 0.75, ground: 0x39402a, cast: true, asGame: true });
    }
    if (sheet === "corps") {
      const people: Record<string, unknown> = {};
      const rows = SEXES.map((sex) => SHAPES.map((shape) => {
        const trade = `corps_${shape}`, face = sex === "male" ? "young" : "gatherer";
        people[`${trade}_${sex}`] = { sex, trade, face, shape, stance: "empty", clothes: ["torso", "legs"] };
        return who(sex, trade);
      }));
      await board("corps-3", rows, 170, FORMS, { people, tilt: 0.3 });
    }
    if (sheet === "silhouettes") await board("silhouettes-3", trades(), 120, WORDS, { shadows: true, tilt: 0.75 });
    if (sheet === "metiers") await board("metiers-3", trades(), 185, WORDS, { tilt: 0.55 });
    if (sheet === "survivant") {
      const him = who("male", "survivor");
      await board("survivant-3", [[him, { ...him, clip: "walk", cycle: 0.3 }, { ...him, look: { ...him.look, tool: "axe" }, clip: "swing", cycle: 0.4 }, { look: { sex: "male", trade: "farmer", age: 1, v: 0 } }]], 280, ["au repos", "en marche", "il coupe", "le bûcheron, pour comparer"]);
    }
    if (sheet === "village") {
      await p.evaluate(() => {
        const j = (globalThis as any).__jeu, S = j.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
        const all = S.rules.builds, foods = S.rules.settings.foods ?? [];
        const defs = [
          all.find((d: any) => d.role === "relay"),
          all.find((d: any) => d.role === "school"),
          all.find((d: any) => d.extractor?.item === "wood"),
          all.find((d: any) => d.extractor?.item === "stone"),
          all.find((d: any) => d.extractor?.item === "fish"),
          all.find((d: any) => d.workshop?.out.some((o: any) => foods.includes(o.id))),
          all.find((d: any) => d.workshop && !d.workshop.out.some((o: any) => foods.includes(o.id))),
        ].filter(Boolean);
        defs.forEach((def: any, i: number) => {
          const x = X - 9 + i * 3, y = Y - 7, cells = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, c]) => ({ x: x + a, y: y + c }));
          s.placed.push({ id: 900 + i, build: def.id, x, y, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
        });
        for (let i = 0; i < 10; i++) {
          const job = i % (defs.length + 1);
          s.citizens.push({ id: 5000 + i, name: "N" + i, home: 900, job: job < defs.length ? 900 + job : null, depot: null, phase: "idle", x: X - 4 + (i % 5) * 1.6 + Math.sin(i * 7) * 0.4, y: Y - 2 + Math.floor(i / 5) * 1.6 + Math.cos(i * 5) * 0.4, carry: null, route: [], leg: 0, timer: 0, why: null });
        }
        s.nextId = 9000;
        s.time = 3 / 24 * 24 * 60;
      });
      await p.addStyleTag({ content: ".jeu-hud, [class*=tip] { visibility: hidden }" });
      // ten people at work, at the game's own zoom, then close
      await wait(9000);
      await p.screenshot({ path: `${out}/village-normal.png` as any });
      await p.mouse.move(800, 450);
      for (let i = 0; i < 8; i++) await p.mouse.wheel({ deltaY: -200 }), await wait(150);
      await wait(2500);
      await p.screenshot({ path: `${out}/village-close.png` as any });
      console.log("written village");
      // what 50 people at work cost: the middle time of 90 frames, and the triangles drawn
      for (let i = 0; i < 8; i++) await p.mouse.wheel({ deltaY: 200 }), await wait(150);
      await p.evaluate(() => {
        const s = (globalThis as any).__jeu.session.state, ten = [...s.citizens], X = s.player.x, Y = s.player.y;
        s.citizens.length = 0;
        for (let i = 0; i < 50; i++) s.citizens.push({ ...ten[i % 10], id: 6000 + i, x: X - 6 + (i % 10) * 1.2, y: Y - 3 + Math.floor(i / 10) * 1.1, route: [] });
      });
      await wait(6000);
      console.log("50 people", await p.evaluate(() => {
        const g = globalThis as any, w = g.__w3d, j = g.__jeu, gl = w.renderer.getContext(), dot = new Uint8Array(4), times: number[] = [];
        for (let i = 0; i < 90; i++) {
          const t = performance.now();
          j.works.update(1 / 60, j.session.state, j.session.rules ?? j.rules);
          w.renderer.render(w.scene, w.camera ?? j.scene.camera);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
          times.push(performance.now() - t);
        }
        return `frame ${times.sort((x, y) => x - y)[45].toFixed(2)} ms, triangles ${w.renderer.info.render.triangles}, draws ${w.renderer.info.render.calls}`;
      }));
    }
  }
} finally {
  await b.close();
}
