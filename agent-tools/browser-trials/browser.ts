/**
 * The browser of the trials, shared: finds an installed Chrome or Edge (EDGE_PATH wins) and launches it headless.
 * Command: imported by the trials, nothing to run. Output: a puppeteer browser.
 */
import puppeteer from "npm:puppeteer-core@23";

const OS = Deno.build.os, env = (name: string) => Deno.env.get(name) ?? "";
const PLACES = OS === "windows"
  ? ["ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"].flatMap((v) => [`${env(v)}/Microsoft/Edge/Application/msedge.exe`, `${env(v)}/Google/Chrome/Application/chrome.exe`])
  : OS === "darwin"
  ? ["Google Chrome", "Microsoft Edge", "Chromium"].map((n) => `/Applications/${n}.app/Contents/MacOS/${n}`)
  : ["google-chrome", "microsoft-edge", "chromium", "chromium-browser"].map((n) => `/usr/bin/${n}`);

export function browserPath(): string {
  const found = env("EDGE_PATH") || PLACES.find((p) => {
    try {
      return Deno.statSync(p).isFile;
    } catch {
      return false;
    }
  });
  if (!found) throw new Error("no Chrome or Edge found: set EDGE_PATH");
  return found;
}

/** Flags that give the headless browser the real GPU of this system. */
export const GPU = [...(OS === "windows" ? ["--use-angle=d3d11"] : OS === "darwin" ? ["--use-angle=metal"] : []), "--enable-gpu", "--ignore-gpu-blocklist"];

export type LaunchOptions = NonNullable<Parameters<typeof puppeteer.launch>[0]> & { gpu?: boolean };
export async function launchBrowser({ gpu, args = [], ...rest }: LaunchOptions = {}) {
  const browser = await puppeteer.launch({ executablePath: browserPath(), headless: true, ...rest, args: [...(gpu ? GPU : []), ...args] });
  const pid = browser.process()?.pid, profile = browser.process()?.spawnargs.find((a) => a.startsWith("--user-data-dir="))?.split("=")[1];
  if (pid && profile) guard(pid, profile);
  return browser;
}

/**
 * Closes the browser once this script is gone, however it ended (even kill -9), and removes its throwaway profile.
 * $1 script, $2 browser, $3 profile. The profile must still be in the command of $2, or its number was given to another program.
 */
const GUARD = `trap '' INT TERM HUP
ours() { ps -ww -o command= -p "$2" | grep -qF -- "$3"; }
while kill -0 "$1" 2>/dev/null; do kill -0 "$2" 2>/dev/null || exit 0; sleep 2; done
ours "$@" && kill "$2"; sleep 3; ours "$@" && kill -9 "$2"
case "$3" in */puppeteer_dev_chrome_profile-*) sleep 1; rm -rf "$3";; esac`;

function guard(pid: number, profile: string): void {
  if (OS === "windows") return;
  new Deno.Command("/bin/sh", { args: ["-c", GUARD, "guard", `${Deno.pid}`, `${pid}`, profile], stdin: "null", stdout: "null", stderr: "null", detached: true }).spawn().unref();
}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
