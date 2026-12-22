/**
 * One tile in a layer. Closed: picture, weight, edges and depth.
 * Open: compass of edge selects, flags and delete, the piece a kit draws on it.
 */
import type {
  BuildingConfig,
  TileDef,
} from "@iso-engine/generator/building/types.ts";
import { tileLayer } from "@iso-engine/generator/building/config/model.ts";
import {
  edgeColor,
  layerColor,
} from "@iso-engine/generator/building/config/colors.ts";
import { pieceInfo, pieceOf } from "@iso-engine/generator/building/assemble/pieces.ts";
import { esc } from "../../../../../libs/web/dom.ts";
import { tileEdgeOptions } from "../options.ts";

const SIDES = ["N", "E", "S", "W"];

/**
 * Tile picture: layer color, one colored strip per defined edge (as on the
 * canvas), dashed outline for a frise, a cross for an empty tile.
 */
export function tileIcon(cfg: BuildingConfig, t: TileDef, size = 34): string {
  const s = size, e = Math.max(4, Math.round(s * 0.18));
  const strips = [
    [e, 0, s - 2 * e, e],
    [s - e, e, e, s - 2 * e],
    [e, s - e, s - 2 * e, e],
    [0, e, e, s - 2 * e],
  ];
  const edges = t.face
    .map((label, side) => {
      if (!label) return "";
      const [x, y, w, h] = strips[side];
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${
        edgeColor(cfg, label)
      }"/>`;
    })
    .join("");
  const frise = t.isFrise
    ? `<rect x="${e + 2.5}" y="${e + 2.5}" width="${s - 2 * e - 5}" height="${
      s - 2 * e - 5
    }" fill="none" stroke="rgba(255,255,255,.7)" stroke-dasharray="3 2"/>`
    : "";
  const empty = t.empty
    ? `<path d="M${e + 3},${e + 3}L${s - e - 3},${s - e - 3}M${s - e - 3},${
      e + 3
    }L${e + 3},${s - e - 3}" stroke="rgba(255,255,255,.6)"/>`
    : "";
  const title = t.face.map((l, i) => `${SIDES[i]}: ${l ?? "∅"}`).join("\n");
  return `<svg class="tile-icon" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}"><title>${
    esc(title)
  }</title>
    <rect width="${s}" height="${s}" rx="3" fill="${
    layerColor(cfg, tileLayer(t))
  }"/>${edges}${frise}${empty}</svg>`;
}

/** Short edge text: `out l in r`, ∅ for null. */
const faceText = (t: TileDef) =>
  t.face.map((
    l,
  ) => (l === null
    ? "∅"
    : l.includes("_")
    ? l.slice(l.indexOf("_") + 1)
    : "any")
  ).join(" ");

/** What the kits draw on the tile: the piece its 4 edges make (a wall, a corner...), whatever its name. */
function renderPiece(t: TileDef): string {
  const p = pieceInfo(pieceOf(t.face)?.id ?? "");
  return `<p class="small">Piece: <b>${p ? esc(p.label) : "none"}</b> · ${p ? esc(p.what.toLowerCase()) : "open ground, or edges no kit draws"}</p>`;
}

export function renderTileRow(
  cfg: BuildingConfig,
  t: TileDef,
  i: number,
  depth: number,
): string {
  const layer = tileLayer(t);
  const edgeSelect = (side: number) =>
    `<select data-f="${i}:${side}">${
      tileEdgeOptions(cfg, layer, t.face[side])
    }</select>`;

  // 3x3 compass: N on top, W left, E right, S bottom.
  return `<details class="tile" data-open="tile:${i}">
  <summary>${
    tileIcon(cfg, t)
  }<input type="number" min="0" data-tw="${i}" value="${t.weight}" title="weight (relative, default 100)">
    <span class="tile-face">${esc(faceText(t))}</span>
    <span class="small tile-depth" title="sum of the edges' distances to a null edge">depth ${
    depth >= 99 ? "?" : depth
  }</span>
    ${t.name ? `<span class="small">${esc(t.name)}</span>` : ""}</summary>
  <div class="tile-body">
    <div class="compass">
      <span></span>${edgeSelect(0)}<span></span>
      ${edgeSelect(3)}${tileIcon(cfg, t, 46)}${edgeSelect(1)}
      <span></span>${edgeSelect(2)}<span></span>
    </div>
    <div class="tile-meta">
      <span class="small">${esc(t.name || "")}</span>
      <label><input type="checkbox" data-fr="${i}"${
    t.isFrise ? " checked" : ""
  }> Frise</label>
      <label><input type="checkbox" data-em="${i}"${
    t.empty ? " checked" : ""
  }> Empty</label>
      <span><button data-dt="${i}" title="delete this tile">✕ Delete tile</button></span>
    </div>
    ${renderPiece(t)}
  </div></details>`;
}
