import { Gamepad2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ inverted, className }: { inverted?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-heading text-lg font-bold", "text-accent", className)}>
      <span className="grid size-8 place-items-center rounded-md bg-primary text-white">
        <Gamepad2 className="size-4" aria-hidden />
      </span>
      <span>
        Pay<span>Game</span>
      </span>
    </span>
  );
}
