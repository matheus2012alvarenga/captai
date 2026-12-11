import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { getServerEnv } from "@/lib/env";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncSubscription } from "@/features/billing/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Webhook do Stripe.
 * Local:  stripe listen --forward-to localhost:3000/api/webhooks/stripe
 */
export async function POST(request: NextRequest) {
  let secret: string | undefined;
  try {
    secret = getServerEnv().STRIPE_WEBHOOK_SECRET;
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Servidor sem configuração completa (.env.local)" }, { status: 500 });
  }
  if (!secret) {
    console.error("❌ STRIPE_WEBHOOK_SECRET não configurado.");
    return NextResponse.json({ error: "Webhook não configurado" }, { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Assinatura ausente" }, { status: 400 });

  // Corpo CRU: a validação da assinatura precisa do texto exato
  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(payload, signature, secret);
  } catch (err) {
    console.warn("⚠️  Webhook com assinatura inválida:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Assinatura inválida" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Idempotência: o Stripe pode reenviar o mesmo evento
  const { error: dupError } = await admin.from("stripe_events").insert({ id: event.id, type: event.type });
  if (dupError) {
    if (dupError.code === "23505") return NextResponse.json({ received: true, duplicate: true });
    console.error("❌ Falha ao registrar evento:", dupError.message);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }

  try {
    await handleEvent(event);
    return NextResponse.json({ received: true });
  } catch (err) {
    // Libera o evento para o Stripe tentar de novo
    await admin.from("stripe_events").delete().eq("id", event.id);
    console.error(`❌ Erro ao processar ${event.type}:`, err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Erro ao processar evento" }, { status: 500 });
  }
}

function subscriptionIdFromInvoice(invoice: Stripe.Invoice): string | null {
  const ref = invoice.parent?.subscription_details?.subscription;
  if (!ref) return null;
  return typeof ref === "string" ? ref : ref.id;
}

async function handleEvent(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      if (session.mode !== "subscription" || !session.subscription) return;
      const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
      const r = await syncSubscription(subId, { userId: session.client_reference_id });
      console.log(`✅ Checkout concluído · usuário ${r?.userId} · ${r?.status}`);
      return;
    }

    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed": {
      const r = await syncSubscription(event.data.object);
      console.log(`🔄 ${event.type} · usuário ${r?.userId} · ${r?.status}`);
      return;
    }

    case "customer.subscription.trial_will_end": {
      // O banner no app usa trial_end (2 dias antes). Aqui só garantimos dados atualizados.
      const r = await syncSubscription(event.data.object);
      console.log(`⏳ Teste terminando em breve · usuário ${r?.userId}`);
      return;
    }

    case "invoice.paid":
    case "invoice.payment_failed": {
      const subId = subscriptionIdFromInvoice(event.data.object);
      if (!subId) return;
      const r = await syncSubscription(subId);
      const icon = event.type === "invoice.paid" ? "💰" : "⚠️ ";
      console.log(`${icon} ${event.type} · usuário ${r?.userId} · ${r?.status}`);
      return;
    }

    default:
      // Eventos não usados: apenas confirmamos o recebimento
      return;
  }
}
