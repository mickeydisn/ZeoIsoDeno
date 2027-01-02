/**
 * Items tab: how the items of a biome fill the level × flore hash space.
 * X = level byte (the chosen zone of it). Y = the share of the tiles: the
 * flore hash is random, so only how much of it an item takes matters.
 *
 * An item takes the hashes Y % mod == eq. Drawn with Y's 8 bits reversed,
 * those rows are one block of height 256 / mod (mod 32: 8 rows of 256), and
 * two items that meet still meet on the graph (mod 16 eq 1 holds mod 32 eq 1
 * and eq 17). A red cell is a place two items both match: only the one
 * added last shows there.
 */
import { esc } from "../../../../libs/web/dom.ts";
import {
  type ItemRule,
  type LvlZone,
  lvlZone,
  ruleRows,
} from "@iso-engine/generator/map/plants/items.ts";
import type { WorldConf } from "../types.ts";

export interface GraphItem {
  /** items.items index of the row's first entry (data-g). */
  start: number;
  label: string;
  rule: ItemRule;
}

const W = 380, H = 256, L = 40, T = 6, B = 18;

const pct = (rows: number) => `${+(rows / 2.56).toFixed(1)}%`;

/** Colour of the n-th item of a biome (golden angle, so neighbours differ). */
export const itemColor = (n: number): string =>
  `hsl(${Math.round((n * 137.508) % 360)} 70% 58%)`;

/** Y with its 8 bits reversed: the rows of Y % 2^k == e become one block. */
const REV = Uint8Array.from({ length: 256 }, (_, y) => {
  let r = 0;
  for (let b = 0; b < 8; b++) if (y & (1 << b)) r |= 1 << (7 - b);
  return r;
});

/** A row mask drawn as blocks: row y goes to REV[y]. */
function asBlocks(rows: Uint8Array): Uint8Array {
  const out = new Uint8Array(256);
  for (let y = 0; y < 256; y++) if (rows[y]) out[REV[y]] = 1;
  return out;
}

/** Runs of 1 in a row mask: [from, to). */
function runs(rows: Uint8Array): [number, number][] {
  const out: [number, number][] = [];
  for (let y = 0; y < rows.length;) {
    if (!rows[y]) {
      y++;
      continue;
    }
    const s = y;
    while (y < rows.length && rows[y]) y++;
    out.push([s, y]);
  }
  return out;
}

export function itemGraphSvg(o: {
  items: GraphItem[];
  /** Pairs [i, j] of items (indexes in `items`) that overlap. */
  pairs: [number, number][];
  sel: number;
  zone: LvlZone;
  world: WorldConf;
}): string {
  const [z0, z1] = lvlZone(o.world, o.zone);
  const span = Math.max(1, z1 - z0);
  const sx = (v: number) =>
    L + ((Math.max(z0, Math.min(z1, v)) - z0) / span) * W;
  const sy = (y: number) => T + H - y; // row 0 at the bottom
  const rect = (
    a: number,
    b: number,
    y0: number,
    y1: number,
    attrs: string,
  ) => {
    const x0 = sx(a), x1 = sx(b);
    return x1 - x0 < 0.01
      ? ""
      : `<rect x="${x0.toFixed(1)}" y="${sy(y1)}" width="${
        (x1 - x0).toFixed(1)
      }" height="${y1 - y0}" ${attrs}/>`;
  };
  const rows = o.items.map((it) => asBlocks(ruleRows(it.rule)));

  // Background: sea and mountain bands of the zone.
  const water = o.world.waterLvl, mount = o.world.mountLvl;
  let bg = `<rect x="${L}" y="${T}" width="${W}" height="${H}" class="ig-bg"/>`;
  bg += rect(0, water, 0, 256, `class="ig-sea"`) +
    rect(mount, 256, 0, 256, `class="ig-mount"`);

  const dim = o.sel >= 0;
  const bars = o.items.map((it, n) => {
    const sel = it.start === o.sel;
    const attrs = `fill="${itemColor(n)}" class="ig-item${
      sel ? " is-sel" : dim ? " is-dim" : ""
    }" data-act="item-sel" data-g="${it.start}"`;
    const share = rows[n].reduce((s, v) => s + v, 0);
    const title = `<title>${esc(it.label)} · ${share} / 256 of the tiles (${
      pct(share)
    }) · lvl ${it.rule.lvl[0]}–${it.rule.lvl[1]} · flore ${it.rule.flore[0]}–${
      it.rule.flore[1]
    }</title>`;
    const blocks = runs(rows[n]);
    // Its name in its block when there is room.
    const x0 = sx(it.rule.lvl[0]), x1 = sx(it.rule.lvl[1]);
    const big = blocks.find(([a, b]) => b - a >= 8);
    const name = big && x1 - x0 > 30
      ? `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${
        sy(big[0]) - (big[1] - big[0]) / 2 + 3
      }" text-anchor="middle" class="ig-name">${
        esc(
          it.label.length * 5 > x1 - x0
            ? it.label.slice(0, Math.max(3, Math.floor((x1 - x0) / 5) - 1)) +
              "…"
            : it.label,
        )
      }</text>`
      : "";
    return `<g ${attrs}>${title}${
      blocks.map(([a, b]) => rect(it.rule.lvl[0], it.rule.lvl[1], a, b, ""))
        .join("")
    }${name}</g>`;
  });
  // The selected item on top.
  const order = o.items.map((_, n) => n).sort((a, b) =>
    Number(o.items[a].start === o.sel) - Number(o.items[b].start === o.sel)
  );

  const clash = o.pairs.map(([i, j]) => {
    const a = o.items[i].rule, b = o.items[j].rule;
    const both = rows[i].map((v, y) => v & rows[j][y]);
    const l0 = Math.max(a.lvl[0], b.lvl[0]), l1 = Math.min(a.lvl[1], b.lvl[1]);
    return `<g class="ig-clash"><title>${esc(o.items[i].label)} and ${
      esc(o.items[j].label)
    } take the same places</title>${
      runs(both).map(([y0, y1]) => rect(l0, l1, y0, y1, "")).join("")
    }</g>`;
  }).join("");

  // Axes: level ticks at the zone ends and the water / mountain levels; Y every 64.
  const xt = [
    ...new Set(
      [z0, z1, water, mount].map((v) => Math.max(0, Math.min(256, v))),
    ),
  ].filter((v) => v >= z0 && v <= z1);
  const axes =
    xt.map((v) =>
      `<line x1="${sx(v)}" x2="${sx(v)}" y1="${T}" y2="${
        T + H
      }" class="ig-grid"/>
      <text x="${sx(v)}" y="${T + H + 13}" text-anchor="middle">${
        Math.min(v, 255)
      }</text>`
    ).join("") +
    [0, 64, 128, 192, 256].map((y) =>
      `<line x1="${L}" x2="${L + W}" y1="${sy(y)}" y2="${
        sy(y)
      }" class="ig-grid"/>
      <text x="${L - 4}" y="${sy(y) + 3}" text-anchor="end">${pct(y)}</text>`
    ).join("");

  // Share of the zone's cells no item takes: where a tile gets no item.
  const used = new Uint8Array(256 * 256);
  o.items.forEach((it, n) => {
    const a = Math.max(z0, it.rule.lvl[0]), b = Math.min(z1, it.rule.lvl[1]);
    for (let y = 0; y < 256; y++) {
      if (rows[n][y]) { for (let x = a; x < b; x++) used[y * 256 + x] = 1; }
    }
  });
  let full = 0;
  for (let y = 0; y < 256; y++) {
    for (let x = z0; x < z1; x++) full += used[y * 256 + x];
  }
  const filled = full / (256 * span);

  return `<div class="ig-fill" title="Share of the zone (level × hash) an item takes">Filled ${
    (filled * 100).toFixed(1)
  }% · empty ${
    ((1 - filled) * 100).toFixed(1)
  }%</div><svg class="ig-svg" viewBox="0 0 ${L + W + 4} ${
    T + H + B
  }" shape-rendering="crispEdges">
    ${bg}${order.map((n) => bars[n]).join("")}${clash}${axes}
  </svg>`;
}
