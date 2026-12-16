import { Gamepad2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ inverted, className }: { inverted?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-heading text-lg font-bold", "text-accent", className)}>
      <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-primary to-violet text-white shadow-glow">
        <Gamepad2 className="size-4" aria-hidden />
      </span>
      <span>
        Pay<span className={"text-secondary"}>Game</span>
      </span>
    </span>
  );
}
