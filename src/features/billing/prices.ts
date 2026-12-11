import "server-only";
import { getServerEnv } from "@/lib/env";
import type { BillingInterval, PlanId } from "@/config/plans";

/** Price ID do Stripe para o plano + ciclo (vem do .env.local). */
export function priceIdFor(_plan: PlanId, interval: BillingInterval): string {
  const env = getServerEnv();
  return interval === "yearly" ? env.STRIPE_PRICE_PRO_YEARLY : env.STRIPE_PRICE_PRO_MONTHLY;
}

/** Caminho inverso: price ID → plano + ciclo. */
export function planFromPriceId(priceId: string | null | undefined): { plano: PlanId; intervalo: BillingInterval } | null {
  if (!priceId) return null;
  for (const intervalo of ["monthly", "yearly"] as const) {
    if (priceIdFor("pro", intervalo) === priceId) return { plano: "pro", intervalo };
  }
  return null;
}
