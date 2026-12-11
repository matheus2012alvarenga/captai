import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getClientEnv, getServerEnv } from "@/lib/env";

/**
 * Cliente com SERVICE ROLE: ignora RLS.
 * Só para o servidor (webhook do Stripe, controle de uso). Nunca importe no navegador —
 * o pacote "server-only" quebra o build se isso acontecer.
 */
export function createAdminClient() {
  const { NEXT_PUBLIC_SUPABASE_URL } = getClientEnv();
  const { SUPABASE_SERVICE_ROLE_KEY } = getServerEnv();
  return createClient<Database>(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
