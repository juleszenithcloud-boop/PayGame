"use client";

import { CircleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface ApiFailure {
  message?: string;
  issues?: { path: (string | number)[]; message: string }[];
}

/** Appelle /api/admin/*, expose l'état d'erreur et rafraîchit la page serveur en cas de succès. */
export function useAdminApi() {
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
      const data = (await res.json().catch(() => ({}))) as T & ApiFailure;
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

  return { call, busy, error, setError, router };
}

export function ErrorLine({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      {error}
    </p>
  ) : null;
}
