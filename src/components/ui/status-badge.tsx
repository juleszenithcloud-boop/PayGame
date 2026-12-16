import { Badge, type BadgeProps } from "./badge";

const STATUS: Record<string, [string, BadgeProps["variant"]]> = {
  PENDING: ["En attente", "warning"],
  PAID: ["Payée", "success"],
  DELIVERED: ["Livrée", "success"],
  PARTIALLY_DELIVERED: ["Partielle", "warning"],
  REFUNDED: ["Remboursée", "plum"],
  DISPUTED: ["Litige", "danger"],
  QUEUED: ["En file", "warning"],
  SENDING: ["Envoi", "default"],
  IN_PROGRESS: ["En cours", "default"],
  FAILED: ["Échec", "danger"],
};

export function StatusBadge({ status }: { status: string }) {
  const [label, variant] = STATUS[status] ?? [status, "neutral" as const];
  return (
    <Badge variant={variant} title={status}>
      <span className="size-1.5 rounded-full bg-current shadow-[0_0_6px_currentColor]" aria-hidden />
      {label}
    </Badge>
  );
}
