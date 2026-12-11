import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { planLimits } from "./status";

export const WARN_AT = 0.8;

export type UsageCheck =
  | { ok: true; used: number; limit: number; warning: boolean }
  | { ok: false; used: number; limit: number; message: string };

/**
 * Reserva `quantidade` empresas no limite mensal do plano — aplicado no BANCO
 * (função consume_usage, atômica). Aviso em 80%, bloqueio em 100%.
 * Usado nas Etapas 5–8 ao buscar empresas / montar campanhas.
 */
export async function consumeCompanies(userId: string, plano: string | null, quantidade: number): Promise<UsageCheck> {
  const limit = planLimits(plano).companiesPerMonth;
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("consume_usage", {
    p_user_id: userId,
    p_empresas: quantidade,
    p_limite_empresas: limit,
  });
  if (error || !data?.[0]) throw new Error(`Não foi possível registrar o uso: ${error?.message ?? "sem retorno"}`);

  const row = data[0];
  if (!row.ok) {
    const restante = Math.max(0, limit - row.total_empresas);
    return {
      ok: false,
      used: row.total_empresas,
      limit,
      message:
        restante > 0
          ? `Seu plano permite mais ${restante} empresas este mês. Diminua a lista ou faça upgrade.`
          : "Você atingiu o limite de empresas do mês. Faça upgrade para continuar.",
    };
  }
  return { ok: true, used: row.total_empresas, limit, warning: row.total_empresas >= limit * WARN_AT };
}

/** Soma mensagens enviadas (sem limite — só estatística). Usado pelo worker. */
export async function addSentMessages(userId: string, quantidade = 1) {
  const admin = createAdminClient();
  const { error } = await admin.rpc("consume_usage", { p_user_id: userId, p_mensagens: quantidade });
  if (error) throw new Error(`Não foi possível registrar mensagens: ${error.message}`);
}
