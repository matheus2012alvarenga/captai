import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getStripe } from "@/lib/stripe";
import { syncSubscription } from "./sync";

type Client = SupabaseClient<Database>;

/** Assinatura do usuário logado (via RLS). */
export async function getMySubscription(supabase: Client, userId: string) {
  const { data } = await supabase
    .from("subscriptions")
    .select("status, plano, intervalo, trial_end, current_period_end, cancel_at_period_end, stripe_customer_id, cortesia")
    .eq("user_id", userId)
    .maybeSingle();
  return data;
}

/** Uso do mês atual (via RLS). */
export async function getMyUsage(supabase: Client, userId: string) {
  const periodo = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" })
    .format(new Date())
    .concat("-01");
  const { data } = await supabase
    .from("usage")
    .select("empresas_usadas, mensagens_enviadas")
    .eq("user_id", userId)
    .eq("periodo", periodo)
    .maybeSingle();
  return data ?? { empresas_usadas: 0, mensagens_enviadas: 0 };
}

/**
 * Retorno do Checkout: sincroniza na hora (sem esperar o webhook).
 * Confere que a sessão pertence ao usuário logado.
 */
export async function syncFromCheckoutSession(sessionId: string, userId: string): Promise<boolean> {
  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    if (session.client_reference_id !== userId || !session.subscription) return false;
    const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
    await syncSubscription(subId, { userId });
    return true;
  } catch (err) {
    console.error("❌ Falha ao sincronizar checkout:", err instanceof Error ? err.message : err);
    return false;
  }
}
