/// <reference lib="dom" />
/**
 * Module docs page (docs.html): the feature list of docs/catalog.ts, and per
 * module the files read from the code (GET /home/api/modules, moduleIndex.ts).
 * The search box filters features, files and exports.
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { byId, h } from "../../../libs/web/dom.ts";
import { fetchJson } from "../../../libs/web/http.ts";
import { DOC_GROUPS, type DocModule, RECIPES, RULES } from "./docs/catalog.ts";
import type { ModuleIndex, SourceFolder } from "../moduleIndex.ts";

const MODULES_API = "/home/api/modules";

const anchor = (path: string) => `m-${path.replace(/[^a-z0-9]+/gi, "-")}`;

/** The module a folder belongs to: the deepest module path that contains it. */
function ownerOf(folder: string, modules: DocModule[]): DocModule | undefined {
  let best: DocModule | undefined;
  for (const m of modules) {
    if (folder === m.path || folder.startsWith(`${m.path}/`)) {
      if (!best || m.path.length > best.path.length) best = m;
    }
  }
  return best;
}

function dl(target: HTMLElement, items: { name: string; text: string }[]): void {
  for (const { name, text } of items) target.append(h("dt", {}, name), h("dd", {}, text));
}

function fileList(folders: SourceFolder[]): HTMLElement {
  const body = h("div", { class: "files" });
  for (const folder of folders) {
    const code = folder.files.filter((f) => !f.test);
    const tests = folder.files.length - code.length;
    if (!code.length && !tests) continue;
    body.append(h("h4", { class: "mono" }, `${folder.path}/`, tests ? h("span", { class: "hint" }, ` · ${tests} test file(s)`) : false));
    const ul = h("ul", {});
    for (const f of code) {
      ul.append(
        h(
          "li",
          { class: "file", dataset: { search: `${folder.path}/${f.name} ${f.doc} ${f.exports.join(" ")}`.toLowerCase() } },
          h("span", { class: "mono file-name" }, f.name),
          h("span", { class: "hint" }, ` ${f.lines} lines`),
          f.doc && h("p", { class: "file-doc" }, f.doc),
          f.exports.length > 0 && h("p", { class: "file-exports mono" }, f.exports.join(", ")),
        ),
      );
    }
    body.append(ul);
  }
  return body;
}

function moduleCard(m: DocModule): HTMLElement {
  const features = h("ul", { class: "features" });
  for (const f of m.features) {
    features.append(
      h(
        "li",
        { dataset: { search: `${m.title} ${f.name} ${f.what} ${f.where.join(" ")}`.toLowerCase() } },
        h("strong", {}, f.name),
        h("span", {}, ` ${f.what}`),
        h("span", { class: "where mono" }, ...f.where.map((p) => h("code", {}, p))),
      ),
    );
  }
  return h(
    "article",
    { class: "module", id: anchor(m.path), dataset: { path: m.path } },
    h(
      "header",
      {},
      h("h3", {}, m.title),
      h("span", { class: "mono module-path" }, m.path),
    ),
    h("p", { class: "module-role" }, m.role, m.imports ? h("span", { class: "hint" }, ` Imports: ${m.imports}`) : false),
    features,
    h("details", { class: "module-files" }, h("summary", {}, "Files"), h("p", { class: "hint" }, "Loading…")),
  );
}

function renderCatalog(): void {
  dl(byId("ruleList"), RULES.map((r) => ({ name: r.name, text: r.what })));
  dl(byId("recipeList"), RECIPES.map((r) => ({ name: r.name, text: r.steps })));

  const toc = byId("toc");
  toc.append(h("a", { href: "#rules" }, "How the pieces fit"));
  const groups = byId("groups");
  for (const group of DOC_GROUPS) {
    const list = h("ul", {});
    for (const m of group.modules) {
      list.append(h("li", { dataset: { target: anchor(m.path) } }, h("a", { href: `#${anchor(m.path)}` }, m.title)));
    }
    toc.append(h("h2", {}, h("a", { href: `#g-${group.id}` }, group.title)), list);
    groups.append(
      h(
        "section",
        { class: "docs-group", id: `g-${group.id}` },
        h("h2", { class: "mono" }, group.title),
        h("p", { class: "hint" }, group.lead),
        ...group.modules.map(moduleCard),
      ),
    );
  }
  toc.append(h("a", { href: "#recipes" }, "Recipes"));
}

function fillFiles(index: ModuleIndex): number {
  const modules = DOC_GROUPS.flatMap((g) => g.modules);
  const byModule = new Map<DocModule, SourceFolder[]>();
  const uncovered: SourceFolder[] = [];
  for (const folder of index.folders) {
    const owner = ownerOf(folder.path, modules);
    if (owner) byModule.set(owner, [...(byModule.get(owner) ?? []), folder]);
    else if (folder.files.some((f) => !f.test)) uncovered.push(folder); // test-only folders (libs/tests…) need no module
  }
  for (const m of modules) {
    const details = document.querySelector<HTMLDetailsElement>(`#${anchor(m.path)} .module-files`)!;
    const folders = byModule.get(m) ?? [];
    const count = folders.reduce((n, f) => n + f.files.filter((x) => !x.test).length, 0);
    details.hidden = !folders.length; // apps and data folders have no file index
    details.replaceChildren(h("summary", {}, `Files (${count})`), fileList(folders));
  }
  if (uncovered.length) {
    byId("uncovered").hidden = false;
    byId("uncoveredList").append(fileList(uncovered));
    byId("toc").append(h("a", { href: "#uncovered" }, "Not covered"));
  }
  return index.folders.reduce((n, f) => n + f.files.length, 0);
}

/** Paths and names are code: the browser's page translation must leave them alone. */
function keepCodeUntranslated(): void {
  for (const el of document.querySelectorAll<HTMLElement>(".mono, code")) el.translate = false;
}

/** Hides features and files that do not match; opens the Files of a module with a matching file. */
function applySearch(query: string): void {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const match = (el: HTMLElement) => words.every((w) => (el.dataset.search ?? "").includes(w));
  for (const el of document.querySelectorAll<HTMLElement>("[data-search]")) el.hidden = !match(el);
  for (const mod of document.querySelectorAll<HTMLElement>(".module")) {
    const featureHit = mod.querySelector(".features li:not([hidden])");
    const fileHit = mod.querySelector(".file:not([hidden])");
    const details = mod.querySelector<HTMLDetailsElement>(".module-files")!;
    if (words.length) details.open = Boolean(fileHit);
    mod.hidden = words.length > 0 && !featureHit && !fileHit;
    const tocItem = document.querySelector<HTMLElement>(`[data-target="${mod.id}"]`);
    if (tocItem) tocItem.hidden = mod.hidden;
  }
  for (const group of document.querySelectorAll<HTMLElement>(".docs-group[id^='g-']")) {
    group.hidden = !group.querySelector(".module:not([hidden])");
  }
}

async function start(): Promise<void> {
  mountAppNav("home");
  renderCatalog();
  keepCodeUntranslated();
  const search = byId<HTMLInputElement>("search");
  search.addEventListener("input", () => applySearch(search.value));
  const status = byId("status");
  try {
    const files = fillFiles(await fetchJson<ModuleIndex>(MODULES_API));
    keepCodeUntranslated();
    status.textContent = `${files} files indexed`;
    if (search.value) applySearch(search.value);
  } catch (error) {
    status.textContent = `File index unavailable: ${(error as Error).message}`;
  }
}

start();
