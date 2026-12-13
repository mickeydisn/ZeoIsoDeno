/** fetch() wrappers of the API of configFiles.ts. */

const API = "./api";

export interface BuildingType {
  id: string;
  name: string;
}

export interface ServerState {
  configs: Record<string, string>;
  buildingTypes: BuildingType[];
}

async function answer<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `${res.status} ${res.statusText}`);
  return body as T;
}

export async function fetchState(): Promise<ServerState> {
  return answer(await fetch(`${API}/state`, { cache: "no-store" }));
}

/** Saves `text`; `create` refuses to replace an existing file. Returns the text written. */
export async function saveConfig(name: string, text: string, create = false): Promise<string> {
  const res = await fetch(`${API}/configs/${encodeURIComponent(name)}${create ? "?new=1" : ""}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: text,
  });
  return (await answer<{ text: string }>(res)).text;
}

export async function deleteConfig(name: string): Promise<void> {
  await answer(await fetch(`${API}/configs/${encodeURIComponent(name)}`, { method: "DELETE" }));
}
