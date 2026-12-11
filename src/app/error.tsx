"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Erro inesperado numa página: mensagem amigável + tentar de novo (o detalhe técnico vai só para o console). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-[70dvh] place-items-center px-4 py-16">
      <div className="card-soft w-full max-w-md p-8 text-center" role="alert">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-danger-soft text-danger">
          <AlertTriangle className="size-5" aria-hidden />
        </span>
        <h1 className="headline mt-5 text-2xl">Algo deu errado</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Não foi culpa sua. Tente de novo; se continuar, recarregue a página em alguns minutos.
          {error.digest && <span className="mt-2 block text-xs">Código: {error.digest}</span>}
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Button onClick={reset} className="h-10 bg-brand text-white hover:bg-brand-hover">
            <RotateCw /> Tentar de novo
          </Button>
          <Link href="/app" className={cn(buttonVariants({ variant: "outline" }), "h-10")}>
            Voltar ao início
          </Link>
        </div>
      </div>
    </main>
  );
}
