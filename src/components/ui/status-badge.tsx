import { Badge } from "./badge";

const DOT = { ok: "bg-emerald-500", wait: "bg-secondary", run: "bg-primary", bad: "bg-red-500", off: "bg-muted-foreground" };

const STATUS: Record<string, [string, keyof typeof DOT]> = {
  PENDING: ["En attente", "wait"],
  PAID: ["Payée", "ok"],
  DELIVERED: ["Livrée", "ok"],
  PARTIALLY_DELIVERED: ["Partielle", "wait"],
  REFUNDED: ["Remboursée", "off"],
  DISPUTED: ["Litige", "bad"],
  QUEUED: ["En file", "wait"],
  SENDING: ["Envoi", "run"],
  IN_PROGRESS: ["En cours", "run"],
  FAILED: ["Échec", "bad"],
};

export function StatusBadge({ status }: { status: string }) {
  const [label, tone] = STATUS[status] ?? [status, "off" as const];
  return (
    <Badge variant="default" title={status}>
      <span className={`size-1.5 rounded-full ${DOT[tone]}`} aria-hidden />
      {label}
    </Badge>
  );
}
