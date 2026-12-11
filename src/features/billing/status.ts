/**
 * Regras de acesso a partir do status da assinatura (sem dependências de servidor,
 * pode ser usado no middleware, em Server Components e no cliente).
 */
import { PLANS, type PlanId } from "@/config/plans";
import type { Tables } from "@/types/database";

export type SubscriptionRow = Pick<
  Tables<"subscriptions">,
  "status" | "plano" | "intervalo" | "trial_end" | "current_period_end" | "cancel_at_period_end"
>;

/** Pode usar tudo: em teste ou pagando em dia. */
export const ACTIVE_STATUSES = ["trialing", "active"] as const;
/** Já assinou, mas está cancelado/inadimplente: entra em MODO LEITURA. */
export const READ_ONLY_STATUSES = ["past_due", "canceled", "unpaid", "paused"] as const;

export type AccessLevel = "full" | "read_only" | "none";

export function accessLevel(sub: Pick<SubscriptionRow, "status"> | null | undefined): AccessLevel {
  if (!sub) return "none";
  if ((ACTIVE_STATUSES as readonly string[]).includes(sub.status)) return "full";
  if ((READ_ONLY_STATUSES as readonly string[]).includes(sub.status)) return "read_only";
  return "none"; // incomplete / incomplete_expired: nunca concluiu o checkout
}

const DAY = 24 * 60 * 60 * 1000;

/** Dias de teste restantes (arredondado para cima), ou null se não está em teste. */
export function trialDaysLeft(sub: SubscriptionRow | null | undefined, now = Date.now()): number | null {
  if (!sub || sub.status !== "trialing" || !sub.trial_end) return null;
  const ms = new Date(sub.trial_end).getTime() - now;
  return Math.max(0, Math.ceil(ms / DAY));
}

/** Banner de "teste acabando": aparece nos últimos 2 dias. */
export function showTrialEndingBanner(sub: SubscriptionRow | null | undefined, now = Date.now()): boolean {
  const left = trialDaysLeft(sub, now);
  return left !== null && left <= 2 && !sub?.cancel_at_period_end;
}

export function planLimits(plano: string | null | undefined) {
  const plan = PLANS[(plano as PlanId) ?? "pro"] ?? PLANS.pro;
  return plan.limits;
}

export const STATUS_LABEL: Record<string, string> = {
  trialing: "Em teste",
  active: "Ativa",
  past_due: "Pagamento pendente",
  canceled: "Cancelada",
  unpaid: "Não paga",
  paused: "Pausada",
  incomplete: "Incompleta",
  incomplete_expired: "Expirada",
};
