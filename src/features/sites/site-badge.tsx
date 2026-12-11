import { Globe, GlobeLock } from "lucide-react";
import { cn } from "@/lib/utils";

/** Só aceita links http(s) — URLs vêm da internet e nunca podem virar "javascript:" ou "data:" */
export function linkSeguro(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

/**
 * Selo do resultado da verificação de site.
 *  - has = true  → "Tem site" (com link)
 *  - has = false → "Sem site" (oportunidade para quem vende sites)
 *  - null        → nada (ainda não verificado ou sem resposta)
 */
export function SiteBadge({ has, url, className }: { has: boolean | null | undefined; url?: string | null; className?: string }) {
  if (has === true) {
    url = linkSeguro(url);
    const host = url ? url.replace(/^https?:\/\//, "") : null;
    const cls = cn("inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[11px] text-ink-muted", className);
    return url ? (
      <a href={url} target="_blank" rel="noopener noreferrer nofollow" className={cn(cls, "hover:text-ink")} title={`Tem site: ${host}`}>
        <Globe className="size-3" aria-hidden /> Tem site
      </a>
    ) : (
      <span className={cls}>
        <Globe className="size-3" aria-hidden /> Tem site
      </span>
    );
  }
  if (has === false) {
    return (
      <span className={cn("inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-medium text-success", className)} title="Não encontramos site desta empresa">
        <GlobeLock className="size-3" aria-hidden /> Sem site
      </span>
    );
  }
  return null;
}
