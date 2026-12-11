import { db } from "./db.ts";
import { brVariants } from "./phone.ts";
import type { WhatsAppSession } from "./provider.ts";

export type DeliverResult =
  | { kind: "enviada"; messageId: string; conversationId: string }
  | { kind: "sem_whatsapp" };

/**
 * Entrega uma mensagem: confere se o número tem WhatsApp, cria/acha a conversa,
 * grava a mensagem e envia (com "digitando…"). Lança erro se o envio falhar.
 */
export async function deliver(
  session: WhatsAppSession,
  args: { userId: string; instanceId: string; telefone: string; text: string; cnpj?: string | null; contatoNome?: string | null },
): Promise<DeliverResult> {
  const variants = brVariants(args.telefone);

  // 1) O número tem WhatsApp? (testa com e sem o 9 extra)
  let jid: string | null = null;
  for (const v of variants) {
    const r = await session.checkNumber(v);
    if (r.exists) {
      jid = r.jid;
      break;
    }
  }
  if (!jid) return { kind: "sem_whatsapp" };

  // 2) Conversa (uma por número/instância)
  const { data: conv } = await db
    .from("conversations")
    .select("id, contato_nome, company_cnpj")
    .eq("instance_id", args.instanceId)
    .in("telefone", variants)
    .limit(1)
    .maybeSingle();
  let conversationId = conv?.id;
  if (!conversationId) {
    const { data: nova, error } = await db
      .from("conversations")
      .insert({
        user_id: args.userId,
        instance_id: args.instanceId,
        telefone: args.telefone,
        wa_jid: jid,
        company_cnpj: args.cnpj ?? null,
        contato_nome: args.contatoNome ?? null,
      })
      .select("id")
      .single();
    if (error) throw new Error(`conversa: ${error.message}`);
    conversationId = nova.id;
  } else {
    await db
      .from("conversations")
      .update({
        wa_jid: jid,
        ...(!conv?.company_cnpj && args.cnpj ? { company_cnpj: args.cnpj } : {}),
        ...(!conv?.contato_nome && args.contatoNome ? { contato_nome: args.contatoNome } : {}),
      })
      .eq("id", conversationId);
  }

  // 3) Mensagem + envio (o ID do WhatsApp é gerado antes: o "eco" da própria mensagem não duplica)
  const waId = session.newMessageId();
  const { data: msg, error: msgErr } = await db
    .from("messages")
    .insert({ user_id: args.userId, conversation_id: conversationId, instance_id: args.instanceId, wa_message_id: waId, direcao: "saida", conteudo: args.text, status: "pendente" })
    .select("id")
    .single();
  if (msgErr) throw new Error(`mensagem: ${msgErr.message}`);
  try {
    const { waMessageId } = await session.sendText(jid, args.text, waId);
    const agora = new Date().toISOString();
    await db.from("messages").update({ wa_message_id: waMessageId, status: "enviada", enviada_em: agora }).eq("id", msg.id).eq("status", "pendente");
    await db.from("conversations").update({ ultima_mensagem: args.text.slice(0, 200), ultima_mensagem_em: agora }).eq("id", conversationId);
    return { kind: "enviada", messageId: msg.id, conversationId };
  } catch (e) {
    await db.from("messages").update({ status: "falhou", erro: e instanceof Error ? e.message : String(e) }).eq("id", msg.id);
    throw e;
  }
}

/** Telefone está na lista global de opt-out? */
export async function isOptOut(telefone: string): Promise<boolean> {
  const { data } = await db.from("opt_outs").select("telefone").in("telefone", brVariants(telefone)).limit(1);
  return Boolean(data?.length);
}
