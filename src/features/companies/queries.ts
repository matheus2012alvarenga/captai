import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { NICHOS } from "./nichos";
import { ABERTURAS, PAGE_SIZE, type SearchFilters } from "./schemas";

export type CompanyResult = {
  cnpj: string;
  nome_fantasia: string | null;
  razao_social: string | null;
  cnae_principal: string;
  porte: string | null;
  matriz: boolean;
  data_abertura: string | null;
  logradouro: string | null;
  numero: string | null;
  bairro: string | null;
  cep: string | null;
  municipio: string;
  uf: string;
  telefone: string;
  is_celular: boolean;
  email: string | null;
  has_website: boolean | null;
  website_url: string | null;
};

export function nichoBySlug(slug: string) {
  return NICHOS.find((n) => n.slug === slug) ?? null;
}

/** Data (AAAA-MM-DD, fuso de São Paulo) de N meses atrás. */
export function monthsAgo(months: number): string {
  const today = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  today.setMonth(today.getMonth() - months);
  return today.toISOString().slice(0, 10);
}

/**
 * Busca empresas com os filtros do usuário. Roda como o usuário logado:
 * a RLS só libera a tabela para quem tem assinatura ativa ou em teste.
 */
export async function searchCompanies(
  f: SearchFilters,
  opts: { excluirCnpjs?: string[]; pageSize?: number } = {},
): Promise<{ total: number; rows: CompanyResult[]; error: string | null }> {
  const nicho = nichoBySlug(f.nicho);
  if (!nicho) return { total: 0, rows: [], error: "Tipo de negócio desconhecido." };
  const ab = ABERTURAS[f.abertura];
  const pageSize = opts.pageSize ?? PAGE_SIZE;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_companies", {
    p_municipio_ibge: f.municipioIbge,
    p_cnaes: nicho.cnaes,
    p_bairros: f.bairros.length ? f.bairros : undefined,
    p_portes: f.portes.length ? f.portes : undefined,
    // "menos de 12 meses" = aberta depois de hoje-12m; "mais de 36 meses" = aberta antes de hoje-36m
    p_aberta_desde: ab.maxMonths !== null ? monthsAgo(ab.maxMonths) : undefined,
    p_aberta_ate: ab.minMonths !== null ? monthsAgo(ab.minMonths) : undefined,
    p_so_matriz: f.soMatriz,
    p_so_celular: f.soCelular,
    p_excluir_cnpjs: opts.excluirCnpjs?.length ? opts.excluirCnpjs : undefined,
    p_limit: pageSize,
    p_offset: (f.pagina - 1) * pageSize,
    p_sem_site: f.semSite,
  });
  // "Só sem site": pede ao worker para verificar (em segundo plano) quem ainda não foi verificado
  if (!error && f.semSite && f.pagina === 1) {
    void supabase
      .rpc("sites_enqueue_search", { p_municipio_ibge: f.municipioIbge, p_cnaes: nicho.cnaes, p_bairros: f.bairros, p_so_celular: f.soCelular })
      .then(({ error: e }) => e && console.error("[sites] enfileirar:", e.message));
  }
  if (error) {
    console.error("[busca] search_companies:", error.message);
    return { total: 0, rows: [], error: "Não consegui buscar agora. Tente de novo em instantes." };
  }
  const rows = (data ?? []) as (CompanyResult & { total: number })[];
  return { total: rows[0] ? Number(rows[0].total) : 0, rows: rows.map((r) => {
      const row: Partial<typeof r> = { ...r };
      delete row.total;
      return row as CompanyResult;
    }), error: null };
}

/** Bairros da cidade (com contagem), opcionalmente só do nicho escolhido. */
export async function listBairros(municipioIbge: number, nichoSlug?: string, limit = 500) {
  const supabase = await createClient();
  const cnaes = nichoSlug ? nichoBySlug(nichoSlug)?.cnaes : undefined;
  const { data, error } = await supabase.rpc("list_bairros", { p_municipio_ibge: municipioIbge, p_cnaes: cnaes, p_limit: limit });
  if (error) {
    console.error("[busca] list_bairros:", error.message);
    return [];
  }
  return (data ?? []).map((b) => ({ bairro: b.bairro, total: Number(b.total) }));
}

/** Último import da Receita: mês da base e estados disponíveis. */
export async function getCoverage(): Promise<{ refMes: string; ufs: string[]; total: number; concluidoEm: string } | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("receita_imports")
    .select("ref_mes, ufs, total, concluido_em")
    .order("concluido_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? { refMes: data.ref_mes, ufs: data.ufs, total: data.total, concluidoEm: data.concluido_em } : null;
}

export interface CidadeDisponivel {
  uf: string;
  ibge: number;
  nome: string;
  total: number;
}

/** Cidades que têm empresas na base (o onboarding e o assistente só oferecem essas). */
export const listCidadesDisponiveis = cache(async (): Promise<CidadeDisponivel[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_cidades_disponiveis");
  if (error) {
    console.error("[busca] list_cidades_disponiveis:", error.message);
    return [];
  }
  return (data ?? []).map((c) => ({ uf: c.uf, ibge: c.municipio_ibge, nome: c.municipio, total: Number(c.total) }));
});
