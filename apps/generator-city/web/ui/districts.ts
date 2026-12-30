/// <reference lib="dom" />
/**
 * The Districts panel of the inspector: themed slices of the city (stone, tech, colony...), each
 * with its own buildings. Kept in the config's `districts`; none: the Buildings list everywhere.
 */
import { type CityConf } from "@iso-engine/generator/city/conf.ts";
import { DISTRICTS_MAX } from "@iso-engine/generator/city/params.ts";
import { esc } from "../../../../libs/web/dom.ts";

/** Building ids typed in one field, separated by commas or spaces. */
export const idsOf = (text: string): string[] => text.split(/[,\s]+/).filter(Boolean);

export function districtsSection(conf: CityConf, known: readonly string[]): string {
  const list = conf.districts ?? [];
  const rows = list.map((d, i) => {
    const unknown = known.length ? d.buildList.filter((t) => !known.includes(t)) : [];
    return `<div class="ds-row">
      <div class="bl-row">
        <input type="text" id="ds-name-${i}" class="ds-name" data-i="${i}" value="${esc(d.name)}" title="Name of the district">
        <button type="button" class="ico-btn danger" data-act="ds-del" data-i="${i}" title="Remove this district">×</button>
      </div>
      <textarea id="ds-list-${i}" class="ds-list" data-i="${i}" rows="2" spellcheck="false" title="Building ids, used in turn">${
      esc(d.buildList.join(", "))
    }</textarea>
      ${unknown.length ? `<p class="warn-line">Not in the game: ${unknown.map((u) => `<code>${esc(u)}</code>`).join(", ")}</p>` : ""}
    </div>`;
  }).join("");
  return `<details class="insp-sec disclose" id="secDistricts"${list.length ? " open" : ""}>
    <summary><h2>Districts</h2><span class="hint">${list.length || "none"}</span></summary>
    <div class="inspector-body">
      <p class="hint">Equal slices round the start, clockwise from the east. Each builds only its own list.</p>
      ${rows}
      <div class="btn-row"><button type="button" data-act="ds-add"${list.length >= DISTRICTS_MAX ? " disabled" : ""}>+ Add district</button></div>
    </div>
  </details>`;
}

/** A copy of `conf` after a click (`ds-add`, `ds-del`) or a typed name or list; null: nothing to change. */
export function editDistricts(conf: CityConf, act: string, i: number, text = ""): CityConf | null {
  const list = structuredClone(conf.districts ?? []);
  if (act === "ds-add") list.push({ name: `District ${list.length + 1}`, buildList: [...conf.mainBuilding.buildList] });
  else if (act === "ds-del") list.splice(i, 1);
  else if (act === "ds-name") list[i].name = text;
  else if (act === "ds-list" && idsOf(text).length) list[i].buildList = idsOf(text);
  else return null;
  const next = { ...conf, districts: list };
  if (!list.length) delete (next as Partial<CityConf>).districts;
  return next;
}
