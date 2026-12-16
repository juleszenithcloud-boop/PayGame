"use client";

import { LogOut } from "lucide-react";
import { useAdminApi } from "./use-api";

export function LogoutButton() {
  const { call, busy, router } = useAdminApi();
  return (
    <button
      type="button"
      disabled={busy}
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50"
      onClick={async () => {
        await call("logout", "POST", undefined, false);
        router.replace("/admin/login");
        router.refresh();
      }}
    >
      <LogOut className="size-4" aria-hidden /> Déconnexion
    </button>
  );
}
