import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Logo } from "@/features/landing/components/logo";

export interface Secao {
  id: string;
  titulo: string;
}

/** Layout das páginas legais: título, data da versão, sumário com âncoras e texto legível. */
export function LegalPage({ title, resumo, secoes, children }: { title: string; resumo: string; secoes: Secao[]; children: React.ReactNode }) {
  return (
    <main className="bg-dot-grid min-h-dvh px-4 py-10 sm:px-6 sm:py-16">
      <article className="card-soft mx-auto max-w-3xl p-6 sm:p-10">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
            <ArrowLeft className="size-4" aria-hidden /> Voltar para {siteConfig.name}
          </Link>
          <Logo />
        </div>
        <h1 className="headline mt-8 text-3xl sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-ink-muted">Última atualização: {siteConfig.legal.atualizadoEm}</p>
        <p className="mt-6 rounded-xl bg-surface p-4 text-[15px] leading-relaxed text-ink">{resumo}</p>

        <nav aria-label="Sumário" className="mt-8">
          <h2 className="text-sm font-semibold text-ink">Sumário</h2>
          <ol className="mt-2 grid list-decimal gap-x-8 gap-y-1 pl-5 text-sm text-ink-muted sm:grid-cols-2">
            {secoes.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="hover:text-brand hover:underline">
                  {s.titulo}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="legal-prose mt-10 space-y-4 text-[15px] leading-relaxed text-ink/85 [&_a]:text-brand [&_a]:underline [&_h2]:mt-10 [&_h2]:scroll-mt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-ink [&_li]:mt-1 [&_strong]:text-ink [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
          {children}
        </div>
      </article>
    </main>
  );
}
