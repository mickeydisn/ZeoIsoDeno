/** The calls of the page to its server; a refusal is thrown with its words. */
export async function get<T>(path: string): Promise<T> {
  return read<T>(await fetch(`./api/${path}`));
}
export async function post<T>(path: string, body: unknown = {}): Promise<T> {
  return read<T>(await fetch(`./api/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
}
async function read<T>(r: Response): Promise<T> {
  const text = await r.text(), data = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error(data?.error ?? `erreur ${r.status}`);
  return data as T;
}
