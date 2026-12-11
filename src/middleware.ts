import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Só onde há sessão: área logada, assinatura, telas de login/cadastro e callbacks de auth.
  // A landing e o webhook do Stripe ficam de fora (landing estática; webhook sem sessão).
  matcher: ["/app", "/app/:path*", "/assinar", "/entrar", "/cadastro", "/auth/:path*"],
};
