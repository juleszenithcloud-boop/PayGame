import * as React from "react";
import { cn } from "@/lib/utils";

type Div = React.HTMLAttributes<HTMLDivElement>;

export const Card = ({ className, ...p }: Div) => <div className={cn("surface-glow rounded-2xl border border-border bg-card/80 backdrop-blur-sm transition-colors hover:border-white/15", className)} {...p} />;
export const CardHeader = ({ className, ...p }: Div) => <div className={cn("flex flex-col gap-1 p-5 pb-0", className)} {...p} />;
export const CardTitle = ({ className, ...p }: React.HTMLAttributes<HTMLHeadingElement>) => (
  <h2 className={cn("flex items-center gap-2 font-heading text-base font-bold text-accent [&_svg]:size-4 [&_svg]:text-primary", className)} {...p} />
);
export const CardDescription = ({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p className={cn("text-sm text-muted-foreground", className)} {...p} />
);
export const CardContent = ({ className, ...p }: Div) => <div className={cn("p-5", className)} {...p} />;
