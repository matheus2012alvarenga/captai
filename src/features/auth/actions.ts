"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { authErrorMessage } from "./errors";
import { magicLinkSchema, safeNext, signInSchema, signUpSchema, type FormState } from "./schemas";

/** URL base do app para links de e-mail e OAuth. */
async function getOrigin() {
  const h = await headers();
  return h.get("origin") ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

function callbackUrl(origin: string, next: string) {
  return `${origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

function invalid(error: z.ZodError): FormState {
  return {
    status: "error",
    message: "Confira os campos destacados.",
    fieldErrors: z.flattenError(error).fieldErrors,
  };
}

// ----------------------------------------------------------------------------
// Entrar com e-mail e senha
// ----------------------------------------------------------------------------
export async function signInWithPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.senha,
  });
  if (error) return { status: "error", message: authErrorMessage(error) };

  redirect(safeNext(parsed.data.next));
}

// ----------------------------------------------------------------------------
// Entrar com link mágico (sem senha)
// ----------------------------------------------------------------------------
export async function sendMagicLink(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = magicLinkSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      // Link mágico só para quem já tem conta (o cadastro passa pelo fluxo com plano)
      shouldCreateUser: false,
      emailRedirectTo: callbackUrl(await getOrigin(), safeNext(parsed.data.next)),
    },
  });

  // Não revelamos se o e-mail existe: a resposta é a mesma nos dois casos
  if (error && error.code !== "otp_disabled" && error.status !== 422 && error.status !== 400) {
    return { status: "error", message: authErrorMessage(error) };
  }
  return {
    status: "success",
    message: `Se existir uma conta com ${parsed.data.email}, você vai receber um link para entrar.`,
  };
}

// ----------------------------------------------------------------------------
// Criar conta (guarda o plano escolhido para o checkout da Etapa 4)
// ----------------------------------------------------------------------------
export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const { nome, email, senha, plano, ciclo } = parsed.data;
  const next = `/app?plano=${plano}&ciclo=${ciclo}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: senha,
    options: {
      data: { nome, plano_escolhido: plano, ciclo_escolhido: ciclo },
      emailRedirectTo: callbackUrl(await getOrigin(), next),
    },
  });
  if (error) return { status: "error", message: authErrorMessage(error) };

  // Supabase devolve usuário sem identities quando o e-mail já existe (proteção contra enumeração)
  if (data.user && data.user.identities?.length === 0) {
    return { status: "error", message: "Já existe uma conta com este e-mail. Tente entrar." };
  }

  // Confirmação de e-mail desligada → já tem sessão
  if (data.session) redirect(next);

  return {
    status: "success",
    message: `Quase lá! Enviamos um link de confirmação para ${email}. Abra o e-mail para ativar sua conta.`,
  };
}

// ----------------------------------------------------------------------------
// Entrar/cadastrar com Google
// ----------------------------------------------------------------------------
export async function signInWithGoogle(formData: FormData) {
  const next = safeNext(formData.get("next")?.toString());
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(await getOrigin(), next) },
  });

  if (error || !data.url) {
    redirect(`/entrar?erro=${encodeURIComponent(authErrorMessage(error))}`);
  }
  redirect(data.url);
}

// ----------------------------------------------------------------------------
// Sair
// ----------------------------------------------------------------------------
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
