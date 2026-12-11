"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ShieldCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PLANS, formatBRL, type BillingInterval } from "@/config/plans";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { SectionHeading } from "./section-heading";

const plan = PLANS.pro;

export function Pricing() {
  const [interval, setBillingInterval] = useState<BillingInterval>("monthly");
  const yearly = interval === "yearly";
  const price = yearly ? plan.yearlyPricePerMonth : plan.monthlyPrice;

  return (
    <section id="planos" className="bg-dot-grid scroll-mt-24">
      <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 md:py-32">
        <SectionHeading
          eyebrow="Plano"
          title="Um plano. Tudo incluso."
          muted={`${siteConfig.trialDays} dias grátis para ver os primeiros interessados.`}
        />

        {/* Toggle Mensal / Anual */}
        <div className="mt-10 flex justify-center">
          <div role="radiogroup" aria-label="Ciclo de cobrança" className="inline-flex rounded-full border border-line bg-white p-1 shadow-card">
            {(
              [
                { id: "monthly", label: "Mensal" },
                { id: "yearly", label: "Anual" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={interval === opt.id}
                onClick={() => setBillingInterval(opt.id)}
                className={cn(
                  "flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  interval === opt.id ? "bg-ink text-white" : "text-ink-muted hover:text-ink",
                )}
              >
                {opt.label}
                {opt.id === "yearly" && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                      interval === "yearly" ? "bg-white/15 text-white" : "bg-success-soft text-success",
                    )}
                  >
                    economia de 15%
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Card único: Pro (dark com glow azul) */}
        <div className="dark relative mx-auto mt-12 max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-ink text-foreground shadow-float">
          <div aria-hidden className="pointer-events-none absolute -top-28 -right-28 size-80 rounded-full bg-brand/45 blur-3xl" />

          <div className="relative grid gap-8 p-6 sm:p-10 md:grid-cols-[1fr_1.1fr] md:gap-10">
            <div className="flex flex-col">
              <h3 className="text-2xl">{plan.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">Tudo que você precisa para prospectar no automático.</p>

              <div className="mt-8 min-h-[6rem]">
                {yearly && (
                  <p className="text-sm text-muted-foreground line-through">{formatBRL(plan.monthlyPrice)}/mês</p>
                )}
                <p className="flex items-baseline gap-1">
                  <span className="text-5xl font-bold tracking-tight tabular-nums">{formatBRL(price)}</span>
                  <span className="text-sm text-muted-foreground">/mês</span>
                </p>
                {yearly && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Cobrado uma vez por ano: {formatBRL(plan.yearlyPriceTotal)}
                  </p>
                )}
              </div>

              <div className="mt-auto pt-6">
                <Link
                  href={`/cadastro?plano=${plan.id}&ciclo=${interval}`}
                  className={cn(buttonVariants(), "h-11 w-full bg-brand text-white hover:bg-brand-hover")}
                >
                  Começar {siteConfig.trialDays} dias grátis
                </Link>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="size-3.5" /> {siteConfig.trialDays} dias grátis · cancele quando quiser
                </p>
              </div>
            </div>

            <ul className="grid content-start gap-3 text-sm sm:grid-cols-2 md:grid-cols-1">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
