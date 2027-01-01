/**
 * The panels of the dungeon games, written by hand in catalog/*.json: their sources, their pictures (computer and phone) and the alerts of their code.
 * Command: imported by the audit (readPanels, capturePanels, panelAlerts); alone it does nothing. Output: lists, and PNG files in the folder given.
 */
import { fromFileUrl } from "jsr:@std/path@1";
import { type Catalog, type Panel, readCatalog } from "../../panels/catalog.ts";
import { panelCode, readCode, type Scope } from "../../panels/code.ts";
import { doubles, LONG } from "../../panels/alerts.ts";
import { photograph, type Result } from "../../panels/take.ts";
import { DESKTOP, Game, openSite, type Site, type View, wait } from "./game.ts";
import { placeOf } from "../../../apps/demo-dungeon/web/js/meta/places.ts";

const WEB = "apps/demo-dungeon/web/";
const CATALOG: Catalog = { dir: fromFileUrl(new URL("./catalog", import.meta.url)), order: ["panels"], alias: { "J/": `${WEB}js/`, "S/": `${WEB}styles/` } };
const SCOPE: Scope = { ui: [`${WEB}js`], css: [`${WEB}styles`], tests: ["apps/demo-dungeon/tests"] };
/** Files that put the screen together: what they import is not theirs. */
const ASSEMBLY = /\/(main|ui|app|mod|play)\.ts$/;

type Entry = Panel & { game: string };
const entries = async (): Promise<Entry[]> => (await readCatalog(CATALOG)).panels as Entry[];

export async function readPanels(): Promise<{ id: string; game: string; entry: unknown; files: string[]; name: string; use: string }[]> {
  const panels = await entries(), per = panelCode(await readCode(SCOPE), panels, ASSEMBLY);
  return panels.map((p) => ({ id: p.id, game: p.game, entry: p, files: [...new Set([...p.files, ...per.get(p.id)!.own])], name: p.name, use: p.use }));
}

const PHONE: View = { width: 844, height: 390, phone: true };
const VIEWS = [{ suffix: "", view: DESKTOP, says: "ordinateur" }, { suffix: "-phone", view: PHONE, says: "téléphone" }];
/** In the page: a press on what is seen. `click` fails when nothing is there, `maybe` does not. */
const HELPERS = `window.P = (() => {
  const press = (sel, i) => { const e = Look.all(sel)[i]; e?.click(); return !!e; };
  return {
    maybe: (sel) => press(sel, 0),
    nth: (sel, i) => { if (!press(sel, i)) throw new Error("rien à presser : " + sel); },
    click: (sel) => { if (!press(sel, 0)) throw new Error("rien à presser : " + sel); },
  };
})();`;

/** A page brought to the start its panels share (`save`). */
async function opens(site: Site, view: View, save: string, made: (g: Game) => void): Promise<Game> {
  const g = await Game.open(site, view);
  made(g);
  await g.ask(HELPERS);
  const [kind, place] = save.split(":");
  if (kind === "menu") return g;
  if (kind === "place") return await g.place(placeOf(place as Parameters<typeof placeOf>[0])), g;
  if (kind === "ready") {
    await g.ask(`trial.ui.create(${JSON.stringify(placeOf(place as Parameters<typeof placeOf>[0]))}, { size: "small", relief: "rough", level: "normal", time: "day", seed: 7 })`);
    await g.until("!trial.ui.ready.hidden", 90_000);
    await g.ask("trial.view.skip()");
  } else if (kind === "city" || kind === "grand") {
    const act = kind === "city" ? `trial.ui.app.act.city(d.surpriseOf(7, Object.keys(k.DECKS), "normal"), "normal", false)` : `trial.ui.app.act.playArena(d.surpriseOf(7, Object.keys(k.DECKS), "normal"), "normal")`;
    await g.ask(`Promise.all([import("/demo-dungeon/js/decks/daily.ts"), import("/demo-dungeon/js/decks/decks.ts")]).then(([d, k]) => ${act})`);
    await g.enter();
  } else {
    await g.ask(`trial.ui.app.act.side(${JSON.stringify(kind)}, "normal")`);
    await g.until(
      kind === "horde" ? "!!window.horde?.night && !!Look.all('.side.horde .ready').length" : kind === "metro" ? "!!Look.all('.side.metro .veil .acts button.main:not([disabled])').length" : "!!window.foundry && !!Look.all('.side.foundry .ready').length",
      90_000,
    );
  }
  await wait(1500);
  return g;
}

/** The steps of a panel: `wait:ms`, `until:expression`, or a script of the page. */
async function steps(g: Game, list: string[]): Promise<void> {
  for (const s of list) {
    if (s.startsWith("wait:")) await wait(Number(s.slice(5)));
    else if (s.startsWith("until:")) await g.until(s.slice(6));
    else await g.ask(s);
  }
}

const first = (e: unknown) => String((e as Error).message).split("\n")[0].slice(0, 200);

export async function capturePanels(ids: string[], dir: string, done: (id: string, r: { pictures: { file: string; label: string }[]; failed?: string; errors: string[]; cut: string[] }) => Promise<void>): Promise<void> {
  const out = dir.endsWith("/") ? dir : `${dir}/`;
  await Deno.mkdir(out, { recursive: true });
  const all = await entries(), asked = all.filter((p) => ids.includes(p.id));
  for (const id of ids) if (!all.some((p) => p.id === id)) await done(id, { pictures: [], failed: "panneau absent du catalogue", errors: [], cut: [] });
  let site: Site | null = null;
  try {
    for (const [save, group] of Map.groupBy(asked, (p) => p.shot!.save)) {
      site ??= await openSite();
      const results = new Map(group.map((p) => [p.id, { pictures: [], errors: [], cut: [] } as Result]));
      for (const { suffix, view, says } of VIEWS) {
        let g: Game | null = null, made: Game | null = null, broken = "";
        try {
          g = await opens(site, view, save, (page) => made = page);
        } catch (e) {
          broken = `ouverture : ${first(e)}`;
        }
        for (const p of group) {
          const result = results.get(p.id)!, before = g?.errors.length ?? 0;
          const shot: Result = { pictures: [], errors: [], cut: [] };
          try {
            if (!g) throw new Error(broken);
            await steps(g, p.shot!.do);
            await photograph(g, { id: p.id + suffix, sel: p.shot!.sel, tabs: p.shot!.tabs }, out, shot);
          } catch (e) {
            result.failed = [result.failed, `${says} : ${first(e)}`].filter(Boolean).join(" ; ");
          }
          result.pictures.push(...shot.pictures.map((s) => ({ ...s, label: s.label ? `${says} · ${s.label}` : says })));
          result.cut.push(...shot.cut.map((c) => `${says} : ${c}`));
          result.errors = [...new Set([...result.errors, ...((g ?? made as Game | null)?.errors.slice(before) ?? [])])].slice(0, 5);
        }
        // deno-lint-ignore no-explicit-any
        await (made as any)?.page.browserContext().close().catch(() => {});
      }
      for (const p of group) {
        const r = results.get(p.id)!;
        await done(p.id, { pictures: r.pictures.map(({ file, label }) => ({ file, label })), ...(r.failed && { failed: r.failed }), errors: r.errors, cut: r.cut });
      }
    }
  } finally {
    await site?.close();
  }
}

/** What the code alone tells: long files, the same lines twice, interface code and styles no entry of the catalog covers. */
export async function panelAlerts(): Promise<{ kind: string; where: string; text: string }[]> {
  const panels = await entries(), code = await readCode(SCOPE), per = panelCode(code, panels, ASSEMBLY);
  const out: { kind: string; where: string; text: string }[] = [];
  for (const s of code.ui.values()) if (s.lines > LONG) out.push({ kind: "long", where: s.path, text: `Fichier de ${s.lines} lignes (plus de ${LONG}).` });
  for (const d of doubles(code)) out.push({ kind: "double", where: d.file, text: `Même code à deux endroits : ${d.text}.` });
  const covered = new Set(panels.flatMap((p) => [...p.files, ...per.get(p.id)!.own]));
  const styled = new Set([...covered, ...[...per.values()].flatMap((c) => c.styles)]);
  for (const s of code.ui.values()) if (!covered.has(s.path) && /\bh\("|\.innerHTML\b|createElement\((?!"canvas")/.test(s.text)) out.push({ kind: "non-couvert", where: s.path, text: `Code d'interface (${s.lines} lignes) qu'aucun panneau du catalogue ne couvre.` });
  for (const [file, text] of code.css) if (!styled.has(file)) out.push({ kind: "non-couvert", where: file, text: `Feuille de style (${text.split("\n").length - 1} lignes) qu'aucun panneau du catalogue ne couvre.` });
  for (const p of panels) for (const f of p.files) if (!code.ui.has(f) && !code.css.has(f)) out.push({ kind: "fichier-manquant", where: p.id, text: `Le catalogue nomme un fichier absent : ${f}.` });
  return out;
}
