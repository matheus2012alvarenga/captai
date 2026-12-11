import "server-only";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { accessLevel } from "./status";
import { planFromPriceId } from "./prices";

const toIso = (unix: number | null | undefined) => (unix ? new Date(unix * 1000).toISOString() : null);

/**
 * Copia o estado da assinatura do Stripe para a tabela `subscriptions`.
 * Fonte da verdade = Stripe. Chamado pelo webhook e no retorno do checkout.
 */
export async function syncSubscription(
  subscriptionOrId: Stripe.Subscription | string,
  hint: { userId?: string | null } = {},
): Promise<{ userId: string; status: string } | null> {
  const stripe = getStripe();
  const admin = createAdminClient();

  // Sempre busca a versão mais recente (eventos podem chegar fora de ordem)
  const subId = typeof subscriptionOrId === "string" ? subscriptionOrId : subscriptionOrId.id;
  const sub = await stripe.subscriptions.retrieve(subId);
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;

  // Descobre o usuário: metadata → hint → linha existente pelo customer
  let userId = sub.metadata?.user_id || hint.userId || null;
  if (!userId) {
    const { data } = await admin
      .from("subscriptions")
      .select("user_id")
      .eq("stripe_customer_id", customerId)
      .maybeSingle();
    userId = data?.user_id ?? null;
  }
  if (!userId) {
    console.warn(`⚠️  Assinatura ${sub.id} sem usuário associado (customer ${customerId}). Ignorando.`);
    return null;
  }

  const item = sub.items.data[0];
  const mapped = planFromPriceId(item?.price.id);

  const { error } = await admin.from("subscriptions").upsert(
    {
      user_id: userId,
      stripe_customer_id: customerId,
      stripe_subscription_id: sub.id,
      price_id: item?.price.id ?? null,
      plano: mapped?.plano ?? null,
      intervalo: mapped?.intervalo ?? null,
      status: sub.status,
      trial_end: toIso(sub.trial_end),
      current_period_end: toIso(item?.current_period_end),
      cancel_at_period_end: sub.cancel_at_period_end || Boolean(sub.cancel_at),
    },
    { onConflict: "user_id" },
  );
  if (error) throw new Error(`Falha ao salvar assinatura: ${error.message}`);

  if (accessLevel({ status: sub.status }) !== "full") {
    await onSubscriptionInactive(userId, sub.status);
  }

  return { userId, status: sub.status };
}

/**
 * Assinatura cancelada/inadimplente → modo leitura.
 * As campanhas e a fila do worker passam a existir nas Etapas 7–8; lá este
 * gancho vai pausar as campanhas. O worker também confere o status antes de enviar.
 */
async function onSubscriptionInactive(userId: string, status: string) {
  console.info(`⏸  Usuário ${userId} em modo leitura (status: ${status}).`);
}
