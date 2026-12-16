import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const field =
  "w-full rounded-lg border border-input bg-black/30 text-sm text-foreground shadow-xs transition-colors placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-50";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(field, "h-10 px-3", className)} {...p} />
));
Input.displayName = "Input";

export const Textarea = ({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea className={cn(field, "px-3 py-2", className)} {...p} />
);

/** Liste déroulante native habillée : accessible, compatible formulaires GET, confortable sur mobile. */
export const Select = ({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <div className="relative">
    <select className={cn(field, "h-10 appearance-none pl-3 pr-9", className)} {...p}>
      {children}
    </select>
    <ChevronDown className="pointer-events-none absolute right-3 top-3 size-4 text-muted-foreground" aria-hidden />
  </div>
);

export const Label = ({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label className={cn("mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground", className)} {...p} />
);

export const Checkbox = ({ className, ...p }: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input type="checkbox" className={cn("size-4 rounded border-input accent-[#4070FF]", className)} {...p} />
);
