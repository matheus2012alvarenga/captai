"use server";

import { redirect } from "next/navigation";
import type { z } from "zod";
import { listBairros, listCidadesDisponiveis, searchCompanies } from "@/features/companies/queries";
import { createClient } from "@/lib/supabase/server";
import { step1Schema, step2Schema, step3Schema, type ActionResult } from "./schemas";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?next=/app/onboarding");
  return { supabase, user };
}

function fail(error: z.ZodError): ActionResult {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { ok: false, error: "Confira os campos destacados.", fieldErrors };
}

const DB_ERROR: ActionResult = { ok: false, error: "Não consegui salvar agora. Tente de novo em instantes." };

/** Avança o passo salvo (nunca volta: quem já está no 4 continua no 4). */
async function bumpStep(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, to: number) {
  const { data } = await supabase.from("profiles").select("onboarding_passo").eq("id", userId).maybeSingle();
  if ((data?.onboarding_passo ?? 1) < to) await supabase.from("profiles").update({ onboarding_passo: to }).eq("id", userId);
}

/** Passo 1 — O que você vende? */
export async function saveStep1(input: unknown): Promise<ActionResult> {
  const parsed = step1Schema.safeParse(input);
  if (!parsed.success) return fail(parsed.error);
  const { supabase, user } = await requireUser();
  const d = parsed.data;
  const { error } = await supabase
    .from("profiles")
    .update({ o_que_vende: d.oQueVende, oferta: d.oferta, ticket_medio: d.ticketMedio, diferencial: d.diferencial || null, nome: d.nome, empresa: d.empresa })
    .eq("id", user.id);
  if (error) return DB_ERROR;
  await bumpStep(supabase, user.id, 2);
  return { ok: true };
}

/** Passo 2 — Onde? (só cidades que têm empresas na base) */
export async function saveStep2(input: unknown): Promise<ActionResult> {
  const parsed = step2Schema.safeParse(input);
  if (!parsed.success) return fail(parsed.error);
  const { supabase, user } = await requireUser();
  const cidade = (await listCidadesDisponiveis()).find((c) => c.ibge === parsed.data.municipioIbge && c.uf === parsed.data.uf);
  if (!cidade) return { ok: false, error: "Essa cidade ainda não está na base.", fieldErrors: { municipioIbge: "Escolha uma cidade da lista." } };
  const { error } = await supabase
    .from("search_preferences")
    .upsert({ user_id: user.id, uf: cidade.uf, municipio_ibge: cidade.ibge, municipio: cidade.nome, bairros: parsed.data.bairros }, { onConflict: "user_id" });
  if (error) return DB_ERROR;
  await bumpStep(supabase, user.id, 3);
  return { ok: true };
}

/** Passo 3 — Quem abordar? */
export async function saveStep3(input: unknown): Promise<ActionResult> {
  const parsed = step3Schema.safeParse(input);
  if (!parsed.success) return fail(parsed.error);
  const { supabase, user } = await requireUser();
  const d = parsed.data;
  const { error } = await supabase
    .from("search_preferences")
    .upsert(
      { user_id: user.id, nicho: d.nicho, portes: d.portes, abertura: d.abertura, so_matriz: d.soMatriz, so_celular: d.soCelular, excluir_abordadas: d.excluirAbordadas, sem_site: d.semSite },
      { onConflict: "user_id" },
    );
  if (error) return DB_ERROR;
  await bumpStep(supabase, user.id, 4);
  return { ok: true };
}

/** Passo 4 concluído (ou pulado) → vai para o assistente com o primeiro resultado. */
export async function finishOnboarding(): Promise<void> {
  const { supabase, user } = await requireUser();
  await supabase.from("profiles").update({ onboarding_completo: true, onboarding_passo: 4 }).eq("id", user.id);
  redirect("/app?primeira=1");
}

/** Bairros da cidade (multi-select do passo 2). */
export async function fetchBairros(municipioIbge: number): Promise<{ bairro: string; total: number }[]> {
  await requireUser();
  if (!Number.isInteger(municipioIbge) || municipioIbge <= 0) return [];
  return listBairros(municipioIbge, undefined, 1500);
}

/** Prévia ao vivo do passo 3: quantas empresas os filtros encontram. */
export async function previewCount(input: unknown): Promise<{ total: number } | { error: string }> {
  const s3 = step3Schema.safeParse(input);
  if (!s3.success) return { error: "Escolha o tipo de negócio." };
  const { supabase, user } = await requireUser();
  const { data: pref } = await supabase.from("search_preferences").select("municipio_ibge, bairros").eq("user_id", user.id).maybeSingle();
  if (!pref?.municipio_ibge) return { error: "Volte e escolha a cidade." };
  const r = await searchCompanies(
    { municipioIbge: pref.municipio_ibge, nicho: s3.data.nicho, bairros: pref.bairros, portes: s3.data.portes, abertura: s3.data.abertura, soMatriz: s3.data.soMatriz, soCelular: s3.data.soCelular, semSite: s3.data.semSite, pagina: 1 },
    { pageSize: 1 },
  );
  return r.error ? { error: r.error } : { total: r.total };
}
