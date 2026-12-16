"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdminApi } from "./use-api";

export function RetryButton({ jobId, iconOnly }: { jobId: string; iconOnly?: boolean }) {
  const { call, busy, error } = useAdminApi();
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button size={iconOnly ? "icon" : "sm"} variant="outline" aria-label="Relancer la livraison" title="Relancer la livraison" disabled={busy} onClick={() => call(`jobs/${jobId}/retry`, "POST")}>
        <RotateCcw />{!iconOnly && (busy ? " …" : " Relancer")}
      </Button>
      {error && <span className="text-xs text-red-400">{error}</span>}
    </span>
  );
}
