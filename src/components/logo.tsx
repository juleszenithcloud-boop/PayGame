import { Gamepad2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ inverted, className }: { inverted?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-heading text-lg font-bold", inverted ? "text-white" : "text-accent", className)}>
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-white">
        <Gamepad2 className="size-4" aria-hidden />
      </span>
      <span>
        Pay<span className={inverted ? "text-amber-400" : "text-primary"}>Game</span>
      </span>
    </span>
  );
}
