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
        for (let i = 0; i < 30; i++) {
          const job = i % (defs.length + 1);
          s.citizens.push({ id: 5000 + i, name: "N" + i, home: 900, job: job < defs.length ? 900 + job : null, depot: null, phase: "idle", x: X - 5 + (i % 6) * 1.9 + Math.sin(i * 7) * 0.4, y: Y - 3 + Math.floor(i / 6) * 1.5 + Math.cos(i * 5) * 0.4, carry: null, route: [], leg: 0, timer: 0, why: null });
        }
        s.nextId = 9000;
        s.time = 3 / 24 * 24 * 60;
      });
      await p.addStyleTag({ content: ".jeu-hud, [class*=tip] { visibility: hidden }" });
      await wait(9000);
      await p.screenshot({ path: `${out}/village-4.png` as any });
      console.log("written village-4");
    }
  }
} finally {
  await b.close();
}
