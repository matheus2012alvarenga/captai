import path from "node:path";
import { z } from "zod";

/**
 * Variáveis do worker. Ele lê o MESMO .env.local do site (o script `npm run worker` já passa
 * --env-file=../.env.local). A service_role fica só aqui no worker — nunca no navegador.
 */
const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ error: "NEXT_PUBLIC_SUPABASE_URL ausente ou inválida no .env.local" }),
  SUPABASE_SERVICE_ROLE_KEY: z.string({ error: "SUPABASE_SERVICE_ROLE_KEY ausente no .env.local" }).min(20),
  /** Pasta das credenciais do WhatsApp (uma subpasta por instância). Fica no .gitignore. */
  WHATSAPP_SESSIONS_DIR: z.string().optional(),
  /** Mostra os logs internos do Baileys (debug). */
  WHATSAPP_DEBUG: z.enum(["0", "1"]).default("0"),
  /** Verificações de site simultâneas (0 desliga a rotina em segundo plano). */
  SITE_CHECK_CONCURRENCY: z.coerce.number().int().min(0).max(32).default(6),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("❌ Configuração inválida do worker:");
  for (const issue of parsed.error.issues) console.error(`   • ${issue.message}`);
  console.error("   Confira o arquivo .env.local na raiz do projeto.");
  process.exit(1);
}

export const env = {
  supabaseUrl: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
  serviceRoleKey: parsed.data.SUPABASE_SERVICE_ROLE_KEY,
  sessionsDir: path.resolve(parsed.data.WHATSAPP_SESSIONS_DIR ?? path.join(import.meta.dirname, "..", "sessions")),
  debug: parsed.data.WHATSAPP_DEBUG === "1",
  siteConcurrency: parsed.data.SITE_CHECK_CONCURRENCY,
};
