/// <reference lib="dom" />
/**
 * Left column, under the worlds: the open world (its db, its map config) and
 * what is loaded.
 */
import { esc } from "../../../../libs/web/dom.ts";
import { appHref } from "../../../../libs/web/appNav.ts";
import type { MapConf, WorldInfo } from "../types.ts";

export function renderWorldInfo(root: HTMLElement, hint: HTMLElement, info: WorldInfo | null, conf: MapConf | null, problems: string[]): void {
  if (!info || !conf) {
    hint.textContent = "";
    root.innerHTML = `<p class="hint">No world open.</p>`;
    return;
  }
  hint.textContent = info.isDefault ? "the game's db" : "";
  const date = info.createdAt ? new Date(info.createdAt).toLocaleString() : "—";
  const source = info.mapFiles
    ? `<span title="The files were copied into the world when it was made">copy of</span>`
    : `<span title="Read from the folder each time: editing the config changes this world">live</span>`;
  root.innerHTML = `
    <dl class="stats">
      <dt>Name</dt><dd><b>${esc(info.name)}</b></dd>
      <dt>Db</dt><dd class="mono">${esc(info.file)}</dd>
      <dt>Map config</dt><dd>${source} <a href="${esc(appHref(`/generator-map/#${encodeURIComponent(info.mapConfig)}`))}" title="Open it in the Map Generator">${
    esc(info.mapConfig)
  }</a></dd>
      <dt>Seed</dt><dd class="mono">${esc(conf.world.seed)}</dd>
      <dt>Chunks</dt><dd>${conf.world.chunkSize} × ${conf.world.chunkSize} tiles</dd>
      <dt>Created</dt><dd>${esc(date)}</dd>
      ${info.description ? `<dt>About</dt><dd>${esc(info.description)}</dd>` : ""}
    </dl>
    ${
    problems.length
      ? `<div class="problems">The map config was fixed when read:<ul>${problems.slice(0, 20).map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>`
      : ""
  }`;
}

export interface LoadInfo {
  blocks: number;
  loading: number;
  ms: number;
  /** Saved tiles read for the loaded blocks. */
  deltas: number;
  error: string;
}

export function renderLoaded(root: HTMLElement, info: LoadInfo): void {
  root.innerHTML = `
    ${info.error ? `<p class="warn-line">${esc(info.error)}</p>` : ""}
    <dl class="stats">
      <dt>Blocks</dt><dd>${info.blocks}${info.loading ? ` <span class="muted">(${info.loading} loading)</span>` : ""}</dd>
      <dt>Time</dt><dd>${info.ms.toFixed(0)} ms / block</dd>
      <dt>Saved read</dt><dd>${info.deltas} tiles</dd>
    </dl>`;
}
