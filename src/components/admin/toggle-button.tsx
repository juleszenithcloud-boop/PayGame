"use client";

import { btnGhost } from "./ui";
import { useAdminApi } from "./use-api";

/** Active / désactive un code (coupon ou créateur). */
export function ToggleButton({ endpoint, active }: { endpoint: string; active: boolean }) {
  const { call, busy } = useAdminApi();
  return (
    <button type="button" disabled={busy} className={btnGhost} onClick={() => call(endpoint, "PATCH", { active: !active })}>
      {active ? "Désactiver" : "Activer"}
    </button>
  );
}
