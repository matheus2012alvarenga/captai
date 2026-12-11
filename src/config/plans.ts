/**
 * Plano único: PRO (seção 8 do briefing, simplificada a pedido do cliente).
 * Os limites são aplicados no BACKEND (função consume_usage); aqui ficam só as definições.
 * Os price IDs do Stripe vêm do .env.local (criados por `npm run stripe:setup`).
 */
export type PlanId = "pro";
export type BillingInterval = "monthly" | "yearly";

export const PLAN_IDS = ["pro"] as const satisfies readonly PlanId[];
export const DEFAULT_PLAN: PlanId = "pro";

export interface Plan {
  id: PlanId;
  name: string;
  /** Valores em centavos (BRL) */
  monthlyPrice: number;
  yearlyPricePerMonth: number;
  yearlyPriceTotal: number;
  limits: {
    companiesPerMonth: number;
    concurrentCampaigns: number;
    whatsappInstances: number;
  };
  features: string[];
}

export const PLANS: Record<PlanId, Plan> = {
  pro: {
    id: "pro",
    name: "Pro",
    monthlyPrice: 99700,
    yearlyPricePerMonth: 84700,
    yearlyPriceTotal: 1016400,
    limits: { companiesPerMonth: 5000, concurrentCampaigns: 15, whatsappInstances: 5 },
    features: [
      "5.000 empresas/mês",
      "15 campanhas simultâneas",
      "5 WhatsApps conectados",
      "Campanhas automáticas e agendamentos",
      "Follow-ups automáticos",
      "Hot leads e lead scoring",
      "Alertas e report diário",
      "Suporte prioritário",
    ],
  },
};

export const PLAN_LIST: Plan[] = [PLANS.pro];

/** Formata centavos em BRL: 99700 → "R$ 997" */
export function formatBRL(cents: number, opts: { decimals?: boolean } = {}): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: opts.decimals ? 2 : 0,
    maximumFractionDigits: opts.decimals ? 2 : 0,
  }).format(cents / 100);
}
