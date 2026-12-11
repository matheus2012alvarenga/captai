import { db, type QueueItem } from "./db.ts";
import { deliver, isOptOut } from "./deliver.ts";
import { log, rotulo } from "./log.ts";
import type { InstanceManager } from "./manager.ts";
import { mask } from "./phone.ts";
import type { WhatsAppSession } from "./provider.ts";

/**
 * Fila de mensagens AVULSAS (teste e envio manual pelo inbox). Saem na hora.
 * As campanhas têm agendador próprio, com as regras anti-bloqueio (campaigns.ts).
 */
const MAX_TENTATIVAS = 3;
const subCache = new Map<string, { ok: boolean; at: number }>();

export async function assinaturaAtiva(userId: string) {
  const hit = subCache.get(userId);
  if (hit && Date.now() - hit.at < 60_000) return hit.ok;
  const { data } = await db.from("subscriptions").select("status").eq("user_id", userId).maybeSingle();
  const ok = data?.status === "trialing" || data?.status === "active";
  subCache.set(userId, { ok, at: Date.now() });
  return ok;
}

export async function finalizar(item: Pick<QueueItem, "id">, patch: Partial<QueueItem>) {
  await db
    .from("send_queue")
    .update({ processado_em: new Date().toISOString(), ...patch })
    .eq("id", item.id);
}

export class QueueProcessor {
  private busy = new Set<string>();
  private ticking = false;

  constructor(private readonly manager: InstanceManager) {}

  /** Itens presos em "processando" (worker fechado no meio do envio) voltam para a fila. */
  async recover() {
    const { data } = await db.from("send_queue").update({ status: "pendente" }).eq("status", "processando").select("id");
    if (data?.length) log.info(`♻️  ${data.length} envio(s) interrompido(s) voltaram para a fila`);
  }

  async tick() {
    if (this.ticking) return;
    this.ticking = true;
    try {
      const livres = this.manager.connectedSessions().filter((s) => !this.busy.has(s.id));
      if (!livres.length) return;
      const { data: items, error } = await db.rpc("worker_claim_queue", { p_instance_ids: livres.map((s) => s.id), p_limit: 10 });
      if (error) throw new Error(error.message);
      if (!items?.length) return;
      const porInstancia = new Map<string, QueueItem[]>();
      for (const it of items) porInstancia.set(it.instance_id, [...(porInstancia.get(it.instance_id) ?? []), it]);
      for (const [id, lista] of porInstancia) {
        const s = livres.find((x) => x.id === id)!;
        this.busy.add(id);
        void this.runInstance(s, lista).finally(() => this.busy.delete(id));
      }
    } catch (e) {
      log.error("Erro ao ler a fila de envio", e);
    } finally {
      this.ticking = false;
    }
  }

  private async runInstance(s: { session: WhatsAppSession; inst: { id: string; nome: string } }, items: QueueItem[]) {
    for (const [i, item] of items.entries()) {
      await this.process(s.session, s.inst, item);
      if (i < items.length - 1) await new Promise((r) => setTimeout(r, 3000 + Math.random() * 4000));
    }
  }

  private async process(session: WhatsAppSession, inst: { id: string; nome: string }, item: QueueItem) {
    const destino = mask(item.telefone);
    try {
      if (!(await assinaturaAtiva(item.user_id))) {
        await finalizar(item, { status: "cancelada", erro: "Assinatura inativa: envios pausados." });
        log.info(`⏸  Assinatura inativa — envio para ${destino} cancelado`);
        return;
      }
      if (await isOptOut(item.telefone)) {
        await finalizar(item, { status: "opt_out", erro: "Este número pediu para não receber mensagens." });
        log.info(`🚫 ${destino} está na lista de opt-out — pulado`);
        return;
      }
      const r = await deliver(session, { userId: item.user_id, instanceId: inst.id, telefone: item.telefone, text: item.mensagem });
      if (r.kind === "sem_whatsapp") {
        await finalizar(item, { status: "sem_whatsapp", erro: "Este número não tem WhatsApp." });
        log.info(`📵 ${destino} não tem WhatsApp`);
        return;
      }
      await finalizar(item, { status: "enviada", message_id: r.messageId, erro: null });
      await db.rpc("worker_count_send", { p_instance: inst.id });
      log.info(`📤 Enviada para ${destino} por ${rotulo(inst)}${item.tipo === "teste" ? " (teste)" : ""}`);
    } catch (e) {
      const erro = e instanceof Error ? e.message : String(e);
      if (item.tentativas < MAX_TENTATIVAS) {
        await db
          .from("send_queue")
          .update({ status: "pendente", erro, agendado_para: new Date(Date.now() + 2 * 60_000).toISOString() })
          .eq("id", item.id);
        log.warn(`Falha ao enviar para ${destino} (tentativa ${item.tentativas}/${MAX_TENTATIVAS}): ${erro}. Nova tentativa em 2 min`);
      } else {
        await finalizar(item, { status: "falhou", erro });
        log.error(`Envio para ${destino} falhou após ${MAX_TENTATIVAS} tentativas`, erro);
      }
    }
  }
}
