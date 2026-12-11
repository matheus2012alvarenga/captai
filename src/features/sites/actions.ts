"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { checkCompanySite } from "./checker";

export type SiteStatus = { has: boolean | null; url: string | null; motivo: string | null; verificadoEm: string | null };
type Result = { ok: true; data: SiteStatus } | { ok: false; error: string };

/** Mesma empresa verificada há menos de 10 min → devolve o resultado guardado (evita repetir à toa). */
const RECENTE_MS = 10 * 60_000;

/**
 * "Verificar agora" na ficha do contato. Roda no servidor (DNS + HTTP, sem API paga).
 * Empresas da Receita: grava o resultado (cache de 30 dias, vale para todo mundo).
 * Contatos importados sem CNPJ: verifica pelo e-mail/nome e só mostra (não grava).
 */
export async function checkLeadSite(leadId: string): Promise<Result> {
  if (!z.uuid().safeParse(leadId).success) return { ok: false, error: "Contato inválido." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };

  // RLS: só acha o lead se for do usuário
  const { data: lead } = await supabase.from("leads").select("company_cnpj, nome_empresa, email, telefone").eq("id", leadId).maybeSingle();
  if (!lead) return { ok: false, error: "Contato não encontrado." };

  if (!lead.company_cnpj) {
    if (!lead.email && !lead.nome_empresa) return { ok: false, error: "Sem nome nem e-mail para procurar o site." };
    const r = await checkCompanySite({ nome_fantasia: lead.nome_empresa, email: lead.email, telefone: lead.telefone });
    return { ok: true, data: { has: r.has, url: r.url, motivo: r.motivo, verificadoEm: new Date().toISOString() } };
  }

  // RLS de companies: só assinantes ativos enxergam
  const { data: c } = await supabase
    .from("companies")
    .select("cnpj, nome_fantasia, razao_social, email, telefone, has_website, website_url, site_motivo, site_verificado_em")
    .eq("cnpj", lead.company_cnpj)
    .maybeSingle();
  if (!c) return { ok: false, error: "Sua assinatura não está ativa ou a empresa saiu da base." };
  if (c.site_verificado_em && Date.now() - new Date(c.site_verificado_em).getTime() < RECENTE_MS) {
    return { ok: true, data: { has: c.has_website, url: c.website_url, motivo: c.site_motivo, verificadoEm: c.site_verificado_em } };
  }

  const r = await checkCompanySite(c);
  const { error } = await createAdminClient().rpc("worker_save_site_check", { p_cnpj: c.cnpj, p_has: r.has, p_url: r.url, p_motivo: r.motivo });
  if (error) console.error("[sites] salvar:", error.message);
  return { ok: true, data: { has: r.has, url: r.url, motivo: r.motivo, verificadoEm: new Date().toISOString() } };
}
