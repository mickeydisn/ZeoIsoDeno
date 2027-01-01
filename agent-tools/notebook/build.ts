/**
 * Writes the entry page of the notebook: the latest page of each kind (reports.json); the older ones go to archive/.
 *   deno run --no-lock --allow-read --allow-write agent-tools/notebook/build.ts      (a second)
 * Output: agent-tools/notebook/index.html (French, not in Git); prints the reports not made yet and the pages in no list.
 */
interface Report {
  group: string;
  title: string;
  about: string;
  file: string;
  skill?: string;
  tool?: string;
  command?: string;
  local?: boolean;
  archived?: boolean;
}

const HERE = new URL("./", import.meta.url), TOOLS = new URL("../", HERE);
const reports: Report[] = JSON.parse(await Deno.readTextFile(new URL("reports.json", HERE)));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const dateOf = (path: string) => Deno.stat(new URL(path, HERE)).then((s) => s.mtime!.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), () => "");
const link = (href: string, text: string) => `<a href="${esc(href)}">${esc(text)}</a>`;

// a kind with several pages (`file` with a *): the latest stays, by its number or else its date, the others go to archive/
for (const r of reports.filter((r) => r.file.includes("*"))) {
  const [dir, name] = r.file.split("/"), [start, end] = name.split("*");
  const pages: { file: string; n: number }[] = [];
  for await (const e of Deno.readDir(new URL(`${dir}/`, HERE))) {
    if (!e.name.startsWith(start) || !e.name.endsWith(end)) continue;
    const number = e.name.match(/-(\d+)\.html$/)?.[1];
    pages.push({ file: e.name, n: number ? Number(number) : (await Deno.stat(new URL(`${dir}/${e.name}`, HERE))).mtime!.getTime() });
  }
  const [latest, ...older] = pages.sort((a, b) => b.n - a.n);
  if (!latest) continue;
  r.file = `${dir}/${latest.file}`;
  r.title += ` (${latest.file.slice(0, -5)})`;
  if (!older.length) continue;
  await Deno.mkdir(new URL(`archive/${dir}/`, HERE), { recursive: true });
  for (const p of older) await Deno.rename(new URL(`${dir}/${p.file}`, HERE), new URL(`archive/${dir}/${p.file}`, HERE));
}

// pages written here that reports.json does not name yet (the archive has its own pages)
const found: string[] = [];
async function walk(dir: string) {
  for await (const e of Deno.readDir(new URL(dir || "./", HERE))) {
    if (e.isDirectory && !["picture-archive", "archive"].includes(dir + e.name)) await walk(`${dir}${e.name}/`);
    else if (e.name.endsWith(".html") && dir) found.push(dir + e.name);
  }
}
await walk("");
const unlisted = found.filter((f) => !reports.some((r) => r.file === f)).sort();
for (const file of unlisted) reports.push({ group: "À ranger", title: file, about: "Page absente de reports.json.", file });

const missing: string[] = [];
async function card(r: Report): Promise<string> {
  const date = await dateOf(r.file);
  if (!date) missing.push(r.file);
  const how = [
    r.skill && `<p>Fiche : ${link(`../${r.skill}`, r.skill)}</p>`,
    r.tool && `<p>Script : ${link(`../${r.tool}`, r.tool)}</p>`,
    r.command && `<p><code>${esc(r.command)}</code></p>`,
  ].filter(Boolean).join("");
  return `<article><h3>${date ? link(r.file, r.title) : esc(r.title)}</h3><p>${esc(r.about)}</p>
<p class="meta">${date ? `Mis à jour le ${date}` : "Pas encore fait sur cette machine"}${r.local ? " · hors Git" : ""}</p>
${how ? `<details><summary>Comment le refaire</summary>${how}</details>` : ""}</article>`;
}

const current = reports.filter((r) => !r.archived), groups = [...new Set(current.map((r) => r.group))];
// what is put away, folded at the bottom
const old: string[] = reports.filter((r) => r.archived).map((r) => `<li>${link(r.file, r.title)}</li>`);
async function put(dir: string) {
  for await (const e of Deno.readDir(new URL(dir, HERE))) {
    if (e.isDirectory) await put(`${dir}${e.name}/`);
    else if (e.name.endsWith(".html")) old.push(`<li>${link(dir + e.name, (dir + e.name).slice("archive/".length))}</li>`);
  }
}
await put("archive/");
const sections = await Promise.all(groups.map(async (g) => `<h2>${esc(g)}</h2><div class="cards">${(await Promise.all(current.filter((r) => r.group === g).map(card))).join("")}</div>`));

// every skill of agent-tools, with the description at its head
const skills: string[] = [];
for await (const e of Deno.readDir(new URL("skills/", TOOLS))) {
  if (!e.name.endsWith(".md")) continue;
  const about = (await Deno.readTextFile(new URL(`skills/${e.name}`, TOOLS))).match(/^description: (.*)$/m)?.[1] ?? "";
  skills.push(`<li>${link(`../skills/${e.name}`, e.name.slice(0, -3))} <span class="meta">${esc(about)}</span></li>`);
}

await Deno.writeTextFile(new URL("index.html", HERE), `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Carnet des rapports</title>
<style>
:root{--fg:#1d1f24;--muted:#5b616e;--bg:#fbfbf8;--card:#fff;--line:#d9dce3;--accent:#2f6f5e}
@media (prefers-color-scheme:dark){:root{--fg:#e8eaee;--muted:#a4abb8;--bg:#171a1f;--card:#20242b;--line:#383e49;--accent:#7fc4ad}}
*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,sans-serif;color:var(--fg);background:var(--bg)}
main{max-width:1100px;margin:0 auto;padding:24px 18px 60px}a{color:var(--accent)}
h2{margin:1.8em 0 .5em;border-top:1px solid var(--line);padding-top:.4em}h3{margin:0 0 .3em;font-size:1.1rem}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
article{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:14px 16px}article p{margin:.3em 0}
.meta{color:var(--muted);font-size:.9rem}code{font:.85em ui-monospace,Menlo,monospace;overflow-wrap:anywhere}
</style></head><body><main>
<h1>Carnet des rapports</h1>
<p class="meta">Toutes les pages faites par les outils des agents. Refaire ce sommaire : <code>deno run --no-lock --allow-read --allow-write agent-tools/notebook/build.ts</code></p>
${sections.join("\n")}
<details><summary>Archive (${old.length})</summary><ul>${old.sort().join("")}</ul></details>
<h2>Les outils et leurs fiches</h2>
<p>${link("../index.html", "Le mode d'emploi des outils")} · ${link("skill.md", "La fiche de ce carnet")}</p>
<ul>${skills.sort().join("")}</ul>
</main></body></html>
`);
console.log(`${current.length} reports, ${old.length} archived; not made: ${missing.join(", ") || "none"}; not in reports.json: ${unlisted.join(", ") || "none"}`);
console.log(decodeURIComponent(new URL("index.html", HERE).pathname));
