import { useCallback, useEffect, useState } from "react";
import { keycloak } from "./keycloak";

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (keycloak.authenticated) {
    try {
      await keycloak.updateToken(30);
      headers.Authorization = `Bearer ${keycloak.token}`;
    } catch {
      keycloak.clearToken();
    }
  }
  const response = await fetch(`/api${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error ?? "Сервер не отвечает, попробуйте позже");
  return data as T;
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : "Ошибка запроса");

export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (path === null) return;
    let stale = false;
    api<T>(path).then(
      data => !stale && setState({ path, data }),
      e => !stale && setState({ path, error: errorText(e) }),
    );
    return () => {
      stale = true;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion(v => v + 1), []);
  const current = state.path === path ? state : undefined;
  return { data: current?.data, error: current?.error, reload };
}
