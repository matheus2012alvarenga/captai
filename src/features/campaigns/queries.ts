import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { CampaignStatus, CampaignView } from "./schemas";

const ZERO: CampaignView["m"] = {
  total: 0,
  processadas: 0,
  enviadas: 0,
  entregues: 0,
  lidas: 0,
  respondidas: 0,
  interessados: 0,
  sem_whatsapp: 0,
  com_site: 0,
  falhas: 0,
  pendentes: 0,
  followups_agendados: 0,
  proximo_followup: null,
  ultimo_envio: null,
};

/** Campanhas do usuário com métricas (RLS: só as dele). */
export async function listCampaigns(supabase: SupabaseClient<Database>): Promise<CampaignView[]> {
  const [{ data: rows }, { data: metrics }] = await Promise.all([
    supabase
      .from("campaigns")
      .select("id, nome, status, pausa_motivo, created_at, concluida_em, lote_tamanho, janela_json, contexto_json")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.rpc("campaign_metrics"),
  ]);
  const byId = new Map((metrics ?? []).map((m) => [m.campaign_id, m]));
  return (rows ?? []).map((r) => {
    const ctx = (r.contexto_json ?? {}) as { nichoNome?: string; cidade?: string };
    const m = byId.get(r.id);
    return {
      id: r.id,
      nome: r.nome,
      status: r.status as CampaignStatus,
      pausa_motivo: r.pausa_motivo,
      created_at: r.created_at,
      concluida_em: r.concluida_em,
      lote_tamanho: r.lote_tamanho,
      janela: r.janela_json as CampaignView["janela"],
      nichoNome: ctx.nichoNome ?? "",
      cidade: ctx.cidade ?? "",
      m: m ? { ...ZERO, ...m } : ZERO,
    };
  });
}
