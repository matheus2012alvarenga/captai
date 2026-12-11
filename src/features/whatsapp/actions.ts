"use server";

import { z } from "zod";
import { normalizePhone } from "@/features/companies/phone";
import { createClient } from "@/lib/supabase/server";

/**
 * Ações do usuário sobre os números de WhatsApp. Todas passam por funções do banco
 * (security definer) que conferem o dono, a assinatura e o limite do plano.
 * O worker percebe a mudança de status e executa (QR, logout, remoção).
 */
export type WaResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const idSchema = z.uuid({ error: "Número inválido." });

function friendly(err: { message?: string; code?: string } | null): string {
  // Mensagens P0001 já vêm em português das funções do banco
  if (err?.code === "P0001" && err.message) return err.message;
  if (err?.code === "28000") return "Entre na sua conta de novo.";
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<WaResult<T>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre na sua conta de novo." };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- nomes de funções validados abaixo
  const { data, error } = await (supabase.rpc as any)(fn, args);
  if (error) return { ok: false, error: friendly(error) };
  return { ok: true, data: data as T };
}

export async function createInstance(nome?: string): Promise<WaResult<string>> {
  const parsed = z.string().trim().max(40).optional().safeParse(nome);
  if (!parsed.success) return { ok: false, error: "Use um nome de até 40 caracteres." };
  return rpc<string>("whatsapp_create_instance", { p_nome: parsed.data || "Meu WhatsApp" });
}

export async function requestQr(id: string): Promise<WaResult> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Número inválido." };
  return rpc("whatsapp_request_qr", { p_id: id });
}

export async function logoutInstance(id: string): Promise<WaResult> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Número inválido." };
  return rpc("whatsapp_request_logout", { p_id: id });
}

export async function removeInstance(id: string): Promise<WaResult> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Número inválido." };
  return rpc("whatsapp_remove", { p_id: id });
}

export async function renameInstance(id: string, nome: string): Promise<WaResult> {
  const parsed = z.object({ id: idSchema, nome: z.string().trim().min(1, "Dê um nome.").max(40, "Máximo de 40 caracteres.") }).safeParse({ id, nome });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Nome inválido." };
  return rpc("whatsapp_rename", { p_id: parsed.data.id, p_nome: parsed.data.nome });
}

/** "(31) 99999-8888", "31999998888", "+55 31 9 9999-8888" → "5531999998888" */
function parsePhone(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  const n = normalizePhone(d.slice(0, 2), d.slice(2));
  return n ? n.e164.replace("+", "") : null;
}

const testSchema = z.object({
  id: idSchema,
  telefone: z.string().trim().min(8, "Digite o número com DDD."),
  texto: z.string().trim().min(1, "Escreva a mensagem.").max(1000, "Máximo de 1.000 caracteres."),
});

export async function sendTestMessage(input: z.input<typeof testSchema>): Promise<WaResult<string>> {
  const parsed = testSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const telefone = parsePhone(parsed.data.telefone);
  if (!telefone) return { ok: false, error: "Número inválido. Use DDD + número, ex.: (31) 99999-8888." };
  return rpc<string>("whatsapp_send_test", { p_id: parsed.data.id, p_telefone: telefone, p_texto: parsed.data.texto });
}
