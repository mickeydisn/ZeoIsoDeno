/**
 * Shared helpers of the browser trials (`essai/*.ts`): start Edge without a window, wait, check, and a final summary.
 * A trial that finds a problem ends with exit code 1, so `all.ts` (and a human) can tell at once.
 */
import puppeteer from "npm:puppeteer-core@23";

/** Where Edge is installed (change it here if yours is elsewhere, or set the EDGE_PATH variable). */
const EDGE = Deno.env.get("EDGE_PATH") ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";

/** Starts Edge without a window, with the graphics card on (the 3D needs it). */
export function launch() {
  return puppeteer.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
}

/** Waits `ms` milliseconds. */
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Counts the checks. `check(name, ok, info)` prints OK or RATE; `fail()` counts a problem found elsewhere
 * (an error of the page); `finish()` prints the summary and sets the exit code.
 */
export function checker(tag = "") {
  let bad = 0;
  const prefix = tag ? `[${tag}] ` : "";
  return {
    check(name: string, ok: boolean, info: unknown = "") {
      if (!ok) bad++;
      console.log(ok ? "OK  " : "RATE", prefix + name, typeof info === "string" ? info : JSON.stringify(info));
    },
    fail() {
      bad++;
    },
    failed: () => bad,
    /** The verdict comes when the trial ends normally: a trial stopped by an error never says that all is well. */
    finish() {
      addEventListener("unload", () => console.log(bad ? `${prefix}${bad} RATE` : `${prefix}TOUT EST BON`));
      if (bad) Deno.exitCode = 1;
    },
  };
}
