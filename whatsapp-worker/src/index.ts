/**
 * Worker do WhatsApp — rode com `npm run worker` (na raiz) ao lado do `npm run dev`.
 * Conversa com o site SÓ pelo Supabase (sem abrir portas):
 *  - whatsapp_instances: o site pede (pending/logout/removing) → o worker executa e atualiza o status/QR
 *  - send_queue: o site enfileira → o worker envia
 *  - messages/conversations: o worker grava respostas e confirmações de leitura
 */
import { readFileSync } from "node:fs";
import { BaileysProvider } from "./baileys-provider.ts";
import { db } from "./db.ts";
import { env } from "./env.ts";
import { log } from "./log.ts";
import { InstanceManager } from "./manager.ts";
import { CampaignScheduler } from "./campaigns.ts";
import { QueueProcessor } from "./queue.ts";
import { SiteChecker } from "./sites.ts";

const VERSAO = (JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string }).version;

const manager = new InstanceManager(new BaileysProvider());
const queue = new QueueProcessor(manager);
const campanhas = new CampaignScheduler(manager);
const sites = new SiteChecker();
const intervals: NodeJS.Timeout[] = [];

process.on("unhandledRejection", (e) => log.error("Erro inesperado (o worker continua rodando)", e));
process.on("uncaughtException", (e) => log.error("Erro inesperado (o worker continua rodando)", e));

async function heartbeat() {
  const { error } = await db
    .from("worker_status")
    .upsert({ id: "principal", visto_em: new Date().toISOString(), versao: VERSAO, instancias_ativas: manager.activeCount });
  if (error) log.error("Falha ao registrar o batimento do worker", error.message);
}

/** Varredura de segurança (caso algum evento do Realtime se perca) */
async function sweep() {
  const { data, error } = await db.from("whatsapp_instances").select("*").not("status", "in", "(disconnected,expired,error)");
  if (error) return log.error("Falha ao ler as instâncias", error.message);
  for (const row of data ?? []) {
    const precisa = ["pending", "logout", "removing"].includes(row.status) || !manager.isRunning(row.id);
    if (precisa) await manager.reconcile(row);
  }
}

/** Campanhas rodando sem nada pendente (ex.: todos responderam) viram "concluída" */
async function fecharCampanhas() {
  const { data } = await db.from("campaigns").select("id, nome").eq("status", "rodando");
  for (const c of data ?? []) {
    const { data: st } = await db.rpc("worker_campaign_refresh", { p_campaign: c.id });
    if (st === "concluida") log.info(`🏁 Campanha "${c.nome}" concluída`);
  }
}

async function main() {
  console.log("");
  log.info(`🤖 Worker do WhatsApp v${VERSAO} iniciando…`);
  log.info(`📁 Sessões em ${env.sessionsDir}`);

  const { error } = await db.from("worker_status").select("id").limit(1);
  if (error) {
    log.error("Não consegui falar com o Supabase. Confira NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local", error.message);
    process.exit(1);
  }
  await heartbeat();
  await queue.recover();

  // Realtime: reage na hora aos pedidos do site
  db.channel("whatsapp-worker")
    .on("postgres_changes", { event: "*", schema: "public", table: "whatsapp_instances" }, (p) => {
      if (p.eventType === "DELETE") {
        const id = (p.old as { id?: string }).id;
        if (id) void manager.forget(id);
      } else void manager.reconcile(p.new as Parameters<typeof manager.reconcile>[0]);
    })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "send_queue" }, () => void queue.tick())
    .subscribe((status) => {
      if (status === "SUBSCRIBED") log.info("📡 Ouvindo o Supabase em tempo real");
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") log.warn("Realtime instável — seguindo com a varredura a cada 15s");
    });

  await sweep();
  intervals.push(setInterval(() => void heartbeat(), 20_000));
  intervals.push(setInterval(() => void sweep(), 15_000));
  intervals.push(setInterval(() => void queue.tick(), 30_000));
  setTimeout(() => void queue.tick(), 5_000);
  intervals.push(setInterval(() => campanhas.tick(), 5_000));
  intervals.push(setInterval(() => void fecharCampanhas(), 5 * 60_000));
  void fecharCampanhas();
  // Verificação de site em segundo plano (fila no banco; ver src/sites.ts)
  intervals.push(setInterval(() => void sites.tick().catch((e) => log.error("Verificação de sites", e)), 15_000));
  setTimeout(() => void sites.tick().catch(() => undefined), 8_000);
  if (env.siteConcurrency > 0) log.info(`🌐 Verificação de sites ligada (${env.siteConcurrency} por vez)`);
  log.info("✅ Worker pronto. Deixe esta janela aberta (Ctrl+C para parar).");
}

let encerrando = false;
async function shutdown() {
  if (encerrando) return;
  encerrando = true;
  log.info("👋 Encerrando o worker (as sessões continuam salvas)…");
  intervals.forEach(clearInterval);
  await manager.stopAll().catch(() => undefined);
  await db.removeAllChannels().catch(() => undefined);
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.on("SIGBREAK", shutdown); // Windows: fechar a janela / Ctrl+Break

void main();
