import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { accessLevel } from "@/features/billing/status";

/** Rotas que exigem login */
const LOGIN_REQUIRED = ["/app", "/assinar"];
/** Rotas que exigem assinatura (trialing/active, ou modo leitura se cancelada/inadimplente) */
const SUBSCRIPTION_REQUIRED = ["/app"];
/** Rotas de autenticação: quem já está logado vai direto para o app */
const AUTH_ROUTES = ["/entrar", "/cadastro"];

const matches = (pathname: string, prefixes: string[]) =>
  prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/**
 * Renova a sessão do Supabase a cada requisição e controla o acesso:
 * - não logado em /app ou /assinar → /entrar
 * - logado sem assinatura em /app → /assinar (escolher plano + checkout)
 * - logado em /entrar ou /cadastro → /app
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // IMPORTANTE: não colocar código entre createServerClient e getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search, searchParams } = request.nextUrl;

  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    const [p, q] = path.split("?");
    url.pathname = p;
    url.search = q ? `?${q}` : "";
    const redirect = NextResponse.redirect(url);
    // preserva cookies de sessão renovados
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  if (!user && matches(pathname, LOGIN_REQUIRED)) {
    return redirectTo(`/entrar?next=${encodeURIComponent(pathname + search)}`);
  }

  if (user && AUTH_ROUTES.includes(pathname)) {
    return redirectTo("/app");
  }

  // Volta do checkout: deixa passar para a página sincronizar com o Stripe (webhook pode atrasar)
  const backFromCheckout = searchParams.get("checkout") === "sucesso" && searchParams.has("session_id");

  if (user && matches(pathname, SUBSCRIPTION_REQUIRED) && !backFromCheckout) {
    const { data: sub } = await supabase.from("subscriptions").select("status").eq("user_id", user.id).maybeSingle();
    if (accessLevel(sub) === "none") {
      const plano = searchParams.get("plano") ?? String(user.user_metadata?.plano_escolhido ?? "pro");
      const ciclo = searchParams.get("ciclo") ?? String(user.user_metadata?.ciclo_escolhido ?? "monthly");
      return redirectTo(`/assinar?plano=${encodeURIComponent(plano)}&ciclo=${encodeURIComponent(ciclo)}`);
    }
  }

  return response;
}
