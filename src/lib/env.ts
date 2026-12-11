import { z } from "zod";

/**
 * Validação das variáveis de ambiente com Zod.
 *
 * - `clientEnv`: só variáveis NEXT_PUBLIC_*, seguras para o navegador.
 * - `serverEnv()`: chaves secretas. Só pode ser chamada no servidor/worker.
 *   Ela é preguiçosa (função) para não quebrar páginas que ainda não usam as chaves.
 */

const clientSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url("NEXT_PUBLIC_SUPABASE_URL inválida"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, "NEXT_PUBLIC_SUPABASE_ANON_KEY ausente"),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().startsWith("pk_").optional(),
  NEXT_PUBLIC_APP_URL: z.url().default("http://localhost:3000"),
});

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, "SUPABASE_SERVICE_ROLE_KEY ausente"),
  STRIPE_SECRET_KEY: z.string().startsWith("sk_", "STRIPE_SECRET_KEY deve começar com sk_"),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_").optional(),
  STRIPE_PRICE_PRO_MONTHLY: z.string().startsWith("price_"),
  STRIPE_PRICE_PRO_YEARLY: z.string().startsWith("price_"),
  STRIPE_PORTAL_CONFIGURATION_ID: z.string().startsWith("bpc_").optional(),
});

function formatIssues(error: z.ZodError): string {
  return error.issues.map((i) => `  • ${i.path.join(".")}: ${i.message}`).join("\n");
}

/** Variáveis públicas. As NEXT_PUBLIC_* precisam ser lidas literalmente para o Next embutir no bundle. */
export function getClientEnv() {
  const parsed = clientSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || undefined,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || undefined,
  });
  if (!parsed.success) {
    throw new Error(`❌ Variáveis de ambiente públicas inválidas:\n${formatIssues(parsed.error)}\nConfira o .env.local.`);
  }
  return parsed.data;
}

/** Variáveis secretas. NUNCA importe isto em componentes "use client". */
export function getServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() foi chamado no navegador. Chaves secretas só no servidor.");
  }
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`❌ Variáveis de ambiente do servidor inválidas:\n${formatIssues(parsed.error)}\nConfira o .env.local.`);
  }
  return parsed.data;
}
