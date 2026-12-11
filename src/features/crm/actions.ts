"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { MESSAGE_COLUMNS, type MessageView } from "@/features/inbox/types";
import { loadKanban, loadStage, type KanbanData } from "./queries";
import { importSchema, leadPatchSchema, type LeadPatch } from "./schemas";
import { ETAPAS, LEAD_COLUMNS, toLeadView, type Etapa, type LeadView } from "./types";

export type CrmResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

const idSchema = z.uuid({ error: "Contato inválido." });

function friendly(err: { message?: string; code?: string } | null): string {
  if (err?.code === "P0001" && err.message) return err.message;
  if (err?.code === "23514") return "Algum campo passou do limite permitido.";
  if (err?.code === "42501") return "Você não tem permissão para isso.";
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}

async function client() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

/** Edita campos de CRM (etapa, tags, valor, notas, próxima tarefa…). A pontuação é recalculada no banco. */
export async function updateLead(id: string, patch: LeadPatch): Promise<CrmResult<LeadView>> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Contato inválido." };
  const parsed = leadPatchSchema.safeParse(patch);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos.", fieldErrors };
  }
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  const { data, error } = await supabase.from("leads").update(parsed.data).eq("id", id).select(LEAD_COLUMNS).maybeSingle();
  if (error) return { ok: false, error: friendly(error) };
  if (!data) return { ok: false, error: "Contato não encontrado." };
  return { ok: true, data: toLeadView(data as never) };
}

export async function deleteContacts(ids: string[]): Promise<CrmResult<number>> {
  const parsed = z.array(idSchema).min(1).max(500).safeParse(ids);
  if (!parsed.success) return { ok: false, error: "Selecione até 500 contatos." };
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  // RLS: só apaga contatos importados (os de campanha guardam o histórico das métricas)
  const { data, error } = await supabase.from("leads").delete().in("id", parsed.data).is("campaign_id", null).select("id");
  if (error) return { ok: false, error: friendly(error) };
  revalidatePath("/app/contatos");
  return { ok: true, data: data?.length ?? 0 };
}

export async function addTagToContacts(ids: string[], tag: string): Promise<CrmResult<number>> {
  const parsed = z
    .object({ ids: z.array(idSchema).min(1).max(500), tag: z.string().trim().min(1, "Escreva a tag.").max(24, "Tag com até 24 caracteres.") })
    .safeParse({ ids, tag });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  const t = parsed.data.tag.toLowerCase();
  const { data: rows } = await supabase.from("leads").select("id, tags").in("id", parsed.data.ids);
  let n = 0;
  for (const r of rows ?? []) {
    if (r.tags.includes(t) || r.tags.length >= 10) continue;
    const { error } = await supabase.from("leads").update({ tags: [...r.tags, t] }).eq("id", r.id);
    if (!error) n++;
  }
  revalidatePath("/app/contatos");
  return { ok: true, data: n };
}

export async function importContacts(rows: unknown): Promise<CrmResult<{ inseridos: number; repetidos: number; bloqueados: number }>> {
  const parsed = importSchema.safeParse(rows);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Arquivo inválido." };
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  const { data, error } = await supabase.rpc("contacts_import", { p_rows: parsed.data });
  if (error) return { ok: false, error: friendly(error) };
  revalidatePath("/app/contatos");
  return { ok: true, data: data?.[0] ?? { inseridos: 0, repetidos: 0, bloqueados: 0 } };
}

/** Detalhe do lead: dados da empresa (Receita) + histórico da conversa. */
export async function getLeadDetail(id: string): Promise<
  CrmResult<{
    lead: LeadView;
    empresa: {
      cnpj: string;
      razao_social: string | null;
      nome_fantasia: string | null;
      logradouro: string | null;
      numero: string | null;
      bairro: string | null;
      municipio: string;
      uf: string;
      cep: string | null;
      data_abertura: string | null;
      porte: string | null;
      has_website: boolean | null;
      website_url: string | null;
      site_motivo: string | null;
      site_verificado_em: string | null;
    } | null;
    mensagens: MessageView[];
    optOut: boolean;
  }>
> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Contato inválido." };
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  const { data: row } = await supabase.from("leads").select(LEAD_COLUMNS).eq("id", id).maybeSingle();
  if (!row) return { ok: false, error: "Contato não encontrado." };
  const lead = toLeadView(row as never);
  const [{ data: empresa }, { data: msgs }, { data: conv }] = await Promise.all([
    lead.company_cnpj
      ? supabase
          .from("companies")
          .select("cnpj, razao_social, nome_fantasia, logradouro, numero, bairro, municipio, uf, cep, data_abertura, porte, has_website, website_url, site_motivo, site_verificado_em")
          .eq("cnpj", lead.company_cnpj)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    lead.conversation_id
      ? supabase.from("messages").select(MESSAGE_COLUMNS).eq("conversation_id", lead.conversation_id).order("created_at", { ascending: false }).limit(50)
      : Promise.resolve({ data: [] }),
    lead.conversation_id ? supabase.from("conversations").select("classificacao").eq("id", lead.conversation_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return {
    ok: true,
    data: {
      lead,
      empresa: empresa ?? null,
      mensagens: ((msgs ?? []) as MessageView[]).reverse(),
      optOut: conv?.classificacao === "opt_out",
    },
  };
}

const kanbanFilter = z.object({ campanha: z.union([z.uuid(), z.literal("importados")]).optional(), q: z.string().trim().max(80).optional() });

export async function fetchKanban(f: { campanha?: string; q?: string }): Promise<CrmResult<KanbanData>> {
  const parsed = kanbanFilter.safeParse(f);
  if (!parsed.success) return { ok: false, error: "Filtro inválido." };
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  return { ok: true, data: await loadKanban(supabase, parsed.data) };
}

export async function fetchStage(etapa: Etapa, offset: number, f: { campanha?: string; q?: string }): Promise<CrmResult<LeadView[]>> {
  const parsed = z.object({ etapa: z.enum(ETAPAS), offset: z.number().int().min(0).max(20000), f: kanbanFilter }).safeParse({ etapa, offset, f });
  if (!parsed.success) return { ok: false, error: "Filtro inválido." };
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  return { ok: true, data: await loadStage(supabase, parsed.data.etapa, parsed.data.offset, parsed.data.f) };
}
