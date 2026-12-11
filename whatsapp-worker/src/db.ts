import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database.ts";
import { env } from "./env.ts";

/** Cliente com service_role (ignora RLS). Usado SÓ dentro do worker. */
export const db = createClient<Database>(env.supabaseUrl, env.serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export type Instance = Database["public"]["Tables"]["whatsapp_instances"]["Row"];
export type QueueItem = Database["public"]["Tables"]["send_queue"]["Row"];
export type InstanceStatus =
  | "pending"
  | "qr"
  | "connecting"
  | "connected"
  | "disconnected"
  | "expired"
  | "logout"
  | "removing"
  | "error";

/** Atualiza a instância; com `onlyIf`, só muda se o status atual estiver na lista (evita sobrescrever um pedido do usuário). */
export async function updateInstance(
  id: string,
  patch: Database["public"]["Tables"]["whatsapp_instances"]["Update"],
  onlyIf?: InstanceStatus[],
) {
  let q = db.from("whatsapp_instances").update(patch).eq("id", id);
  if (onlyIf) q = q.in("status", onlyIf);
  const { error } = await q;
  if (error) throw new Error(`Falha ao atualizar a instância: ${error.message}`);
}
