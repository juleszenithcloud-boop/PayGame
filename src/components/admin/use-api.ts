"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface Failure {
  message?: string;
  issues?: { path: (string | number)[]; message: string }[];
}

/** Appelle /api/admin/*, expose l'erreur et rafraîchit la page serveur en cas de succès. */
export function useApi() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call<T = Record<string, unknown>>(path: string, method: string, body?: unknown, refresh = true): Promise<T | null> {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/${path}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as T & Failure;
      if (!res.ok) {
        setError(data.issues?.length ? data.issues.map((i) => `${i.path.join(".")} : ${i.message}`).join(" · ") : (data.message ?? "Erreur inattendue"));
        return null;
      }
      if (refresh) router.refresh();
      return data;
    } catch {
      setError("Serveur injoignable");
      return null;
    } finally {
      setBusy(false);
    }
  }

  return { call, busy, error, router };
}
