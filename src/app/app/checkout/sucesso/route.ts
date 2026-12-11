import { NextResponse, type NextRequest } from "next/server";
import { syncFromCheckoutSession } from "@/features/billing/queries";
import { createClient } from "@/lib/supabase/server";

/**
 * Volta do Stripe Checkout. Sincroniza a assinatura na hora (o webhook pode chegar depois)
 * e manda o usuário para o app — que leva ao onboarding se for o primeiro acesso.
 */
export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/entrar?next=/app", request.url));

  const ok = sessionId ? await syncFromCheckoutSession(sessionId, user.id) : false;
  return NextResponse.redirect(new URL(ok ? "/app/onboarding?bemvindo=1" : "/app", request.url));
}
