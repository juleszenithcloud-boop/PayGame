"use client";

import { btnGhost } from "./ui";
import { useAdminApi } from "./use-api";

export function LogoutButton() {
  const { call, busy, router } = useAdminApi();
  return (
    <button
      type="button"
      disabled={busy}
      className={btnGhost}
      onClick={async () => {
        await call("logout", "POST", undefined, false);
        router.replace("/admin/login");
        router.refresh();
      }}
    >
      Déconnexion
    </button>
  );
}
