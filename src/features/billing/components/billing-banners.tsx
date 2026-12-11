import Link from "next/link";
import { AlertTriangle, Clock, Lock } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { PLANS, formatBRL, type PlanId } from "@/config/plans";
import { cn } from "@/lib/utils";
import { openCustomerPortal } from "../actions";
import { STATUS_LABEL, accessLevel, planLimits, showTrialEndingBanner, trialDaysLeft, type SubscriptionRow } from "../status";
import { WARN_AT_PERCENT } from "./constants";

function PortalButton({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <form action={openCustomerPortal}>
      <Button type="submit" size="sm" className={cn("h-8 px-3", className)}>
        {children}
      </Button>
    </form>
  );
}

/** Banner de teste terminando (2 dias antes). */
export function TrialEndingBanner({ sub }: { sub: SubscriptionRow }) {
  if (!showTrialEndingBanner(sub)) return null;
  const days = trialDaysLeft(sub) ?? 0;
  const plan = PLANS[(sub.plano as PlanId) ?? "pro"];
  const valor = sub.intervalo === "yearly" ? formatBRL(plan.yearlyPriceTotal) : formatBRL(plan.monthlyPrice);
  return (
    <div role="status" className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm sm:flex-row sm:items-center">
      <Clock className="size-4 shrink-0 text-amber-600" />
      <p className="flex-1 text-amber-900">
        {days === 0 ? "Seu teste grátis termina hoje." : `Seu teste grátis termina em ${days} ${days === 1 ? "dia" : "dias"}.`}{" "}
        Depois disso, a cobrança de {valor} cai no cartão cadastrado.
      </p>
      <PortalButton className="bg-amber-900 text-white hover:bg-amber-950">Gerenciar assinatura</PortalButton>
    </div>
  );
}

/** Modo leitura: assinatura cancelada / inadimplente. */
export function ReadOnlyBanner({ sub }: { sub: SubscriptionRow }) {
  if (accessLevel(sub) !== "read_only") return null;
  const pagamento = sub.status === "past_due" || sub.status === "unpaid";
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-xl border border-danger/20 bg-danger-soft p-4 text-sm sm:flex-row sm:items-center">
      <Lock className="size-4 shrink-0 text-danger" />
      <p className="flex-1 text-[#8F1D22]">
        <strong>Assinatura {STATUS_LABEL[sub.status]?.toLowerCase()}.</strong> Você está em modo leitura: as campanhas
        estão pausadas e nenhuma mensagem é enviada.
      </p>
      {pagamento ? (
        <PortalButton className="bg-danger text-white hover:bg-[#C93C41]">Atualizar pagamento</PortalButton>
      ) : (
        <Link href="/assinar" className={cn(buttonVariants({ size: "sm" }), "h-8 bg-danger px-3 text-white hover:bg-[#C93C41]")}>
          Reativar assinatura
        </Link>
      )}
    </div>
  );
}

/** Medidor de uso mensal: aviso em 80%, bloqueio em 100% com CTA de upgrade. */
export function UsageMeter({ sub, used }: { sub: SubscriptionRow; used: number }) {
  const limit = planLimits(sub.plano).companiesPerMonth;
  const pct = Math.min(100, Math.round((used / limit) * 100));
  const blocked = used >= limit;
  const warn = !blocked && pct >= WARN_AT_PERCENT;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-ink-muted">Empresas este mês</span>
        <span className="font-medium tabular-nums">
          {used.toLocaleString("pt-BR")} / {limit.toLocaleString("pt-BR")}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-surface"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Uso de empresas no mês"
      >
        <div
          className={cn("h-full rounded-full transition-[width] duration-500", blocked ? "bg-danger" : warn ? "bg-amber-500" : "bg-brand")}
          style={{ width: `${pct}%` }}
        />
      </div>
      {(warn || blocked) && (
        <div className={cn("flex items-center gap-2 rounded-lg px-3 py-2 text-xs", blocked ? "bg-danger-soft text-[#8F1D22]" : "bg-amber-50 text-amber-900")}>
          <AlertTriangle className="size-3.5 shrink-0" />
          <span className="flex-1">
            {blocked ? "Limite do mês atingido. Novas buscas liberam no dia 1º do próximo mês." : `Você já usou ${pct}% das empresas do mês.`}
          </span>
        </div>
      )}
    </div>
  );
}
