/** fetch del panel: JSON de ida y vuelta y el mensaje de error del servidor. */
export async function pedir<T = unknown>(url: string, method = "GET", body?: unknown): Promise<T> {
  const r = await fetch(url, { method, headers: body === undefined ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((datos as { error?: string }).error || `HTTP ${r.status}`);
  return datos as T;
}
