"use client";

import { Button } from "@/components/ui/button";
import { useAdminApi } from "./use-api";

/** Active / désactive un code (coupon ou créateur). */
export function ToggleButton({ endpoint, active }: { endpoint: string; active: boolean }) {
  const { call, busy } = useAdminApi();
  return (
    <Button variant="outline" size="sm" disabled={busy} onClick={() => call(endpoint, "PATCH", { active: !active })}>
      {active ? "Désactiver" : "Activer"}
    </Button>
  );
}
