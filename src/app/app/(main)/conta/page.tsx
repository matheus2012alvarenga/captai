import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CreditCard, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLANS, type PlanId } from "@/config/plans";
import { signOut } from "@/features/auth/actions";
import { openCustomerPortal } from "@/features/billing/actions";
import { UsageMeter } from "@/features/billing/components/billing-banners";
import { getMySubscription, getMyUsage } from "@/features/billing/queries";
import { STATUS_LABEL, trialDaysLeft } from "@/features/billing/status";
import { PageHeader } from "@/features/app-shell/page-header";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Minha conta", robots: { index: false } };

const fmtDate = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" }).format(new Date(iso)) : "—";

export default async function ContaPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");

  const [{ data: profile }, sub, usage] = await Promise.all([
    supabase.from("profiles").select("nome, empresa, o_que_vende").eq("id", user.id).maybeSingle(),
    getMySubscription(supabase, user.id),
    getMyUsage(supabase, user.id),
  ]);
  if (!sub) redirect("/assinar");
  const plan = PLANS[(sub.plano as PlanId) ?? "pro"];
  const daysLeft = trialDaysLeft(sub);

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-8 sm:px-6">
      <PageHeader title="Minha conta" description={user.email ?? ""} />
      {erro && <div role="alert" className="rounded-xl bg-danger-soft p-4 text-sm text-danger">{erro.slice(0, 200)}</div>}

      <section className="card-soft space-y-5 p-6">
        <h2 className="text-base font-semibold text-ink">Assinatura</h2>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-surface p-4 text-sm">
          <dt className="text-ink-muted">Plano</dt>
          <dd className="text-right font-medium">
            {plan?.name ?? "—"} · {sub.cortesia ? "Cortesia" : sub.intervalo === "yearly" ? "Anual" : "Mensal"}
          </dd>
          <dt className="text-ink-muted">Status</dt>
          <dd className="text-right font-medium">{sub.cortesia ? "Ativa, sem cobrança" : (STATUS_LABEL[sub.status] ?? sub.status)}</dd>
          {daysLeft !== null && (
            <>
              <dt className="text-ink-muted">Teste grátis</dt>
              <dd className="text-right font-medium">
                {daysLeft} {daysLeft === 1 ? "dia restante" : "dias restantes"}
              </dd>
            </>
          )}
          {sub.cortesia ? (
            <>
              <dt className="text-ink-muted">Vencimento</dt>
              <dd className="text-right font-medium">Sem vencimento</dd>
            </>
          ) : (
            <>
              <dt className="text-ink-muted">{sub.cancel_at_period_end ? "Acesso até" : "Próxima cobrança"}</dt>
              <dd className="text-right font-medium">{fmtDate(sub.status === "trialing" ? sub.trial_end : sub.current_period_end)}</dd>
            </>
          )}
        </dl>
        <UsageMeter sub={sub} used={usage.empresas_usadas} />
        <div className="flex flex-col gap-2 sm:flex-row">
          {!sub.cortesia && (
            <form action={openCustomerPortal} className="flex-1">
              <Button type="submit" className="h-10 w-full">
                <CreditCard /> Gerenciar assinatura
              </Button>
            </form>
          )}
          <form action={signOut} className="flex-1">
            <Button type="submit" variant="outline" className="h-10 w-full">
              <LogOut /> Sair
            </Button>
          </form>
        </div>
      </section>

      <section className="card-soft space-y-3 p-6 text-sm">
        <h2 className="text-base font-semibold text-ink">Seus dados</h2>
        <dl className="grid grid-cols-[120px_1fr] gap-y-2">
          <dt className="text-ink-muted">Nome</dt>
          <dd>{profile?.nome ?? "—"}</dd>
          <dt className="text-ink-muted">Empresa</dt>
          <dd>{profile?.empresa ?? "—"}</dd>
          <dt className="text-ink-muted">O que vende</dt>
          <dd>{profile?.o_que_vende ?? "—"}</dd>
        </dl>
      </section>
    </div>
  );
}
