import { cn } from "@/lib/utils";

/** Marca provisória: quadrado azul com 4 pontos (até existir um logo de verdade). */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("grid size-6 grid-cols-2 place-items-center gap-[3px] rounded-md bg-brand p-[6px]", className)}
    >
      <span className="size-full rounded-full bg-white" />
      <span className="size-full rounded-full bg-white/60" />
      <span className="size-full rounded-full bg-white/60" />
      <span className="size-full rounded-full bg-white" />
    </span>
  );
}
