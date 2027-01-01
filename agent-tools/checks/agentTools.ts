/**
 * Keeps agent-tools/ tidy: broken link, path that no longer exists (in the whole repo), script without a header, script absent
 * from the README of its folder, folder absent from agent-tools/README.md, browser opened without shared/browser.ts.
 *   deno run --no-lock --allow-read --allow-run=git agent-tools/checks/agentTools.ts      (a second; exit 1 when something is wrong)
 */
const ROOT = decodeURIComponent(new URL("../../", import.meta.url).pathname), HOME = "agent-tools/";
const LOCAL = /^agent-tools\/(mayor\/games|notebook\/(index\.html|picture-archive|panels|plans|council|dungeons))(\/|$)/;
/** Notes of the past: their old paths are left as they were written. */
const PAST = /^(agent-tools\/archive\/|agent-tools\/checks\/(agentTools|moveFiles)\.ts|apps\/home\/\.agent\/|documents\/)/;

const listed = new TextDecoder().decode(new Deno.Command("git", { args: ["ls-files", "-z", "-co", "--exclude-standard"], cwd: ROOT }).outputSync().stdout);
const exists = (path: string) => {
  try {
    return !!Deno.statSync(ROOT + path);
  } catch {
    return false;
  }
};
const files = listed.split("\0").filter((f) => f && !f.startsWith(".claude/worktrees/") && exists(f));
const read = (path: string) => Deno.readTextFileSync(ROOT + path);
const dirOf = (path: string) => path.slice(0, path.lastIndexOf("/") + 1);
const wrong: string[] = [], say = (file: string, what: string) => wrong.push(`${file}: ${what}`);

// paths written anywhere in the repo
const TEXT = /\.(ts|js|py|sh|md|html|css|yml)$|(^|\/)(deno\.json|\.gitignore)$/;
for (const file of files.filter((f) => TEXT.test(f) && !PAST.test(f))) {
  const text = read(file);
  for (const m of text.matchAll(/(?<![\w.-])agent-tools\/[\w./-]*/g)) {
    // a pattern (`name*`, `${name}`) says nothing; `folder/<name>` says its folder
    if (/[*{$]/.test(text[m.index + m[0].length] ?? "") && !m[0].endsWith("/")) continue;
    const found = m[0].replace(/[./-]+$/, "");
    if (!exists(found) && !LOCAL.test(found)) say(file, `no such path ${found}`);
  }
  if (!file.startsWith(HOME) || !file.endsWith(".md")) continue;
  for (const [, link] of text.matchAll(/\]\((?!https?:|#)([^)\s]+)\)/g)) {
    const target = new URL(link.split("#")[0], `file:///${dirOf(file)}`).pathname.slice(1);
    if (!exists(decodeURIComponent(target)) && !LOCAL.test(target)) say(file, `broken link ${link}`);
  }
}

// scripts: header, line in the README of their folder (the nearest one above), browser
const scripts = files.filter((f) => f.startsWith(HOME) && /\.(ts|py|sh|js)$/.test(f) && !f.startsWith(`${HOME}archive/`));
/** The files another script imports: helpers, not commands. */
const imported = new Set(scripts.flatMap((f) => [...read(f).matchAll(/(?:from |import\(|new URL\()"(\.\.?\/[^"]+)"/g)].map((m) => new URL(m[1], `file:///${f}`).pathname.slice(1))));
for (const file of scripts) {
  const text = read(file), head = text.replace(/^#!.*\n/, "").trimStart();
  if (!/^(\/\*\*?|\/\/|"""|'''|#|(?:from|import) .*\n\/\*\*)/.test(head)) say(file, "no header (purpose, command, output)");
  if (/^import (?!type).*"npm:puppeteer/m.test(text) && !file.endsWith("shared/browser.ts") && !file.endsWith("checks/agentTools.ts")) say(file, "opens a browser without launchBrowser of shared/browser.ts");
  if (imported.has(file) && !text.includes("Deno.args") && !text.includes("import.meta.main")) continue;
  let dir = dirOf(file);
  while (dir !== HOME && !exists(`${dir}README.md`)) dir = dirOf(dir.slice(0, -1));
  if (!read(`${dir}README.md`).includes(file.split("/").at(-1)!)) say(file, `absent from ${dir}README.md`);
}

// subjects and skills: in the two entries
const entry = read(`${HOME}README.md`), main = read(`${HOME}skills/main.md`);
for (const dir of new Set(files.filter((f) => f.startsWith(HOME) && f.split("/").length > 2).map((f) => f.split("/")[1]))) {
  if (!entry.includes(`${dir}/`)) say(`${HOME}README.md`, `does not name ${dir}/`);
}
for (const file of files.filter((f) => f.startsWith(`${HOME}skills/`) && !f.endsWith("main.md"))) {
  if (!main.includes(file.slice(`${HOME}skills/`.length))) say(`${HOME}skills/main.md`, `does not name ${file}`);
}

// the page for people: every skill and every memory note is named in it
if (exists(`${HOME}index.html`)) {
  const page = read(`${HOME}index.html`);
  for (const file of files.filter((f) => /^agent-tools\/(skills|memory)\/[^/]+\.md$/.test(f))) {
    if (!page.includes(file.slice(HOME.length))) say(`${HOME}index.html`, `does not link ${file}`);
  }
} else say(`${HOME}index.html`, "missing: the page for people");

const all = [...new Set(wrong)];
console.log([...all, `${files.length} files read, ${scripts.length} scripts: ${all.length ? `${all.length} to mend` : "all in order"}`].join("\n"));
Deno.exit(all.length ? 1 : 0);
