"use client";

import { btnGhost } from "./ui";
import { useAdminApi } from "./use-api";

export function RetryButton({ jobId }: { jobId: string }) {
  const { call, busy, error } = useAdminApi();
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button type="button" disabled={busy} className={btnGhost} onClick={() => call(`jobs/${jobId}/retry`, "POST")}>
        {busy ? "…" : "Relancer"}
      </button>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </span>
  );
}
