/**
 * Agendador de campanhas com regras anti-bloqueio, por número:
 *  - janela de horário (dias e horas da campanha, fuso de São Paulo) — conferida no banco
 *  - intervalo aleatório entre mensagens (padrão 45–180s)
 *  - lotes (padrão 40): ao fechar um lote, pausa longa de 15–30 min
 *  - limite diário com aquecimento (20/dia no começo, +10 por dia, até o teto do número)
 *  - follow-ups vencidos têm prioridade; quem respondeu não recebe follow-up
 *  - pausa automática da campanha se muitas mensagens falharem (função no banco)
 */
import { cleanCompanyName } from "@/features/messages/company-name";
import { getMessageGenerator, type CompanyForMessage, type MessageContext } from "@/features/messages/generator";
import { validateTemplate } from "@/features/messages/spintax";
import { hojeSP, limiteEfetivo } from "@/features/whatsapp/limits";
import { db, type QueueItem } from "./db.ts";
import { deliver, isOptOut } from "./deliver.ts";
import { log, rotulo } from "./log.ts";
import type { InstanceManager } from "./manager.ts";
import { mask } from "./phone.ts";
import type { WhatsAppSession } from "./provider.ts";
import { assinaturaAtiva, finalizar } from "./queue.ts";
import { siteDaEmpresa } from "./sites.ts";

const MAX_TENTATIVAS = 3;
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const gen = getMessageGenerator();

interface Campanha {
  id: string;
  nome: string;
  contexto: MessageContext;
  lote: number;
  intervaloMin: number;
  intervaloMax: number;
  semSite: boolean;
}

interface Estado {
  nextAt: number;
  noLote: number;
  lote: number;
  ultimoLogOcioso: number;
  limiteLogado?: string;
}

type Resultado = "enviada" | "pulada" | "erro";

export class CampaignScheduler {
  private estados = new Map<string, Estado>();
  private busy = new Set<string>();
  private cache = new Map<string, { c: Campanha; at: number }>();

  constructor(private readonly manager: InstanceManager) {}

  /** Chamado a cada 5s: dispara um envio por número que esteja "na vez". */
  tick() {
    const agora = Date.now();
    for (const s of this.manager.connectedSessions()) {
      if (this.busy.has(s.id)) continue;
      let st = this.estados.get(s.id);
      if (!st) {
        // Ao (re)conectar, espera um pouco antes do primeiro envio
        st = { nextAt: agora + rand(10_000, 30_000), noLote: 0, lote: 1, ultimoLogOcioso: 0 };
        this.estados.set(s.id, st);
      }
      if (agora < st.nextAt) continue;
      this.busy.add(s.id);
      void this.step(s, st)
        .catch((e) => {
          log.error(`Agendador de ${rotulo(s.inst)}`, e);
          st.nextAt = Date.now() + 60_000;
        })
        .finally(() => this.busy.delete(s.id));
    }
  }

  private async campanha(id: string): Promise<Campanha | null> {
    const hit = this.cache.get(id);
    if (hit && Date.now() - hit.at < 60_000) return hit.c;
    const { data } = await db
      .from("campaigns")
      .select("id, nome, contexto_json, lote_tamanho, intervalo_min, intervalo_max, sem_site")
      .eq("id", id)
      .maybeSingle();
    if (!data) return null;
    const c: Campanha = {
      id: data.id,
      nome: data.nome,
      contexto: data.contexto_json as unknown as MessageContext,
      lote: data.lote_tamanho,
      intervaloMin: data.intervalo_min,
      intervaloMax: data.intervalo_max,
      semSite: data.sem_site,
    };
    this.cache.set(id, { c, at: Date.now() });
    return c;
  }

  private async step(s: { id: string; session: WhatsAppSession; inst: { id: string; nome: string } }, st: Estado) {
    const { data: inst } = await db
      .from("whatsapp_instances")
      .select("limite_diario, conectado_em, enviados_hoje, enviados_dia")
      .eq("id", s.id)
      .single();
    if (!inst) return;

    // Limite diário (com aquecimento)
    const hoje = hojeSP();
    const limite = limiteEfetivo(inst);
    const enviados = inst.enviados_dia === hoje ? inst.enviados_hoje : 0;
    if (enviados >= limite) {
      if (st.limiteLogado !== hoje) {
        st.limiteLogado = hoje;
        log.info(`⏸  ${rotulo(s.inst)}: limite de hoje atingido (${limite} mensagens). Continua amanhã.`);
      }
      st.nextAt = Date.now() + 5 * 60_000;
      return;
    }

    const { data, error } = await db.rpc("worker_next_campaign_item", { p_instance: s.id });
    if (error) throw new Error(error.message);
    const item = data?.[0];
    if (!item) {
      // Nada na vez: fora do horário, campanha pausada ou fila vazia
      if (Date.now() - st.ultimoLogOcioso > 30 * 60_000) {
        const { data: pend } = await db.rpc("worker_pending_campaign_items", { p_instance: s.id });
        if (pend && pend > 0) {
          st.ultimoLogOcioso = Date.now();
          log.info(`⏸  ${rotulo(s.inst)}: fora do horário da campanha, aguardando… (${pend} na fila)`);
        }
      }
      st.nextAt = Date.now() + 30_000;
      return;
    }

    const c = await this.campanha(item.campaign_id!);
    if (!c) {
      await finalizar(item, { status: "cancelada", erro: "Campanha removida." });
      return;
    }

    const r = await this.processar(s.session, s.inst, item, c, { enviados: enviados + 1, limite });
    if (r === "enviada") {
      st.noLote++;
      if (st.noLote >= c.lote) {
        const pausa = rand(15, 30) * 60_000;
        log.info(`📦 ${rotulo(s.inst)}: lote ${st.lote} concluído (${st.noLote} mensagens). Próximo lote em ${Math.round(pausa / 60_000)} min`);
        st.lote++;
        st.noLote = 0;
        st.nextAt = Date.now() + pausa;
      } else {
        st.nextAt = Date.now() + rand(c.intervaloMin, c.intervaloMax) * 1000;
      }
    } else if (r === "pulada") {
      st.nextAt = Date.now() + rand(4_000, 9_000); // número sem WhatsApp: segue logo, sem gastar o intervalo
    } else {
      st.nextAt = Date.now() + 60_000;
    }
  }

  private async processar(
    session: WhatsAppSession,
    inst: { id: string; nome: string },
    item: QueueItem,
    c: Campanha,
    dia: { enviados: number; limite: number },
  ): Promise<Resultado> {
    const empresa = (item.variaveis ?? {}) as unknown as CompanyForMessage;
    const nome = cleanCompanyName(empresa) || mask(item.telefone);
    const quem = `${nome} (${mask(item.telefone)})`;
    const tipo = item.tipo === "followup" ? ` · follow-up ${item.followup_index}` : "";
    try {
      if (!(await assinaturaAtiva(item.user_id))) {
        await db.from("send_queue").update({ status: "pendente", tentativas: item.tentativas - 1 }).eq("id", item.id);
        return "erro";
      }
      if (await isOptOut(item.telefone)) {
        await finalizar(item, { status: "opt_out", erro: "Este número pediu para não receber mensagens." });
        await db.rpc("worker_campaign_refresh", { p_campaign: c.id });
        log.info(`🚫 ${quem} pediu opt-out — pulado`);
        return "pulada";
      }

      // Campanha "só sem site": confere (ou verifica agora) antes da 1ª mensagem
      if (c.semSite && item.tipo === "inicial" && empresa.cnpj) {
        const site = await siteDaEmpresa(empresa.cnpj);
        if (site.has === true) {
          await db.rpc("worker_campaign_skip_site", { p_item: item.id, p_url: site.url });
          log.info(`🌐 ${quem} já tem site (${site.url}) — pulado`);
          return "pulada";
        }
      }

      // Monta o texto na hora do envio (a {saudacao} respeita o horário real)
      const template = item.is_template ? item.mensagem : null;
      if (template && validateTemplate(template)) throw new Error(`Mensagem com erro: ${validateTemplate(template)}`);
      const texto = template ? gen.render(template, c.contexto, empresa, { seed: item.id }) : item.mensagem;

      const r = await deliver(session, {
        userId: item.user_id,
        instanceId: inst.id,
        telefone: item.telefone,
        text: texto,
        cnpj: empresa.cnpj ?? null,
        contatoNome: nome,
      });
      if (r.kind === "sem_whatsapp") {
        await finalizar(item, { status: "sem_whatsapp", erro: "Este número não tem WhatsApp." });
        // Sem WhatsApp na 1ª mensagem → não adianta follow-up (nem é criado)
        await db.rpc("worker_campaign_refresh", { p_campaign: c.id });
        log.info(`📵 ${quem} não tem WhatsApp — pulado`);
        return "pulada";
      }
      const { error } = await db.rpc("worker_campaign_sent", { p_item: item.id, p_message: r.messageId, p_conversation: r.conversationId });
      if (error) log.error("Falha ao registrar o envio", error.message);
      log.info(`📤 Enviada para ${quem} · ${c.nome}${tipo} · ${dia.enviados}/${dia.limite} hoje por ${rotulo(inst)}`);
      return "enviada";
    } catch (e) {
      const erro = e instanceof Error ? e.message : String(e);
      if (item.tentativas < MAX_TENTATIVAS) {
        await db
          .from("send_queue")
          .update({ status: "pendente", erro, agendado_para: new Date(Date.now() + 5 * 60_000).toISOString() })
          .eq("id", item.id);
        log.warn(`Falha ao enviar para ${quem} (tentativa ${item.tentativas}/${MAX_TENTATIVAS}): ${erro}. Nova tentativa em 5 min`);
      } else {
        await finalizar(item, { status: "falhou", erro });
        const { data: st } = await db.rpc("worker_campaign_refresh", { p_campaign: c.id });
        log.error(`Envio para ${quem} falhou após ${MAX_TENTATIVAS} tentativas`, erro);
        if (st === "pausada") log.warn(`Campanha "${c.nome}" pausada automaticamente por excesso de falhas`);
      }
      return "erro";
    }
  }
}
