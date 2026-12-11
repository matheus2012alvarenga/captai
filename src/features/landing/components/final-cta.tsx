import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

export function FinalCta() {
  return (
    <section className="dark bg-dark-lines relative overflow-hidden text-foreground">
      <div aria-hidden className="absolute top-full left-1/2 size-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/30 blur-[120px]" />
      <div className="relative mx-auto max-w-3xl px-4 py-28 text-center sm:px-6 md:py-36">
        <h2 className="headline text-4xl text-balance sm:text-6xl">
          Me diga o que você vende.{" "}
          <span className="headline-muted">Eu cuido do resto.</span>
        </h2>
        <p className="mx-auto mt-6 max-w-md text-white/60">
          Em 5 minutos sua primeira campanha está rodando. {siteConfig.trialDays} dias grátis para testar.
        </p>
        <Link
          href="#planos"
          className={cn(buttonVariants(), "mt-10 h-11 bg-brand px-5 text-white hover:bg-brand-hover")}
        >
          Começar {siteConfig.trialDays} dias grátis <ArrowRight />
        </Link>
      </div>
    </section>
  );
}

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="dark border-t border-white/[0.06] bg-ink text-foreground">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-10 text-sm sm:flex-row sm:px-6">
        <div className="flex items-center gap-2 text-white/80">
          <Logo className="size-5 p-[5px]" />
          <span className="font-medium">{siteConfig.name}</span>
        </div>
        <nav aria-label="Rodapé" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-white/65">
          <a href="#como-funciona" className="transition-colors hover:text-white">Como funciona</a>
          <a href="#planos" className="transition-colors hover:text-white">Planos</a>
          <Link href="/termos" className="transition-colors hover:text-white">Termos de uso</Link>
          <Link href="/privacidade" className="transition-colors hover:text-white">Privacidade</Link>
        </nav>
        <p className="text-white/60">© {year} {siteConfig.name}</p>
      </div>
    </footer>
  );
}
