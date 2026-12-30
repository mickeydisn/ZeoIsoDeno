/**
 * ConfigPipeline: the store's reactions. When a config or a source image
 * changes, everything that reads it (@iso-engine/registry/configGraph.ts) is
 * brought up to date, in pipeline order, by the server, whoever made the
 * change and whatever app is open:
 *
 *   sheet saved -> its _fixed.png rendered -> the composer configs reading
 *   the folder export their PNG again -> the Asset Manager configs of those
 *   PNG are checked -> the maps using those assets are told (impact).
 *
 * The apps only push changes (config writes) and pull state; they hear what
 * happened as events of the store's bus (build, impact, error, run).
 *
 * A config is looked at when something it reads changed in this run: a
 * composer save that only changed the view renders nothing, so nothing
 * downstream moves. Runs are queued: changes made during a run start the
 * next one. A full run at start (`check()`) catches up with what changed
 * while the server was off.
 */
import {
  ASSET_GEN_DIRECTORY_PATH,
  CONF_DIR,
} from "@iso-engine/config/paths.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import { CONFIG_DOMAIN_IDS } from "@iso-engine/registry/domains.ts";
import {
  type ConfigGraph,
  type ConfigKey,
  configKey,
  type GraphEntry,
  parseKey,
} from "@iso-engine/config/relations.ts";
import { configGraph } from "@iso-engine/registry/configGraph.ts";
import type { ConfigChange, RunReport } from "@iso-engine/config/types.ts";
import { decodePng } from "@iso-engine/raster/png.ts";
import type { Raster } from "@iso-engine/raster/raster.ts";
import { type BuildContext, type Builder, BuildState } from "./builder.ts";
import type { ConfigStore } from "./store.ts";

/** Where the outputs' signatures are kept (not in git: a cache). */
export const BUILD_STATE_FILE = `${CONF_DIR}/.pipeline/builds.json`;

export type { RunReport };

export class ConfigPipeline {
  private graph: ConfigGraph | null = null;
  private entries: GraphEntry[] = [];
  private queue = new Map<ConfigKey, string>();
  /** The look at every config that is still reading files: its run is not queued yet. */
  private checking: Promise<void> | null = null;
  /** Queued keys whose outputs are all rebuilt (POST /api/config/build with force). */
  private forced = new Set<ConfigKey>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> | null = null;
  private state: BuildState | null = null;
  private readonly hashes = new Map<string, { stamp: string; hash: string }>();
  /** Issues of the last check of each config: a build event is sent when they change. */
  private readonly lastIssues = new Map<ConfigKey, string>();
  private imageWatcher: Deno.FsWatcher | null = null;
  private off: (() => void) | null = null;
  readonly history: RunReport[] = [];

  constructor(
    private readonly store: ConfigStore,
    private readonly builders: Partial<Record<string, Builder>>,
    private readonly delay = 150,
  ) {}

  get root(): string {
    return this.store.root;
  }

  // ---------- graph ----------

  /** The relations between every config (made again after a change). */
  async currentGraph(): Promise<ConfigGraph> {
    if (this.graph) return this.graph;
    const entries: GraphEntry[] = [];
    for (const domain of CONFIG_DOMAIN_IDS) {
      const { entries: list } = await this.store.readAll(domain);
      entries.push(
        ...list.map(({ domain, name, value }) => ({ domain, name, value })),
      );
    }
    this.entries = entries;
    return this.graph = configGraph(entries);
  }

  /** The configs that read the source images of folder `rel` (img/asset-gen/<dir>): their builders say so. */
  private readersOfFolder(rel: string): ConfigKey[] {
    const keys: ConfigKey[] = [];
    for (const e of this.entries) {
      if (this.builders[e.domain]?.sourceFolder?.(e.name, e.value) === rel) keys.push(configKey(e.domain, e.name));
    }
    return keys;
  }

  // ---------- start / stop ----------

  /**
   * Listens to the store and to the source images (img/asset-gen), then
   * checks everything once. Call once.
   */
  start(): void {
    if (this.off) return;
    this.off = this.store.bus.on({}, (c) => this.onChange(c));
    this.watchImages();
    this.check("startup");
  }

  stop(): void {
    this.off?.();
    this.off = null;
    this.imageWatcher?.close();
    this.imageWatcher = null;
    clearTimeout(this.timer);
  }

  private onChange(c: ConfigChange): void {
    if ((c.kind !== "put" && c.kind !== "delete") || !c.domain) return;
    const key = configKey(c.domain, c.name);
    // A deleted config: what read it is found in the graph from before.
    const before = c.kind === "delete" && this.graph
      ? this.graph.downstream(key)
      : [];
    this.graph = null;
    this.enqueue([key, ...before], key);
  }

  private watchImages(): void {
    const dir = `${this.root}/${cleanRel(ASSET_GEN_DIRECTORY_PATH)}`;
    try {
      this.imageWatcher = Deno.watchFs(dir, { recursive: true });
    } catch (error) {
      console.error(
        `config pipeline: cannot watch ${dir}:`,
        (error as Error).message,
      );
      return;
    }
    const real = Deno.realPathSync(this.root);
    const watcher = this.imageWatcher;
    void (async () => {
      for await (const event of watcher) {
        for (const raw of event.paths) {
          // Windows reports "D:\repo\img\…": compare with "/"
          const path = raw.replaceAll("\\", "/");
          const root = [this.root, real].map((r) => r.replaceAll("\\", "/")).find((r) => path.startsWith(r + "/"));
          if (!root) continue;
          const rel = path.slice(root.length + 1);
          const file = rel.slice(rel.lastIndexOf("/") + 1);
          // Our outputs and temporary files are not sources.
          if (
            !/\.png$/i.test(file) || file.startsWith(".") || Object.values(this.builders).some((b) => b?.isOutput?.(file))
          ) continue;
          await this.currentGraph();
          const folder = rel.slice(0, rel.lastIndexOf("/"));
          const keys = this.readersOfFolder(folder);
          if (keys.length) this.enqueue(keys, `image ${rel}`);
        }
      }
    })();
  }

  // ---------- runs ----------

  /** Looks at every config with a builder (and what reads it): catches up with changes made while off. */
  check(cause = "request"): void {
    this.checking = this.currentGraph().then((g) => {
      const keys = g.toJSON().nodes.filter((k) =>
        this.builders[parseKey(k).domain]?.kind === "image"
      );
      this.enqueue(keys, cause);
    }).catch((e) => console.error("config pipeline:", e)).finally(() => (this.checking = null));
  }

  /** Brings `keys` and everything downstream up to date (after `delay` ms, with the changes that come meanwhile). */
  enqueue(keys: ConfigKey[], cause: string, force = false): void {
    for (const k of keys) {
      if (!this.queue.has(k)) this.queue.set(k, cause);
      if (force) this.forced.add(k);
    }
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.drain(), this.delay);
  }

  /** Resolves when no check is reading, and no run is waiting or going. */
  async idle(): Promise<void> {
    while (this.checking || this.running || this.queue.size) {
      if (this.checking) await this.checking;
      else if (this.running) await this.running;
      else await new Promise((r) => setTimeout(r, this.delay + 10));
    }
  }

  private drain(): Promise<void> {
    if (this.running) return this.running;
    // Nothing waits (the last run already took it): with no await inside, `running` would be
    // cleared before it is set, and stay set for ever: idle() would spin and no run would start.
    if (!this.queue.size) return Promise.resolve();
    this.running = (async () => {
      try {
        while (this.queue.size) {
          const roots = new Map(this.queue);
          const forced = new Set(this.forced);
          this.queue.clear();
          this.forced.clear();
          const report = await this.run(roots, forced);
          this.history.unshift(report);
          this.history.length = Math.min(this.history.length, 20);
        }
      } finally {
        this.running = null;
      }
    })();
    return this.running;
  }

  private async loadState(): Promise<BuildState> {
    if (this.state) return this.state;
    try {
      const raw = JSON.parse(
        await Deno.readTextFile(`${this.root}/${BUILD_STATE_FILE}`),
      );
      this.state = new BuildState(raw?.outputs ?? {});
    } catch {
      this.state = new BuildState();
    }
    return this.state;
  }

  private async saveState(): Promise<void> {
    if (!this.state?.dirty) return;
    const path = `${this.root}/${BUILD_STATE_FILE}`;
    await Deno.mkdir(path.slice(0, path.lastIndexOf("/")), { recursive: true });
    const sorted = Object.fromEntries(
      Object.entries(this.state.outputs).sort(([a], [b]) => a.localeCompare(b)),
    );
    await Deno.writeTextFile(
      path,
      JSON.stringify({ version: 1, outputs: sorted }, null, 1) + "\n",
    );
    this.state.dirty = false;
  }

  private context(state: BuildState): BuildContext {
    const decoded = new Map<string, Promise<Raster>>();
    return {
      root: this.root,
      text: async (domain, name) => await this.store.text(domain, name) as string | null,
      state,
      configs: this.entries,
      hashFile: async (abs) => {
        const info = await Deno.stat(abs);
        const stamp = `${info.size}:${info.mtime?.getTime()}`;
        const known = this.hashes.get(abs);
        if (known?.stamp === stamp) return known.hash;
        const digest = await crypto.subtle.digest(
          "SHA-1",
          await Deno.readFile(abs),
        );
        const hash = Array.from(
          new Uint8Array(digest),
          (b) => b.toString(16).padStart(2, "0"),
        ).join("");
        this.hashes.set(abs, { stamp, hash });
        return hash;
      },
      decode: (abs) => {
        let image = decoded.get(abs);
        if (!image) {
          decoded.set(abs, image = Deno.readFile(abs).then(decodePng));
        }
        return image;
      },
    };
  }

  /**
   * One run: `roots` changed (key -> cause). Each config of their impact, in
   * pipeline order, is built or told, when something it reads changed.
   */
  private async run(
    roots: Map<ConfigKey, string>,
    forced = new Set<ConfigKey>(),
  ): Promise<RunReport> {
    const t0 = performance.now();
    const graph = await this.currentGraph();
    const state = await this.loadState();
    const ctx = this.context(state);
    const keys = [
      ...new Set([
        ...graph.impact(...roots.keys()),
        ...[...roots.keys()].filter((k) => !graph.has(k)),
      ]),
    ];
    const cause = [...new Set(roots.values())].join(", ");
    const report: RunReport = {
      cause,
      keys,
      built: {},
      issues: {},
      impacted: [],
      errors: {},
      ms: 0,
    };
    this.store.notify({
      kind: "run",
      domain: "",
      name: "",
      phase: "start",
      cause,
      keys,
    });
    /** Configs whose output (or meaning) changed in this run: what reads them must look. */
    const changed = new Set<ConfigKey>();
    // A root with no image (no builder, or a check) always counts as changed: mark it now, so a reader
    // that comes before it in pipeline order sees it too (a building reads its graph).
    for (const key of roots.keys()) {
      const b = this.builders[parseKey(key).domain];
      if (!b || b.kind === "check") changed.add(key);
    }
    for (const key of keys) {
      const { domain, name } = parseKey(key);
      const builder = this.builders[domain];
      const isRoot = roots.has(key);
      const upstreamChanged = [...(graph.reads.get(key) ?? [])].some((u) =>
        changed.has(u)
      );
      if (!isRoot && !upstreamChanged) continue;
      const why = roots.get(key) ??
        [...(graph.reads.get(key) ?? [])].find((u) => changed.has(u)) ?? cause;
      if (!builder) {
        // No builder: the config itself is the output. A root changed (its put was sent); a downstream one is told.
        changed.add(key);
        if (!isRoot) {
          report.impacted.push(key);
          this.store.notify({ kind: "impact", domain, name, cause: why });
        }
        continue;
      }
      try {
        const entry = graph.has(key)
          ? await this.store.read(domain, name).catch(() => null)
          : null;
        const result = await builder.build(
          forced.has(key) ? { ...ctx, force: true } : ctx,
          name,
          entry,
        );
        if (result.files.length) report.built[key] = result.files;
        if (result.issues.length) report.issues[key] = result.issues;
        const issueKey = JSON.stringify(result.issues);
        const issuesChanged = (this.lastIssues.get(key) ?? "[]") !== issueKey;
        this.lastIssues.set(key, issueKey);
        // An image config changes downstream only by its files; a checked config (and a root) by itself.
        const outputChanged = builder.kind === "image"
          ? result.files.length > 0
          : true;
        if (outputChanged) changed.add(key);
        if (
          result.files.length || issuesChanged ||
          (builder.kind === "check" && !isRoot)
        ) {
          this.store.notify({
            kind: "build",
            domain,
            name,
            cause: why,
            files: result.files,
            issues: result.issues,
          });
        }
      } catch (error) {
        report.errors[key] = (error as Error).message;
        this.store.notify({
          kind: "error",
          domain,
          name,
          cause: why,
          error: (error as Error).message,
        });
      }
    }
    await this.saveState().catch((e) =>
      console.error("config pipeline: cannot save the build state:", e)
    );
    report.ms = Math.round(performance.now() - t0);
    this.store.notify({
      kind: "run",
      domain: "",
      name: "",
      phase: "done",
      cause,
    });
    const built = Object.values(report.built).flat().length;
    if (built || report.impacted.length || Object.keys(report.errors).length) {
      console.log(
        `config pipeline (${cause}): ${built} file(s), ${report.impacted.length} impacted, ${
          Object.keys(report.errors).length
        } error(s), ${report.ms} ms`,
      );
    }
    return report;
  }
}
