import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { ContactsFilter } from "./schemas";
import { ETAPAS, LEAD_COLUMNS, toLeadView, type Etapa, type LeadView } from "./types";

type DB = SupabaseClient<Database>;
export const PAGE_SIZE = 50;
export const KANBAN_PAGE = 40;

/** Remove caracteres que quebram o filtro "or" do PostgREST */
export const cleanSearch = (q: string) => q.replace(/[,()*%\\]/g, " ").trim();

/** Filtros comuns da lista de contatos (RLS já restringe ao usuário). */
function applyFilters<Q extends { or: (f: string) => Q; eq: (c: string, v: string) => Q; is: (c: string, v: null) => Q; contains: (c: string, v: string[]) => Q }>(
  q: Q,
  f: Pick<ContactsFilter, "q" | "etapa" | "tag" | "campanha">,
): Q {
  if (f.q) {
    const s = cleanSearch(f.q);
    const digits = s.replace(/\D/g, "");
    const ors = [`nome_empresa.ilike.%${s}%`, `bairro.ilike.%${s}%`, `email.ilike.%${s}%`];
    if (digits.length >= 4) ors.push(`telefone.like.%${digits}%`, `company_cnpj.like.%${digits}%`);
    if (s) q = q.or(ors.join(","));
  }
  if (f.etapa) q = q.eq("etapa_crm", f.etapa);
  if (f.tag) q = q.contains("tags", [f.tag]);
  if (f.campanha === "importados") q = q.is("campaign_id", null);
  else if (f.campanha) q = q.eq("campaign_id", f.campanha);
  return q;
}

export async function listContacts(supabase: DB, f: ContactsFilter) {
  const pagina = f.pagina ?? 1;
  let q = supabase.from("leads").select(LEAD_COLUMNS, { count: "exact" });
  q = applyFilters(q, f);
  if (f.ordem === "score") q = q.order("score", { ascending: false }).order("updated_at", { ascending: false });
  else if (f.ordem === "nome") q = q.order("nome_empresa", { ascending: true, nullsFirst: false });
  else q = q.order("updated_at", { ascending: false });
  const { data, count } = await q.range((pagina - 1) * PAGE_SIZE, pagina * PAGE_SIZE - 1);
  return { rows: (data ?? []).map((r) => toLeadView(r as never)), total: count ?? 0, pagina };
}

/** Todos os contatos filtrados (exportação CSV), em blocos. */
export async function* iterateContacts(supabase: DB, f: ContactsFilter) {
  for (let from = 0; from < 50_000; from += 1000) {
    let q = supabase.from("leads").select(LEAD_COLUMNS);
    q = applyFilters(q, f);
    const { data } = await q.order("created_at").order("id").range(from, from + 999);
    if (!data?.length) return;
    yield data.map((r) => toLeadView(r as never));
    if (data.length < 1000) return;
  }
}

export async function listFilterOptions(supabase: DB) {
  const [{ data: camps }, { data: tagRows }] = await Promise.all([
    supabase.from("campaigns").select("id, nome").order("created_at", { ascending: false }).limit(100),
    supabase.from("leads").select("tags").filter("tags", "neq", "{}").order("updated_at", { ascending: false }).limit(3000),
  ]);
  const tags = [...new Set((tagRows ?? []).flatMap((r) => r.tags))].sort((a, b) => a.localeCompare(b, "pt-BR")).slice(0, 100);
  return { campanhas: camps ?? [], tags };
}

export type KanbanData = Record<Etapa, { leads: LeadView[]; total: number; valor: number }>;

export async function loadKanban(supabase: DB, f: { campanha?: string; q?: string }): Promise<KanbanData> {
  const busca = f.q ? cleanSearch(f.q) || null : null;
  const campanha = f.campanha && f.campanha !== "importados" ? f.campanha : null;
  const [counts, ...cols] = await Promise.all([
    supabase.rpc("crm_stage_counts", { p_campaign: campanha, p_busca: busca }),
    ...ETAPAS.map((e) => loadStage(supabase, e, 0, f)),
  ]);
  const out = {} as KanbanData;
  ETAPAS.forEach((e, i) => {
    const c = counts.data?.find((x) => x.etapa === e);
    out[e] = { leads: cols[i]!, total: c?.total ?? 0, valor: Number(c?.valor ?? 0) };
  });
  return out;
}

export async function loadStage(supabase: DB, etapa: Etapa, offset: number, f: { campanha?: string; q?: string }) {
  let q = supabase.from("leads").select(LEAD_COLUMNS).eq("etapa_crm", etapa);
  q = applyFilters(q, { q: f.q, campanha: f.campanha });
  const { data } = await q
    .order("score", { ascending: false })
    .order("etapa_em", { ascending: false })
    .range(offset, offset + KANBAN_PAGE - 1);
  return (data ?? []).map((r) => toLeadView(r as never));
}

export interface Dashboard {
  meses: { mes: string; abordados: number; clientes: number }[];
  funil: { abordados: number; responderam: number; interessados: number; reunioes: number; fechados: number };
  mes_atual: { abordados: number; responderam: number; fechados: number; valor_fechado: number };
  pipeline_valor: number;
  tarefas_hoje: number;
}

export async function loadDashboard(supabase: DB): Promise<Dashboard | null> {
  const { data } = await supabase.rpc("crm_dashboard");
  return (data as unknown as Dashboard) ?? null;
}
