/// <reference lib="dom" />
/**
 * The toolbar over the map: one button per tool, then the settings of the
 * active one (seed, building, brush, colour). It only edits the `ToolState`
 * it was given and calls back; the tool's messages are made by ../tools.ts and
 * sent by app.ts.
 */
import { esc } from "../../../../libs/web/dom.ts";
import type { BuildingInfo } from "../engine.ts";
import {
  BRUSHES,
  clampBrush,
  clampGrow,
  GROW_MAX,
  GROW_MIN,
  type ToolId,
  TOOLS,
  type ToolState,
  toolDef,
} from "../tools.ts";

export interface ToolbarHooks {
  /** The user picked a tool (button). */
  onTool(id: ToolId): void;
  /** A setting of the tool changed (the state is already updated). */
  onChange(): void;
}

export class Toolbar {
  private buildings: BuildingInfo[] = [];

  constructor(
    private readonly root: HTMLElement,
    private readonly state: ToolState,
    private readonly hooks: ToolbarHooks,
  ) {
    root.addEventListener("click", (ev) => {
      const btn = (ev.target as Element).closest<HTMLElement>("[data-tool]");
      if (btn) this.hooks.onTool(btn.dataset.tool as ToolId);
    });
    root.addEventListener("change", (ev) => this.onField(ev.target as HTMLInputElement));
    root.addEventListener("input", (ev) => {
      const el = ev.target as HTMLInputElement;
      // Live: the colour and grow slider; the others wait for "change".
      if (el.id === "toolColor" || el.id === "toolGrow") this.onField(el);
    });
    this.render();
  }

  /** The building configs of the engine (empty until it is ready). */
  setBuildings(list: BuildingInfo[]): void {
    this.buildings = list;
    const keep = this.state.building;
    if (keep && !list.some((b) => b.id === keep)) this.state.building = "";
    this.render();
  }

  /** The state changed from outside (a shortcut): draw the buttons and settings again. */
  render(): void {
    const s = this.state, def = toolDef(s.tool);
    const buttons = TOOLS.map((t) =>
      `<button type="button" data-tool="${t.id}" aria-pressed="${t.id === s.tool}" title="${esc(t.label)} (${t.key.toUpperCase()}): ${esc(t.hint)}">${esc(t.label)}</button>`
    ).join("");
    const opts: string[] = [];
    if (s.tool === "city") {
      opts.push(
        `<label class="field inline">Seed <input type="text" id="toolSeed" value="${esc(s.seed)}" placeholder="random" inputmode="numeric" size="9" title="A whole number: the same seed gives the same city"></label>`,
      );
    }
    if (s.tool === "building") {
      const options = this.buildings.map((b) =>
        `<option value="${esc(b.id)}"${b.id === s.building ? " selected" : ""} title="${esc(b.description)}">${esc(b.name || b.id)}</option>`
      ).join("");
      opts.push(
        `<label class="field inline">Building <select id="toolBuilding"><option value=""${s.building ? "" : " selected"}>${
          this.buildings.length ? "Pick a building…" : "No building config"
        }</option>${options}</select></label>`,
        `<label class="field inline">Size <input type="range" id="toolGrow" min="${GROW_MIN}" max="${GROW_MAX}" step="5" value="${clampGrow(s.grow)}" title="Grow steps of the building"> <span class="mono" id="toolGrowVal">${clampGrow(s.grow)}</span></label>`,
      );
    }
    if (def.brush) {
      const brushes = BRUSHES.map((b) =>
        `<option value="${b}"${b === clampBrush(s.brush) ? " selected" : ""}>${b} × ${b}</option>`
      ).join("");
      opts.push(`<label class="field inline">Brush <select id="toolBrush">${brushes}</select></label>`);
    }
    if (s.tool === "paint") {
      opts.push(
        `<label class="field inline">Colour <input type="color" id="toolColor" value="${esc(s.color)}"></label>`,
      );
    }
    this.root.innerHTML = `<div class="tool-row" role="toolbar" aria-label="Tools">${buttons}</div>${
      opts.length ? `<div class="tool-opts">${opts.join("")}</div>` : ""
    }`;
  }

  private onField(el: HTMLInputElement): void {
    const s = this.state;
    switch (el.id) {
      case "toolSeed":
        s.seed = el.value;
        break;
      case "toolBuilding": {
        s.building = el.value;
        const b = this.buildings.find((x) => x.id === el.value);
        if (b?.defaultGrowLoop) s.grow = clampGrow(b.defaultGrowLoop);
        this.render();
        break;
      }
      case "toolGrow":
        s.grow = clampGrow(Number(el.value));
        this.root.querySelector("#toolGrowVal")!.textContent = String(s.grow);
        break;
      case "toolBrush":
        s.brush = clampBrush(Number(el.value));
        break;
      case "toolColor":
        s.color = el.value;
        break;
      default:
        return;
    }
    this.hooks.onChange();
  }
}
