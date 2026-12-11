import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Página não encontrada", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="bg-dot-grid grid min-h-dvh place-items-center px-4 py-16">
      <div className="card-soft w-full max-w-md p-8 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
          <Compass className="size-5" aria-hidden />
        </span>
        <p className="mt-5 text-sm font-medium text-brand">Erro 404</p>
        <h1 className="headline mt-1 text-2xl">Não achei esta página</h1>
        <p className="mt-2 text-sm text-ink-muted">O endereço pode ter mudado ou estar digitado errado.</p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "h-10")}>
            <ArrowLeft /> Página inicial
          </Link>
          <Link href="/app" className={cn(buttonVariants(), "h-10 bg-brand text-white hover:bg-brand-hover")}>
            Ir para o app
          </Link>
        </div>
      </div>
    </main>
  );
}
