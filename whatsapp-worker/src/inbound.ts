import { CLASSIFICACAO_INFO, classifyReply } from "@/features/inbox/classifier";
import { db, type Instance } from "./db.ts";
import { log, rotulo } from "./log.ts";
import { brVariants } from "./phone.ts";
import type { DeliveryStatus, InboundMessage } from "./provider.ts";

/**
 * Mensagens recebidas. Privacidade (LGPD): só gravamos conversas que o app INICIOU
 * (existe um registro em `conversations`). Conversas pessoais do número ficam fora do sistema.
 */
export async function handleInbound(inst: Pick<Instance, "id" | "user_id" | "nome">, msgs: InboundMessage[]) {
  for (const m of msgs) {
    const variants = m.phone ? brVariants(m.phone) : [];
    const filters = [`wa_jid.eq.${m.jid}`, ...(variants.length ? [`telefone.in.(${variants.join(",")})`] : [])];
    const { data: conv } = await db
      .from("conversations")
      .select("id, nao_lidas, contato_nome, wa_jid")
      .eq("instance_id", inst.id)
      .or(filters.join(","))
      .limit(1)
      .maybeSingle();
    if (!conv) continue;

    const { data: gravada, error } = await db.from("messages").upsert(
      {
        user_id: inst.user_id,
        conversation_id: conv.id,
        instance_id: inst.id,
        wa_message_id: m.waMessageId,
        direcao: m.fromMe ? "saida" : "entrada",
        conteudo: m.text.slice(0, 4000),
        status: m.fromMe ? "enviada" : "recebida",
        enviada_em: m.timestamp.toISOString(),
      },
      { onConflict: "instance_id,wa_message_id", ignoreDuplicates: true },
    ).select("id");
    if (error) {
      log.error(`Não foi possível gravar a mensagem recebida (${rotulo(inst)})`, error.message);
      continue;
    }
    // Já gravada antes (o WhatsApp reenvia o histórico ao reconectar) → não conta de novo
    const msgId = gravada?.[0]?.id;
    if (!msgId) continue;

    await db
      .from("conversations")
      .update({
        ultima_mensagem: m.text.slice(0, 200),
        ultima_mensagem_em: m.timestamp.toISOString(),
        ...(m.fromMe ? {} : { nao_lidas: conv.nao_lidas + 1 }),
        ...(!conv.contato_nome && m.pushName && !m.fromMe ? { contato_nome: m.pushName } : {}),
        ...(m.jid.endsWith("@lid") || !conv.wa_jid ? { wa_jid: m.jid } : {}),
      })
      .eq("id", conv.id);

    if (!m.fromMe) {
      // Respondeu → follow-ups desse contato param na hora
      const { data: cancelados } = await db.rpc("worker_lead_replied", { p_conversation: conv.id });
      if (cancelados) log.info(`⏹  ${cancelados} follow-up(s) cancelado(s): o contato respondeu`);

      // Classificação por regras (opt-out bloqueia o telefone em todas as contas)
      const c = classifyReply(m.text);
      const { error: cErr } = await db.rpc("worker_classify_message", { p_message: msgId, p_class: c.classificacao, p_motivo: c.motivo });
      if (cErr) log.error("Não foi possível classificar a resposta", cErr.message);
      log.info(
        `💬 Resposta de ${m.pushName ?? "contato"} em ${rotulo(inst)}: "${m.text.slice(0, 60)}${m.text.length > 60 ? "…" : ""}" → ${CLASSIFICACAO_INFO[c.classificacao].label}${c.motivo ? ` ("${c.motivo}")` : ""}`,
      );
      if (c.classificacao === "opt_out") log.info(`🚫 Opt-out: este telefone não recebe mais mensagens de nenhuma conta`);
    }
  }
}

/** Confirmações ✓ (enviada), ✓✓ (entregue) e ✓✓ azul (lida). Nunca "volta" um status. */
export async function handleStatus(instanceId: string, updates: { waMessageId: string; status: DeliveryStatus }[]) {
  const now = new Date().toISOString();
  for (const u of updates) {
    const base = db.from("messages");
    if (u.status === "lida") {
      await base.update({ status: "lida", lida_em: now }).eq("instance_id", instanceId).eq("wa_message_id", u.waMessageId).neq("status", "lida");
      await db.from("messages").update({ entregue_em: now }).eq("instance_id", instanceId).eq("wa_message_id", u.waMessageId).is("entregue_em", null);
    } else if (u.status === "entregue") {
      await base
        .update({ status: "entregue", entregue_em: now })
        .eq("instance_id", instanceId)
        .eq("wa_message_id", u.waMessageId)
        .in("status", ["pendente", "enviada"]);
    } else {
      await base.update({ status: "enviada" }).eq("instance_id", instanceId).eq("wa_message_id", u.waMessageId).eq("status", "pendente");
    }
  }
}
