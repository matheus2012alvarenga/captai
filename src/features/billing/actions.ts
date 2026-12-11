"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import { getServerEnv } from "@/lib/env";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { priceIdFor } from "./prices";
import { accessLevel } from "./status";

const checkoutSchema = z.object({
  plano: z.enum(["pro"]).catch("pro"),
  ciclo: z.enum(["monthly", "yearly"]),
});

async function origin() {
  const h = await headers();
  return h.get("origin") ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

function friendly(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  console.error("❌ Billing:", msg);
  if (/SUPABASE_SERVICE_ROLE_KEY/.test(msg)) return "Configuração incompleta do servidor (service role). Avise o suporte.";
  if (/STRIPE_/.test(msg)) return "Pagamentos ainda não configurados. Avise o suporte.";
  return "Não conseguimos abrir o pagamento agora. Tente de novo em instantes.";
}

/**
 * Cria a sessão do Stripe Checkout (cartão + 7 dias grátis) e redireciona.
 * Quem já usou o teste antes assina sem novo período grátis.
 */
export async function startCheckout(formData: FormData) {
  const parsed = checkoutSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/assinar?erro=Plano%20inv%C3%A1lido.");
  const { plano, ciclo } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent(`/assinar?plano=${plano}&ciclo=${ciclo}`)}`);

  let checkoutUrl: string | null = null;
  try {
    const stripe = getStripe();
    const admin = createAdminClient();
    const base = await origin();

    const { data: existing } = await admin
      .from("subscriptions")
      .select("stripe_customer_id, stripe_subscription_id, status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (existing && accessLevel(existing) === "full") {
      checkoutUrl = "/app";
    } else {
      // Cliente do Stripe (1 por usuário)
      let customerId = existing?.stripe_customer_id ?? null;
      if (!customerId) {
        const { data: profile } = await supabase.from("profiles").select("nome").eq("id", user.id).maybeSingle();
        const customer = await stripe.customers.create(
          {
            email: user.email,
            name: profile?.nome ?? undefined,
            metadata: { user_id: user.id },
            preferred_locales: ["pt-BR"],
          },
          { idempotencyKey: `customer-${user.id}` },
        );
        customerId = customer.id;
        const { error } = await admin
          .from("subscriptions")
          .upsert({ user_id: user.id, stripe_customer_id: customerId }, { onConflict: "user_id" });
        if (error) throw new Error(error.message);
      }

      // Teste grátis só na primeira assinatura
      const alreadyHadTrial = Boolean(existing?.stripe_subscription_id);

      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        customer: customerId,
        client_reference_id: user.id,
        line_items: [{ price: priceIdFor(plano, ciclo), quantity: 1 }],
        payment_method_collection: "always", // cartão obrigatório mesmo no teste
        subscription_data: {
          ...(alreadyHadTrial ? {} : { trial_period_days: siteConfig.trialDays }),
          metadata: { user_id: user.id, plano, ciclo },
        },
        allow_promotion_codes: true,
        locale: "pt-BR",
        success_url: `${base}/app/checkout/sucesso?checkout=sucesso&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${base}/assinar?plano=${plano}&ciclo=${ciclo}&cancelado=1`,
      });
      checkoutUrl = session.url;
    }
  } catch (err) {
    redirect(`/assinar?plano=${plano}&ciclo=${ciclo}&erro=${encodeURIComponent(friendly(err))}`);
  }

  redirect(checkoutUrl ?? "/assinar");
}

/** Abre o Stripe Customer Portal (trocar plano, cartão, cancelar, faturas). */
export async function openCustomerPortal() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");

  let url: string | null = null;
  try {
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!sub?.stripe_customer_id) {
      url = "/assinar";
    } else {
      const session = await getStripe().billingPortal.sessions.create({
        customer: sub.stripe_customer_id,
        return_url: `${await origin()}/app`,
        locale: "pt-BR",
        configuration: getServerEnv().STRIPE_PORTAL_CONFIGURATION_ID,
      });
      url = session.url;
    }
  } catch (err) {
    redirect(`/app?erro=${encodeURIComponent(friendly(err))}`);
  }
  redirect(url ?? "/app");
}
