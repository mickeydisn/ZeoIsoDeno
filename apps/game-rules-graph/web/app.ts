/// <reference lib="dom" />
/**
 * The tech tree page: loads every rules file (API of the Game Rules editor), edits them in memory
 * IN PLACE (model/edit.ts) and writes back only the files that changed.
 */
import { byId, h } from "../../../libs/web/dom.ts";
import { hasPicture, iconUrl } from "../../../libs/web/itemIcons.ts";
import { formatPhase, type PhaseFiles, phaseOrder } from "../../../libs/engine/game/phases.ts";
import { fetchRules, fetchState, saveRules } from "../../game-rules/web/api.ts";
import type { Doc } from "../../game-rules/web/types.ts";
import { type Analysis, analyze, type Issue } from "./analyzer.ts";
import { renderDetails } from "./details.ts";
import { buildGraph, countBy, type Graph, type GraphNode } from "./model/graph.ts";
import { type DrawLink, drawLinks, SHOW_ALL } from "./model/derived.ts";
import { allAges, allTypes, defaultFilters, neighbourhood, visibleIds, withNeighbours } from "./model/filters.ts";
import { frenchMessage } from "./model/names.ts";
import { addEntry, addLink, linkCandidates, newEntry } from "./model/edit.ts";
import { layout, NODE_H, NODE_W } from "./model/layout.ts";
import { type NodeType, TYPE_LABEL } from "./model/links.ts";
import { DEFAULT_SETTINGS, LiveView, type Settings } from "./live.ts";
import { CELL, type Order, regionLayout } from "./model/regions.ts";
import { GraphView, type Marks, type Scene, TYPE_COLOR } from "./view.ts";

const VIEW_KEY = "game-rules-graph.view.v2";

export class GraphPage {
  private files: PhaseFiles = {};
  private saved: Record<string, string> = {};
  private revs: Record<string, string> = {};
  private undo: string[] = [];
  private graph!: Graph;
  private analysis: Analysis | null = null;
  private selected: string | null = null;
  private byKey = new Map<string, string[]>();
  private focus: string[] = [];
  private filters = defaultFilters();
  /** Hidden nodes shown for a moment (clicked issue, search): the filters do not change. */
  private revealed = new Set<string>();
  private problems = new Map<string, "error" | "warning">();
  private follows = new Set<string>();
  private degree = new Map<string, number>();
  private live = new LiveView(document.querySelector("#live")!, (id, shift) => this.pick(id, shift));
  private svgView = new GraphView(document.querySelector("#svg")!, (id, shift) => this.pick(id, shift));
  /** The local graph: only this node and what is around it, whatever the filters. */
  private local: { id: string; depth: number } | null = null;

  /** The map is only computed again when what it shows changed. */
  private mapCache: { key: string } & ReturnType<typeof regionLayout> = { key: "", pos: new Map(), regions: [] };

  private get mode(): Scene["mode"] {
    return byId<HTMLSelectElement>("mode").value as Scene["mode"];
  }

  private get view(): LiveView | GraphView {
    return this.mode === "live" ? this.live : this.svgView;
  }

  async start(): Promise<void> {
    this.restoreMode();
    this.bind();
    this.bindSettings();
    await this.load();
  }

  private dirty(): string[] {
    return phaseOrder(this.files).order.filter((n) => formatPhase(this.files[n]) !== this.saved[n]);
  }

  private status(text: string, cls = ""): void {
    const s = byId("status");
    s.textContent = text;
    s.className = `status ${cls}`;
  }

  private async load(): Promise<void> {
    try {
      const names = Object.keys((await fetchState()).rules);
      const loaded = await Promise.all(names.map(fetchRules));
      this.files = {};
      this.saved = {};
      this.undo = [];
      for (const [i, name] of names.entries()) {
        this.files[name] = loaded[i].value;
        this.saved[name] = formatPhase(loaded[i].value);
        this.revs[name] = loaded[i].rev;
      }
      this.refresh();
      this.view.fit();
      this.status(`${names.length} rules files loaded`);
    } catch (e) {
      this.status(`Cannot read the rules: ${(e as Error).message}`, "error");
    }
  }

  private async save(): Promise<void> {
    let todo = this.dirty();
    if (!todo.length) return this.status("Nothing to save");
    // a change across files may only be valid once another file is written: try again while it progresses
    let error = "", done = 0;
    for (let progress = true; progress && todo.length;) {
      progress = false;
      for (const name of [...todo]) {
        try {
          const r = await saveRules(name, this.files[name] as Doc, this.revs[name]);
          this.revs[name] = r.rev;
          this.saved[name] = formatPhase(this.files[name]);
          todo = todo.filter((n) => n !== name);
          progress = true;
          done++;
        } catch (e) {
          error = `${name}: ${(e as Error).message}`;
        }
      }
    }
    this.updateButtons();
    if (todo.length) this.status(`Saved ${done}, NOT saved: ${error}`, "error");
    else this.status(`Saved ${done} file(s)`, "ok");
  }

  private edit(change: () => void): void {
    const before = JSON.stringify(this.files);
    try {
      change();
    } catch (e) {
      this.files = JSON.parse(before);
      return this.status((e as Error).message, "error");
    }
    if (JSON.stringify(this.files) === before) return;
    this.undo.push(before);
    this.refresh();
    this.status(`Not saved: ${this.dirty().join(", ") || "no change"}`, "warn");
  }

  private updateButtons(): void {
    byId<HTMLButtonElement>("btnSave").disabled = !this.dirty().length;
    byId<HTMLButtonElement>("btnUndo").disabled = !this.undo.length;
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
    this.updateButtons();
  }

  /** The nodes the filters (or "Problems only") let through, without the revealed ones. */
  private filtered(): Set<string> {
    if (this.local) return neighbourhood(this.graph, this.local.id, this.local.depth);
    if (!byId<HTMLInputElement>("problemsOnly").checked) return visibleIds(this.graph, this.filters);
    return withNeighbours(this.graph, new Set(this.problems.keys()));
  }

  private radius(id: string): number {
    const degree = Math.sqrt(this.degree.get(id) ?? 0);
    return this.mode === "live" ? Math.min(18, 4.5 + 1.6 * degree) : Math.min(30, 11 + 2.4 * degree);
  }

  private icon(n: GraphNode): string | undefined {
    const id = n.type === "item" ? n.key : n.type === "recipe" ? String((n.entry.out as { id?: unknown } | undefined)?.id) : "";
    return hasPicture(id) ? iconUrl(id) : undefined;
  }

  private scene(): Scene {
    const ids = new Set([...this.filtered(), ...this.revealed]);
    const nodes = this.graph.nodes.filter((n) => ids.has(n.id));
    const mode = this.mode;
    const links = drawLinks(this.graph, ids, mode === "live" ? "backbone" : "common");
    const ageName = (age: number) => this.graph.byId.get(`age:${age}`)?.label ?? `Age ${age}`;
    const base = { mode, nodes, links, radius: (id: string) => this.radius(id), icon: (n: GraphNode) => this.icon(n) };
    if (mode === "live") {
      // only the names: the live view draws the regions around its dots as they move
      return { ...base, pos: new Map(), regions: allAges(this.graph).map((age) => ({ age, label: ageName(age), x: 0, y: 0, w: 0, h: 0 })) };
    }
    const box = document.querySelector("#svg")!.getBoundingClientRect();
    // the map leaves room for the legend: lay it out for what is left
    const side = mode === "map" && byId<HTMLDetailsElement>("legend").open ? 200 : 0;
    const aspect = Math.max(0.3, (box.width - side - 80) / Math.max(1, box.height - 60));
    if (mode === "columns") {
      const edges = links.filter((l) => !l.common).map((l: DrawLink, i) => ({ id: String(i), from: l.from, to: l.to, kind: "link", field: -1, owner: l.to }));
      const l = layout(nodes, edges, "lanes", aspect);
      const pos = new Map([...l.pos].map(([id, p]) => [id, { x: p.x + NODE_W / 2, y: p.y + NODE_H / 2 }]));
      return { ...base, pos, regions: l.lanes.map((b) => ({ age: b.age, label: ageName(b.age), x: b.x, y: b.y ?? 0, w: b.w, h: b.h ?? l.height })) };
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
    return { ...base, order, cell: CELL.w, pos: this.mapCache.pos, regions: this.mapCache.regions.map((r) => ({ ...r, label: ageName(r.age) })) };
  }

  private redraw(): void {
    const mode = this.mode, live = mode === "live";
    document.querySelector("#svg")!.toggleAttribute("hidden", live);
    byId("live").hidden = !live;
    byId("settings").hidden = !live;
    byId("btnResetLayout").hidden = byId("order").hidden = mode !== "map";
    byId("legend").classList.toggle("in-map", mode === "map");
    if (!live) this.live.stop();
    byId("localBar").hidden = !this.local;
    if (this.local) byId("localName").textContent = this.graph.byId.get(this.local.id)?.label ?? "";
    const scene = this.scene();
    this.view.draw(scene);
    const derived = scene.links.filter((l) => l.derived && !l.common).length;
    const common = scene.links.filter((l) => l.common).length;
    byId("counts").textContent = `${scene.nodes.length} / ${this.graph.nodes.length} nodes, ${scene.links.length - common} links (${derived} through hidden nodes)` +
      (common ? `, ${common} more ${live ? "" : "through common materials "}on hover` : "") +
      (this.graph.dangling.length ? `, ${this.graph.dangling.length} link(s) to a missing entry` : "") +
      (scene.nodes.length ? "" : ". Nothing to show: tick an age and a type.");
    this.highlight();
  }

  /** The view last chosen; the map on a first visit (a new key: nothing older forces another). */
  private restoreMode(): void {
    const saved = localStorage.getItem(VIEW_KEY);
    byId<HTMLSelectElement>("mode").value = saved === "live" || saved === "columns" ? saved : "map";
    byId<HTMLDetailsElement>("legend").open = byId<HTMLSelectElement>("mode").value !== "live";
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

  /** Which nodes are wrong themselves (roots), and which only follow from them. */
  private findProblems(): void {
    this.problems.clear();
    this.follows.clear();
    for (const i of this.analysis?.issues ?? []) {
      if (i.severity === "info") continue;
      for (const id of i.refs.flatMap((r) => this.resolve(r))) {
        if (i.causedBy) this.follows.add(id);
        else if (this.problems.get(id) !== "error") this.problems.set(id, i.severity);
      }
    }
    for (const [ref, r] of Object.entries(this.analysis?.reachability ?? {})) if (!r.reachable && this.graph.byId.has(ref)) this.follows.add(ref);
  }

  private check(): void {
    const box = byId("checks");
    try {
      this.analysis = analyze(this.files);
    } catch (e) {
      this.analysis = null;
      this.findProblems();
      box.replaceChildren(h("h2", null, "Tree check"), h("p", { class: "unavailable" }, `The analyzer failed: ${(e as Error).message}. Nothing was checked.`));
      return;
    }
    const a = this.analysis;
    this.findProblems();
    // roots listed, each with what follows from it folded under it (its lines are made when opened)
    const roots = a.issues.filter((i) => !i.causedBy);
    const under = new Map<Issue, Issue[]>();
    const rootOf = new Map<string, Issue>();
    for (const r of roots) for (const ref of r.refs) if (!rootOf.has(ref)) rootOf.set(ref, r);
    const orphans: Issue[] = [];
    for (const i of a.issues) {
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
    const line = (i: Issue) =>
      h("button", { class: `issue ${i.severity}`, type: "button", title: i.refs.length ? `${i.code}: ${i.message}` : `${i.code}: names no node`, disabled: !i.refs.length, onclick: () => this.showIssue(i) },
        h("b", null, `${i.severity === "error" ? "✕" : i.severity === "warning" ? "!" : "i"} ${i.severity.toUpperCase()}${i.age !== undefined ? ` · age ${i.age}` : ""} — `),
        frenchMessage(this.graph, i.message),
        hidden(i) ? h("em", null, " (hidden: click to show)") : null);
    const onHidden = roots.filter(hidden).length;
    const fold = (title: string, list: Issue[]) => {
      const d = h("details", { class: "follows" }, h("summary", null, title));
      d.ontoggle = () => {
        if (d.open && d.children.length === 1) d.append(...list.map(line));
      };
      return d;
    };
    const warnings = roots.filter((i) => i.severity === "warning").length;
    box.replaceChildren(
      h("h2", null, "Tree check"),
      h("p", null, `${a.ok ? "OK" : "Problems found"}: ${a.stats.rootErrors} root error(s), ${warnings} warning(s), ${a.stats.consequences} consequence(s)`),
      ...(onHidden ? [h("p", { class: "hidden-count" }, `${onHidden} on hidden nodes (click an issue to show it)`)] : []),
      h("p", { class: "note" }, a.stats.tutorialSteps ? `Tutorial checked: ${a.stats.tutorialSteps} steps. Objectives: ${a.stats.objectives}, orders: ${a.stats.orders}.` : "Tutorial NOT checked."),
      ...roots.flatMap((r) => {
        const list = under.get(r);
        return list ? [line(r), fold(`${list.length} consequence(s)`, list)] : [line(r)];
      }),
      ...(orphans.length ? [fold(`${orphans.length} consequence(s) of no listed root`, orphans)] : []),
    );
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
    byId("details").scrollIntoView();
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
    this.check();
    this.redraw();
    this.view.fit();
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

  private pick(id: string | null, shift: boolean): void {
    if (shift && id && this.selected && id !== this.selected) {
      const a = this.graph.byId.get(this.selected)!, b = this.graph.byId.get(id)!;
      const found = [...linkCandidates(a, b), ...linkCandidates(b, a)];
      if (!found.length) return this.status(`No field can link ${a.id} and ${b.id}`, "warn");
      const answer = found.length === 1
        ? (confirm(`Add link ${found[0].owner.label} → ${found[0].other.label}: ${found[0].label}?`) ? "1" : null)
        : prompt(found.map((c, i) => `${i + 1}. ${c.owner.label} → ${c.other.label}: ${c.label}`).join("\n"), "1");
      const c = found[Number(answer) - 1];
      if (c) this.edit(() => addLink(this.files, c.owner, c.field, c.other.key));
      return;
    }
    this.selected = id;
    this.focus = [];
    // a click on the background drops what was only shown for a moment
    if (!id && this.revealed.size) (this.revealed.clear(), this.redraw());
    this.highlight();
    this.renderDetails();
  }

  private renderDetails(id = this.selected): void {
    const box = byId("details");
    const node = id ? this.graph.byId.get(id) : undefined;
    if (!node) return void box.replaceChildren(h("p", { class: "note" }, "No node selected."));
    renderDetails(box, { graph: this.graph, files: this.files, edit: (c) => this.edit(c), go: (x) => this.go(x) }, node);
    box.querySelector("p")?.after(h("button", { class: "mini", type: "button", title: "Only this node and its neighbours (F)", onclick: () => this.enterLocal(node.id) }, "Focus"));
  }

  private filtersChanged(): void {
    this.local = null;
    this.revealed.clear();
    this.focus = [];
    this.renderFilters();
    this.check();
    this.redraw();
    this.view.fit();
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
    const counts = countBy(this.graph.nodes, (n) => n.type);
    const types = allTypes(this.graph);
    byId("typeFilter").replaceChildren(quick(this.filters.types, types), ...types.map((t) =>
      box(this.filters.types, t, `${TYPE_LABEL[t]} (${counts[t]})`, TYPE_COLOR[t])));
  }

  private newNode(): void {
    const type = prompt("New entry type: item, recipe or unlock (technology)", "item")?.trim() as NodeType | undefined;
    if (!type || !["item", "recipe", "unlock"].includes(type)) return;
    const file = prompt(`File (${this.graph.order.join(", ")})`, this.graph.order.at(-1))?.trim();
    if (!file || !this.files[file]) return this.status("Unknown file", "error");
    const id = prompt("Id (a-z, 0-9, _)")?.trim();
    if (!id) return;
    const name = prompt("Name (French)", id)?.trim() || id;
    let created = "";
    this.edit(() => created = addEntry(this.files, file, type, newEntry(type, id, name)));
    if (created) this.go(created);
  }

  private bind(): void {
    byId("btnSave").onclick = () => void this.save();
    byId("btnFit").onclick = () => this.view.fit();
    byId("btnNew").onclick = () => this.newNode();
    byId("btnCheck").onclick = () => {
      this.check();
      this.highlight();
      byId("checks").scrollIntoView();
      this.status(this.analysis ? "Tree checked" : "Not checked: the analyzer failed", this.analysis ? "" : "error");
    };
    byId("btnReload").onclick = () => {
      if (!this.dirty().length || confirm("Drop the changes not saved?")) void this.load();
    };
    byId("btnUndo").onclick = () => {
      const before = this.undo.pop();
      if (!before) return;
      this.files = JSON.parse(before);
      this.refresh();
      this.status(`Undone. Not saved: ${this.dirty().join(", ") || "nothing"}`);
    };
    const find = () => {
      const q = byId<HTMLInputElement>("search").value.trim().toLowerCase();
      return q
        ? this.graph.byId.get(q) ?? this.graph.nodes.find((n) => n.key.toLowerCase() === q || n.label.toLowerCase() === q) ??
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
    let resize: ReturnType<typeof setTimeout> | undefined;
    addEventListener("resize", () => {
      clearTimeout(resize);
      // the live view follows its canvas by itself
      resize = setTimeout(() => this.view === this.svgView && (this.redraw(), this.view.fit()), 200);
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
      localStorage.setItem(VIEW_KEY, this.mode);
      byId<HTMLDetailsElement>("legend").open = this.mode !== "live";
      this.redraw();
      this.view.fit();
    };
    byId("depth").onchange = () => this.highlight();
    byId<HTMLInputElement>("search").onkeydown = (e) => {
      if (e.key !== "Enter") return;
      const n = find();
      if (n) this.go(n.id);
      else this.status("Not found", "warn");
    };
    addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        void this.save();
      }
    });
    addEventListener("beforeunload", (e) => {
      if (this.graph && this.dirty().length) e.preventDefault();
    });
  }
}
