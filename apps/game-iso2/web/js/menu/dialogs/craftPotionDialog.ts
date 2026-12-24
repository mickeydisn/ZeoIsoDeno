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
import { effectName, fieldName } from "./potion/effectWords.ts";
import { sendSavePotion, syncInventoryToWorker } from "./potion/potionStore.ts";

const craftableActions = () => ACTION_REGISTRY.filter((a) => a.meta);

export async function openCraftDialog(gameWorker: Worker, editPotion?: Potion): Promise<void> {
  const craftable = craftableActions();
  const pending: PotionActionEntry[] = (editPotion?.actions ?? []).map((a) => ({ ...a, config: { ...a.config } }));
  let selected = "";
  let editIndex: number | null = null;
  const values: Record<string, unknown> = {};

  const { body, foot } = dialogs.setPanel(editPotion ? "Changer la potion" : "Préparer une potion");

  const icon = el("input", { class: "dlg-input potion-icon-input", type: "text", maxlength: "2", title: "Image de la potion", placeholder: "A" });
  icon.value = editPotion?.icon ?? "";
  const name = el("input", { class: "dlg-input potion-name-input", type: "text", title: "Nom de la potion", placeholder: "Ma potion" });
  name.value = editPotion?.name ?? "";
  const list = el("div", { class: "potion-actions" });
  const select = el("select", { class: "dlg-input", title: "Effet à ajouter" }, el("option", { value: "" }, "Choisir un effet"));
  for (const action of craftable) select.appendChild(el("option", { value: action.key }, effectName(action.key)));
  const form = el("div", {});
  const addBtn = el("button", { class: "dlg-btn", title: "Ajouter cet effet à la potion" }, "Ajouter l'effet");
  const saveBtn = el("button", { class: "dlg-btn is-primary", title: "Garder la potion" }, "Garder");

  body.append(
    el("div", { class: "potion-line" }, el("span", { class: "dlg-label" }, "Image"), icon, el("span", { class: "dlg-label" }, "Nom"), name),
    el("strong", {}, "Les effets, dans l'ordre"),
    list,
    el("div", { class: "potion-line" }, el("span", { class: "dlg-label" }, "Effet"), select),
    form,
    addBtn,
  );
  foot.appendChild(saveBtn);

  const resetForm = () => {
    editIndex = null;
    selected = "";
    select.value = "";
    form.innerHTML = "";
    addBtn.textContent = "Ajouter l'effet";
    addBtn.disabled = true;
  };
  const showForm = (key: string, existing?: Record<string, unknown>) => {
    const action = craftable.find((a) => a.key === key);
    if (!action?.meta) return;
    for (const k in values) delete values[k];
    for (const f of action.meta.fields) values[f.key] = existing?.[f.key] ?? f.default;
    // some actions tell the same setting twice
    const shown = action.meta.fields.filter((f, i, all) => all.findIndex((x) => x.key === f.key) === i);
    form.replaceChildren(el("strong", {}, "Réglages"), ...shown.map((f) => renderField({ ...f, label: fieldName(f.key), default: values[f.key] as typeof f.default }, values)));
    selected = key;
    addBtn.disabled = false;
  };
  const refresh = () => {
    renderActionList(list, pending, effectName, (index) => {
      editIndex = index;
      select.value = pending[index].func;
      addBtn.textContent = "Changer l'effet";
      showForm(pending[index].func, pending[index].config);
    }, () => saveBtn.disabled = pending.length === 0);
    saveBtn.disabled = pending.length === 0;
  };

  select.addEventListener("change", () => {
    const key = select.value;
    if (!key) return resetForm();
    editIndex = null;
    addBtn.textContent = "Ajouter l'effet";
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
    if (!pending.length) return;
    const potion: Potion = {
      id: editPotion?.id ?? uuid(),
      name: name.value.trim() || name.placeholder,
      icon: icon.value.trim(),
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
