import type { Metadata } from "next";
import Link from "next/link";
import { KanbanSquare, LayoutDashboard } from "lucide-react";
import { listCampaigns } from "@/features/campaigns/queries";
import { CrmBoard } from "@/features/crm/components/crm-board";
import { Dashboard } from "@/features/crm/components/dashboard";
import { listFilterOptions, loadDashboard, loadKanban } from "@/features/crm/queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "CRM", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const { v } = await searchParams;
  const painel = v === "painel";
  const supabase = await createClient();

  const abas = [
    { href: "/app/crm", label: "Funil", icon: KanbanSquare, ativo: !painel },
    { href: "/app/crm?v=painel", label: "Painel", icon: LayoutDashboard, ativo: painel },
  ];

  return (
    <div className="space-y-5 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">CRM</h1>
          <p className="mt-1 text-sm text-ink-muted">{painel ? "Seus resultados de prospecção." : "Acompanhe cada empresa do primeiro contato ao fechamento."}</p>
        </div>
        <nav aria-label="Visões do CRM" className="flex rounded-lg border border-line bg-white p-0.5">
          {abas.map((a) => (
            <Link
              key={a.href}
              href={a.href}
              aria-current={a.ativo ? "page" : undefined}
              className={cn("flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors", a.ativo ? "bg-ink text-white" : "text-ink-muted hover:text-ink")}
            >
              <a.icon className="size-4" /> {a.label}
            </Link>
          ))}
        </nav>
      </div>
      {painel ? <PainelView supabase={supabase} /> : <FunilView supabase={supabase} />}
    </div>
  );
}

async function FunilView({ supabase }: { supabase: Awaited<ReturnType<typeof createClient>> }) {
  const [kanban, opts] = await Promise.all([loadKanban(supabase, {}), listFilterOptions(supabase)]);
  return <CrmBoard initial={kanban} campanhas={opts.campanhas} />;
}

async function PainelView({ supabase }: { supabase: Awaited<ReturnType<typeof createClient>> }) {
  const [d, campanhas] = await Promise.all([loadDashboard(supabase), listCampaigns(supabase)]);
  if (!d) return <p className="text-sm text-ink-muted">Não foi possível carregar o painel agora.</p>;
  return <Dashboard d={d} campanhas={campanhas} />;
}
