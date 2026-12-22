/**
 * Craft / Edit Potion dialog.
 *
 * Section order: icon, name -> action sequence (editable) -> action selector
 *                -> config -> add/update action -> save
 */
import { ACTION_REGISTRY, type Potion, type PotionActionEntry } from "@iso-game/protocol/index.ts";
import { screenState } from "../../screen/screenState.ts";
import { el } from "../head/dom.ts";
import { dialogs } from "../dialog.ts";
import { renderField, uuid } from "./dialogHelpers.ts";
import { renderActionList } from "./potion/actionList.ts";
import { sendSavePotion, syncInventoryToWorker } from "./potion/potionStore.ts";

const craftableActions = () => ACTION_REGISTRY.filter((a) => a.meta);

export async function openCraftDialog(gameWorker: Worker, editPotion?: Potion): Promise<void> {
  const craftable = craftableActions();
  const labelOf = (key: string) => craftable.find((a) => a.key === key)?.meta?.label ?? key;
  const pending: PotionActionEntry[] = (editPotion?.actions ?? []).map((a) => ({ ...a, config: { ...a.config } }));
  let selected = "";
  let editIndex: number | null = null;
  const values: Record<string, unknown> = {};

  const { body, foot } = dialogs.setPanel(editPotion ? "✏️ Edit Potion" : "🧪 Craft Potion");

  const icon = el("input", { class: "dlg-input potion-icon-input", type: "text", maxlength: "2", title: "Potion icon", placeholder: "🧪" });
  icon.value = editPotion?.icon ?? "🧪";
  const name = el("input", { class: "dlg-input potion-name-input", type: "text", title: "Potion name", placeholder: "My Potion" });
  name.value = editPotion?.name ?? "";
  const list = el("div", { class: "potion-actions" });
  const select = el("select", { class: "dlg-input", title: "Action to add" }, el("option", { value: "" }, "-- Select action --"));
  for (const action of craftable) select.appendChild(el("option", { value: action.key }, labelOf(action.key)));
  const form = el("div", {});
  const addBtn = el("button", { class: "dlg-btn", title: "Add the action to the potion" }, "+ Add Action");
  const saveBtn = el("button", { class: "dlg-btn is-primary", title: "Save the potion" }, editPotion ? "💾 Update Potion" : "💾 Save Potion");

  body.append(
    el("div", { class: "potion-line" }, el("span", { class: "dlg-label" }, "Icon"), icon, el("span", { class: "dlg-label" }, "Name"), name),
    el("strong", {}, "Action Sequence:"),
    list,
    el("div", { class: "potion-line" }, el("span", { class: "dlg-label" }, "Action"), select),
    form,
    addBtn,
  );
  foot.appendChild(saveBtn);

  const resetForm = () => {
    editIndex = null;
    selected = "";
    select.value = "";
    form.innerHTML = "";
    addBtn.textContent = "+ Add Action";
    addBtn.disabled = true;
  };
  const showForm = (key: string, existing?: Record<string, unknown>) => {
    const action = craftable.find((a) => a.key === key);
    if (!action?.meta) return;
    for (const k in values) delete values[k];
    for (const f of action.meta.fields) values[f.key] = existing?.[f.key] ?? f.default;
    form.replaceChildren(el("strong", {}, "Config:"), ...action.meta.fields.map((f) => renderField(f, values)));
    selected = key;
    addBtn.disabled = false;
  };
  const refresh = () => {
    renderActionList(list, pending, labelOf, (index) => {
      editIndex = index;
      select.value = pending[index].func;
      addBtn.textContent = "✏️ Update Action";
      showForm(pending[index].func, pending[index].config);
    }, () => saveBtn.disabled = pending.length === 0);
    saveBtn.disabled = pending.length === 0;
  };

  select.addEventListener("change", () => {
    const key = select.value;
    if (!key) return resetForm();
    editIndex = null;
    addBtn.textContent = "+ Add Action";
    showForm(key);
  });

  addBtn.addEventListener("click", () => {
    if (!selected) return;
    const config: Record<string, unknown> = {};
    for (const f of craftable.find((a) => a.key === selected)?.meta?.fields ?? []) {
      if (values[f.key] !== undefined) config[f.key] = values[f.key];
    }
    const entry = { func: selected, config };
    if (editIndex !== null) pending[editIndex] = entry;
    else pending.push(entry);
    resetForm();
    refresh();
  });

  saveBtn.addEventListener("click", () => {
    if (!name.value.trim() || !pending.length) return;
    const potion: Potion = {
      id: editPotion?.id ?? uuid(),
      name: name.value.trim(),
      icon: icon.value.trim() || "🧪",
      actions: [...pending],
      remainingUses: editPotion?.remainingUses ?? 1,
      createdAt: editPotion?.createdAt ?? Date.now(),
    };
    sendSavePotion(potion, gameWorker); // the worker saves it (server truth)
    dialogs.close();
    // Optimistic local update, confirmed by potionDBSynced
    const i = screenState.inventory.findIndex((p) => p.id === potion.id);
    if (i !== -1) screenState.inventory[i] = potion;
    else screenState.inventory.push(potion);
    syncInventoryToWorker(gameWorker);
  });

  resetForm();
  refresh();
  dialogs.open();
}
