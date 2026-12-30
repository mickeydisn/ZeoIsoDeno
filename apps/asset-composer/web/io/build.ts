/// <reference lib="dom" />
/** Saving, and the server's config pipeline: forced renders, reports and events. */
import { errorText } from "../../../../libs/web/fsAccess.ts";
import {
  configClient,
  describeReports,
  type RunReport,
} from "../../../../libs/web/configClient.ts";
import { configKey } from "@iso-engine/config/relations.ts";
import { boot, leave, refreshMenu } from "../configs.ts";
import type { ComposerApp } from "../app.ts";

/** The store key of the open config ("asset-composer/<name>"). */
export function openKey(app: ComposerApp): string {
  return configKey("asset-composer", app.workspace.server ?? "");
}

/**
 * Saves the config, nothing else: the server's config pipeline renders the
 * PNG whose rows changed (all of them when `force`), removes the animations
 * no longer exported, then tells what reads them. Waits for it to report.
 * False when it failed.
 */
export async function saveAll(
  app: ComposerApp,
  force = false,
): Promise<boolean> {
  if (!app.workspace.writable) return false;
  clearTimeout(app.saveTimer);
  app.saveTimer = undefined;
  const name = app.workspace.configName;
  try {
    app.els.btnSave.disabled = true;
    app.els.btnForce.disabled = true;
    app.status(`Saving ${name}…`);
    await app.workspace.writeConfig(app.configText());
    app.markSaved();
    app.setDirty(false);
    app.status(
      `Saved ${name}; ${
        force
          ? "rendering every PNG again"
          : "the pipeline renders what changed"
      }…`,
    );
    const reports = await configClient.build(openKey(app), { force });
    app.status(
      `Saved ${name}: ${describeBuild(app, reports)}.`,
      buildFailed(app, reports) ? "error" : undefined,
    );
    return true;
  } catch (error) {
    app.status(`Save failed: ${errorText(error)}`, "error");
    return false;
  } finally {
    app.els.btnSave.disabled = !app.workspace.writable;
    app.els.btnForce.disabled = !app.workspace.writable;
  }
}

/** The files written for the open config, its issues and errors. */
export function describeBuild(app: ComposerApp, reports: RunReport[]): string {
  const key = openKey(app);
  const files = reports.flatMap((r) => r.built[key] ?? []);
  const issues = reports.flatMap((r) => r.issues[key] ?? []);
  const errors = reports.flatMap((
    r,
  ) => (r.errors[key] ? [r.errors[key]] : []));
  const others = describeReports(reports);
  const parts = [
    files.length
      ? `${files.length} PNG written or removed (${
        files.map((f) => f.split("/").pop()).join(", ")
      })`
      : "no PNG changed",
  ];
  if (issues.length) parts.push(issues.join("; "));
  if (errors.length) parts.push(errors.join("; "));
  return `${parts.join(" · ")} [run: ${others}]`;
}

export function buildFailed(app: ComposerApp, reports: RunReport[]): boolean {
  const key = openKey(app);
  return reports.some((r) => r.errors[key] || r.issues[key]?.length);
}

/** Has the server render again every PNG of every config of iso-config/asset-composer/. */
export async function forceAll(app: ComposerApp): Promise<void> {
  const names = app.menuData.configs.map((c) => c.name);
  if (app.forcing || !names.length) return;
  if (
    !confirm(
      `Render again every PNG of ${names.length} configs (${
        names.join(", ")
      })?`,
    )
  ) return;
  if (!(await leave(app, "Force all"))) return;
  app.forcing = true;
  app.els.btnForceAll.disabled = true;
  const failed: string[] = [];
  let files = 0;
  try {
    for (const [i, name] of names.entries()) {
      app.status(`Force all: ${name} (${i + 1}/${names.length})…`);
      const key = configKey("asset-composer", name);
      const reports = await configClient.build(key, { force: true });
      files += reports.reduce((n, r) => n + (r.built[key]?.length ?? 0), 0);
      if (reports.some((r) => r.errors[key])) failed.push(name);
    }
  } catch (error) {
    failed.push(errorText(error));
  } finally {
    app.forcing = false;
    await refreshMenu(app);
  }
  app.status(
    failed.length
      ? `Force all: failed for ${failed.join(", ")}.`
      : `Force all: ${names.length} configs rendered again, ${files} PNG written.`,
    failed.length ? "error" : undefined,
  );
}

/**
 * The pipeline's events: what the open config reads was rebuilt (its
 * sheets are read again), or another page changed it (read again); both
 * wait while app page has unsaved changes.
 */
export function listenToPipeline(app: ComposerApp): void {
  configClient.onSettled({ affecting: "asset-composer" }, (changes) => {
    const open = app.workspace.server;
    if (!open || app.forcing) return;
    const mine = changes.filter((c) =>
      c.kind === "resync" ||
      (c.domain === "asset-composer" && c.name === open &&
        (c.kind === "put" || c.kind === "delete")) ||
      (c.domain === "asset-sheet-editor" && c.kind === "build" &&
        !!c.files?.length && c.name === app.sourceDir())
    );
    if (!mine.length) return;
    if (app.dirty) {
      app.status(
        `${app.workspace.configName} or its sheets changed elsewhere: Reload to see it (drops the unsaved changes).`,
        "error",
      );
      return;
    }
    void app.flushSave().then(() => boot(app)).then(() =>
      app.status(
        `${app.workspace.configName}: read again (changed elsewhere).`,
      )
    );
  }, { others: true });
  configClient.on({ domain: "asset-composer" }, (c) => {
    if (c.name !== app.workspace.server || c.kind !== "error") return;
    app.status(`${app.workspace.configName}: ${c.error}`, "error");
  });
}
