"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { CLASSIFICACOES } from "./classifier";

/**
 * Ações do inbox. As que mexem em conversa passam por funções do banco
 * (security definer) que conferem o dono; respostas rápidas usam RLS.
 */
export type InboxResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const id = z.uuid({ error: "Conversa inválida." });

function friendly(err: { message?: string; code?: string } | null): string {
  if (err?.code === "P0001" && err.message) return err.message;
  if (err?.code === "28000") return "Entre na sua conta de novo.";
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}

async function client() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function sendInboxMessage(conversationId: string, texto: string): Promise<InboxResult<string>> {
  const parsed = z
    .object({ id, texto: z.string().trim().min(1, "Escreva uma mensagem.").max(4000, "Mensagem muito longa (máx. 4.000 caracteres).") })
    .safeParse({ id: conversationId, texto });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Mensagem inválida." };
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  const { data, error } = await supabase.rpc("inbox_send", { p_conversation: parsed.data.id, p_texto: parsed.data.texto });
  if (error) return { ok: false, error: friendly(error) };
  return { ok: true, data };
}

export async function setClassificacao(conversationId: string, classificacao: string): Promise<InboxResult> {
  const parsed = z.object({ id, c: z.enum(CLASSIFICACOES) }).safeParse({ id: conversationId, c: classificacao });
  if (!parsed.success) return { ok: false, error: "Classificação inválida." };
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  const { error } = await supabase.rpc("inbox_set_classificacao", { p_conversation: parsed.data.id, p_class: parsed.data.c });
  return error ? { ok: false, error: friendly(error) } : { ok: true, data: undefined };
}

export async function markRead(conversationId: string): Promise<InboxResult> {
  if (!id.safeParse(conversationId).success) return { ok: false, error: "Conversa inválida." };
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  const { error } = await supabase.rpc("inbox_mark_read", { p_conversation: conversationId });
  return error ? { ok: false, error: friendly(error) } : { ok: true, data: undefined };
}

export async function setAssumida(conversationId: string, assumida: boolean): Promise<InboxResult<number>> {
  if (!id.safeParse(conversationId).success) return { ok: false, error: "Conversa inválida." };
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  const { data, error } = await supabase.rpc("inbox_set_assumida", { p_conversation: conversationId, p_assumida: assumida });
  return error ? { ok: false, error: friendly(error) } : { ok: true, data: data ?? 0 };
}

const quickSchema = z.object({
  titulo: z.string().trim().min(1, "Dê um título.").max(40, "Título com até 40 caracteres."),
  texto: z.string().trim().min(1, "Escreva o texto.").max(1000, "Texto com até 1.000 caracteres."),
});

export async function createQuickReply(input: { titulo: string; texto: string }): Promise<InboxResult<{ id: string; titulo: string; texto: string }>> {
  const parsed = quickSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  const { data, error } = await supabase
    .from("quick_replies")
    .insert({ user_id: user.id, ...parsed.data })
    .select("id, titulo, texto")
    .single();
  return error ? { ok: false, error: friendly(error) } : { ok: true, data };
}

export async function deleteQuickReply(replyId: string): Promise<InboxResult> {
  if (!z.uuid().safeParse(replyId).success) return { ok: false, error: "Resposta inválida." };
  const { supabase, user } = await client();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  const { error } = await supabase.from("quick_replies").delete().eq("id", replyId);
  return error ? { ok: false, error: friendly(error) } : { ok: true, data: undefined };
}
