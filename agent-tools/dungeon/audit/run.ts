/**
 * The audit of the dungeon games: mechanics, links, game loops, effects and panels; only what changed is done again.
 * Command: deno run -A --no-lock --no-check --config deno.json agent-tools/dungeon/audit/run.ts [--code-only] [--only=<ids or games>] [--all]
 * Output: agent-tools/notebook/dungeons/ (audit.html, img/, state.json, results.json).
 */
import { record, stale, type State } from "./changed.ts";
import { ROOT } from "./game.ts";
import { links } from "./mechanics.ts";
import { type Loop, loops } from "./loops.ts";
import { capture, type Scene, type Shot } from "./scenes.ts";
import { capturePanels, panelAlerts, readPanels } from "./panels.ts";
import { type PanelShot, report } from "./report.ts";
import { APP, GAMES, sourcesOf } from "./sources.ts";
import { captureCentre, cases, type Centre, drawnOver } from "./centre.ts";

const HERE = new URL("./", import.meta.url).pathname, OUT = `${ROOT}agent-tools/notebook/dungeons/`;
const all = Deno.args.includes("--all"), codeOnly = Deno.args.includes("--code-only");
const only = Deno.args.find((a) => a.startsWith("--only="))?.slice(7).split(",");
Deno.chdir(ROOT);
await Deno.mkdir(`${OUT}img/panels/`, { recursive: true }), await Deno.mkdir(`${OUT}img/scenes/`, { recursive: true }), await Deno.mkdir(`${OUT}img/centre/`, { recursive: true });

const read = async <T>(file: string, none: T): Promise<T> => JSON.parse(await Deno.readTextFile(file).catch(() => JSON.stringify(none)));
interface Results { shots: Record<string, Shot>; panels: Record<string, PanelShot>; loops: Loop[]; centre?: Record<string, Centre> }
const EMPTY: Results = { shots: {}, panels: {}, loops: [] };
const state = await read<State>(`${OUT}state.json`, {});
const results = await read<Results>(`${OUT}results.json`, EMPTY);
results.centre ??= {};
const mine = new Set<string>();
/** Only what this run did is laid over the files as they are now: another session may be measuring other games. */
const save = async () => {
  const kept = await read<State>(`${OUT}state.json`, {}), now = await read<Results>(`${OUT}results.json`, EMPTY);
  now.centre ??= {};
  for (const key of mine) {
    const [part, id] = [key.split(":")[0], key.slice(key.indexOf(":") + 1)];
    kept[key] = state[key];
    if (part === "loops") now.loops = results.loops;
    const table = part === "scene" ? "shots" : part === "panel" ? "panels" : part === "centre" ? "centre" : undefined;
    if (table && results[table]![id]) (now[table] as Record<string, unknown>)[id] = results[table]![id];
  }
  Object.assign(state, kept), Object.assign(results, now);
  await Deno.writeTextFile(`${OUT}state.json`, JSON.stringify(state, null, 1));
  await Deno.writeTextFile(`${OUT}results.json`, JSON.stringify(results, null, 1));
};
const redone: Record<string, string> = {};
interface Wanted { key: string; id: string; game: string; entry: unknown; files: string[] }

/** What is to be done again among these: what changed; with --only, only those named (by id or game), done anyway. */
async function due(items: Wanted[]): Promise<Wanted[]> {
  const out: Wanted[] = [];
  for (const i of items) {
    // --only names an id, a game, a part (scene, panel, centre) or both (« centre:fire »)
    const part = i.key.split(":")[0];
    if (only && ![i.id, i.game, part, `${part}:${i.game}`].some((n) => only.includes(n))) continue;
    const why = all ? "tout refait" : only ? "demandé" : await stale(ROOT, OUT, { id: i.key, entry: i.entry, files: i.files }, state[i.key]);
    if (why) out.push(i), redone[i.key] = why;
  }
  return out;
}
/** Kept even when it failed: it is not tried again until something changes (or --only names it). */
async function keep(i: Wanted, pictures: string[], at: number): Promise<void> {
  state[i.key] = await record(ROOT, { id: i.key, entry: i.entry, files: i.files }, pictures, at);
  mine.add(i.key);
  await save();
}

const files = new Map<string, string[]>();
for (const g of GAMES) files.set(g, await sourcesOf(ROOT, g));

// the loops are measured again when any source of a game changed
const loopItem: Wanted = { key: "loops", id: "loops", game: "loops", entry: 1, files: [...new Set([...files.values()].flat())].sort() };
if ((await due([loopItem])).length) {
  const at = Date.now();
  console.log("boucles de jeu…");
  results.loops = await loops();
  await keep(loopItem, [], at);
}

const scenes: Scene[] = JSON.parse(await Deno.readTextFile(`${HERE}scenes.json`));
const panels = await readPanels();
if (!codeOnly) {
  const sceneItems = await due(scenes.map((s) => ({ key: `scene:${s.id}`, id: s.id, game: s.game, entry: s, files: files.get(s.game)! })));
  const panelItems = await due(panels.map((p) => ({ key: `panel:${p.id}`, id: p.id, game: p.game, entry: p.entry, files: p.files })));
  const middle = cases(), centreItems = await due(middle.map((c) => ({ key: `centre:${c.id}`, id: c.id, game: c.game, entry: c, files: files.get(c.game)! })));
  console.log(`${sceneItems.length} scènes, ${panelItems.length} panneaux et ${centreItems.length} mesures du centre à refaire`);
  const at = Date.now();
  if (centreItems.length) {
    const wanted = new Map(centreItems.map((i) => [i.id, i]));
    await captureCentre(middle.filter((c) => wanted.has(c.id)), `${OUT}img/centre/`, async (c, r) => {
      results.centre![c.id] = r;
      await keep(wanted.get(c.id)!, r.picture ? [`img/centre/${r.picture}`] : [], at);
    });
  }
  if (sceneItems.length) {
    const wanted = new Map(sceneItems.map((i) => [i.id, i]));
    await capture(scenes.filter((s) => wanted.has(s.id)), `${OUT}img/scenes/`, async (s, shot) => {
      results.shots[s.id] = shot;
      await keep(wanted.get(s.id)!, shot.pictures.map((p) => `img/scenes/${p.file}`), at);
    });
  }
  if (panelItems.length) {
    const wanted = new Map(panelItems.map((i) => [i.id, i]));
    await capturePanels([...wanted.keys()], `${OUT}img/panels/`, async (id, r) => {
      results.panels[id] = r;
      await keep(wanted.get(id)!, r.pictures.map((p) => `img/panels/${p.file}`), at);
    });
  }
}
await save();

const data = {
  links: links(), loops: results.loops, scenes, shots: results.shots, panels, panelShots: results.panels, panelAlerts: await panelAlerts(), state, redone,
  centre: results.centre, cases: cases(), drawn: await drawnOver(ROOT + APP),
  code: await Promise.all([...files.values()].flat().filter((f, i, all) => all.indexOf(f) === i && /\.(ts|css)$/.test(f)).map(async (f) => [f.replace(APP, ""), await Deno.readTextFile(ROOT + f)] as [string, string])),
  notes: await Deno.readTextFile(`${HERE}notes.md`),
};
await report(data);
const ok = scenes.filter((s) => results.shots[s.id]?.pictures.length && !results.shots[s.id].failed).length;
console.log(`mécaniques ${data.links.shared.length} partagées, alertes ${data.links.alerts.length}, scènes ${ok}/${scenes.length}, panneaux ${panels.filter((p) => results.panels[p.id]?.pictures.length).length}/${panels.length}, refaits ${Object.keys(redone).length}`);
Deno.exit(0);
