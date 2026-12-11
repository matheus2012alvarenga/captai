import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { CONVERSATION_COLUMNS, toConversationView, type ConversationView } from "./types";

/** Conversas do usuário, mais recentes primeiro (RLS: só as dele). */
export async function listConversations(supabase: SupabaseClient<Database>): Promise<ConversationView[]> {
  const { data } = await supabase
    .from("conversations")
    .select(CONVERSATION_COLUMNS)
    .not("ultima_mensagem_em", "is", null)
    .order("ultima_mensagem_em", { ascending: false })
    .limit(300);
  return (data ?? []).map((r) => toConversationView(r as never));
}

export async function listQuickReplies(supabase: SupabaseClient<Database>) {
  const { data } = await supabase.from("quick_replies").select("id, titulo, texto").order("created_at");
  return data ?? [];
}
