import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** Badge neutre : la couleur ne sert qu'au point d'état. */
const badgeVariants = cva("inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-border px-2 py-0.5 text-xs font-medium [&_svg]:size-3", {
  variants: {
    variant: {
      default: "text-foreground",
      success: "text-foreground",
      warning: "text-foreground",
      danger: "text-foreground",
      neutral: "text-muted-foreground",
      plum: "text-muted-foreground",
    },
  },
  defaultVariants: { variant: "neutral" },
});

export type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>;

export const Badge = ({ className, variant, ...p }: BadgeProps) => <span className={cn(badgeVariants({ variant }), className)} {...p} />;
