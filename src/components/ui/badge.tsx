import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wide [&_svg]:size-3", {
  variants: {
    variant: {
      default: "border-primary/40 bg-primary/15 text-blue-300",
      success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
      warning: "border-amber-500/30 bg-amber-500/10 text-amber-300",
      danger: "border-red-500/30 bg-red-500/10 text-red-300",
      neutral: "border-white/10 bg-white/[0.05] text-muted-foreground",
      plum: "border-violet/40 bg-violet/15 text-violet",
    },
  },
  defaultVariants: { variant: "neutral" },
});

export type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>;

export const Badge = ({ className, variant, ...p }: BadgeProps) => <span className={cn(badgeVariants({ variant }), className)} {...p} />;
