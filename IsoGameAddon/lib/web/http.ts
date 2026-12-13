/// <reference lib="dom" />
/**
 * fetch() helpers shared by the apps' API clients (web/api.ts).
 * Every app server answers errors as `{ error: "message" }` (configFiles.ts):
 * the helpers throw that message so the UI can show it as is.
 */

/** Init of a request with a JSON body (`body` is stringified unless already a string). */
export function jsonBody(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  };
}

/** Throws the server's `{ error }` message (else the HTTP status) when `res` is not ok. */
export async function okOrThrow(res: Response): Promise<Response> {
  if (res.ok) return res;
  const body = await res.json().catch(() => null) as { error?: string } | null;
  throw new Error(body?.error ?? `${res.status} ${res.statusText}`.trim());
}

/** fetch() then the JSON answer (`{}` when the body is not JSON); throws on an HTTP error. */
export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await okOrThrow(await fetch(url, init));
  return await res.json().catch(() => ({})) as T;
}

/**
 * Decoded images, fetched once each by URL (until clear()). A failed load is
 * forgotten, so the next get() tries again.
 */
export class BitmapCache {
  private readonly bitmaps = new Map<string, Promise<ImageBitmap>>();

  get(url: string): Promise<ImageBitmap> {
    let bitmap = this.bitmaps.get(url);
    if (!bitmap) {
      bitmap = fetch(url).then(okOrThrow).then(async (r) => createImageBitmap(await r.blob()));
      bitmap.catch(() => this.bitmaps.delete(url));
      this.bitmaps.set(url, bitmap);
    }
    return bitmap;
  }

  clear(): void {
    for (const bitmap of this.bitmaps.values()) void bitmap.then((b) => b.close(), () => {});
    this.bitmaps.clear();
  }
}
