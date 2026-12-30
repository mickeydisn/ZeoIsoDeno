/// <reference lib="dom" />
/** The edits of the building shown: colour and material of each role, the numbers of its kit, undo, save. */
import { PLACEABLE_DATA } from "@iso-engine/generator/voxelBuilding/placeable/placeableData.ts";
import { editable } from "@iso-engine/generator/voxelBuilding/placeable/buildingEdits.ts";
import { emptyEdit, isEmptyEdit } from "@iso-engine/generator/voxelBuilding/model/edits.ts";
import { type Material, MATERIALS } from "@iso-engine/generator/voxelBuilding/model/materials.ts";
import { h } from "../../../../libs/web/dom.ts";
import type { VoxelBuildingApp } from "../app.ts";

function button(text: string, on: boolean, run: () => void, cls = ""): HTMLButtonElement {
  const b = h("button", { type: "button", class: cls, disabled: !on }, text);
  b.addEventListener("click", run);
  return b;
}

export function renderEditor(app: VoxelBuildingApp): HTMLElement {
  const { roles, params } = editable(PLACEABLE_DATA, app.current), edit = app.edit();

  const roleRow = ({ role, color, material }: (typeof roles)[number]) => {
    const pick = h("input", { type: "color", value: edit.colors[role] ?? color, dataset: { role }, title: `Colour of ${role}` });
    pick.addEventListener("change", () => app.change({ ...app.edit(), colors: { ...app.edit().colors, [role]: pick.value } }));
    const made = h("select", { title: `Material of ${role}` }, ...MATERIALS.map((m) => h("option", { value: m }, m)));
    made.value = edit.materials[role] ?? material;
    made.addEventListener("change", () => app.change({ ...app.edit(), materials: { ...app.edit().materials, [role]: made.value as Material } }));
    return h("div", { class: "vb-row" }, h("span", null, `${role}${edit.colors[role] || edit.materials[role] ? " •" : ""}`), made, pick);
  };

  const paramRow = ([key, base]: [string, number | [number, number]]) => {
    const value = edit.params[key] ?? base;
    const inputs = (Array.isArray(value) ? value : [value]).map((n) => h("input", { type: "number", step: "0.05", value: String(n), attrs: { style: "width:5em", "aria-label": key } }));
    for (const input of inputs) {
      input.addEventListener("change", () => {
        const n = inputs.map((i) => Number(i.value));
        app.change({ ...app.edit(), params: { ...app.edit().params, [key]: Array.isArray(value) ? [n[0], n[1]] : n[0] } });
      });
    }
    return h("div", { class: "vb-row" }, h("span", null, key), h("span", null, ...inputs));
  };

  return h("div", { class: "vb-sec", id: "editor" },
    h("h2", null, "Edit"),
    h("p", { class: "help" }, "Colours and materials by part. A colour replaces the shades of the 3 variants. The shape itself is code."),
    ...roles.map(roleRow),
    ...Object.keys(params).length
      ? [h("p", null, "Numbers of the recipe"), ...Object.entries(params).map(paramRow), h("p", { class: "help" }, "Large numbers can make the drawing leave its tiles.")]
      : [],
    h("div", { class: "btn-row" },
      button("Save", app.dirty(), () => void app.save(), "primary"),
      button("Undo", app.can("undo"), () => app.step("undo")),
      button("Redo", app.can("redo"), () => app.step("redo")),
      button("Back to the original", !isEmptyEdit(edit), () => app.change(emptyEdit())),
    ),
  );
}
