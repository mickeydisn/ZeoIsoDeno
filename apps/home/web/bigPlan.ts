/// <reference lib="dom" />
/**
 * Plan page (big-plan.html, big-plan-iso.html, big-plan-equilibre.html): the backlog dashboard of one
 * plan, the one that `<body data-plan>` names.
 * Top: progress per area and the next tasks ready to start. Below: the
 * sections of plan.json (their text is French, the page itself English like
 * every app) grouped by area (AREAS), closed by default, with their dependencies and their tasks
 * (sub-sections). The owner orders sections (drag or ↑ ↓ inside an area),
 * comments sections and tasks and marks them VALIDATE / TO REFINE / REJECTED.
 * Every change is saved to review.json (PUT /home/api/<plan id>).
 * Model: big-plan/model.ts.
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { byId, h } from "../../../libs/web/dom.ts";
import { fetchJson, jsonBody } from "../../../libs/web/http.ts";
import {
  AREA_ORDER,
  AREAS,
  dependencyOrder,
  EFFORTS,
  emptyPlan,
  emptyReview,
  neededBy,
  ownerOrder,
  type Plan,
  type PlanSection,
  type PlanTask,
  progress,
  type Review,
  type Status,
  STATUSES,
  TAGS,
  type TagId,
  TASK_STATES,
  taskKey,
  unanswered,
} from "./big-plan/model.ts";

const API = `/home/api/${document.body.dataset.plan}`;
const STATUS_ORDER: (Status | "none")[] = ["validate", "refine", "none", "rejected"];
/** The three buttons (a click again on the pressed one clears the status). */
const VERDICTS: Record<Status, string> = { validate: "VALIDATE", refine: "TO REFINE", rejected: "REJECTED" };
const VERDICT_ICONS: Record<Status, string> = { validate: "✓", refine: "~", rejected: "✕" };
const NEXT_UP = 10;

let plan: Plan = emptyPlan();
let review: Review = emptyReview();
let sort: "owner" | "score" | "status" | "deps" = "owner";
let usersOf = new Map<string, string[]>();
let hideDone = false;
const shownTags = new Set<TagId>();
const openIds = new Set<string>();
/** Tasks whose comment box is open. */
const openComments = new Set<string>();

// ---------------------------------------------------------------- save

const status = (text: string, kind = "") => {
  const el = byId("status");
  el.textContent = text;
  el.className = `status ${kind}`;
};

let saveTimer: ReturnType<typeof setTimeout> | undefined;
function save(delay = 500): void {
  clearTimeout(saveTimer);
  status("Unsaved changes…", "warn");
  saveTimer = setTimeout(async () => {
    try {
      review = await fetchJson<Review>(API, jsonBody("PUT", review));
      status(`Saved at ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`);
    } catch (error) {
      status(`Save failed: ${(error as Error).message}`, "error");
    }
  }, delay);
}

const item = (key: string) => (review.items[key] ??= {});
const touch = (key: string) => (item(key).updatedAt = new Date().toISOString());

function setVerdict(key: string, st: Status): void {
  const cur = item(key);
  cur.status = cur.status === st ? undefined : st;
  touch(key);
  render();
  save(0);
}

// ---------------------------------------------------------------- order

const sectionOf = (id: string) => plan.sections.find((s) => s.id === id);

/** The owner's order, completed with every section (so a move is always well defined). */
const fullOrder = () => ownerOrder(plan.sections, review.order).map((s) => s.id);

function moveTo(id: string, targetId: string, after: boolean): void {
  if (sectionOf(id)?.area !== sectionOf(targetId)?.area) return; // order is kept inside an area
  const order = fullOrder().filter((x) => x !== id);
  const at = order.indexOf(targetId);
  order.splice(after ? at + 1 : at, 0, id);
  review.order = order;
  sort = "owner";
  (byId("sort") as HTMLSelectElement).value = "owner";
  render();
  save(0);
}

function moveBy(id: string, step: number): void {
  const area = sectionOf(id)?.area;
  const order = fullOrder().filter((x) => sectionOf(x)?.area === area);
  const i = order.indexOf(id), j = i + step;
  if (j < 0 || j >= order.length) return;
  moveTo(id, order[j], step > 0);
}

function sorted(): PlanSection[] {
  const list = ownerOrder(plan.sections, review.order);
  if (sort === "score") return list.sort((a, b) => b.score - a.score);
  if (sort === "deps") return dependencyOrder(list);
  if (sort === "status") {
    const rank = (s: PlanSection) => STATUS_ORDER.indexOf(review.items[s.id]?.status ?? "none");
    return list.sort((a, b) => rank(a) - rank(b));
  }
  return list;
}

// ---------------------------------------------------------------- dashboard

/** A section is ready when every section it depends on has all its tasks done. */
function isReady(s: PlanSection): boolean {
  return s.dependsOn.every((d) => {
    const dep = sectionOf(d);
    return !dep || (dep.tasks.length > 0 && dep.tasks.every((t) => t.state === "done"));
  });
}

const rejected = (key: string) => review.items[key]?.status === "rejected";

/** The next tasks: the first open task of each ready, not rejected section, best score first. */
function nextUp(): { s: PlanSection; t: PlanTask }[] {
  return plan.sections
    .filter((s) => !rejected(s.id) && isReady(s))
    .map((s) => ({ s, t: s.tasks.find((t) => t.state !== "done" && !rejected(taskKey(s.id, t.id))) }))
    .filter((x): x is { s: PlanSection; t: PlanTask } => !!x.t)
    .sort((a, b) => (review.items[b.s.id]?.status === "validate" ? 1 : 0) - (review.items[a.s.id]?.status === "validate" ? 1 : 0) || b.s.score - a.s.score)
    .slice(0, NEXT_UP);
}

const bar = (p: { done: number; doing: number; total: number }) =>
  h(
    "span",
    { class: "bar", title: `${p.done} done, ${p.doing} in progress, ${p.total} tasks` },
    h("span", { class: "bar-done", style: { width: `${p.total ? (p.done / p.total) * 100 : 0}%` } }),
    h("span", { class: "bar-doing", style: { width: `${p.total ? (p.doing / p.total) * 100 : 0}%` } }),
  );

function renderDashboard(): void {
  const all = progress(plan.sections);
  const cards = AREA_ORDER.map((area) => {
    const list = plan.sections.filter((s) => s.area === area);
    if (!list.length) return false;
    const p = progress(list);
    const verdicts = list.filter((s) => review.items[s.id]?.status).length;
    return h(
      "a",
      { class: "dash-card", href: `#area-${area}` },
      h("strong", {}, AREAS[area].label),
      h("span", { class: "dash-num" }, `${p.done}/${p.total}`),
      bar(p),
      h("span", { class: "hint" }, `${list.length} sections · ${p.doing} in progress · ${verdicts} reviewed`),
    );
  });
  const next = nextUp().map(({ s, t }) => {
    const link = h("button", { type: "button", class: "next-link" }, h("span", { lang: "fr" }, t.title));
    link.addEventListener("click", () => goTo(s.id));
    return h(
      "li",
      {},
      h("span", { class: `state ${t.state}` }, TASK_STATES[t.state]),
      link,
      h("span", { class: "hint", lang: "fr" }, s.title),
      h("span", { class: "tag" }, AREAS[s.area].label),
      t.effort && h("span", { class: "tag" }, t.effort),
      h("span", { class: "score small" }, s.score),
    );
  });
  byId("dashboard").replaceChildren(
    h(
      "div",
      { class: "dash-total" },
      h("strong", {}, `${all.done}/${all.total} tasks done`),
      bar(all),
      h("span", { class: "hint" }, `${all.doing} in progress · ${plan.sections.length} sections`),
    ),
    h("div", { class: "dash-cards" }, ...cards),
    h("h3", {}, "Next up", h("span", { class: "hint" }, " — first open task of each section ready to start (its dependencies done)")),
    next.length ? h("ol", { class: "next-up" }, ...next) : h("p", { class: "hint" }, "No task ready."),
  );
}

// ---------------------------------------------------------------- sections

const tagChip = (t: TagId) => h("span", { class: "tag" }, TAGS[t] ?? t);

/** Opens a section and scrolls to it (a dependency link, a next-up task). */
function goTo(id: string): void {
  openIds.add(id);
  if (shownTags.size && !sectionOf(id)?.tags.some((t) => shownTags.has(t))) shownTags.clear();
  render();
  document.getElementById(`s-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** The links to other sections: title, area, progress, the owner's verdict. */
function depLinks(ids: string[]): HTMLElement {
  const ul = h("ul", { class: "deps" });
  for (const id of ids) {
    const d = sectionOf(id);
    const st = review.items[id]?.status;
    const link = h("button", { type: "button", class: "dep-link" }, h("span", { lang: "fr" }, d?.title ?? id));
    link.addEventListener("click", () => goTo(id));
    const p = d && progress([d]);
    ul.append(
      h(
        "li",
        {},
        link,
        d && h("span", { class: "tag" }, AREAS[d.area].label),
        p && h("span", { class: "hint mono" }, `${p.done}/${p.total}`),
        st && h("span", { class: `badge ${st}` }, STATUSES[st]),
      ),
    );
  }
  return ul;
}

function commentBox(key: string, rows: number, placeholder: string): HTMLTextAreaElement {
  const box = h("textarea", { rows, placeholder, value: review.items[key]?.comment ?? "" });
  box.addEventListener("input", () => {
    item(key).comment = box.value;
    touch(key);
    save();
  });
  return box;
}

function taskRow(s: PlanSection, t: PlanTask): HTMLElement {
  const key = taskKey(s.id, t.id);
  const it = review.items[key];
  const verdicts = h("span", { class: "task-verdicts" });
  for (const st of Object.keys(VERDICTS) as Status[]) {
    const on = it?.status === st;
    const btn = h(
      "button",
      { type: "button", class: `${st}${on ? " on" : ""}`, title: VERDICTS[st], attrs: { "aria-pressed": String(on) } },
      VERDICT_ICONS[st],
    );
    btn.addEventListener("click", () => setVerdict(key, st));
    verdicts.append(btn);
  }
  const hasComment = !!it?.comment?.trim();
  const talk = h("button", { type: "button", class: `talk${hasComment ? " on" : ""}`, title: "Comment" }, "💬");
  talk.addEventListener("click", () => {
    openComments.has(key) ? openComments.delete(key) : openComments.add(key);
    render();
  });
  return h(
    "li",
    { class: `task ${t.state}${it?.status ? ` is-${it.status}` : ""}` },
    h(
      "div",
      { class: "task-line" },
      h("span", { class: `state ${t.state}` }, TASK_STATES[t.state]),
      h("span", { class: "task-title", lang: "fr" }, t.title),
      t.effort && h("span", { class: "tag", title: EFFORTS[t.effort] }, t.effort),
      unanswered(it, s.agentNote) && h("span", { class: "badge wait" }, "comment waiting"),
      verdicts,
      talk,
    ),
    t.detail && h("p", { class: "task-detail", lang: "fr" }, t.detail),
    t.where?.length && h("div", { class: "where" }, ...t.where.map((p) => h("code", { class: "mono" }, p))),
    (openComments.has(key) || hasComment) && commentBox(key, 2, "Your comment on this task…"),
  );
}

function sectionBody(s: PlanSection): HTMLElement {
  const it = review.items[s.id] ?? {};
  const verdicts = h("div", { class: "verdicts" });
  for (const [st, label] of Object.entries(VERDICTS) as [Status, string][]) {
    const on = it.status === st;
    const btn = h("button", { type: "button", class: `${st}${on ? " on" : ""}`, attrs: { "aria-pressed": String(on) } }, label);
    btn.addEventListener("click", () => setVerdict(s.id, st));
    verdicts.append(btn);
  }
  const tasks = s.tasks.filter((t) => !hideDone || t.state !== "done");
  const users = usersOf.get(s.id) ?? [];
  const p = progress([s]);
  return h(
    "div",
    { class: "bp-sec-body" },
    h("h4", {}, "Why"),
    h("p", { lang: "fr" }, s.why),
    h("h4", {}, "Where we are"),
    h("p", { lang: "fr" }, s.state),
    h("h4", {}, `Tasks · ${p.done}/${p.total} done`, hideDone && p.done ? h("span", { class: "hint" }, " (done ones hidden)") : false),
    tasks.length ? h("ol", { class: "tasks" }, ...tasks.map((t) => taskRow(s, t))) : h("p", { class: "hint" }, "No task."),
    s.ideas.length > 0 && h("h4", {}, "Ideas for later"),
    s.ideas.length > 0 && h("ul", { lang: "fr" }, ...s.ideas.map((i) => h("li", {}, i))),
    h("h4", {}, "Next step"),
    h("p", { lang: "fr" }, s.nextStep || "—"),
    s.dependsOn.length > 0 && h("h4", {}, "Depends on (do first)"),
    s.dependsOn.length > 0 && depLinks(s.dependsOn),
    users.length > 0 && h("h4", {}, "Needed by"),
    users.length > 0 && depLinks(users),
    h("h4", {}, "Score and effort"),
    h("p", { class: "hint" }, s.score + "/100 — ", h("span", { lang: "fr" }, s.scoreWhy), ` · Effort: ${s.effort} (${EFFORTS[s.effort]})`),
    s.where.length > 0 && h("h4", {}, "Files"),
    s.where.length > 0 && h("div", { class: "where" }, ...s.where.map((p) => h("code", { class: "mono" }, p))),
    s.agentNote && h("div", { class: "note" }, h("strong", {}, "Claude's answer: "), h("span", { lang: "fr" }, s.agentNote.text)),
    h("div", { class: "review" }, h("h4", {}, "My verdict on the section"), verdicts, commentBox(s.id, 3, "Your comment for Claude…")),
  );
}

function sectionCard(s: PlanSection): HTMLElement {
  const it = review.items[s.id];
  const details = h("details", { class: `bp-sec${it?.status ? ` is-${it.status}` : ""}`, open: openIds.has(s.id) });
  details.addEventListener("toggle", () => {
    details.open ? openIds.add(s.id) : openIds.delete(s.id);
    byId("toggleAll").textContent = openIds.size ? "Close all" : "Open all";
  });

  const up = h("button", { type: "button", title: "Move up" }, "↑");
  const down = h("button", { type: "button", title: "Move down" }, "↓");
  up.addEventListener("click", (e) => (e.preventDefault(), moveBy(s.id, -1)));
  down.addEventListener("click", (e) => (e.preventDefault(), moveBy(s.id, 1)));
  const users = usersOf.get(s.id) ?? [];
  const p = progress([s]);
  const taskComments = s.tasks.filter((t) => unanswered(review.items[taskKey(s.id, t.id)], s.agentNote)).length;

  details.append(
    h(
      "summary",
      {},
      h("span", { class: "handle", title: "Drag to reorder" }, "⠿"),
      h(
        "span",
        { class: "bp-sec-title" },
        h("strong", { lang: "fr" }, s.title),
        ...s.tags.map(tagChip),
        s.fromOwner && h("span", { class: "tag" }, "your idea"),
        it?.status && h("span", { class: `badge ${it.status}` }, STATUSES[it.status]),
        (unanswered(it, s.agentNote) || taskComments > 0) && h("span", { class: "badge wait" }, "comment waiting"),
        s.dependsOn.some((d) => rejected(d)) &&
          h("span", { class: "badge rejected", title: "A section it depends on is rejected" }, "blocked"),
      ),
      h("span", { class: "sec-progress" }, bar(p), h("span", { class: "hint mono" }, `${p.done}/${p.total}`)),
      h(
        "span",
        { class: "dep-count hint", title: "Depends on · needed by" },
        s.dependsOn.length ? `⬑ ${s.dependsOn.length}` : "",
        users.length ? ` ⬏ ${users.length}` : "",
      ),
      h("span", { class: "bp-sec-move" }, up, down),
      h("span", { class: "score", style: { "--s": String(Math.round(s.score * 0.6)) }, title: "\"Next\" score" }, s.score),
    ),
    sectionBody(s),
  );

  const li = h("li", { draggable: true, id: `s-${s.id}`, dataset: { id: s.id } }, details);
  li.addEventListener("dragstart", (e) => {
    e.dataTransfer?.setData("text/plain", s.id);
    details.classList.add("is-dragging");
  });
  li.addEventListener("dragend", () => details.classList.remove("is-dragging"));
  li.addEventListener("dragover", (e) => {
    e.preventDefault();
    const after = e.offsetY > li.offsetHeight / 2;
    details.classList.toggle("drop-after", after);
    details.classList.toggle("drop-before", !after);
  });
  li.addEventListener("dragleave", () => details.classList.remove("drop-after", "drop-before"));
  li.addEventListener("drop", (e) => {
    e.preventDefault();
    details.classList.remove("drop-after", "drop-before");
    const id = e.dataTransfer?.getData("text/plain");
    if (id && id !== s.id) moveTo(id, s.id, e.offsetY > li.offsetHeight / 2);
  });
  // Typing in a field must not start a drag.
  for (const field of li.querySelectorAll("textarea")) {
    field.addEventListener("focus", () => (li.draggable = false));
    field.addEventListener("blur", () => (li.draggable = true));
  }
  return li;
}

function renderFilter(): void {
  const filter = byId("tagFilter");
  filter.replaceChildren();
  const used = new Set(plan.sections.flatMap((s) => s.tags));
  const all = h("button", { type: "button", class: `chip${shownTags.size ? "" : " on"}` }, "All");
  all.addEventListener("click", () => (shownTags.clear(), render()));
  filter.append(all);
  for (const t of Object.keys(TAGS) as TagId[]) {
    if (!used.has(t)) continue;
    const n = plan.sections.filter((s) => s.tags.includes(t)).length;
    const chip = h("button", { type: "button", class: `chip${shownTags.has(t) ? " on" : ""}` }, `${TAGS[t]} · ${n}`);
    chip.addEventListener("click", () => (shownTags.has(t) ? shownTags.delete(t) : shownTags.add(t), render()));
    filter.append(chip);
  }
}

function renderAreas(shown: PlanSection[]): void {
  const groups = byId("sections");
  groups.replaceChildren();
  for (const area of AREA_ORDER) {
    const list = shown.filter((s) => s.area === area);
    if (!list.length) continue;
    const { label, paths } = AREAS[area];
    const p = progress(list);
    groups.append(
      h(
        "section",
        { class: "area", id: `area-${area}` },
        h("h2", {}, label, h("span", { class: "hint mono" }, ` ${paths}`), h("span", { class: "area-progress" }, bar(p), ` ${p.done}/${p.total}`)),
        h("ol", { class: "sections" }, ...list.map(sectionCard)),
      ),
    );
  }
}

function renderIdeas(): void {
  const list = byId("ideas");
  list.replaceChildren();
  for (const idea of review.newIdeas) {
    const del = h("button", { type: "button", title: "Remove" }, "✕");
    del.addEventListener("click", () => {
      review.newIdeas = review.newIdeas.filter((i) => i.id !== idea.id);
      renderIdeas();
      save(0);
    });
    list.append(h("li", {}, h("span", {}, idea.text, h("span", { class: "hint" }, " — waiting for the next refresh")), del));
  }
}

function render(): void {
  // Keep the scroll position: a full redraw must not move the page.
  const y = window.scrollY;
  renderDashboard();
  renderFilter();
  renderAreas(sorted().filter((s) => !shownTags.size || s.tags.some((t) => shownTags.has(t))));
  byId("empty").hidden = plan.sections.length > 0;
  byId("toggleAll").textContent = openIds.size ? "Close all" : "Open all";
  renderIdeas();
  window.scrollTo(0, y);
}

// ---------------------------------------------------------------- start

async function start(): Promise<void> {
  mountAppNav("home");
  ({ plan, review } = await fetchJson<{ plan: Plan; review: Review }>(API));
  for (const s of plan.sections) {
    s.dependsOn ??= [];
    s.tasks ??= [];
  }
  usersOf = neededBy(plan.sections);
  byId("summary").textContent = plan.summary;
  byId("refreshed").textContent = plan.refreshedAt
    ? `Refreshed ${new Date(plan.refreshedAt).toLocaleDateString([], { dateStyle: "long" })} · ${plan.sections.length} sections · commit ${plan.gitHead}`
    : "Not refreshed yet";

  const sortSel = byId("sort") as HTMLSelectElement;
  sortSel.addEventListener("change", () => ((sort = sortSel.value as typeof sort), render()));
  const hide = byId("hideDone") as HTMLInputElement;
  hide.addEventListener("change", () => ((hideDone = hide.checked), render()));
  byId("toggleAll").addEventListener("click", () => {
    if (openIds.size) openIds.clear();
    else for (const s of plan.sections) openIds.add(s.id);
    render();
  });
  const idea = byId("newIdea") as HTMLTextAreaElement;
  byId("addIdea").addEventListener("click", () => {
    const text = idea.value.trim();
    if (!text) return;
    review.newIdeas.push({ id: crypto.randomUUID().slice(0, 8), text, at: new Date().toISOString() });
    idea.value = "";
    renderIdeas();
    save(0);
  });

  render();
  status("Ready");
}

start().catch((error) => status(`Could not load the plan: ${(error as Error).message}`, "error"));
