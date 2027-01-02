/// <reference lib="dom" />
/** Kits: the layer kits of the buildings, to look at. In 3D (shape and colours) and in 2D (pictures, piece by piece). */
import type { AssetLabelInfo } from "@iso-engine/asset/assetLabel.ts";
import type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";
import { flatKit } from "@iso-engine/generator/building/assemble/assemble.ts";
import { kitRole } from "@iso-engine/generator/building/assemble/kit2d.ts";
import { type BuildingFiles, type BuildingLibrary, readLibrary } from "@iso-engine/generator/building/assemble/library.ts";
import type { BuildingKit, KitRole } from "@iso-engine/generator/building/assemble/types.ts";
import type { KitConf } from "@iso-engine/generator/voxelBuilding/types.ts";
import { colorSets, kit2dName } from "@iso-engine/generator/voxelBuilding/model/relations.ts";
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { rememberSections } from "../../../libs/web/appShell.ts";
import { AssetImages } from "../../../libs/web/asset/assetStack.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import { byId, h, readLocal, writeLocal } from "../../../libs/web/dom.ts";
import { fetchJson } from "../../../libs/web/http.ts";
import { folder } from "../../../libs/web/ui/folderList.ts";
import { badge, segmented } from "../../../libs/web/ui/controls.ts";
import { buildingSteps } from "../../../libs/web/studio/steps.ts";
import type { Ctx } from "./ui/ctx.ts";
import { colorsInfo, pieceInfos, sizesInfo, usedBy } from "./ui/infos.ts";
import { StageView as Stage2d } from "./ui/stage2d.ts";
import { StageView as Stage3d } from "./ui/stage3d.ts";

/** The buildings' routes (libs/server/building/buildings.ts). */
const API = "/building-config/api";
const ROLES: Record<KitRole, string> = { house: "Maisons", hut: "Cabanes", fence: "Clôtures", corridor: "Couloirs", yard: "Cours" };

const prefs: Record<string, unknown> = readLocal("kits");
let lib: BuildingLibrary, envModels: Record<string, ModelConf> = {}, images: AssetImages;
/** The open kit (a 3D kit, or a 2D only one), its set of colours, its piece. */
let current = "", colors = "", piece = "", query = "";
let repaint = () => {};

const list = h("div", { class: "st-list" }), filters = h("div", { class: "st-chips" }), title = h("div", { class: "stage-h" });
const stage = h("div", { class: "st-stage" }), right = h("aside", { class: "inspector" });
const status = h("div", { class: "status", attrs: { role: "status" } }, "Chargement…");

const solid = (name = current): KitConf | undefined => lib.parts.kits3d[name];
const flatName = () => solid() ? kit2dName(current, colors || undefined) : current;
const tab = () => !solid() ? "2d" : prefs.tab === "2d" ? "2d" : "3d";
const role = (name: string): KitRole => solid(name) ? kitRole(solid(name)!) : lib.parts.kits[name].role;
const names = (): string[] => [
  ...Object.keys(lib.parts.kits3d),
  ...Object.entries(lib.parts.kits).filter(([, k]) => !k.from || !lib.parts.kits3d[k.from.kit]).map(([n]) => n),
].sort();

function users(): string[] {
  const flats = new Set(solid() ? colorSets(solid()!).map((c) => kit2dName(current, c)) : [current]);
  return Object.entries(lib.recipes)
    .filter(([, b]) => Object.values(b.layers).some((l) => l.kit3d?.kit === current || flats.has(flatKit(l) ?? "")))
    .map(([n]) => n).sort();
}

const base = {
  get current() { return current; },
  get prefs() { return prefs; },
  get lib() { return lib; },
  get envModels() { return envModels; },
  get images() { return images; },
  setPrefs(p: Record<string, unknown>) { Object.assign(prefs, p), writeLocal("kits", prefs); },
  renderStage: () => draw(),
  onImages(fn: () => void) { repaint = fn; },
  run(job: () => Promise<unknown>) { job().catch((e) => say((e as Error).message, true)); },
};
const ctx = <T,>(more: PropertyDescriptorMap): Ctx<T> => Object.defineProperties(Object.create(base), more);
const ctx3d = ctx<KitConf>({
  current: { get: () => current },
  conf: { get: () => solid() },
  part: { get: () => colors },
  pick: { value: (p: string) => (colors = p, render()) },
});
const ctx2d = ctx<BuildingKit>({
  current: { get: flatName },
  conf: { get: () => lib.parts.kits[flatName()] },
  part: { get: () => piece },
  pick: { value: (p: string) => (piece = p, render()) },
});
let view3d: Stage3d, view2d: Stage2d;

function say(text: string, bad = false): void {
  status.textContent = text;
  status.classList.toggle("error", bad);
}

/** `name`: a 3D kit, or a 2D kit (which opens its 3D kit on the 2D tab). */
function open(name: string, part = ""): boolean {
  const flat = lib.parts.kits[name], from = flat?.from && lib.parts.kits3d[flat.from.kit] ? flat.from : null;
  if (!solid(name) && !flat) return false;
  if (from) current = from.kit, colors = from.colors ?? "", piece = part, base.setPrefs({ tab: "2d" });
  else current = name, colors = solid(name) ? part : "", piece = solid(name) ? "" : part;
  base.setPrefs({ last: current });
  render();
  list.querySelector(".is-active")?.scrollIntoView({ block: "nearest" });
  return true;
}

function renderList(): void {
  const all = names(), picked = String(prefs.role ?? "");
  filters.replaceChildren(...[["", "Tous"], ...Object.entries(ROLES)].map(([value, label]) => {
    const b = h("button", { type: "button", attrs: { "aria-pressed": String(picked === value) } }, label, h("small", null, value ? all.filter((n) => role(n) === value).length : all.length));
    b.addEventListener("click", () => (base.setPrefs({ role: value }), renderList()));
    return b;
  }));
  const shown = all.filter((n) => n.toLowerCase().includes(query) && (!picked || role(n) === picked));
  list.replaceChildren(...Object.entries(ROLES).flatMap(([r, label]) => {
    const group = shown.filter((n) => role(n) === r);
    if (!group.length) return [];
    return [folder({
      class: "folder disclose",
      open: !!query || !!picked || (!!current && role(current) === r),
      title: [label],
      count: group.length,
      items: group.map((n) =>
        h("button", { type: "button", class: `menu-item${n === current ? " is-active" : ""}`, title: n, dataset: { name: n } },
          h("span", { class: "name" }, n), !solid(n) && badge("2D seul", "unused", "Pas de forme en 3D"))),
    })];
  }));
  if (!shown.length) list.replaceChildren(h("p", { class: "empty" }, "Aucun kit."));
}

/** The title and the middle. */
function draw(): void {
  if (!current) return;
  const show = tab(), flat = lib.parts.kits[flatName()];
  const tabs = segmented(solid() ? [{ value: "2d", label: "2D" }, { value: "3d", label: "3D" }] : [{ value: "2d", label: "2D" }], show, (v) => (base.setPrefs({ tab: v }), render()), "Vue");
  title.replaceChildren(h("h2", null, current), tabs);
  history.replaceState(null, "", "#" + (show === "2d" ? [flatName(), piece] : [current, colors]).filter(Boolean).map(encodeURIComponent).join("/"));
  if (show === "3d") view3d.render(stage);
  else if (flat) view2d.render(stage);
  else stage.replaceChildren(h("p", { class: "empty" }, "Pas encore d'images 2D pour ces couleurs."));
}

function render(): void {
  renderList();
  draw();
  if (!current) return;
  const kit = solid(), top = right.scrollTop;
  right.replaceChildren(
    usedBy(users()),
    ...(tab() === "2d" && lib.parts.kits[flatName()] ? [pieceInfos(ctx2d)] : []),
    ...(kit ? [colorsInfo(kit, colors, (s) => ctx3d.pick(s)), sizesInfo(kit)] : []),
  );
  right.scrollTop = top;
}

async function load(): Promise<void> {
  const [state, assets] = await Promise.all([
    fetchJson<BuildingFiles & { envModels: Record<string, ModelConf> }>(`${API}/state`, { cache: "no-store" }),
    fetchJson<{ labels: AssetLabelInfo[] }>(`${API}/assets`),
  ]);
  lib = readLibrary(state);
  envModels = state.envModels;
  images = new AssetImages(assets.labels, (src) => `${API}/image?path=${encodeURIComponent(src)}`, () => repaint());
}

const fromAddress = () => location.hash.slice(1).split("/").map(decodeURIComponent);
const search = h("input", { type: "search", placeholder: "Chercher un kit", autocomplete: "off", spellcheck: false });
search.addEventListener("input", () => (query = search.value.trim().toLowerCase(), renderList()));
list.addEventListener("click", (e) => {
  const b = (e.target as Element).closest<HTMLElement>("[data-name]");
  if (b) open(b.dataset.name!);
});
const host = byId("app");
host.classList.add("shell", "studio");
host.replaceChildren(
  h("header", { class: "top" }, h("div", { class: "top-row" },
    h("div", { class: "brand" }, h("h1", null, "Kits"), h("p", null, "Les couches des bâtiments : forme, couleurs, images. Lecture seule.")),
    buildingSteps("asset-voxel-building-kit"),
    status)),
  h("div", { class: "workspace" },
    h("aside", { class: "sidebar" }, h("div", { class: "list-tools" }, search), filters, list),
    h("section", { class: "main" }, title, stage),
    right),
);
mountAppNav("asset-voxel-building-kit");
rememberSections("asset-voxel-building-kit");
try {
  await load();
  view3d = new Stage3d(ctx3d), view2d = new Stage2d(ctx2d);
  const [name, part] = fromAddress();
  const found = !!name && open(name, part);
  if (!found) open(String(prefs.last ?? "")) || open(names()[0] ?? "");
  say(name && !found ? `Aucun kit « ${name} ».` : "", !!name && !found);
  addEventListener("hashchange", () => {
    const [n, p] = fromAddress();
    open(n, p);
  });
  configClient.onSettled({ domain: ["asset-building-kit", "asset-voxel-building-kit", "building-config", "asset-manager"] }, () =>
    base.run(async () => (await load(), render())), { others: true });
} catch (e) {
  say(`Lecture impossible : ${(e as Error).message}`, true);
}
