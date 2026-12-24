/// <reference lib="dom" />
/** Animation Variants: the variant files (switch, save, new, copy, delete, revert, load a JSON). */
import {
  cloneVariant,
  DEFAULT_VARIANT,
  defaultVariant,
  normalizeVariant,
} from "@iso-engine/generator/anim/model.ts";
import { ASSET_CONF_NAME } from "@iso-engine/config/paths.ts";
import { deleteVariant, saveVariant } from "./api.ts";
import { renderAll, selectPartById, showDirty } from "./panels.ts";
import { type AnimGenApp } from "./app.ts";

// ------------------------------------------------------------ variants

/** Shows another variant; its edits (and the ones of app one) are kept. */
export function switchVariant(app: AnimGenApp, name: string): void {
  if (name === app.current || !app.edits.has(name)) return;
  const partId = app.part()?.id ?? "";
  app.current = name;
  app.prefs.variant = name;
  selectPartById(app, partId);
  app.savePrefs();
  renderAll(app);
}

/** Saves variant `name` (the current one by default); `create` refuses to replace a file. */
export async function save(
  app: AnimGenApp,
  name = app.current,
  create = false,
): Promise<boolean> {
  const v = app.edits.get(name);
  if (!v) return false;
  const sent = JSON.stringify(v);
  try {
    const { saved, variant } = await saveVariant(v, create);
    app.state.variants[variant.name] = variant;
    app.saved.set(variant.name, JSON.stringify(variant));
    // Edits made while saving stay; otherwise take the stored form.
    if (JSON.stringify(app.edits.get(name)) === sent) {
      app.edits.set(name, cloneVariant(variant));
    }
    app.status(`Saved ${saved}.`);
    return true;
  } catch (e) {
    app.status(`Save ${name}: ${(e as Error).message}`, "error");
    return false;
  }
}

export async function saveCurrent(app: AnimGenApp): Promise<void> {
  if (app.busy || !app.isDirty()) return;
  app.busy = true;
  showDirty(app);
  await save(app);
  app.busy = false;
  renderAll(app);
}

export async function saveAll(app: AnimGenApp): Promise<void> {
  if (app.busy) return;
  app.busy = true;
  showDirty(app);
  const names = [...app.edits.keys()].filter((n) => app.isDirty(n));
  let ok = 0;
  for (const name of names) if (await save(app, name)) ok++;
  app.busy = false;
  renderAll(app);
  if (ok === names.length) {
    app.status(`Saved ${ok} variant${ok === 1 ? "" : "s"}.`);
  }
}

export function askName(
  app: AnimGenApp,
  title: string,
  base: string,
): string | null {
  const name = prompt(title, base)?.trim();
  if (!name) return null;
  if (!ASSET_CONF_NAME.test(name)) {
    app.status(`${name}: letters, digits, _ and - only.`, "error");
    return null;
  }
  if (app.edits.has(name)) {
    app.status(`${name} exists already.`, "error");
    return null;
  }
  return name;
}

/** A new variant (default parts) or a copy of app one, saved at once under a new name. */
export async function newVariant(
  app: AnimGenApp,
  copy: boolean,
): Promise<void> {
  if (app.busy) return;
  const name = askName(
    app,
    copy ? "Name of the copy" : "Name of the new variant",
    copy ? `${app.current}-2` : "hero",
  );
  if (!name) return;
  app.edits.set(
    name,
    copy ? { ...cloneVariant(app.v), name } : defaultVariant(name),
  );
  app.busy = true;
  const ok = await save(app, name, true);
  app.busy = false;
  if (!ok) {
    app.edits.delete(name);
    showDirty(app);
    return;
  }
  switchVariant(app, name);
}

export async function removeVariant(app: AnimGenApp): Promise<void> {
  const name = app.current;
  if (
    name === DEFAULT_VARIANT ||
    !confirm(`Delete ${name}.json? Its exported PNGs stay.`)
  ) return;
  try {
    await deleteVariant(name);
  } catch (e) {
    return app.status(`Delete: ${(e as Error).message}`, "error");
  }
  delete app.state.variants[name];
  app.saved.delete(name);
  app.edits.delete(name);
  app.current = app.edits.has(DEFAULT_VARIANT)
    ? DEFAULT_VARIANT
    : [...app.edits.keys()][0] ?? DEFAULT_VARIANT;
  app.prefs.variant = app.current;
  selectPartById(app, app.part()?.id ?? "");
  app.savePrefs();
  renderAll(app);
  app.status(`Deleted ${name}.json.`);
}

export function revert(app: AnimGenApp): void {
  const stored = app.state.variants[app.current];
  if (!stored || !confirm(`Drop the changes of ${app.current}?`)) return;
  app.v = cloneVariant(stored);
  renderAll(app);
}

/** Replaces the edited variant with a JSON file (kept under the current name; saved on Save). */
export async function loadJson(app: AnimGenApp, file: File): Promise<void> {
  try {
    const v = normalizeVariant(JSON.parse(await file.text()), app.current);
    v.name = app.current;
    app.v = v;
    selectPartById(app, "");
    renderAll(app);
    app.status(`${file.name} loaded into ${app.current} (not saved yet).`);
  } catch (e) {
    app.status(`${file.name}: ${(e as Error).message}`, "error");
  }
}
