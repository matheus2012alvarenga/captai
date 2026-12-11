"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMySubscription } from "@/features/billing/queries";
import { planLimits } from "@/features/billing/status";
import { WARN_AT } from "@/features/billing/usage";
import { monthsAgo, nichoBySlug } from "@/features/companies/queries";
import { ABERTURAS } from "@/features/companies/schemas";
import { cleanCompanyName } from "@/features/messages/company-name";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { listCampaigns } from "./queries";
import { newCampaignSchema, type CampaignView, type NewCampaignInput } from "./schemas";

export type CampaignResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** Dados para o formulário: uso do mês e campanhas ativas. */
export async function getCampaignSetup(): Promise<CampaignResult<{ usadas: number; limite: number; aviso: boolean; ativas: number; maxAtivas: number }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  const sub = await getMySubscription(supabase, user.id);
  const limits = planLimits(sub?.plano);
  const periodo = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()).slice(0, 8) + "01";
  const [{ data: uso }, { count }] = await Promise.all([
    supabase.from("usage").select("empresas_usadas").eq("user_id", user.id).eq("periodo", periodo).maybeSingle(),
    supabase.from("campaigns").select("id", { count: "exact", head: true }).in("status", ["rodando", "pausada"]),
  ]);
  const usadas = uso?.empresas_usadas ?? 0;
  return {
    ok: true,
    data: { usadas, limite: limits.companiesPerMonth, aviso: usadas >= limits.companiesPerMonth * WARN_AT, ativas: count ?? 0, maxAtivas: limits.concurrentCampaigns },
  };
}

/** Cria a campanha: o banco seleciona as empresas, aplica limites e enfileira os envios (tudo numa transação). */
export async function createCampaign(input: NewCampaignInput): Promise<CampaignResult<{ id: string; total: number }>> {
  const parsed = newCampaignSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[i.path.join(".")] ??= i.message;
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Confira os campos.", fieldErrors };
  }
  const v = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };

  const [{ data: profile }, sub] = await Promise.all([
    supabase.from("profiles").select("nome, empresa, oferta").eq("id", user.id).maybeSingle(),
    getMySubscription(supabase, user.id),
  ]);
  if (!sub || !["trialing", "active"].includes(sub.status)) return { ok: false, error: "Sua assinatura não está ativa." };

  const ctx = v.context;
  const nicho = nichoBySlug(ctx.nicho!);
  if (!nicho) return { ok: false, error: "Tipo de negócio desconhecido." };
  const ab = ABERTURAS[ctx.abertura];
  const limits = planLimits(sub.plano);
  const meuNome = (profile?.nome ?? "").split(" ")[0] ?? "";

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("campaign_create", {
    p_user: user.id,
    p_nome: v.nome,
    p_instance_ids: v.instanceIds,
    p_filtros: ctx,
    p_contexto: {
      oferta: profile?.oferta ?? ctx.oferta ?? null,
      nichoNome: nicho.nome,
      cidade: ctx.cidade ?? "",
      meuNome,
      minhaEmpresa: profile?.empresa ? cleanCompanyName({ nome_fantasia: profile.empresa }) : "",
    },
    p_templates: v.templates,
    p_followups: v.followups.filter((f) => f.ativo && f.template.trim()).map((f) => ({ dias: f.dias, template: f.template.trim() })),
    p_janela: v.janela,
    p_lote: v.lote,
    p_intervalo_min: v.intervaloMin,
    p_intervalo_max: v.intervaloMax,
    p_quantidade: v.quantidade,
    p_limite_empresas: limits.companiesPerMonth,
    p_max_campanhas: limits.concurrentCampaigns,
    p_municipio_ibge: ctx.municipioIbge!,
    p_cnaes: nicho.cnaes,
    p_bairros: ctx.bairros,
    p_portes: ctx.portes,
    p_aberta_desde: ab.maxMonths !== null ? monthsAgo(ab.maxMonths) : null,
    p_aberta_ate: ab.minMonths !== null ? monthsAgo(ab.minMonths) : null,
    p_so_matriz: ctx.soMatriz,
    p_so_celular: ctx.soCelular,
    p_excluir_abordadas: v.excluirAbordadas,
    p_sem_site: ctx.semSite,
  });
  if (error) {
    return { ok: false, error: error.code === "P0001" ? error.message : "Não foi possível criar a campanha agora. Tente de novo." };
  }
  const row = data?.[0];
  if (!row) return { ok: false, error: "Não foi possível criar a campanha agora." };
  revalidatePath("/app/campanhas");
  return { ok: true, data: { id: row.campaign_id, total: row.total } };
}

const statusSchema = z.object({ id: z.uuid(), acao: z.enum(["pausar", "retomar", "cancelar"]) });

export async function setCampaignStatus(id: string, acao: "pausar" | "retomar" | "cancelar"): Promise<CampaignResult> {
  const parsed = statusSchema.safeParse({ id, acao });
  if (!parsed.success) return { ok: false, error: "Ação inválida." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("campaign_set_status", { p_id: id, p_acao: acao });
  if (error) return { ok: false, error: error.code === "P0001" ? error.message : "Não foi possível concluir agora." };
  revalidatePath("/app/campanhas");
  return { ok: true, data: undefined };
}

/** Lista atualizada (a tela de campanhas e o toast de progresso consultam periodicamente). */
export async function fetchCampaigns(): Promise<CampaignView[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  return listCampaigns(supabase);
}
