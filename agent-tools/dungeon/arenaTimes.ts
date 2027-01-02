// What an arena of the dungeon games costs: each step of its making, then in Chrome its first and second opening, what is kept and whether it is the same map.
// Command: deno run -A --no-lock --no-check --config deno.json agent-tools/dungeon/arenaTimes.ts [--url=http://localhost:8090/demo-dungeon/] [--phases]
// Output: a line a case (ms, MB); without --phases it needs the server running and opens a headless Chrome.
import { deckPack } from "../../apps/demo-dungeon/kits.ts";
import { surpriseFor } from "../../apps/demo-dungeon/web/js/decks/base.ts";
import { DECK_IDS } from "../../apps/demo-dungeon/web/js/decks/decks.ts";
import { deal, fill, goalOf } from "../../apps/demo-dungeon/web/js/decks/fill.ts";
import { kitDecksOf } from "../../apps/demo-dungeon/web/js/decks/ground.ts";
import type { ArenaSave, ArenaSize } from "../../apps/demo-dungeon/web/js/decks/types.ts";
import { growingFor, walled } from "../../apps/demo-dungeon/web/js/decks/walled.ts";
import type { Kits } from "../../apps/demo-dungeon/web/js/fire/stage.ts";
import { packArena } from "../../apps/demo-dungeon/web/js/pack.ts";
import { launchBrowser } from "../shared/browser.ts";

const flag = (name: string) => Deno.args.find((a) => a.startsWith(`--${name}`))?.split("=").slice(1).join("=");
const URL_ = flag("url") || "http://localhost:8090/demo-dungeon/", DIR = new URL("../../iso-config/asset-voxel-building-kit", import.meta.url).pathname;
const CASES = ([["foundry", 3, "large", true], ["rempart", 5, "medium", true], ["foyers", 4, "medium", false], [undefined, 7, "medium", false]] as const).map(([game, seed, size, full]) => {
  const { decks } = surpriseFor(game ?? "foundry", seed, DECK_IDS, "normal");
  const save = { seed, relief: "gentle" as ArenaSave["relief"], decks, pieces: deal(decks, {}, seed), blocks: [], size: size as ArenaSize, most: size as ArenaSize };
  return { name: `${game ?? "arène"} ${size} ${seed}`, game, full, save };
});
const ms = (from: number) => Math.round(performance.now() - from);

/** The steps of one opening, outside the worker (without the steps shown on the way). */
async function phases({ name, game, full, save }: typeof CASES[number]): Promise<void> {
  let t = performance.now();
  const kits: Kits = {};
  for (const id of kitDecksOf(save.decks)) Object.assign(kits, (await deckPack(id, DIR)).kits);
  const read = ms(t);
  t = performance.now();
  const arena = growingFor(game, save), draw = arena.drawings(kits, 0.0015), start = ms(t);
  t = performance.now();
  let n = save.seed + 7919;
  fill(arena, () => (n = (n * 48271) % 2147483647) / 2147483647, draw, goalOf(save.size!, !full), 48);
  const grow = ms(t);
  t = performance.now();
  const stage = game ? walled(game, arena, draw) : arena.stage(draw, true);
  const ground = ms(t);
  t = performance.now();
  packArena(stage, arena.seed, "medium", arena.decks, undefined, "roofs");
  console.log(`${name}: kits ${read} | départ ${start} | quartiers ${grow} | sol${game ? "+barrière" : ""} ${ground} | emballage ${ms(t)} ms (${arena.blocks.length} blocs)`);
}

/** One opening by the real worker of the page: what it told at the end, measured. */
const OPEN = async (game: string | undefined, full: boolean, save: Record<string, unknown>, from: string[]) => {
  // (the built page has it as .js)
  const end = (await fetch("js/decks/arenaWorker.js", { method: "HEAD" })).ok ? "js" : "ts";
  const t = performance.now(), own = new Worker(new URL(`js/decks/arenaWorker.${end}`, document.baseURI), { type: "module" });
  try {
    return await new Promise<Record<string, unknown>>((done, fail) => {
      let blocks: unknown, first = 0, steps = 0;
      own.onerror = (e) => fail(new Error(e.message));
      own.onmessage = async ({ data }) => {
        if (data.blocks) blocks = data.blocks;
        const p = data.packed;
        if (!p) return;
        first ||= performance.now() - t, steps++;
        if (p.grows.step < p.grows.wanted) return;
        const took = performance.now() - t, parts = [p.position, p.color, p.tile, p.index, p.grid.level, p.grid.solid] as ArrayBufferView[];
        // (the tiles say when each appears: it differs with the steps shown before, not the map)
        // (nor what goes from the step before, last in its lists)
        const { corners, index } = p.lasts ?? { corners: p.position.length / 3, index: p.index.length };
        const map = new Blob([p.position.subarray(0, corners * 3), p.color.subarray(0, corners * 4), p.index.subarray(0, index), p.grid.level, p.grid.solid, JSON.stringify([p.arena, p.start, p.box, blocks])]);
        // (no crypto on an address that is not secure, as that of the phone)
        let sha = 0x811c9dc5;
        for (const byte of new Uint8Array(await map.arrayBuffer())) sha = Math.imul(sha ^ byte, 0x01000193);
        const all = new Blob([...parts as BlobPart[], JSON.stringify({ ...p, position: 0, color: 0, tile: 0, index: 0, grid: 0, blocks })]);
        const packed = await new Response(all.stream().pipeThrough(new CompressionStream("gzip"))).blob();
        done({ took, first, steps, sha, bytes: all.size, gzip: packed.size, built: p.built, shown: p.shown, blocks });
      };
      own.postMessage({ open: { save, from, played: true, full, whole: "roofs", game } });
    });
  } finally {
    // (what is kept is written after it is told)
    await new Promise((r) => setTimeout(r, 800));
    own.terminate();
  }
};

if (Deno.args.includes("--phases")) for (const c of CASES) await phases(c);
else {
  // (a name in .test leads to this machine, and is not secure: as the phone on the Wi-Fi)
  const browser = await launchBrowser({ args: ["--host-resolver-rules=MAP *.test 127.0.0.1"] });
  try {
    const page = await browser.newPage();
    await page.goto(URL_, { waitUntil: "load" });
    await page.evaluate(() => new Promise((r) => Object.assign(indexedDB.deleteDatabase("demo-dungeon:grown"), { onsuccess: r, onerror: r, onblocked: r })));
    for (const { name, game, full, save } of CASES) {
      const from = kitDecksOf(save.decks).map((id) => new URL(`api/deck/${id}.json`, URL_).href);
      const a = await page.evaluate(OPEN, game, full, save, from), b = await page.evaluate(OPEN, game, full, save, from);
      // (a surprise comes back with its blocks kept)
      const c = await page.evaluate(OPEN, game, full, { ...save, blocks: a.blocks }, from);
      const s = (v: unknown) => (Number(v) / 1000).toFixed(2), mb = (v: unknown) => (Number(v) / 1e6).toFixed(2);
      console.log(`${name}: 1re ${s(a.took)} s (1er dessin ${s(a.first)} s, ${a.steps} pas) | 2e ${s(b.took)} s | 2e avec ses blocs ${s(c.took)} s | carte ${a.sha === b.sha && a.sha === c.sha ? "identique" : `DIFFÉRENTE ${a.sha} ${b.sha} ${c.sha}`} | ${mb(a.bytes)} Mo, gzip ${mb(a.gzip)} Mo | animation ${s(Number(a.shown) * 250)} s (grand jeu), ${s(Number(a.built) * 500)} s (jeux reliés)`);
    }
    console.log(await page.evaluate(async () => {
      if (!isSecureContext) return "adresse non sécurisée";
      const e = await navigator.storage.estimate();
      return `navigateur : ${((e.usage ?? 0) / 1e6).toFixed(1)} Mo pris sur ${((e.quota ?? 0) / 1e9).toFixed(1)} Go permis`;
    }));
  } finally {
    await browser.close();
  }
}
