/// <reference lib="dom" />
/**
 * The config files of an editor page that keeps them all loaded: use it for Save, Save all, Revert, Reload, New,
 * Duplicate, Rename, Delete, the first one to open and its name in the address. The app says how one is read and written.
 */

export interface EditorDoc<Conf> {
  conf: Conf;
  problems: string[];
}

export interface ConfigEditor<Conf, Doc extends EditorDoc<Conf>> {
  /** Where the files are: "iso-config/<app>/". */
  dir: string;
  /** What `name` stands for there: "name.json" or "name/". */
  file(name: string): string;
  /** The config that is never renamed nor deleted, listed first. */
  template: string;
  /** "file" or "files", for Revert. */
  savedAs: string;
  /** What one is called in "Saved 2 configs" (default "config"). */
  noun?: string;
  /** The questions of an app that asks them in its own words (null from `revert`: no question). */
  asks?: { reload?: string; copy?(name: string): [question: string, suggestion: string]; delete?(name: string): string; revert?(name: string): string };
  say(text: string, kind?: "error"): void;
  configs: Map<string, Doc>;
  readonly currentName: string;
  isDirty(doc: Doc): boolean;
  isValidName(name: string): boolean;
  uniqueName(base: string, taken: Iterable<string>): string;
  /** A new config: what to ask, the name suggested and its values. */
  fresh: { question: string; suggestion: string; conf(name: string): Conf };
  /** Writes `doc` and marks it saved; returns the status line. Throws what the server says. */
  write(name: string, doc: Doc): Promise<string>;
  /** Writes a new config (fails if it exists) and returns it loaded. */
  add(name: string, conf: Conf): Promise<Doc>;
  /** The doc as last saved, read again. */
  saved(doc: Doc): Doc;
  /** Deletes the file(s) of `name`. */
  erase(name: string): Promise<void>;
  /** Text of a failed save: "<this> not saved". */
  saveLabel(name: string): string;
  open(name: string): void;
  load(): Promise<unknown>;
  renderInspector(): void;
  afterEdit(): void;
}

/** The config to open: the address's, else the last one, else the template, else the first. */
export function pickName(
  configs: ReadonlyMap<string, unknown>,
  current: string,
  template: string,
): string | undefined {
  const fromHash = decodeURIComponent(location.hash.slice(1));
  return [fromHash, current, template].find((n) => n && configs.has(n)) ??
    [...configs.keys()][0];
}

/** The status line after reading every config. */
export function readMessage(configs: ReadonlyMap<string, { problems: string[] }>): string {
  const fixed = [...configs.entries()].filter(([, c]) => c.problems.length).map(([n]) => n);
  return `${configs.size} config${configs.size === 1 ? "" : "s"} read` +
    (fixed.length ? ` · fixed when read (save to keep): ${fixed.join(", ")}` : "");
}

/** Reads every config with `read` and opens one; says what was read, or why nothing was. */
export async function loadDocs<Conf, Doc extends EditorDoc<Conf>>(app: ConfigEditor<Conf, Doc>, read: () => Promise<Map<string, Doc>>): Promise<void> {
  app.say(`Loading ${app.dir}…`);
  try {
    app.configs = await read();
    const name = pickName(app.configs, app.currentName, app.template);
    app.say(readMessage(app.configs));
    if (name) app.open(name);
  } catch (e) {
    app.say(`Could not read the configs: ${(e as Error).message}`, "error");
  }
}

/** Binds the file buttons the page has to their actions. */
export function bindFileButtons(files: ReturnType<typeof configFileActions>): void {
  const buttons: Record<string, () => unknown> = {
    btnNew: files.newConfig,
    btnDuplicate: files.duplicate,
    btnRename: files.rename,
    btnDelete: files.remove,
    btnSave: () => files.save(),
    btnSaveAll: files.saveAll,
    btnRevert: files.revert,
    btnReload: files.reload,
  };
  for (const [id, run] of Object.entries(buttons)) document.getElementById(id)?.addEventListener("click", () => void run());
}

/** Puts the open config's name in the address. */
export function showInHash(name: string): void {
  if (location.hash.slice(1) !== encodeURIComponent(name)) {
    history.replaceState(null, "", `#${encodeURIComponent(name)}`);
  }
}

/** Opens the config the address names when it changes. */
export function followHash<Conf, Doc extends EditorDoc<Conf>>(app: ConfigEditor<Conf, Doc>): void {
  window.addEventListener("hashchange", () => {
    const name = decodeURIComponent(location.hash.slice(1));
    if (name && name !== app.currentName && app.configs.has(name)) app.open(name);
  });
}

export function configFileActions<Conf, Doc extends EditorDoc<Conf>>(app: ConfigEditor<Conf, Doc>) {
  const current = () => app.configs.get(app.currentName);
  const anyDirty = () => [...app.configs.values()].some((c) => app.isDirty(c));
  const say = (text: string, kind?: "error") => app.say(text, kind);
  const noun = app.noun ?? "config";

  async function save(name = app.currentName): Promise<boolean> {
    const c = app.configs.get(name);
    if (!c) return false;
    try {
      const done = await app.write(name, c);
      c.problems = [];
      say(done);
      if (name === app.currentName) app.renderInspector();
      app.afterEdit();
      return true;
    } catch (e) {
      say(`${app.saveLabel(name)} not saved: ${(e as Error).message}`, "error");
      return false;
    }
  }

  function askName(question: string, suggestion: string): string | null {
    const raw = prompt(question, app.uniqueName(suggestion, app.configs.keys()));
    if (raw === null) return null;
    const name = raw.trim();
    if (!app.isValidName(name)) {
      say(`"${name}": letters, digits, _ and - only (64 at most)`, "error");
      return null;
    }
    if (app.configs.has(name)) {
      say(`${app.file(name)} already exists`, "error");
      return null;
    }
    return name;
  }

  /** Writes a new config with `conf` and opens it. */
  async function create(name: string, conf: Conf, what: string): Promise<boolean> {
    try {
      app.configs.set(name, await app.add(name, conf));
      app.configs = new Map(
        [...app.configs.entries()].sort(([a], [b]) => a === app.template ? -1 : b === app.template ? 1 : a.localeCompare(b)),
      );
      app.open(name);
      say(`${what} ${app.dir}${app.file(name)}`);
      return true;
    } catch (e) {
      say(`${app.file(name)} not created: ${(e as Error).message}`, "error");
      return false;
    }
  }

  return {
    save,

    async saveAll(): Promise<void> {
      const dirty = [...app.configs.entries()].filter(([, c]) => app.isDirty(c)).map(([n]) => n);
      let ok = 0;
      for (const name of dirty) if (await save(name)) ok++;
      if (ok === dirty.length) say(`Saved ${ok} ${noun}${ok === 1 ? "" : "s"}: ${dirty.join(", ")}`);
    },

    revert(): void {
      const c = current();
      if (!c || (app.asks?.revert && !confirm(app.asks.revert(app.currentName)))) return;
      const fresh = app.saved(c);
      c.conf = fresh.conf;
      c.problems = fresh.problems;
      app.renderInspector();
      app.afterEdit();
      say(`${app.currentName}: back to the saved ${app.savedAs}`);
    },

    async reload(): Promise<void> {
      if (anyDirty() && !confirm(app.asks?.reload ?? "Drop the unsaved changes and read the files again?")) return;
      await app.load();
    },

    async newConfig(): Promise<void> {
      const name = askName(app.fresh.question, app.fresh.suggestion);
      if (name) await create(name, app.fresh.conf(name), "Created");
    },

    async duplicate(): Promise<void> {
      const c = current();
      if (!c) return;
      const [question, suggestion] = app.asks?.copy?.(app.currentName) ?? [`Copy ${app.currentName} (with its unsaved changes) as:`, `${app.currentName}-copy`];
      const name = askName(question, suggestion);
      if (name) await create(name, structuredClone(c.conf), "Copied to");
    },

    async rename(): Promise<void> {
      const old = app.currentName;
      const c = current();
      if (!c || old === app.template) return;
      const name = askName(`New name for ${app.file(old)}:`, old);
      if (!name) return;
      if (!(await create(name, c.conf, `Renamed ${old} to`))) return;
      try {
        await app.erase(old);
        app.configs.delete(old);
        app.afterEdit();
      } catch (e) {
        say(`${app.file(name)} written, but ${app.file(old)} not deleted: ${(e as Error).message}`, "error");
      }
    },

    async remove(): Promise<void> {
      const name = app.currentName;
      if (name === app.template || !confirm(app.asks?.delete?.(name) ?? `Delete ${app.dir}${app.file(name)}?`)) return;
      try {
        await app.erase(name);
        app.configs.delete(name);
        app.open(app.template);
        say(`Deleted ${app.file(name)}`);
      } catch (e) {
        say(`${app.file(name)} not deleted: ${(e as Error).message}`, "error");
      }
    },
  };
}
