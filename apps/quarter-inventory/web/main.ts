/**
 * The game told age by age, as its rules and drawings are now: the menu, the page and the tab of the address, the block
 * open at the side. What it shows is made by guide.ts from the config files; a change of theirs shows by itself.
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { type ConfigChange, configClient } from "../../../libs/web/configClient.ts";
import { byId, h } from "../../../libs/web/dom.ts";
import { growConfigs } from "../../../libs/web/growConfigs.ts";
import { mountDetail, showDetail, useDetail, useKits } from "./pages/detail.ts";
import { makeGuide, readFiles } from "./pages/guide.ts";
import { useMapItems, useSoundFiles } from "./inventory/all.ts";
import { useSheets } from "./inventory/sprite.ts";
import { quartersOf } from "./blocks/inventory.ts";
import { type Page, pagesOf } from "./pages/pages.ts";
import { rebuildButton } from "./pages/rebuild.ts";
import { ageColor } from "./pages/ui.ts";

let pages: Page[] = [];
/** What is drawn now, "page/tab". */
let shown = "";
/** Going back to the page under a sheet: once, whatever is pressed meanwhile. */
let leaving = false;

const at = () => new URLSearchParams(location.search);
function where(): { page: Page; tab: string; block: string } {
  const q = at(), page = pages.find((p) => p.id === q.get("page")) ?? pages[0];
  return { page, tab: page.tabs.find((t) => t.id === q.get("onglet"))?.id ?? page.tabs[0]?.id ?? "", block: q.get("bloc") ?? "" };
}
const address = (page: string, tab: string, block = "") => `?page=${page}&onglet=${tab}${block ? `&bloc=${encodeURIComponent(block)}` : ""}`;

/** The savoir an address names, lit once. */
let lit = "";
function lightAsked() {
  const id = at().get("savoir") ?? "";
  if (id === lit) return;
  lit = id;
  const card = id ? document.querySelector<HTMLElement>(`.card[data-id="${CSS.escape(id)}"]`) : null;
  if (!card) return;
  card.scrollIntoView({ block: "center" });
  if (card.getAttribute("aria-pressed") !== "true") card.click();
}

/** Draws what the address says; the page is made again only when it, or its tab, is another one. */
function follow() {
  const { page, tab, block } = where(), key = `${page.id}/${tab}`;
  if (key !== shown) {
    const same = shown.startsWith(`${page.id}/`), bar = document.querySelector<HTMLElement>("nav.tabs");
    shown = key;
    document.title = `${page.name} · Le jeu, âge par âge`;
    document.body.style.setProperty("--age", page.age ? ageColor(page.age) : "var(--accent)");
    byId("pages").replaceChildren(...pages.map((p) => h("a", { href: address(p.id, p.age && page.age ? tab : p.tabs[0]?.id ?? ""), class: p === page ? "on" : "", style: p.age ? { "--c": ageColor(p.age) } : undefined, attrs: p === page ? { "aria-current": "page" } : undefined }, p.name)));
    const tabs = h("nav", { class: "tabs", attrs: { "aria-label": page.name } }, ...page.tabs.map((t) => h("a", { href: address(page.id, t.id), class: t.id === tab ? "on" : "", attrs: t.id === tab ? { "aria-current": "true" } : undefined }, t.name)));
    // another tab, read far down: the new one starts right under the bar
    const top = same && bar ? Math.min(scrollY, bar.offsetTop - byId("top").offsetHeight) : 0;
    byId("page").replaceChildren(...page.head(), ...page.tabs.length > 1 ? [tabs] : [], h("div", { class: "body" }, page.tabs.find((t) => t.id === tab)?.body() ?? null));
    scrollTo(0, top);
  }
  showDetail(block);
  lightAsked();
}
function visit(to: string) {
  history.pushState({ inside: true }, "", to);
  follow();
}
/** Opens a block, or closes it (""): the way back is the one the player came by. */
function ask(block: string) {
  const { page, tab, block: was } = where();
  if (leaving) return;
  if (!block && was && history.state?.sheet) return leaving = true, history.back();
  const to = address(page.id, tab, block);
  // from one block to the next, the way back still leads to the page
  if (block && !was) history.pushState({ sheet: true }, "", to);
  else history.replaceState(history.state, "", to);
  follow();
}

/** What a change of these makes wrong on the page. */
const FEEDS = new Set(["game-rules", "building-config", "generator-building-graph", "asset-building-kit", "asset-voxel-building-kit", "asset-manager"]);
/** Reads everything again, back at the same place. */
function again() {
  sessionStorage.setItem("again", String(scrollY));
  location.reload();
}

function listen() {
  let rebuilding = false, stale = false;
  // a sheet is not pulled from under the reader: the page waits for it to be closed
  const refresh = () => stale && !rebuilding && (where().block ? byId("detail").addEventListener("close", again, { once: true }) : again());
  byId("tools").append(rebuildButton((on) => (rebuilding = on, refresh())));
  configClient.onSettled({}, (changes: ConfigChange[]) => {
    if (!changes.some((c) => c.kind === "resync" || c.kind === "put" && FEEDS.has(c.domain) || c.kind === "delete" && FEEDS.has(c.domain) || c.kind === "build" && !!c.files?.length)) return;
    stale = true;
    refresh();
  }, { delay: 2500 });
}

async function start() {
  mountAppNav("quarter-inventory");
  const { entries } = await configClient.list("game-rules"), files = Object.fromEntries(entries.map((e) => [e.name, e.value])), read = readFiles(files);
  if (read.problems.length) console.warn("Game rules:", read.problems);
  const [sheets, sounds, lands, buildings] = await Promise.all([configClient.list("asset-manager"), configClient.list("game-sounds"), configClient.list("generator-map"), configClient.list("building-config")]);
  useKits(Object.fromEntries(buildings.entries.map((e) => [e.name, e.value])));
  // the land of the game (game-iso2/web/js/play/main.ts)
  useMapItems((lands.entries.find((e) => e.name === "bois-vallee")?.value as { items?: { items: { key: string }[] } } | undefined)?.items?.items ?? []);
  useSheets(Object.fromEntries(sheets.entries.map((e) => [e.name, e.value])));
  useSoundFiles(Object.fromEntries(sounds.entries.map((e) => [e.name, e.value])));
  const guide = makeGuide(files, await growConfigs(...quartersOf(read.rules).map((q) => q.config)));
  pages = pagesOf(guide);
  useDetail(guide, ask);
  mountDetail();
  // a link from another app names a quarter by its config
  const quarter = guide.quarters.find((q) => q.config === at().get("quartier"));
  if (quarter) history.replaceState(null, "", address(`age${quarter.age}`, "quartiers"));
  follow();
  const back = sessionStorage.getItem("again");
  sessionStorage.removeItem("again");
  if (back) scrollTo(0, Number(back));

  addEventListener("popstate", () => (leaving = false, follow()));
  document.addEventListener("click", (e) => {
    const target = e.target as Element, link = target.closest<HTMLAnchorElement>("a[href^='?']");
    if (link && !e.metaKey && !e.ctrlKey && !e.shiftKey) return e.preventDefault(), visit(link.getAttribute("href")!);
    const block = target.closest<HTMLElement>("main [data-block]");
    if (block) ask(block.dataset.block!);
  });
  addEventListener("keydown", (e) => {
    const row = (e.target as Element).closest<HTMLElement>("main tr[data-block]");
    if (row && e.key === "Enter") ask(row.dataset.block!);
  });
  listen();
}

void start().catch((e) => {
  byId("page").replaceChildren(h("p", { class: "quiet" }, `Impossible de lire le jeu : ${(e as Error).message}`));
  console.error(e);
});
