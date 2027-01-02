/** "Parties et maire": the tabs, the game chosen (both kept in the address), and the watch of the test in hand. */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { byId, h } from "../../../libs/web/dom.ts";
import type { LandWorlds } from "../../../libs/server/play/testWorlds.ts";
import type { Guide } from "../analysis/mayorGuide.ts";
import type { GameView, Observation } from "../analysis/types.ts";
import type { HistoryView } from "../server/historyView.ts";
import type { SaveRow } from "../server/saves.ts";
import { get, post } from "./api.ts";
import { type Council, conseilPage } from "./conseil.ts";
import { historiquePage } from "./historique.ts";
import { mairePage } from "./maire.ts";
import { fillPick, latestOf, landOf, worldCards } from "./mondes.ts";
import { partiePage } from "./partie.ts";
import { rapportPage } from "./rapport.ts";
import { type TestsState, testsPage } from "./tests.ts";

const TABS = [["partie", "Partie"], ["historique", "Historique"], ["maire", "Maire"], ["conseil", "Conseil"], ["tests", "Tests"], ["rapport", "Rapport"]] as const;

const query = new URLSearchParams(location.search);
let tab = query.get("onglet") ?? "partie", file = query.get("partie") ?? "";
let saves: SaveRow[] = [], worlds: LandWorlds[] = [], past: HistoryView | null = null, game: GameView | null = null, observed: Observation | null = null, guide: Guide, council: Council, tests: TestsState;
let report: { path: string; text: string } | null = null, error = "";

const name = () => game?.name ?? "";
const address = (to: string) => `?onglet=${to}&partie=${encodeURIComponent(file)}`;

/** The history of the game chosen is read the first time its report is shown. */
async function draw() {
  if (tab === "historique" && file && !past) {
    const of = file;
    byId("page").replaceChildren(h("p", { class: "quiet" }, "Lecture de l'historique…"));
    const got = await get<HistoryView>(`history?save=${encodeURIComponent(of)}`).catch((e: Error) => (error = e.message, null));
    if (of !== file) return;
    past = got;
  }
  history.replaceState(null, "", address(tab));
  byId("pages").replaceChildren(...TABS.map(([id, label]) => {
    const a = h("a", { href: address(id), class: id === tab ? "on" : "" }, label);
    a.addEventListener("click", (e) => (e.preventDefault(), tab = id, error = "", draw()));
    return a;
  }));
  const page = byId("page");
  const opened = new Set([...page.querySelectorAll<HTMLDetailsElement>("details[open]")].map((d) => d.dataset.run));
  const y = scrollY;
  const body = tab === "maire" ? mairePage(guide, observed, name(), tests.running?.title ?? "", () => run("observe", 0))
    : tab === "historique" ? historiquePage(past)
    : tab === "conseil" ? conseilPage(council)
    : tab === "tests" ? testsPage(tests, name(), run, stop)
    : tab === "rapport" ? rapportPage(name(), report, make)
    : partiePage(saves, file, game, open, worldCards(worlds, file, open));
  page.replaceChildren(...error ? [h("p", { class: "erreur" }, error)] : [], ...body);
  for (const d of page.querySelectorAll<HTMLDetailsElement>("details[data-run]")) d.open = opened.has(d.dataset.run);
  scrollTo(0, y);
}

/** Does this and draws; what fails is said at the top of the page. */
async function attempt(work: () => Promise<unknown>) {
  error = "";
  try {
    await work();
  } catch (e) {
    error = (e as Error).message;
  }
  draw();
}

const open = (to: string) => attempt(async () => {
  file = to;
  fillPick(byId<HTMLSelectElement>("game"), byId<HTMLSelectElement>("moment"), saves, worlds, to);
  report = past = null;
  game = observed = null;
  if (!to) return;
  [game, observed] = await Promise.all([get<GameView>(`game?save=${encodeURIComponent(to)}`), get<Observation | null>(`observation?save=${encodeURIComponent(to)}`)]);
});

let watching = false;
/** Looks at the test in hand every second, until it ends. */
async function watch() {
  if (watching) return;
  watching = true;
  while (tests.running) {
    await new Promise((ok) => setTimeout(ok, 1000));
    tests = await get<TestsState>("tests");
    if (!tests.running && file) observed = await get<Observation | null>(`observation?save=${encodeURIComponent(file)}`);
    if (tab === "tests" || !tests.running) draw();
  }
  watching = false;
}

const run = (kind: string, amount: number) => attempt(async () => {
  await post("tests/start", { kind, save: file, amount });
  tests = await get<TestsState>("tests");
  watch();
});
const stop = () => attempt(async () => {
  await post("tests/stop");
  tests = await get<TestsState>("tests");
});
const make = () => attempt(async () => report = await post("report", { save: file }));

mountAppNav("game-mayor");
await attempt(async () => {
  [saves, worlds, guide, council, tests] = await Promise.all([get<SaveRow[]>("games"), get<LandWorlds[]>("worlds"), get<Guide>("guide"), get<Council>("council"), get<TestsState>("tests")]);
  const pick = byId<HTMLSelectElement>("game"), moment = byId<HTMLSelectElement>("moment");
  for (const select of [pick, moment]) select.addEventListener("change", () => open(select.value));
  const known = saves.some((s) => s.file === file) || !!landOf(worlds, file);
  await open(known ? file : saves[0]?.file ?? (worlds[0] ? latestOf(worlds[0]) : ""));
  watch();
});
