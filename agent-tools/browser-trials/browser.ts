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
export const launchBrowser = ({ gpu, args = [], ...rest }: LaunchOptions = {}) =>
  puppeteer.launch({ executablePath: browserPath(), headless: true, ...rest, args: [...(gpu ? GPU : []), ...args] });

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
