/// <reference lib="dom" />
/**
 * Big plan page (big-plan.html): the sections of plan.json (their text is
 * French, the page itself English like every app), each
 * closed by default, grouped by area (libs, iso-game, apps, game-iso, game-3d,
 * project) with their dependencies, that the owner orders (drag or ↑ ↓ inside
 * an area), comments and marks
 * VALIDATE / TO REFINE / REJECTED. Every change is saved to review.json
 * (PUT /home/api/big-plan). Model: big-plan/model.ts.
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
  ownerOrder,
  type Plan,
  type PlanSection,
  type Review,
  type Status,
  STATUSES,
  TAGS,
  type TagId,
  neededBy,
  unanswered,
} from "./big-plan/model.ts";

const API = "/home/api/big-plan";
const STATUS_ORDER: (Status | "none")[] = ["validate", "refine", "none", "rejected"];
/** The three buttons (a click again on the pressed one clears the status). */
const VERDICTS: Record<Status, string> = { validate: "VALIDATE", refine: "TO REFINE", rejected: "REJECTED" };

let plan: Plan = emptyPlan();
let review: Review = emptyReview();
let sort: "owner" | "score" | "status" | "deps" = "owner";
let usersOf = new Map<string, string[]>();
const shownTags = new Set<TagId>();
const openIds = new Set<string>();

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

const item = (id: string) => (review.items[id] ??= {});
const touch = (id: string) => (item(id).updatedAt = new Date().toISOString());

// ---------------------------------------------------------------- order

/** The owner's order, completed with every section (so a move is always well defined). */
function fullOrder(): string[] {
  return ownerOrder(plan.sections, review.order).map((s) => s.id);
}

const sectionOf = (id: string) => plan.sections.find((s) => s.id === id);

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

// ---------------------------------------------------------------- render

const tagChip = (t: TagId) => h("span", { class: "tag" }, TAGS[t] ?? t);

/** Opens a section and scrolls to it (a dependency link). */
function goTo(id: string): void {
  openIds.add(id);
  if (shownTags.size && !sectionOf(id)?.tags.some((t) => shownTags.has(t))) shownTags.clear();
  render();
  document.getElementById(`s-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** The links to other sections: title, area, the owner's verdict. */
function depLinks(ids: string[]): HTMLElement {
  const ul = h("ul", { class: "deps" });
  for (const id of ids) {
    const d = sectionOf(id);
    const st = review.items[id]?.status;
    const link = h("button", { type: "button", class: "dep-link" }, h("span", { lang: "fr" }, d?.title ?? id));
    link.addEventListener("click", () => goTo(id));
    ul.append(
      h(
        "li",
        {},
        link,
        d && h("span", { class: "tag" }, AREAS[d.area].label),
        st && h("span", { class: `badge ${st}` }, STATUSES[st]),
      ),
    );
  }
  return ul;
}

function sectionBody(s: PlanSection): HTMLElement {
  const it = review.items[s.id] ?? {};
  const comment = h("textarea", { rows: 3, placeholder: "Your comment for Claude…", value: it.comment ?? "" });
  comment.addEventListener("input", () => {
    item(s.id).comment = comment.value;
    touch(s.id);
    save();
  });
  const verdicts = h("div", { class: "verdicts" });
  for (const [st, label] of Object.entries(VERDICTS) as [Status, string][]) {
    const on = it.status === st;
    const btn = h("button", { type: "button", class: `${st}${on ? " on" : ""}`, attrs: { "aria-pressed": String(on) } }, label);
    btn.addEventListener("click", () => {
      const cur = item(s.id);
      cur.status = cur.status === st ? undefined : st;
      touch(s.id);
      render();
      save(0);
    });
    verdicts.append(btn);
  }
  return h(
    "div",
    { class: "bp-sec-body" },
    h("h4", {}, "Why"),
    h("p", { lang: "fr" }, s.why),
    h("h4", {}, "Where we are"),
    h("p", { lang: "fr" }, s.state),
    s.ideas.length > 0 && h("h4", {}, "Ideas"),
    s.ideas.length > 0 && h("ul", { lang: "fr" }, ...s.ideas.map((i) => h("li", {}, i))),
    h("h4", {}, "Next step"),
    h("p", { lang: "fr" }, s.nextStep || "—"),
    s.dependsOn.length > 0 && h("h4", {}, "Depends on (do first)"),
    s.dependsOn.length > 0 && depLinks(s.dependsOn),
    (usersOf.get(s.id) ?? []).length > 0 && h("h4", {}, "Needed by"),
    (usersOf.get(s.id) ?? []).length > 0 && depLinks(usersOf.get(s.id)!),
    h("h4", {}, "Score and effort"),
    h("p", { class: "hint" }, s.score + "/100 — ", h("span", { lang: "fr" }, s.scoreWhy), ` · Effort: ${s.effort} (${EFFORTS[s.effort]})`),
    s.where.length > 0 && h("h4", {}, "Files"),
    s.where.length > 0 && h("div", { class: "where" }, ...s.where.map((p) => h("code", { class: "mono" }, p))),
    s.agentNote && h("div", { class: "note" }, h("strong", {}, "Claude's answer: "), h("span", { lang: "fr" }, s.agentNote.text)),
    h("div", { class: "review" }, h("h4", {}, "My verdict"), verdicts, comment),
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
        unanswered(it, s.agentNote) && h("span", { class: "badge wait" }, "comment waiting"),
        s.dependsOn.some((d) => review.items[d]?.status === "rejected") &&
          h("span", { class: "badge rejected", title: "A section it depends on is rejected" }, "blocked"),
      ),
      h(
        "span",
        { class: "dep-count hint", title: "Depends on · needed by" },
        s.dependsOn.length ? `⬑ ${s.dependsOn.length}` : "",
        (usersOf.get(s.id) ?? []).length ? ` ⬏ ${usersOf.get(s.id)!.length}` : "",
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
  const bar = byId("tagFilter");
  bar.replaceChildren();
  const used = new Set(plan.sections.flatMap((s) => s.tags));
  const all = h("button", { type: "button", class: `chip${shownTags.size ? "" : " on"}` }, "All");
  all.addEventListener("click", () => (shownTags.clear(), render()));
  bar.append(all);
  for (const t of Object.keys(TAGS) as TagId[]) {
    if (!used.has(t)) continue;
    const n = plan.sections.filter((s) => s.tags.includes(t)).length;
    const chip = h("button", { type: "button", class: `chip${shownTags.has(t) ? " on" : ""}` }, `${TAGS[t]} · ${n}`);
    chip.addEventListener("click", () => (shownTags.has(t) ? shownTags.delete(t) : shownTags.add(t), render()));
    bar.append(chip);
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

function renderAreas(shown: PlanSection[]): void {
  const groups = byId("sections");
  const nav = byId("areaNav");
  groups.replaceChildren();
  nav.replaceChildren();
  for (const area of AREA_ORDER) {
    const list = shown.filter((s) => s.area === area);
    if (!list.length) continue;
    const { label, paths } = AREAS[area];
    nav.append(h("a", { class: "chip btn", href: `#area-${area}` }, `${label} · ${list.length}`));
    groups.append(
      h(
        "section",
        { class: "area", id: `area-${area}` },
        h("h2", {}, label, h("span", { class: "hint mono" }, ` ${paths}`)),
        h("ol", { class: "sections" }, ...list.map(sectionCard)),
      ),
    );
  }
}

function render(): void {
  renderFilter();
  const shown = sorted().filter((s) => !shownTags.size || s.tags.some((t) => shownTags.has(t)));
  renderAreas(shown);
  byId("empty").hidden = plan.sections.length > 0;
  byId("toggleAll").textContent = openIds.size ? "Close all" : "Open all";
  renderIdeas();
}

// ---------------------------------------------------------------- start

async function start(): Promise<void> {
  mountAppNav("home");
  ({ plan, review } = await fetchJson<{ plan: Plan; review: Review }>(API));
  for (const s of plan.sections) s.dependsOn ??= [];
  usersOf = neededBy(plan.sections);
  byId("summary").textContent = plan.summary;
  byId("refreshed").textContent = plan.refreshedAt
    ? `Refreshed ${new Date(plan.refreshedAt).toLocaleDateString([], { dateStyle: "long" })} · ${plan.sections.length} sections · commit ${plan.gitHead}`
    : "Not refreshed yet";

  const sortSel = byId("sort") as HTMLSelectElement;
  sortSel.addEventListener("change", () => ((sort = sortSel.value as typeof sort), render()));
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
