/// <reference lib="dom" />
/**
 * The tech tree page: loads every rules file (API of the Game Rules editor, reads only) and shows them.
 * It is a viewer: it changes nothing and writes nothing.
 */
import { byId, h } from "../../../libs/web/dom.ts";
import { hasPicture, iconUrl } from "../../../libs/web/itemIcons.ts";
import { type PhaseFiles, phaseOrder } from "../../../libs/engine/game/phases.ts";
import { fetchRules, fetchState } from "../../../libs/web/gameRulesApi.ts";
import { ASSET_CONFIG_URL } from "../../../libs/engine/config/paths.ts";
import { type Analysis, analyze, type Issue } from "./analyzer.ts";
import { renderCard } from "./details.ts";
import { type Assets, assetsOf } from "./model/assets.ts";
import { buildCard } from "./model/card.ts";
import { type Category, categoryOf, GROWING, growingNodes, type Recipes } from "./model/growing.ts";
import { loadPlaces } from "./places.ts";
import type { Places } from "./model/biomes.ts";
import { buildGraph, countBy, type Graph, type GraphNode } from "./model/graph.ts";
import { type DrawLink, drawLinks, SHOW_ALL } from "./model/derived.ts";
import { allAges, allTypes, defaultFilters, neighbourhood, visibleIds, withNeighbours } from "./model/filters.ts";
import { frenchMessage } from "./model/names.ts";
import { noProblemText, shownIssues, warningCount } from "./model/issues.ts";
import { layout } from "./model/layout.ts";
import { TYPE_LABEL } from "./model/links.ts";
import { DEFAULT_SETTINGS, LiveView, type Settings } from "./live.ts";
import { type Order, regionLayout } from "./model/regions.ts";
import { TreeView } from "./tree.ts";
import { rulesOf } from "./model/tree.ts";
import { GraphView, type Marks, type Scene, TYPE_COLOR } from "./view.ts";

const WARNINGS_KEY = "game-rules-graph.warnings";
// a new key when the default view changes: nothing stored before forces another
const VIEW_KEY = "game-rules-graph.view.v4";

const labelOf = (t: Category): string => t === GROWING ? "Growing building" : TYPE_LABEL[t];
const colorOf = (t: Category): string => TYPE_COLOR[t === GROWING ? "build" : t];

export class GraphPage {
  private files: PhaseFiles = {};
  private graph!: Graph;
  private assets: Assets = new Map();
  private recipes: Recipes | null = null;
  private analysis: Analysis | null = null;
  /** Where the harvest is found; absent until the maps are read. */
  private places: Places | undefined;
  private counting = false;
  /** Warnings are hidden until asked for; errors always show. */
  private warnings = localStorage.getItem(WARNINGS_KEY) === "on";
  private selected: string | null = null;
  private byKey = new Map<string, string[]>();
  private focus: string[] = [];
  private filters = defaultFilters();
  /** Hidden nodes shown for a moment (clicked issue, search): the filters do not change. */
  private revealed = new Set<string>();
  private problems = new Map<string, "error" | "warning">();
  private follows = new Set<string>();
  private degree = new Map<string, number>();
  private live = new LiveView(document.querySelector("#live")!, (id) => this.pick(id));
  private svgView = new GraphView(document.querySelector("#svg")!, (id) => this.pick(id));
  private treeView = new TreeView(document.querySelector("#tree")!, (id) => this.pick(id));
  /** The local graph was asked from the tree: "Back" goes there again. */
  private fromTree = false;
  /** The local graph: only this node and what is around it, whatever the filters. */
  private local: { id: string; depth: number } | null = null;

  /** The map is only computed again when what it shows changed. */
  private mapCache: { key: string } & ReturnType<typeof regionLayout> = { key: "", pos: new Map(), regions: [] };

  private get mode(): Scene["mode"] | "tree" {
    return byId<HTMLSelectElement>("mode").value as Scene["mode"] | "tree";
  }

  private get view(): LiveView | GraphView | TreeView {
    return this.mode === "live" ? this.live : this.mode === "tree" ? this.treeView : this.svgView;
  }

  async start(): Promise<void> {
    this.restoreMode();
    this.bind();
    this.bindSettings();
    await this.load();
  }

  private status(text: string, cls = ""): void {
    const s = byId("status");
    s.textContent = text;
    s.className = `status ${cls}`;
  }

  private async load(): Promise<void> {
    try {
      const names = Object.keys((await fetchState()).rules);
      const [loaded, confs, building] = await Promise.all([
        Promise.all(names.map(fetchRules)),
        // without them the cards have no asset link and no plant picture, nothing else changes
        fetch(ASSET_CONFIG_URL).then((r) => (r.ok ? r.json() : [])).catch(() => []),
        // the building configs: the kits of the growing buildings (read again on Reload)
        fetch("/building-config/api/state", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      this.assets = assetsOf(confs);
      this.recipes = building?.buildings ?? null;
      this.files = Object.fromEntries(names.map((name, i) => [name, loaded[i].value]));
      this.refresh();
      this.view.fit();
      this.status(`${names.length} rules files loaded`);
      // after the graph: the maps take a moment, and only the cards need them
      this.counting = true;
      void loadPlaces(this.files).then((places) => this.places = places)
        .catch((e) => this.status(`Cannot count the maps, no biome is shown: ${(e as Error).message}`, "warn"))
        .finally(() => {
          this.counting = false;
          this.renderDetails();
        });
    } catch (e) {
      this.status(`Cannot read the rules: ${(e as Error).message}`, "error");
    }
  }

  /** Rules ids of the analyzer -> node ids ("plank" or "item:plank"). */
  private resolve(ref: string): string[] {
    return this.graph.byId.has(ref) ? [ref] : this.byKey.get(ref) ?? [];
  }

  /** Graph, filters, drawing, checks, panels: everything after the files changed. */
  private refresh(): void {
    this.graph = buildGraph(this.files);
    this.byKey.clear();
    for (const n of this.graph.nodes) (this.byKey.get(n.key) ?? this.byKey.set(n.key, []).get(n.key)!).push(n.id);
    if (this.selected && !this.graph.byId.has(this.selected)) this.selected = null;
    this.degree.clear();
    for (const e of this.graph.edges) {
      if (e.kind === "age" || e.kind === "next age") continue;
      for (const id of [e.from, e.to]) this.degree.set(id, (this.degree.get(id) ?? 0) + 1);
    }
    for (const id of this.revealed) if (!this.graph.byId.has(id)) this.revealed.delete(id);
    this.check();
    this.renderFilters();
    byId("searchList").replaceChildren(...this.graph.nodes.map((n) => h("option", { value: n.id }, `${n.label} — ${TYPE_LABEL[n.type]}`)));
    this.redraw();
    this.renderDetails();
  }

  /** The nodes the filters (or "Problems only") let through, without the revealed ones. */
  private filtered(): Set<string> {
    // the tree is the game's: the filters of the graph hide nothing in it
    if (this.mode === "tree") return new Set(this.graph.byId.keys());
    if (this.local) return neighbourhood(this.graph, this.local.id, this.local.depth);
    if (!byId<HTMLInputElement>("problemsOnly").checked) return visibleIds(this.graph, this.filters);
    return withNeighbours(this.graph, new Set(this.problems.keys()));
  }

  private radius(id: string): number {
    const degree = Math.sqrt(this.degree.get(id) ?? 0);
    return this.mode === "live" ? Math.min(18, 4.5 + 1.6 * degree) : Math.min(14, 7 + 1.2 * degree);
  }

  private icon(n: GraphNode): string | undefined {
    const id = n.type === "item" ? n.key : n.type === "recipe" ? String((n.entry.out as { id?: unknown } | undefined)?.id) : "";
    return hasPicture(id) ? iconUrl(id) : undefined;
  }

  private scene(): Scene {
    const ids = new Set([...this.filtered(), ...this.revealed]);
    const nodes = this.graph.nodes.filter((n) => ids.has(n.id));
    const mode = this.mode as Scene["mode"];
    const links = drawLinks(this.graph, ids, mode === "map" ? "common" : "backbone");
    const ageName = (age: number) => this.graph.byId.get(`age:${age}`)?.label ?? `Age ${age}`;
    const base = { mode, nodes, links, radius: (id: string) => this.radius(id), icon: (n: GraphNode) => this.icon(n) };
    if (mode === "live") {
      // only the names: the live view draws the regions around its dots as they move
      return { ...base, pos: new Map(), regions: allAges(this.graph).map((age) => ({ age, label: ageName(age), x: 0, y: 0, w: 0, h: 0 })) };
    }
    const box = document.querySelector("#svg")!.getBoundingClientRect();
    const aspect = Math.max(0.3, (box.width - 30) / Math.max(1, box.height - 50));
    if (mode === "columns") {
      // the steps come from every link, those on hover too; what is shown for a moment moves nothing
      const own = this.filtered();
      const late = new Set([...ids].filter((id) => !own.has(id)));
      const all = late.size ? [...drawLinks(this.graph, own, "backbone"), ...links.filter((l) => late.has(l.from) || late.has(l.to))] : links;
      const edges = all.map((l: DrawLink, i) => ({ id: String(i), from: l.from, to: l.to, kind: "link", field: -1, owner: l.to }));
      const l = layout(nodes, edges, "lanes", aspect, late);
      return { ...base, pos: l.pos, regions: l.lanes.map((b) => ({ age: b.age, label: ageName(b.age), x: b.x, y: b.y ?? 0, w: b.w, h: b.h ?? l.height })) };
    }
    // an age with few links of its own shows them all, common materials too: its chain stays readable
    const ageOf = new Map(nodes.map((n) => [n.id, n.age]));
    const inside = (age: number) => links.filter((l) => ageOf.get(l.from) === age && ageOf.get(l.to) === age);
    for (const age of new Set(ageOf.values())) {
      const own = inside(age);
      if (own.length <= SHOW_ALL) for (const l of own) l.common = false;
    }
    const order = byId<HTMLSelectElement>("order").value as Order;
    const dots = nodes.map((n) => ({ id: n.id, age: n.age, r: this.radius(n.id), type: n.type, name: n.label }));
    const pull = links.filter((l) => !l.common);
    const key = JSON.stringify([dots, pull.map((l) => [l.from, l.to]), aspect.toFixed(1), order]);
    if (key !== this.mapCache.key) this.mapCache = { key, ...regionLayout(dots, pull, aspect, order) };
    return { ...base, order, pos: this.mapCache.pos, regions: this.mapCache.regions.map((r) => ({ ...r, label: ageName(r.age) })) };
  }

  private redraw(): void {
    const mode = this.mode, live = mode === "live", tree = mode === "tree";
    document.querySelector("#tree")!.toggleAttribute("hidden", !tree);
    for (const el of document.querySelectorAll<HTMLElement>(".graph-only")) el.hidden = tree;
    byId("legend").classList.toggle("in-tree", tree);
    document.querySelector("#svg")!.toggleAttribute("hidden", live || tree);
    byId("live").hidden = !live;
    byId("settings").hidden = !live;
    byId("btnResetLayout").hidden = byId("order").hidden = mode !== "map";
    byId("legend").classList.toggle("in-map", mode === "map");
    if (!live) this.live.stop();
    byId("localBar").hidden = !this.local;
    if (this.local) byId("localName").textContent = this.graph.byId.get(this.local.id)?.label ?? "";
    if (tree) return this.redrawTree();
    const scene = this.scene();
    (this.view as LiveView | GraphView).draw(scene);
    const empty = byId("emptyMsg");
    empty.hidden = !(byId<HTMLInputElement>("problemsOnly").checked && !this.local && !scene.nodes.length);
    empty.textContent = noProblemText(this.warnings, warningCount(this.analysis?.issues ?? []));
    const derived = scene.links.filter((l) => l.derived && !l.common).length;
    const common = scene.links.filter((l) => l.common).length;
    byId("counts").textContent = `${scene.nodes.length} / ${this.graph.nodes.length} nodes, ${scene.links.length - common} links (${derived} through hidden nodes)` +
      (common ? `, ${common} more ${mode === "map" ? "through common materials " : ""}on hover` : "") +
      (this.graph.dangling.length ? `, ${this.graph.dangling.length} link(s) to a missing entry` : "") +
      (scene.nodes.length || byId<HTMLInputElement>("problemsOnly").checked ? "" : ". Nothing to show: tick an age and a type.");
    this.highlight();
  }

  private redrawTree(): void {
    const rules = rulesOf(this.files);
    this.treeView.draw(rules, this.graph);
    byId("emptyMsg").hidden = true;
    byId("counts").textContent = `${rules.unlocks.length} researches, as the game shows them`;
    this.highlight();
  }

  /** The view last chosen; the tech tree on a first visit (a new key: nothing older forces another). */
  private restoreMode(): void {
    const saved = localStorage.getItem(VIEW_KEY);
    byId<HTMLSelectElement>("mode").value = saved === "live" || saved === "map" || saved === "columns" ? saved : "tree";
  }

  private highlight(): void {
    const linked = new Set(this.graph.edges.filter((e) => e.kind !== "age").flatMap((e) => [e.from, e.to]));
    // a harvest rule with `gives: null` is scenery: having no link is what it says
    const isolated = new Set(this.graph.nodes.filter((n) => !linked.has(n.id) && !(n.type === "harvest" && n.entry.gives === null)).map((n) => n.id));
    const marks: Marks = {
      problems: this.problems,
      follows: this.follows,
      isolated,
      selected: this.selected,
      focus: this.focus,
      depth: Number(byId<HTMLSelectElement>("depth").value),
      local: !!this.local,
    };
    this.view.mark(marks);
  }

  /** The issues the page shows now (model/issues.ts). */
  private issues(): Issue[] {
    return shownIssues(this.analysis?.issues ?? [], this.warnings);
  }

  private showWarningsButton(): void {
    const button = byId("btnWarnings");
    button.textContent = `Warnings (${warningCount(this.analysis?.issues ?? [])})`;
    button.setAttribute("aria-pressed", String(this.warnings));
    document.body.classList.toggle("no-warnings", !this.warnings);
  }

  /** Which nodes are wrong themselves (roots), and which only follow from them. */
  private findProblems(): void {
    this.problems.clear();
    this.follows.clear();
    for (const i of this.issues()) {
      if (i.severity === "info") continue;
      for (const id of i.refs.flatMap((r) => this.resolve(r))) {
        if (i.causedBy) this.follows.add(id);
        else if (this.problems.get(id) !== "error") this.problems.set(id, i.severity);
      }
    }
    // what cannot be reached is marked as a consequence, when something shown explains it
    const reachability = this.issues().length ? this.analysis?.reachability : undefined;
    for (const [ref, r] of Object.entries(reachability ?? {})) if (!r.reachable && this.graph.byId.has(ref)) this.follows.add(ref);
  }

  private check(): void {
    const box = byId("checks");
    try {
      this.analysis = analyze(this.files);
    } catch (e) {
      this.analysis = null;
      this.findProblems();
      this.showWarningsButton();
      box.replaceChildren(h("h2", null, "Tree check"), h("p", { class: "unavailable" }, `The analyzer failed: ${(e as Error).message}. Nothing was checked.`));
      return;
    }
    const a = this.analysis;
    this.findProblems();
    this.showWarningsButton();
    const issues = this.issues();
    if (!this.warnings && !issues.length) return void box.replaceChildren(h("p", { class: "tree-ok" }, "Tree check: no errors"));
    // roots listed, each with what follows from it folded under it (its lines are made when opened)
    const roots = issues.filter((i) => !i.causedBy);
    const under = new Map<Issue, Issue[]>();
    const rootOf = new Map<string, Issue>();
    for (const r of roots) for (const ref of r.refs) if (!rootOf.has(ref)) rootOf.set(ref, r);
    const orphans: Issue[] = [];
    for (const i of issues) {
      if (!i.causedBy) continue;
      const r = i.causedBy.map((c) => rootOf.get(c)).find((x) => x);
      if (r) (under.get(r) ?? under.set(r, []).get(r)!).push(i);
      else orphans.push(i);
    }
    const shown = this.filtered();
    const hidden = (i: Issue) => {
      const ids = i.refs.flatMap((r) => this.resolve(r));
      return ids.length > 0 && !ids.some((id) => shown.has(id));
    };
    const line = (i: Issue) => this.issueLine(i, hidden(i));
    const onHidden = roots.filter(hidden).length;
    const fold = (title: string, list: Issue[]) => {
      const d = h("details", { class: "follows" }, h("summary", null, title));
      d.ontoggle = () => {
        if (d.open && d.children.length === 1) d.append(...list.map(line));
      };
      return d;
    };
    const warnings = warningCount(issues);
    box.replaceChildren(
      h("h2", null, "Tree check"),
      h("p", null, `${a.ok ? "OK" : "Problems found"}: ${a.stats.rootErrors} root error(s), ${this.warnings ? `${warnings} warning(s), ` : ""}${issues.filter((i) => i.causedBy).length} consequence(s)`),
      ...(onHidden ? [h("p", { class: "hidden-count" }, `${onHidden} on hidden nodes (click an issue to show it)`)] : []),
      h("p", { class: "note" }, a.stats.tutorialSteps ? `Tutorial checked: ${a.stats.tutorialSteps} steps. Objectives: ${a.stats.objectives}, orders: ${a.stats.orders}.` : "Tutorial NOT checked."),
      ...roots.flatMap((r) => {
        const list = under.get(r);
        return list ? [line(r), fold(`${list.length} consequence(s)`, list)] : [line(r)];
      }),
      ...(orphans.length ? [fold(`${orphans.length} consequence(s) of no listed root`, orphans)] : []),
    );
  }

  private issueLine(i: Issue, hidden = false): HTMLElement {
    return h("button", { class: `issue ${i.severity}`, type: "button", title: i.refs.length ? `${i.code}: ${i.message}` : `${i.code}: names no node`, disabled: !i.refs.length, onclick: () => this.showIssue(i) },
      h("b", null, `${i.severity === "error" ? "✕" : i.severity === "warning" ? "!" : "i"} ${i.severity.toUpperCase()}${i.age !== undefined ? ` · age ${i.age}` : ""} — `),
      frenchMessage(this.graph, i.message),
      hidden ? h("em", null, " (hidden: click to show)") : null);
  }

  private showIssue(i: Issue): void {
    const ids = i.refs.flatMap((r) => this.resolve(r));
    if (!ids.length) return this.status("This issue names no node of the graph", "warn");
    this.reveal(ids);
    this.focus = ids;
    this.selected = ids.length === 1 ? ids[0] : null;
    this.highlight();
    this.renderDetails(ids[0]);
    this.view.show(ids);
  }

  /** Shows these nodes for a moment, whatever the filters (which stay as they are). */
  private reveal(ids: string[]): void {
    const shown = this.filtered();
    const extra = ids.filter((id) => !shown.has(id));
    if (!extra.length && !this.revealed.size) return;
    this.revealed = new Set(extra);
    this.redraw();
  }

  /** The local graph of a node (button, key F, search). */
  private enterLocal(id: string): void {
    if (this.mode === "tree") {
      this.fromTree = true;
      byId<HTMLSelectElement>("mode").value = "columns";
    }
    this.local = { id, depth: Number(byId<HTMLInputElement>("localDepth").value) };
    this.selected = id;
    this.focus = [];
    this.revealed.clear();
    this.check();
    this.redraw();
    this.view.fit();
    this.renderDetails();
  }

  private leaveLocal(): void {
    if (!this.local) return;
    this.local = null;
    if (this.fromTree) byId<HTMLSelectElement>("mode").value = "tree";
    this.fromTree = false;
    this.check();
    this.redraw();
    this.view.fit();
    if (this.selected) this.view.show([this.selected]);
  }

  private bindSettings(): void {
    const KEY = "game-rules-graph.settings";
    let settings: Settings = { ...DEFAULT_SETTINGS };
    try {
      const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      // stored before the age sections existed: its "group by age: off" was not a choice
      if (stored.v !== 2) delete stored.groupByAge;
      settings = { ...settings, ...stored };
    } catch { /* a broken entry: the defaults */ }
    const inputs = [...document.querySelectorAll<HTMLInputElement>("#settings input[data-setting]")];
    const show = () => {
      for (const i of inputs) {
        const v = settings[i.dataset.setting as keyof Settings];
        if (i.type === "checkbox") i.checked = !!v;
        else i.value = String(v);
      }
    };
    const apply = () => {
      localStorage.setItem(KEY, JSON.stringify({ ...settings, v: 2 }));
      this.live.set({ ...settings });
    };
    for (const i of inputs) {
      i.oninput = () => {
        Object.assign(settings, { [i.dataset.setting!]: i.type === "checkbox" ? i.checked : Number(i.value) });
        apply();
      };
    }
    byId("btnResetSettings").onclick = () => {
      settings = { ...DEFAULT_SETTINGS };
      show();
      apply();
    };
    show();
    this.live.settings = { ...settings };
  }

  private go(id: string): void {
    if (this.local && !this.filtered().has(id)) return this.enterLocal(id);
    if (!this.graph.byId.has(id)) return this.status(`${id} not found`, "warn");
    this.reveal([id]);
    this.selected = id;
    this.focus = [];
    this.highlight();
    this.renderDetails();
    this.view.show([id]);
  }

  private pick(id: string | null): void {
    this.selected = id;
    this.focus = [];
    // a click on the background drops what was only shown for a moment
    if (!id && this.revealed.size) (this.revealed.clear(), this.redraw());
    this.highlight();
    this.renderDetails();
  }

  private renderDetails(id = this.selected): void {
    const box = byId("details");
    const card = id ? buildCard({ graph: this.graph, files: this.files, assets: this.assets, recipes: this.recipes, places: this.places, counting: this.counting }, id) : null;
    if (!card) return this.overview(box);
    const issues = this.issues().filter((i) => i.refs.some((r) => this.resolve(r).includes(card.id))).map((i) => this.issueLine(i));
    renderCard(box, { assets: this.assets, go: (x) => this.go(x), peek: (x) => this.view.peek(x), focus: (x) => this.enterLocal(x) }, card, issues);
    box.parentElement!.scrollTop = 0;
  }

  /** Nothing selected: what the shown ages hold, and how to read the graph. */
  private overview(box: HTMLElement): void {
    const counts = countBy(this.graph.nodes.filter((n) => this.filters.ages.has(n.age)), categoryOf);
    const ages = [...this.filters.ages].sort((a, b) => a - b);
    box.replaceChildren(
      h("h2", null, ages.length ? `In age${ages.length > 1 ? "s" : ""} ${ages.join(", ")}` : "No age shown"),
      h("dl", { class: "facts counts" }, ...allTypes(this.graph).filter((t) => counts[t]).flatMap((t) => [
        h("dt", null, h("i", { class: "key dot", style: { background: colorOf(t) } }), labelOf(t)),
        h("dd", null, `${counts[t]}${this.filters.types.has(t) ? "" : " (hidden)"}`),
      ])),
      h("h2", null, "How to read it"),
      h("ul", { class: "help-list" }, ...(this.mode === "tree" ? [
        "The research tree as the game shows it: a band per age, harvest on top, big buildings in their frames, upgrades at the side.",
        "A frame is a group: its tiles are optional, each one opens its own parts of the big building. When none of its workshops is there from the start, one of them is enough.",
        "Click a tile for its card: blue is what it needs, amber what it opens. Drag, wheel to zoom, Fit for the whole.",
        "Items, recipes and the other entries are in the Columns, Map and Live graph views.",
      ] : [
        "Left to right: what is needed first, then what depends on it. Drag to see the rest, Fit for the whole.",
        "Colour: the type. Dashed line: through nodes the filters hide.",
        "Hover a node: blue comes in, amber goes out.",
        "Click a node for its card; F (or Focus) keeps only its neighbours.",
        `${this.warnings ? "Red or orange halo: an error or a warning" : "Red halo: an error"} of the tree check below.`,
      ]).map((t) => h("li", null, t))),
    );
  }

  private filtersChanged(): void {
    this.local = null;
    this.revealed.clear();
    this.focus = [];
    this.renderFilters();
    this.check();
    this.redraw();
    this.view.fit();
    this.renderDetails();
  }

  private renderFilters(): void {
    const box = <T>(set: Set<T>, value: T, label: string, color?: string) =>
      h("label", null,
        h("input", { type: "checkbox", checked: set.has(value), onchange: () => {
          if (!set.delete(value)) set.add(value);
          this.filtersChanged();
        } }),
        h("span", color ? { style: { color } } : null, label));
    const quick = <T>(set: Set<T>, all: T[]) =>
      h("div", { class: "quick" },
        ...([["All", all], ["None", []]] as [string, T[]][]).map(([name, list]) =>
          h("button", { class: "mini", type: "button", onclick: () => {
            set.clear();
            for (const v of list) set.add(v);
            this.filtersChanged();
          } }, name)));
    const ages = allAges(this.graph);
    byId("ageFilter").replaceChildren(quick(this.filters.ages, ages), ...ages.map((a) =>
      box(this.filters.ages, a, this.graph.byId.get(`age:${a}`)?.label ?? `Age ${a} (no age entry)`)));
    const counts = countBy(this.graph.nodes, categoryOf);
    const types = allTypes(this.graph);
    byId("typeFilter").replaceChildren(quick(this.filters.types, types), ...types.map((t) =>
      box(this.filters.types, t, `${labelOf(t)} (${counts[t]})`, colorOf(t))));
    const growing = growingNodes(this.graph.nodes);
    byId("growingList").replaceChildren(...[...new Set(growing.map((n) => n.age))].flatMap((age) => [
      h("h3", null, this.graph.byId.get(`age:${age}`)?.label ?? `Age ${age}`),
      ...growing.filter((n) => n.age === age).map((n) => h("button", { type: "button", class: "grow-item", title: n.key, onclick: () => this.go(n.id) }, n.label)),
    ]));
  }

  private bind(): void {
    byId("btnFit").onclick = () => this.view === this.live ? this.live.fit() : (this.view as GraphView | TreeView).fit(true);
    byId("btnCheck").onclick = () => {
      this.check();
      this.highlight();
      byId("checks").scrollIntoView();
      const a = this.analysis;
      if (!a) return this.status("Not checked: the analyzer failed", "error");
      const count = warningCount(a.issues);
      this.status(`Tree checked: ${a.stats.rootErrors} error(s), ${count} warning(s)`, a.stats.rootErrors ? "error" : "ok");
    };
    byId("btnReload").onclick = () => void this.load();
    const find = () => {
      const q = byId<HTMLInputElement>("search").value.trim().toLowerCase();
      return q
        ? this.graph.byId.get(q) ?? this.graph.nodes.find((n) => n.id.toLowerCase() === q) ??
          this.graph.nodes.find((n) => n.key.toLowerCase() === q || n.label.toLowerCase() === q) ??
          this.graph.nodes.find((n) => `${n.label} ${n.key}`.toLowerCase().includes(q))
        : undefined;
    };
    byId("btnSearchFocus").onclick = () => {
      const id = find()?.id ?? this.selected;
      if (id) this.enterLocal(id);
      else this.status("Search or select a node first", "warn");
    };
    byId("btnBack").onclick = () => this.leaveLocal();
    byId<HTMLInputElement>("localDepth").oninput = () => {
      byId("localDepthValue").textContent = byId<HTMLInputElement>("localDepth").value;
      if (this.local) this.enterLocal(this.local.id);
    };
    addEventListener("keydown", (e) => {
      const typing = (e.target as Element).closest?.("input, textarea, select");
      if (e.key.toLowerCase() === "f" && !typing && !e.ctrlKey && !e.metaKey && this.selected) this.enterLocal(this.selected);
      if (e.key === "Escape" && !typing) this.leaveLocal();
    });
    byId("problemsOnly").onchange = () => this.filtersChanged();
    byId("btnWarnings").onclick = () => {
      this.warnings = !this.warnings;
      localStorage.setItem(WARNINGS_KEY, this.warnings ? "on" : "off");
      this.focus = [];
      this.check();
      this.redraw();
      if (byId<HTMLInputElement>("problemsOnly").checked) this.view.fit();
      this.renderDetails();
    };
    let resize: ReturnType<typeof setTimeout> | undefined;
    addEventListener("resize", () => {
      clearTimeout(resize);
      // the live view follows its canvas by itself
      resize = setTimeout(() => this.view !== this.live && (this.redraw(), this.view.fit()), 200);
    });
    byId("order").onchange = () => {
      // another order: the dots put by hand go back in it
      this.svgView.placed.clear();
      this.redraw();
      this.view.fit();
    };
    byId("btnResetLayout").onclick = () => {
      this.svgView.placed.clear();
      this.redraw();
      this.view.fit();
    };
    byId("mode").onchange = () => {
      this.fromTree = false;
      if (this.mode === "tree") this.local = null;
      localStorage.setItem(VIEW_KEY, this.mode);
      this.check();
      this.redraw();
      this.view.fit();
      this.renderDetails();
    };
    byId("depth").onchange = () => this.highlight();
    byId<HTMLInputElement>("search").onkeydown = (e) => {
      if (e.key !== "Enter") return;
      const n = find();
      if (n) this.go(n.id);
      else this.status("Not found", "warn");
    };

  }
}
