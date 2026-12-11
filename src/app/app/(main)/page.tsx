import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { talkToAssistantLabel } from "@/config/site";
import { AssistantChat } from "@/features/assistant/components/assistant-chat";
import { buildResult } from "@/features/assistant/engine";
import { EMPTY_CONTEXT, assistantContextSchema, type AssistantContext, type AssistantReply } from "@/features/assistant/types";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: talkToAssistantLabel, robots: { index: false } };

/** Tela inicial: "Fale com o assistente". Começa mostrando o público salvo no onboarding. */
export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ primeira?: string }> }) {
  const { primeira } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");

  const [{ data: profile }, { data: prefs }] = await Promise.all([
    supabase.from("profiles").select("nome, empresa, oferta").eq("id", user.id).maybeSingle(),
    supabase.from("search_preferences").select("*").eq("user_id", user.id).maybeSingle(),
  ]);

  const parsed = assistantContextSchema.safeParse({
    nicho: prefs?.nicho ?? null,
    municipioIbge: prefs?.municipio_ibge ?? null,
    cidade: prefs?.municipio ?? null,
    uf: prefs?.uf ?? null,
    bairros: prefs?.bairros ?? [],
    oferta: profile?.oferta ?? null,
    portes: prefs?.portes ?? [],
    abertura: prefs?.abertura ?? "qualquer",
    soCelular: prefs?.so_celular ?? true,
    soMatriz: prefs?.so_matriz ?? false,
    semSite: prefs?.sem_site ?? false,
  });
  const context: AssistantContext = parsed.success ? parsed.data : { ...EMPTY_CONTEXT, oferta: profile?.oferta ?? null };
  const firstName = profile?.nome?.split(" ")[0] ?? "";

  let initialReply: AssistantReply | null = null;
  if (context.nicho && context.municipioIbge) {
    initialReply = await buildResult(
      context,
      { nome: firstName, empresa: profile?.empresa ?? "", oferta: profile?.oferta ?? null },
      primeira ? `Pronto${firstName ? `, ${firstName}` : ""}!` : undefined,
    );
  }

  return <AssistantChat initialReply={initialReply} initialContext={context} firstName={firstName} />;
}
