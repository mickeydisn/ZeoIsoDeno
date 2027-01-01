/**
 * Writes the entry page of the notebook: the latest page of each kind (reports.json); the older ones go to archive/.
 *   deno run --no-lock --allow-read --allow-write agent-tools/notebook/build.ts      (a second)
 * Imported by page.ts (`publish`). Output: agent-tools/notebook/index.html (French, not in Git); prints the reports not made yet and the pages in no list.
 */
import { esc, html } from "./page.ts";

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
/** When a page was written, 0 when it is not there. */
const timeOf = (path: string) => Deno.stat(new URL(path, HERE)).then((s) => s.mtime!.getTime(), () => 0);
const dateOf = (time: number) => new Date(time).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
const link = (href: string, text: string) => `<a href="${esc(href)}">${esc(text)}</a>`;

const RULES = "Lis d'abord agent-tools/notebook/skill.md, puis la fiche du rapport, et passe par son script : n'écris pas de HTML à la main. Ne lance ni tournée, ni conseil, ni mesure longue sans me demander : pars des données déjà là, et dis-moi ce qui manque. Ton analyse va dans un fichier --notes, qui s'affiche dans un cadre à part. Finis par agent-tools/notebook/build.ts.";
/** What the owner pastes to an AI of the project to have a report made again. */
const askFor = (r: Report) =>
  [`Mets à jour le rapport « ${r.title} » du carnet (agent-tools/notebook/).`, r.skill && `Fiche : agent-tools/${r.skill}.`, r.command && `Commande : ${r.command}`, r.tool && !r.command && `Script : agent-tools/${r.tool}.`, RULES].filter(Boolean).join("\n");
const askAll = (list: Report[]) =>
  [`Mets à jour les rapports du carnet (agent-tools/notebook/) :`, ...list.map((r) => `- ${r.title}${r.skill ? ` (fiche agent-tools/${r.skill})` : ""}`), RULES].join("\n");
const button = (text: string, ask: string) => `<button type="button" data-ask="${esc(ask)}">${esc(text)}</button>`;

/** The buttons: the request goes to the clipboard, by the old way when the page may not use the new one. */
const COPY = `for (const b of document.querySelectorAll("button[data-ask]")) b.addEventListener("click", async () => {
  const text = b.dataset.ask, said = b.textContent;
  try { await navigator.clipboard.writeText(text); }
  catch { const t = document.createElement("textarea"); t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); }
  b.textContent = "Copié"; setTimeout(() => b.textContent = said, 1500);
});`;

/** The entries of a folder of the notebook; none when it is not made yet. */
async function entries(dir: string): Promise<Deno.DirEntry[]> {
  try {
    return await Array.fromAsync(Deno.readDir(new URL(dir || "./", HERE)));
  } catch (e) {
    if (e instanceof Deno.errors.NotFound) return [];
    throw e;
  }
}

export async function build(): Promise<void> {
  const reports: Report[] = JSON.parse(await Deno.readTextFile(new URL("reports.json", HERE)));
  // a kind with several pages (`file` with a *): the latest stays, by its date, the others go to archive/
  for (const r of reports.filter((r) => r.file.includes("*"))) {
    const [dir, name] = r.file.split("/"), [start, end] = name.split("*");
    const pages: { file: string; n: number }[] = [];
    for await (const e of await entries(`${dir}/`)) {
      if (!e.name.startsWith(start) || !e.name.endsWith(end)) continue;
      pages.push({ file: e.name, n: (await Deno.stat(new URL(`${dir}/${e.name}`, HERE))).mtime!.getTime() });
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
  function card({ r, time }: { r: Report; time: number }): string {
    if (!time) missing.push(r.file);
    const how = [
      r.skill && `<p>Fiche : ${link(`../${r.skill}`, r.skill)}</p>`,
      r.tool && `<p>Script : ${link(`../${r.tool}`, r.tool)}</p>`,
      r.command && `<p><code>${esc(r.command)}</code></p>`,
    ].filter(Boolean).join("");
    return `<article><div><h3>${time ? link(r.file, r.title) : esc(r.title)}</h3><p>${esc(r.about)}</p>
  ${how ? `<details><summary>Comment le refaire</summary>${how}</details>` : ""}</div>
  <div class="side"><small>${time ? dateOf(time) : "Pas encore fait sur cette machine"}</small><small>${esc(r.group)}${r.local ? " · hors Git" : ""}</small>${button("Copier la demande de mise à jour", askFor(r))}</div></article>`;
  }

  const current = reports.filter((r) => !r.archived);
  // the newest first; those not made yet at the end
  const dated = (await Promise.all(current.map(async (r) => ({ r, time: await timeOf(r.file) })))).sort((a, b) => b.time - a.time);
  // what is put away, folded at the bottom
  const old: string[] = reports.filter((r) => r.archived).map((r) => `<li>${link(r.file, r.title)}</li>`);
  async function put(dir: string) {
    for await (const e of Deno.readDir(new URL(dir, HERE))) {
      if (e.isDirectory) await put(`${dir}${e.name}/`);
      else if (e.name.endsWith(".html")) old.push(`<li>${link(dir + e.name, (dir + e.name).slice("archive/".length))}</li>`);
    }
  }
  await put("archive/");

  // every skill of agent-tools, with the description at its head
  const skills: string[] = [];
  for await (const e of Deno.readDir(new URL("skills/", TOOLS))) {
    if (!e.name.endsWith(".md")) continue;
    const about = (await Deno.readTextFile(new URL(`skills/${e.name}`, TOOLS))).match(/^description: (.*)$/m)?.[1] ?? "";
    skills.push(`<li>${link(`../skills/${e.name}`, e.name.slice(0, -3))} <small>${esc(about)}</small></li>`);
  }

  await Deno.writeTextFile(new URL("index.html", HERE), html("Carnet des rapports", `<h1>Carnet des rapports</h1>
  <p>${button("Copier : mettre à jour tous les rapports", askAll(current))}</p>
  <p><small>La dernière page de chaque sorte, la plus récente en premier. Refaire ce sommaire : <code>deno run --no-lock --allow-read --allow-write agent-tools/notebook/build.ts</code></small></p>
  <div class="list">${dated.map(card).join("")}</div>
  <details><summary>Archive (${old.length})</summary><ul>${old.sort().join("")}</ul></details>
  <h2>Les outils et leurs fiches</h2>
  <p>${link("../index.html", "Le mode d'emploi des outils")} · ${link("skill.md", "La fiche de ce carnet")}</p>
  <ul>${skills.sort().join("")}</ul>
  <script>${COPY}</script>`));
  console.log(`${current.length} reports, ${old.length} archived; not made: ${missing.join(", ") || "none"}; not in reports.json: ${unlisted.join(", ") || "none"}`);
  console.log(decodeURIComponent(new URL("index.html", HERE).pathname));
}

if (import.meta.main) await build();
