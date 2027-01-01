/**
 * The page of the audit, in French: summary, figures, map of the code, one card per panel. Opens without a server.
 * Command: imported by run.ts. Output: the text of notebook/panels/index.html.
 */
import { AI_CSS, aiFrame } from "../notebook/page.ts";
import { HERE, type Panel } from "./catalog.ts";
import { APART, type Code, KIT, type PanelCode } from "./code.ts";
import { type Alert, KINDS } from "./alerts.ts";
import type { Result, Survey } from "./shoot.ts";

export interface Audit {
  panels: Panel[];
  per: Map<string, PanelCode>;
  tabs: Record<string, string>;
  alerts: Alert[];
  code: Code;
  results: Record<string, Result>;
  survey: Survey;
  date: string;
}

const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const short = (f: string) => f.replace("apps/game-iso2/web/js/", "game-iso2/").replace("libs/web/gameUi/", "gameUi/");
const link = (f: string) => `<a href="../../../${esc(f)}">${esc(short(f))}</a>`;
const slug = (s: string) => s.normalize("NFD").replace(/[^\w]+/g, "-").toLowerCase();
const n = (x: number) => x.toLocaleString("fr-FR");

function card(a: Audit, p: Panel): string {
  const c = a.per.get(p.id)!, r = a.results[p.id], mine = a.alerts.filter((x) => x.panel === p.id);
  const why = p.why ?? (r?.failed ? `Ne s'ouvre pas : ${r.failed}` : !r ? "Pas encore photographié." : "");
  const shots = (r?.pictures ?? []).map((s) =>
    `<figure><a href="img/${s.file}" target="_blank"><img loading="lazy" src="img/${s.file}" alt="${esc(p.name)} ${esc(s.label)}"></a>${s.tab ? `<figcaption><b>${esc(s.label || s.tab)}</b> ${esc(a.tabs[s.tab] ?? "")}</figcaption>` : ""}</figure>`);
  const pics = shots.length > 1 ? `<div class="shots">${shots[0]}</div><details class="more"><summary>${shots.length} onglets</summary><div class="shots">${shots.slice(1).join("")}</div></details>` : `<div class="shots">${shots.join("")}</div>`;
  const kinds = [...new Set(mine.map((x) => x.kind))];
  return `<article class="card" id="p-${p.id}" data-family="${slug(p.family)}" data-kinds="${kinds.join(" ")}">
<h3>${esc(p.name)} ${kinds.length ? `<span class="badge">${mine.length}</span>` : ""}</h3>
<p>${esc(p.use)}</p><p class="how"><b>Ouvrir :</b> ${esc(p.how)} <span class="age">dès l'âge ${esc(p.age)}</span></p>
${why ? `<p class="none">Pas de capture. ${esc(why)}</p>` : pics}
<details><summary>Code : ${c.files.length} fichiers, ${n(c.lines)} lignes</summary>
<ul>${c.files.map((f) => `<li>${link(f)} <small>${a.code.ui.get(f)!.lines}</small></li>`).join("")}</ul>
<p><b>Pièces du kit :</b> ${c.kit.map(esc).join(", ") || "aucune"}</p>
<p><b>Styles :</b> ${c.styles.map(link).join(", ") || "aucun propre"}</p>
<p><b>Tests liés :</b> ${c.tests.map((t) => link(t)).join(", ") || "aucun"}</p></details>
${mine.length ? `<ul class="alerts">${mine.map((x) => `<li><b>${esc(KINDS[x.kind])}</b> ${esc(x.text)}</li>`).join("")}</ul>` : ""}
</article>`;
}

/** The folders of the interface with their weight, and the files most shared. */
function codeMap(a: Audit): string {
  const dirs = new Map<string, { files: number; lines: number; panels: Set<string> }>(), users = new Map<string, number>();
  const of = (path: string) => path.slice(0, path.lastIndexOf("/"));
  for (const s of a.code.ui.values()) {
    for (const to of s.imports) users.set(to, (users.get(to) ?? 0) + 1);
    if (APART.test(s.path)) continue;
    const d = dirs.get(of(s.path)) ?? { files: 0, lines: 0, panels: new Set<string>() };
    d.files++, d.lines += s.lines;
    for (const p of a.panels) if (a.per.get(p.id)!.files.includes(s.path)) d.panels.add(p.id);
    dirs.set(of(s.path), d);
  }
  const max = Math.max(...[...dirs.values()].map((d) => d.lines));
  const rows = [...dirs].sort((x, y) => y[1].lines - x[1].lines).map(([dir, d]) =>
    `<tr><td>${esc(short(dir + "/"))}</td><td>${d.files}</td><td><span class="bar" style="width:${Math.round(d.lines / max * 100)}%"></span>${n(d.lines)}</td><td>${[...d.panels].map((id) => `<a href="#p-${id}">${esc(a.panels.find((p) => p.id === id)!.name)}</a>`).join(", ")}</td></tr>`);
  const shared = [...users].filter(([f]) => a.code.ui.has(f) && !APART.test(f)).sort((x, y) => y[1] - x[1]).slice(0, 12);
  return `<p>Deux dossiers : <b>gameUi/</b> (fenêtres et menus partagés, avec le kit et theme.css dans ${esc(short(KIT))}) et <b>game-iso2/</b> (l'écran du jeu : <code>ui/isoHud.ts</code> assemble tout, <code>ui/shell/frames.ts</code> porte les fenêtres ; le mode création est dans <code>page/</code>).</p>
<div class="scroll"><table><tr><th>Dossier</th><th>Fichiers</th><th>Lignes</th><th>Panneaux</th></tr>${rows.join("")}</table></div>
<details><summary>Les fichiers les plus réutilisés</summary><ul>${shared.map(([f, k]) => `<li>${link(f)} <small>importé ${k} fois</small></li>`).join("")}</ul></details>`;
}

/** The sections written by hand (sections/*.html, in the order of their names), each with its link: `id` and `data-nav`. */
async function handSections(): Promise<{ html: string; nav: string }> {
  const names: string[] = [];
  try {
    for await (const e of Deno.readDir(`${HERE}sections`)) if (e.name.endsWith(".html")) names.push(e.name);
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  const html = (await Promise.all(names.sort().map((x) => Deno.readTextFile(`${HERE}sections/${x}`)))).join("");
  const nav = [...html.matchAll(/<section id="([^"]+)" data-nav="([^"]+)"/g)].map((m) => `<a href="#${m[1]}">${m[2]}</a>`).join("");
  return { html, nav };
}

export async function page(a: Audit): Promise<string> {
  const hand = await handSections();
  const families = [...new Set(a.panels.map((p) => p.family))], files = [...a.code.ui.values()].filter((s) => !APART.test(s.path));
  const pictures = Object.values(a.results).reduce((k, r) => k + r.pictures.length, 0);
  const figures = [
    [a.panels.length, "panneaux"], [pictures, "captures"], [files.length, "fichiers d'interface"], [files.reduce((k, s) => k + s.lines, 0), "lignes"],
    [Object.keys(a.survey).length, "sortes de bâtiments ouvertes"], [a.alerts.length, "alertes"],
  ];
  const kinds = Object.keys(KINDS).map((k) => ({ k, list: a.alerts.filter((x) => x.kind === k) })).filter((x) => x.list.length);
  const general = kinds.map(({ k, list }) => {
    const rows = list.map((x) => `<li>${x.panel ? `<a href="#p-${x.panel}">${esc(a.panels.find((p) => p.id === x.panel)!.name)}</a> : ` : ""}${esc(x.text)}</li>`);
    return `<details id="a-${k}"><summary>${esc(KINDS[k])} <span class="badge">${list.length}</span></summary><ul>${rows.join("")}</ul></details>`;
  });
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Audit des panneaux du jeu</title><style>${await Deno.readTextFile(`${HERE}page.css`)}${AI_CSS}</style></head><body>
<header><h1>Les panneaux du jeu</h1><p>Audit automatique${a.date ? `, captures du ${esc(a.date)}` : ""}. Refaire : <code>deno run -A --no-lock --no-check --config deno.json agent-tools/panels/run.ts</code></p></header>
<nav>${hand.nav}<a href="#chiffres">Chiffres</a><a href="#code">Code</a><a href="#alertes">Alertes</a>${families.map((f) => `<a href="#f-${slug(f)}">${esc(f)}</a>`).join("")}</nav>
<main>
${hand.html && aiFrame(hand.html)}<section id="chiffres"><h2>En chiffres</h2><div class="figures">${figures.map(([v, t]) => `<div><b>${n(v as number)}</b>${esc(t)}</div>`).join("")}</div></section>
<section id="code"><h2>Structure du code</h2>${codeMap(a)}</section>
<section id="alertes"><h2>Alertes</h2>${general.join("") || "<p>Aucune.</p>"}</section>
<div class="filters"><input type="search" id="q" placeholder="Chercher un panneau, un fichier, un texte…">
<select id="fam"><option value="">Toutes les familles</option>${families.map((f) => `<option value="${slug(f)}">${esc(f)}</option>`).join("")}</select>
<select id="kind"><option value="">Avec ou sans alerte</option><option value="*">Avec une alerte</option>${kinds.filter(({ list }) => list.some((x) => x.panel)).map(({ k }) => `<option value="${k}">${esc(KINDS[k])}</option>`).join("")}</select>
<span id="count"></span></div>
${families.map((f) => `<section class="family" id="f-${slug(f)}"><h2>${esc(f)}</h2><div class="cards">${a.panels.filter((p) => p.family === f).map((p) => card(a, p)).join("")}</div></section>`).join("")}
</main><script>${await Deno.readTextFile(`${HERE}page.js`)}</script></body></html>`;
}
