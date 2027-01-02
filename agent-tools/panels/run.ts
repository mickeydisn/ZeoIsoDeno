/**
 * Audit of every panel of the game, without any AI: reads the code, takes the pictures, writes the page.
 * Command: deno run -A --no-lock --no-check --config deno.json agent-tools/panels/run.ts [--code-only] [--only=id,id] [--family=word]
 * Output: agent-tools/notebook/panels/index.html (pictures beside it in img/; not in Git).
 */
import { HERE, OUT, readCatalog, ROOT } from "./catalog.ts";
import { panelCode, readCode } from "./code.ts";
import { type Alert, staticAlerts } from "./alerts.ts";
import { type Result, shoot, type Survey } from "./shoot.ts";
import { page } from "./report.ts";
import { build } from "../notebook/build.ts";

const started = Date.now(), flag = (n: string) => Deno.args.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const unknown = Deno.args.filter((a) => !/^--(code-only$|only=|family=)/.test(a));
if (unknown.length) throw new Error(`unknown option: ${unknown.join(" ")} (--code-only, --only=id,id, --family=word)`);
const only = flag("only")?.split(","), family = flag("family")?.toLowerCase(), codeOnly = Deno.args.includes("--code-only");

const { panels, tabs } = await readCatalog(), code = await readCode(), per = panelCode(code, panels);
const picked = panels.filter((p) => (!only || only.includes(p.id)) && (!family || p.family.toLowerCase().includes(family)));
if (!picked.length) throw new Error(`no panel matches; ids: ${panels.map((p) => p.id).join(" ")}`);

await Deno.mkdir(`${OUT}img`, { recursive: true });
/** The pictures of earlier runs stay for the panels not done again. */
const KEPT = `${OUT}shots.json`;
const kept: { results: Record<string, Result>; survey: Survey; date: string } = await Deno.readTextFile(KEPT).then(JSON.parse, () => ({ results: {}, survey: {}, date: "" }));
if (!codeOnly) {
  const done = await shoot(picked, (t) => console.log(t));
  for (const [id, r] of done.results) kept.results[id] = r;
  kept.survey = { ...kept.survey, ...done.survey };
  kept.date = new Date().toLocaleString("fr-FR");
  await Deno.writeTextFile(KEPT, JSON.stringify(kept, null, 1));
  // pictures no panel uses any more
  const used = new Set(Object.values(kept.results).flatMap((r) => r.pictures.map((p) => p.file)));
  for await (const e of Deno.readDir(`${OUT}img`)) if (!used.has(e.name)) await Deno.remove(`${OUT}img/${e.name}`);
}

const alerts: Alert[] = staticAlerts(code, panels, per, tabs), covered = new Set(panels.flatMap((p) => p.covers));
const missing = new Map<string, string>();
for (const [build, windows] of Object.entries(kept.survey)) {
  for (const w of windows) {
    if (!covered.has(`frame:${w.frame}`)) missing.set(`fenêtre « ${w.frame} »`, build);
    for (const t of w.tabs) if (!tabs[t]) missing.set(`onglet « ${t} »`, build);
  }
}
for (const [what, build] of missing) alerts.push({ kind: "absent-catalogue", text: `${what} (vu en ouvrant « ${build} » en jeu)` });
for (const p of panels) {
  const r = kept.results[p.id];
  if (!r || !p.shot) continue;
  if (r.failed) alerts.push({ kind: "ouverture", panel: p.id, text: r.failed });
  for (const e of r.errors) alerts.push({ kind: "console", panel: p.id, text: e.slice(0, 200) });
  for (const c of r.cut) alerts.push({ kind: "texte", panel: p.id, text: c });
}

const html = await page({ panels, per, tabs, alerts, code, results: kept.results, survey: kept.survey, date: kept.date });
await Deno.writeTextFile(`${OUT}index.html`, html);
await build();
const pictured = panels.filter((p) => kept.results[p.id]?.pictures.length).length;
console.log(`${panels.length} panneaux, ${pictured} avec capture, ${alerts.length} alertes, ${Math.round((Date.now() - started) / 1000)} s`);
console.log(`${ROOT}agent-tools/notebook/panels/index.html`);
Deno.exit(0);
