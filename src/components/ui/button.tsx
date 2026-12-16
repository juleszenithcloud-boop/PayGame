import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-white shadow-[0_0_0_1px_hsl(226_100%_70%/0.5)_inset,0_8px_20px_-8px_hsl(226_100%_62%/0.8)] hover:bg-[hsl(226_100%_67%)]",
        secondary: "bg-secondary text-secondary-foreground shadow-glow-amber hover:bg-[hsl(38_95%_58%)]",
        accent: "bg-white text-accent-foreground hover:bg-white/90",
        outline: "border border-input bg-white/[0.03] text-foreground hover:border-white/25 hover:bg-white/[0.07]",
        ghost: "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
        destructive: "border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: { default: "h-10 px-4", sm: "h-8 px-3 text-xs", lg: "h-12 px-6 text-base", icon: "size-9" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  // Jamais de soumission implicite : un bouton ne soumet que si type="submit" est demandé.
  const type = asChild ? props.type : (props.type ?? "button");
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} type={type} />;
});
Button.displayName = "Button";
