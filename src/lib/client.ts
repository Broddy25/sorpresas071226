/** fetch JSON; si la sesión expiró, vuelve al login. */
export async function api<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  if (r.status === 401 && !url.startsWith("/api/auth")) {
    window.location.href = "/login";
    throw new Error("Sesión expirada");
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: string }).error || "Ocurrió un error");
  return j as T;
}
export const post = <T,>(url: string, body: unknown) => api<T>(url, { method: "POST", body: JSON.stringify(body) });
export const inp = "w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100";
export const lbl = "text-xs font-bold tracking-wide text-stone-600";
