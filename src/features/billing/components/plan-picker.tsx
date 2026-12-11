"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Check, Loader2, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLANS, formatBRL, type BillingInterval } from "@/config/plans";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { startCheckout } from "../actions";

const plan = PLANS.pro;

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="h-11 w-full bg-brand text-white hover:bg-brand-hover">
      {pending ? <Loader2 className="animate-spin" /> : <Lock />}
      {pending ? "Abrindo pagamento seguro…" : label}
    </Button>
  );
}

/** Plano único (Pro): o usuário só escolhe o ciclo de cobrança. */
export function PlanPicker({ defaultInterval, withTrial }: { defaultInterval: BillingInterval; withTrial: boolean }) {
  const [ciclo, setCiclo] = useState<BillingInterval>(defaultInterval);

  return (
    <form action={startCheckout} className="space-y-5">
      <input type="hidden" name="plano" value={plan.id} />
      <input type="hidden" name="ciclo" value={ciclo} />

      <div role="radiogroup" aria-label="Ciclo de cobrança" className="space-y-2.5">
        {(["monthly", "yearly"] as const).map((id) => {
          const selected = ciclo === id;
          const price = id === "yearly" ? plan.yearlyPricePerMonth : plan.monthlyPrice;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setCiclo(id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border p-4 text-left transition-[border-color,box-shadow,background-color] duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                selected ? "border-brand bg-[#F5F9FF] shadow-[0_0_0_1px_var(--brand)]" : "border-line bg-white hover:border-[#D4D4D8]",
              )}
            >
              <span
                className={cn(
                  "grid size-4 shrink-0 place-items-center rounded-full border",
                  selected ? "border-brand bg-brand" : "border-[#C9C9CE]",
                )}
              >
                {selected && <span className="size-1.5 rounded-full bg-white" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 font-medium text-ink">
                  {id === "yearly" ? "Anual" : "Mensal"}
                  {id === "yearly" && (
                    <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-semibold text-success">
                      economia de 15%
                    </span>
                  )}
                </span>
                {id === "yearly" && (
                  <span className="mt-0.5 block text-xs text-ink-muted">
                    Cobrado uma vez por ano: {formatBRL(plan.yearlyPriceTotal)}
                  </span>
                )}
              </span>
              <span className="text-right text-sm font-semibold text-ink tabular-nums">
                {formatBRL(price)}
                <span className="font-normal text-ink-muted">/mês</span>
              </span>
            </button>
          );
        })}
      </div>

      <ul className="grid gap-x-4 gap-y-1.5 rounded-xl bg-surface p-4 text-xs text-ink sm:grid-cols-2">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-1.5">
            <Check className="mt-px size-3.5 shrink-0 text-success" /> {f}
          </li>
        ))}
      </ul>

      <Submit label={withTrial ? `Começar ${siteConfig.trialDays} dias grátis` : "Continuar para pagamento"} />
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-ink-muted">
        <ShieldCheck className="size-3.5 shrink-0" />
        {withTrial
          ? `Cartão pedido agora, cobrança só depois de ${siteConfig.trialDays} dias. Cancele antes e não paga nada.`
          : "Pagamento seguro processado pelo Stripe."}
      </p>
    </form>
  );
}
