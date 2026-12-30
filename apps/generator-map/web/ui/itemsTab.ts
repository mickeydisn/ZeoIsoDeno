/// <reference lib="dom" />
/** Map inspector: the Items tab (the rows, the item editor, the asset picker). */
import { esc } from "../../../../libs/web/dom.ts";
import { isDefaultAt } from "@iso-engine/generator/map/viewer/model.ts";
import { type MapConf } from "../types.ts";
import {
  FIELD_PATH,
  groupItems,
  groupValue,
  type ItemField,
  type ItemGroup,
} from "./itemGroups.ts";
import {
  type AssetCell,
  isItemMod,
  ITEM_MODS,
  type ItemRule,
  itemRule,
  type LvlZone,
  overlaps,
  rulesOverlap,
} from "@iso-engine/generator/map/plants/items.ts";
import { itemColor, itemGraphSvg } from "./itemGraph.ts";
import {
  num,
  type NumOpts,
  pathAttr,
  section,
  select,
  text,
} from "./fields.ts";
import { type InspectorView } from "./inspector.ts";

/** An input of an item row: edits the field on every entry of the row (data-g, data-f). */
export function itemInput(
  c: MapConf,
  g: ItemGroup,
  f: ItemField,
  o: NumOpts & { text?: boolean } = {},
): string {
  const items = c.items.items;
  const paths = Array.from(
    { length: g.size },
    (_, d) => ["items", "items", g.start + d, ...FIELD_PATH[f]],
  );
  const changed = paths.some((p) => !isDefaultAt(c, p)) ? " is-changed" : "";
  const v = groupValue(items, g, f);
  const common = `data-g="${g.start}" data-f="${f}" data-gpaths="${
    esc(JSON.stringify(paths))
  }"${o.title ? ` title="${esc(o.title)}"` : ""} autocomplete="off"`;
  if (o.text) {
    return `<input type="text" class="gv ${
      o.cls ?? ""
    }${changed}" data-kind="text" value="${
      esc(String(v))
    }" spellcheck="false" ${common}>`;
  }
  return `<input type="number" step="${
    o.int ? "1" : "any"
  }" class="gv num${changed}" data-kind="${o.int ? "int" : "num"}" value="${
    esc(String(v))
  }"${o.min !== undefined ? ` min="${o.min}" data-min="${o.min}"` : ""}${
    o.max !== undefined ? ` max="${o.max}" data-max="${o.max}"` : ""
  } ${common}>`;
}

/** Rows of the chosen biome, with their rule and the rows each one overlaps. */
export function biomeItems(c: MapConf, biome: string) {
  const items = c.items.items;
  const groups = biome ? groupItems(items, biome) : [];
  const rules = groups.map((g) => itemRule(items, g.start, g.size));
  return { groups, rules, clash: overlaps(rules) };
}

export const pic = (
  asset: string,
  filter: string,
  w: number,
  h: number,
  cls = "",
) =>
  `<canvas class="pic ${cls}" width="${w}" height="${h}" data-asset="${
    esc(asset)
  }" data-filter="${esc(filter)}"></canvas>`;

export function itemsTab(v: InspectorView): string {
  const c = v.conf, items = c.items.items;
  const biome = c.biomes.biomes.some((b) => b.id === v.itemFilter)
    ? v.itemFilter
    : "";
  const options = [
    `<option value=""${biome ? "" : " selected"}>Choose a biome…</option>`,
    ...c.biomes.biomes.map((b) =>
      `<option value="${esc(b.id)}"${b.id === biome ? " selected" : ""}>${
        esc(b.id)
      } · ${esc(b.name)} (${groupItems(items, b.id).length})</option>`
    ),
  ].join("");
  const { groups, rules, clash } = biomeItems(c, biome);
  const sel = groups.findIndex((g) => g.start === v.itemSel);

  const problems = (n: number): string[] => {
    const g = groups[n], out: string[] = [];
    if (!v.assets.has(g.asset)) {
      out.push(`No asset "${g.asset}" in the Asset Manager`);
    }
    if (!isItemMod(g.mod)) {
      out.push(`mod ${g.mod} is not a power of 2 up to 256`);
    }
    if (clash[n].length) {
      out.push(
        `Same places as ${clash[n].map((j) => groups[j].asset).join(", ")}`,
      );
    }
    return out;
  };

  const tiles = groups.map((g, n) => {
    const idx = Array.from({ length: g.size }, (_, d) => g.start + d);
    const tiles = idx.reduce((s, i) => s + (v.itemCounts?.get(i) ?? 0), 0);
    const warn = problems(n);
    const filter = items[g.start].cFilter;
    return `<button type="button" class="it-tile${n === sel ? " is-sel" : ""}${
      warn.length ? " is-warn" : ""
    }" data-act="item-sel" data-g="${g.start}"
        title="${
      esc(
        [
          `${g.asset}${filter ? " #" + filter : ""}`,
          `lvl ${items[g.start].l.join("–")} · mod ${g.mod} eq ${g.eq}`,
          ...warn,
        ].join("\n"),
      )
    }">
      <i class="it-dot" style="background:${itemColor(n)}"></i>
      ${pic(g.asset, filter, 64, 75)}
      <span class="it-name">${esc(g.asset)}</span>
      <span class="badge item-count${
      tiles ? " used" : " unused"
    }" data-items="${
      idx.join(",")
    }" title="Tiles of the preview with this item">${tiles}</span>
      ${
      warn.length ? `<span class="it-warn" aria-label="warning">!</span>` : ""
    }
    </button>`;
  }).join("");

  const head = `<div class="inspector-body items-tools">
      <p class="hint">A tile gets the first item of its biome whose rule matches, the items added last first (like the game). Each item is one asset in its 4 directions.</p>
      <div class="field-row">
        <label class="field">Biome <select id="itemFilter">${options}</select></label>
        <div class="btn-row"><button type="button" data-act="item-add" title="New item in this biome"${
    biome ? "" : " disabled"
  }>+ Item</button>
          <button type="button" data-act="reset" ${
    pathAttr(["items", "items"])
  }>Reset all</button></div>
      </div>
    </div>`;
  if (!biome) {
    return head + `<p class="hint pad">Choose a biome to see its items.</p>`;
  }

  const nWarn = groups.filter((_, n) => problems(n).length).length;
  const grid = groups.length
    ? `<div class="it-grid">${tiles}</div>`
    : `<p class="hint">No item in this biome.</p>`;
  return head +
    section(v, "item-grid", "Items", grid, {
      hint: `${groups.length}${nWarn ? ` · ${nWarn} to check` : ""}`,
      openDefault: true,
    }) +
    (sel >= 0
      ? section(
        v,
        "item-edit",
        "Item",
        itemEditor(v, groups, rules, sel, problems(sel)),
        { openDefault: true },
      )
      : "") +
    section(v, "item-graph", "Placement", placement(v, groups, clash), {
      openDefault: true,
      hint: "lvl × flore hash",
    });
}

export function itemEditor(
  v: InspectorView,
  groups: ItemGroup[],
  rules: ItemRule[],
  sel: number,
  warn: string[],
): string {
  const c = v.conf, items = c.items.items, g = groups[sel], it = items[g.start];
  const cell = v.assets.get(g.asset);
  const others = it.b.filter((b) => b !== v.itemFilter);
  const eqTitle = g.size === 4
    ? "(flore × 1024 | 0) % (mod × 4) == eq × 4 + direction"
    : "(flore × 1024 | 0) % mod == eq";

  // eq: the values an item with this mod and ranges can take without meeting another one.
  const mod = isItemMod(g.mod) ? g.mod : 1;
  const k = g.size === 4 ? 4 : 1;
  const eqOpts = Array.from({ length: mod }, (_, e) => {
    const r: ItemRule = {
      ...rules[sel],
      mod: mod * k,
      eqs: Array.from({ length: k }, (_, d) => e * k + d),
    };
    const hit = rules.findIndex((o, j) => j !== sel && rulesOverlap(r, o));
    return `<option value="${e}"${e === g.eq ? " selected" : ""}>${e}${
      hit >= 0 ? ` · ${esc(groups[hit].asset)}` : ""
    }</option>`;
  }).join("");
  const modOpts = (isItemMod(g.mod) ? ITEM_MODS : [g.mod, ...ITEM_MODS]).map((
    m,
  ) =>
    `<option value="${m}"${m === g.mod ? " selected" : ""}>${m}${
      isItemMod(m) ? "" : " (not allowed)"
    }</option>`
  ).join("");
  const sel2 = (f: ItemField, opts: string, title: string) => {
    const paths = Array.from(
      { length: g.size },
      (_, d) => ["items", "items", g.start + d, ...FIELD_PATH[f]],
    );
    const changed = paths.some((p) => !isDefaultAt(c, p)) ? " is-changed" : "";
    return `<select class="gv${changed}" data-kind="int" data-g="${g.start}" data-f="${f}" data-gpaths="${
      esc(JSON.stringify(paths))
    }" title="${esc(title)}">${opts}</select>`;
  };

  const picker = v.assetPick ? assetTree(v, g.asset) : "";
  return `<div class="it-head">
      ${pic(g.asset, it.cFilter, 96, 112, "it-big")}
      <div class="it-id">
        <b class="mono">${esc(g.asset)}</b>
        <span class="hint">${
    cell
      ? `${esc(cell.mgroup)} / ${esc(cell.group)}`
      : `<span class="danger-t">not in the Asset Manager</span>`
  }</span>
        ${
    others.length
      ? `<span class="badge partial" title="Also in biomes ${
        esc(others.join(", "))
      }: an edit changes it there too">+${others.length} biomes</span>`
      : ""
  }
        <div class="btn-row">
          <button type="button" data-act="asset-pick-toggle" aria-pressed="${v.assetPick}">${
    v.assetPick ? "Close the assets" : "Change asset…"
  }</button>
        </div>
      </div>
    </div>
    ${
    warn.length
      ? `<ul class="it-warns">${
        warn.map((w) => `<li>${esc(w)}</li>`).join("")
      }</ul>`
      : ""
  }
    ${picker}
    <div class="fields it-fields">
      <div class="frow"><label title="Colour filter: H hue, C contrast, S saturation, B brightness (e.g. H15_C120_S120). Also the key's # suffix.">Filter</label>
        <div class="fctl">${
    itemInput(c, g, "filter", {
      text: true,
      cls: "cfilter",
      title: "e.g. H15_C120_S120; empty = the asset as drawn",
    })
  }</div></div>
      <div class="frow"><label title="Level byte (fLvl) range: from (included) to (excluded)">Level</label>
        <div class="fctl">${itemInput(c, g, "l0", { min: -1e6, max: 1e6 })} – ${
    itemInput(c, g, "l1", { min: -1e6, max: 1e6 })
  }</div></div>
      <div class="frow"><label title="${esc(eqTitle)}">mod · eq</label>
        <div class="fctl">${
    sel2(
      "mod",
      modOpts,
      "A power of 2, 1 to 256: the item takes 1 flore hash in mod",
    )
  }
          ${
    sel2("eq", eqOpts, "Which hash; a name = that item already takes it")
  }</div></div>
      <div class="frow"><label title="flore = rFlore × 255: from (included) to (excluded)">Flore</label>
        <div class="fctl">${
    itemInput(c, g, "fmin", { min: -1e6, max: 1e6 })
  } – ${itemInput(c, g, "fmax", { min: -1e6, max: 1e6 })}</div></div>
    </div>
    <div class="btn-row"><button type="button" class="danger" data-act="item-del" data-i="${g.start}" data-n="${g.size}">Delete this item</button></div>`;
}

/** The Asset Manager's assets by menu group and group, to pick the item's asset. */
export function assetTree(v: InspectorView, current: string): string {
  const tree = new Map<string, Map<string, AssetCell[]>>();
  for (const a of v.assets.values()) {
    const m = tree.get(a.mgroup) ??
      tree.set(a.mgroup, new Map()).get(a.mgroup)!;
    (m.get(a.group) ?? m.set(a.group, []).get(a.group)!).push(a);
  }
  const cur = v.assets.get(current);
  const folders = [...tree].map(([mg, groups]) =>
    `<details class="folder" data-folder="${esc(mg)}"${
      cur?.mgroup === mg ? " open" : ""
    }>
      <summary>${esc(mg || "—")}<span class="count">${
      [...groups.values()].reduce((s, l) => s + l.length, 0)
    }</span></summary>
      <div class="folder-items">${
      [...groups].map(([gr, list]) =>
        `<details class="folder" data-folder="${esc(gr)}"${
          cur?.group === gr ? " open" : ""
        }>
          <summary>${esc(gr)}<span class="count">${list.length}</span></summary>
          <div class="folder-items at-items">${
          list.map((a) =>
            `<button type="button" class="menu-item${
              a.label === current ? " is-active" : ""
            }" data-act="asset-pick" data-asset="${esc(a.label)}">
              ${pic(a.label, "", 28, 33)}<span class="name">${
              esc(a.label)
            }</span></button>`
          ).join("")
        }</div></details>`
      ).join("")
    }</div></details>`
  ).join("");
  return `<div class="asset-tree">
    <div class="list-tools"><input type="search" id="assetSearch" placeholder="Search ${v.assets.size} assets" value="${
    esc(v.assetQuery)
  }" autocomplete="off"></div>
    <div class="at-folders">${folders}</div>
  </div>`;
}

/** Shows only the assets whose name holds the query (in place: the search keeps its focus). */
export function filterAssetTree(root: HTMLElement, query: string): void {
  const q = query.trim().toLowerCase();
  const tree = root.querySelector<HTMLElement>(".at-folders");
  if (!tree) return;
  tree.querySelectorAll<HTMLElement>(".menu-item[data-asset]").forEach((b) =>
    b.hidden = !!q && !b.dataset.asset!.toLowerCase().includes(q)
  );
  [...tree.querySelectorAll<HTMLDetailsElement>("details.folder")].reverse()
    .forEach((d) => {
      const any = !!d.querySelector(".menu-item[data-asset]:not([hidden])");
      d.hidden = !any;
      if (q) d.open = any;
    });
}

export function placement(
  v: InspectorView,
  groups: ItemGroup[],
  clash: number[][],
): string {
  const c = v.conf, items = c.items.items;
  const zones: [LvlZone, string, string][] = [
    ["all", "All", "Level byte 0–255"],
    ["ocean", "Ocean", `0 to the water level (${c.world.waterLvl})`],
    [
      "plain",
      "Plain",
      `Water level to mountain level (${c.world.waterLvl}–${c.world.mountLvl})`,
    ],
    ["mount", "Mountain", `Mountain level (${c.world.mountLvl}) to 255`],
  ];
  const pairs: [number, number][] = [];
  clash.forEach((l, i) => l.forEach((j) => j > i && pairs.push([i, j])));
  const graph = itemGraphSvg({
    items: groups.map((g) => ({
      start: g.start,
      label: g.asset,
      rule: itemRule(items, g.start, g.size),
    })),
    pairs,
    sel: v.itemSel,
    zone: v.itemZone,
    world: c.world,
  });
  return `<div class="ig-bar">
      <div class="seg" role="group" aria-label="Level zone">${
    zones.map(([z, label, title]) =>
      `<button type="button" data-act="item-zone" data-zone="${z}" aria-pressed="${
        z === v.itemZone
      }" title="${esc(title)}">${label}</button>`
    ).join("")
  }</div>
      ${
    pairs.length
      ? `<span class="badge it-clash" title="Red: places two items both match; only the one added last shows">${pairs.length} overlap${
        pairs.length > 1 ? "s" : ""
      }</span>`
      : `<span class="badge used">no overlap</span>`
  }
    </div>
    <div class="ig-box">${graph}</div>
    <p class="hint">X: level byte. Y: share of the tiles; the flore hash is random, so an item of mod m fills a block of 1/m
      (mod 32: 3.1%), wherever eq puts it. Two items in the same place are red. Blue: sea, grey: mountain (World tab).
      Click an item to select it; the flore range of each is in its tooltip.</p>`;
}
