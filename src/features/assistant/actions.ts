"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { runAssistant } from "./engine";
import { assistantContextSchema, type AssistantReply } from "./types";

const inputSchema = z.object({
  text: z.string().trim().min(1, "Escreva o que você procura.").max(300, "Mensagem muito longa."),
  context: assistantContextSchema,
});

/** Mensagem do chat "Fale com o assistente". */
export async function askAssistant(input: unknown): Promise<AssistantReply | { kind: "error"; text: string }> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { kind: "error", text: parsed.error.issues[0]?.message ?? "Mensagem inválida." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { kind: "error", text: "Sua sessão expirou. Entre de novo." };

  const { data: profile } = await supabase.from("profiles").select("nome, empresa, oferta").eq("id", user.id).maybeSingle();
  try {
    return await runAssistant(parsed.data.text, parsed.data.context, {
      nome: profile?.nome?.split(" ")[0] ?? "",
      empresa: profile?.empresa ?? "",
      oferta: profile?.oferta ?? null,
    });
  } catch (err) {
    console.error("[assistente]", err instanceof Error ? err.message : err);
    return { kind: "error", text: "Tive um problema para buscar agora. Tente de novo em instantes." };
  }
}
