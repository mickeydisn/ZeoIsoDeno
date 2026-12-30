/// <reference lib="dom" />
/** Animation Variants: the variant files (switch, save, new, copy, delete, revert, load a JSON). */
import {
  cloneVariant,
  DEFAULT_VARIANT,
  defaultVariant,
  normalizeVariant,
} from "@iso-engine/generator/anim/model.ts";
import type { Variant } from "@iso-engine/generator/anim/types.ts";
import { ANIM_CONF_DIR, ASSET_CONF_NAME } from "@iso-engine/config/paths.ts";
import { configFileActions } from "../../../libs/web/configEditor.ts";
import { deleteVariant, saveVariant } from "./api.ts";
import { renderAll, selectPartById, showDirty } from "./panels.ts";
import { type AnimGenApp } from "./app.ts";

// ------------------------------------------------------------ variants

/** A variant as edited, and its stored text ("" = never saved). */
export interface VariantDoc {
  conf: Variant;
  problems: string[];
  saved: string;
}

export const docOf = (v: Variant, saved = JSON.stringify(v)): VariantDoc => ({ conf: cloneVariant(v), problems: [], saved });

export const isDocDirty = (doc: VariantDoc): boolean => doc.saved !== JSON.stringify(doc.conf);

/** Shows another variant; its edits (and the ones of this one) are kept. */
export function switchVariant(app: AnimGenApp, name: string): void {
  // a deleted default.json: the first one left
  if (!app.configs.has(name)) name = [...app.configs.keys()][0] ?? DEFAULT_VARIANT;
  if (name === app.current) return;
  const partId = (app.configs.has(app.current) ? app.part()?.id : app.configs.get(name)?.conf.parts[app.selected]?.id) ?? "";
  app.current = name;
  app.prefs.variant = name;
  selectPartById(app, partId);
  app.savePrefs();
  renderAll(app);
}

/** The file actions of the variants (libs/web/configEditor.ts), one at a time. */
export function variantFiles(app: AnimGenApp) {
  const actions = configFileActions<Variant, VariantDoc>({
    dir: `${ANIM_CONF_DIR}/`,
    file: (name) => `${name}.json`,
    template: DEFAULT_VARIANT,
    savedAs: "file",
    noun: "variant",
    asks: {
      reload: "Drop the unsaved changes of every variant and read the files again?",
      copy: (name) => ["Name of the copy", `${name}-2`],
      delete: (name) => `Delete ${name}.json? Its exported PNGs stay.`,
      revert: (name) => `Drop the changes of ${name}?`,
    },
    say: (text, kind) => app.status(text, kind),
    get configs() {
      return app.configs;
    },
    set configs(all) {
      app.configs = all;
    },
    get currentName() {
      return app.current;
    },
    isDirty: isDocDirty,
    isValidName: (name) => ASSET_CONF_NAME.test(name),
    uniqueName: (base) => base,
    fresh: { question: "Name of the new variant", suggestion: "hero", conf: defaultVariant },
    async write(name, doc) {
      const sent = JSON.stringify(doc.conf);
      const { saved, variant } = await saveVariant(doc.conf);
      doc.saved = JSON.stringify(variant);
      // Edits made while saving stay; otherwise take the stored form.
      if (JSON.stringify(app.configs.get(name)?.conf) === sent) doc.conf = cloneVariant(variant);
      return `Saved ${saved}`;
    },
    add: async (name, conf) => docOf((await saveVariant({ ...conf, name }, true)).variant),
    saved: (doc) => docOf(JSON.parse(doc.saved)),
    erase: async (name) => void await deleteVariant(name),
    saveLabel: (name) => `${name}.json`,
    open: (name) => switchVariant(app, name),
    load: () => app.load(),
    renderInspector: () => renderAll(app),
    afterEdit: () => {},
  });
  const alone = (job: () => unknown) => async () => {
    if (app.busy) return;
    app.busy = true;
    showDirty(app);
    await job();
    app.busy = false;
    renderAll(app);
  };
  return {
    ...actions,
    save: async () => {
      if (app.isDirty()) await alone(actions.save)();
      return true;
    },
    saveAll: alone(actions.saveAll),
    newConfig: alone(actions.newConfig),
    duplicate: alone(actions.duplicate),
    remove: alone(actions.remove),
  };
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
