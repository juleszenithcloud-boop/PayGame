export const input =
  "w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";
export const label = "mb-1 block text-xs font-medium text-foreground";
export const btnPrimary =
  "rounded-md bg-primary px-4 py-2 font-heading text-sm font-semibold text-primary-foreground transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50";
export const btnAmber =
  "rounded-md bg-secondary px-4 py-2 font-heading text-sm font-semibold text-secondary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";
export const btnGhost =
  "rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted disabled:opacity-50";
export const btnDanger =
  "rounded-md border border-destructive px-3 py-1.5 text-xs font-medium text-destructive transition hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50";
export const card = "rounded-lg border border-border bg-card p-5";
export const sectionTitle = "mb-4 border-b-2 border-primary pb-2 font-heading text-xl font-bold text-accent";

export const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-muted text-muted-foreground",
  PAID: "bg-primary/10 text-primary",
  DELIVERED: "bg-primary text-primary-foreground",
  PARTIALLY_DELIVERED: "bg-secondary text-secondary-foreground",
  REFUNDED: "bg-accent text-accent-foreground",
  DISPUTED: "bg-destructive text-destructive-foreground",
  QUEUED: "bg-muted text-muted-foreground",
  IN_PROGRESS: "bg-primary/10 text-primary",
  FAILED: "bg-destructive text-destructive-foreground",
};
