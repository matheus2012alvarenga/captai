import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { authErrorMessage } from "@/features/auth/errors";
import { safeNext } from "@/features/auth/schemas";

/**
 * Callback de autenticação:
 * - `?code=`               → OAuth (Google), confirmação de e-mail e link mágico (fluxo PKCE)
 * - `?token_hash=&type=`   → templates de e-mail personalizados (verifyOtp)
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    return NextResponse.redirect(`${origin}/entrar?erro=${encodeURIComponent(authErrorMessage(error))}`);
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    return NextResponse.redirect(`${origin}/entrar?erro=${encodeURIComponent(authErrorMessage(error))}`);
  }

  const providerError = searchParams.get("error_description");
  const message = providerError ? "O login foi cancelado ou não foi autorizado." : "Link inválido ou expirado.";
  return NextResponse.redirect(`${origin}/entrar?erro=${encodeURIComponent(message)}`);
}
