import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { INSTANCE_COLUMNS, type InstanceView } from "./types";

/** Números do usuário logado (RLS garante que só vêm os dele). */
export async function getMyInstances(supabase: SupabaseClient<Database>): Promise<InstanceView[]> {
  const { data } = await supabase.from("whatsapp_instances").select(INSTANCE_COLUMNS).order("created_at");
  return (data ?? []) as InstanceView[];
}
