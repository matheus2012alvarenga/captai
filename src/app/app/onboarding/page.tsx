import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMySubscription } from "@/features/billing/queries";
import { listCidadesDisponiveis } from "@/features/companies/queries";
import { ABERTURAS, PORTES, type Abertura, type Porte } from "@/features/companies/schemas";
import { OnboardingWizard, type WizardInitial } from "@/features/onboarding/components/onboarding-wizard";
import { ChannelsProvider } from "@/features/whatsapp/components/channels-provider";
import { ConnectDialog } from "@/features/whatsapp/components/connect-dialog";
import { getMyInstances } from "@/features/whatsapp/queries";
import { getEstados } from "@/lib/ibge";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Configurar prospecção", robots: { index: false } };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ bemvindo?: string; passo?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?next=/app/onboarding");

  const [{ data: profile }, { data: prefs }, sub, cidades, estados, instances] = await Promise.all([
    supabase.from("profiles").select("nome, empresa, o_que_vende, oferta, ticket_medio, diferencial, onboarding_passo, onboarding_completo").eq("id", user.id).maybeSingle(),
    supabase.from("search_preferences").select("*").eq("user_id", user.id).maybeSingle(),
    getMySubscription(supabase, user.id),
    listCidadesDisponiveis(),
    getEstados().catch(() => []),
    getMyInstances(supabase),
  ]);
  if (!sub) redirect("/assinar");

  // Quem já terminou pode refazer a partir de um passo (?passo=2)
  const requested = Number(params.passo);
  const step = profile?.onboarding_completo && requested >= 1 && requested <= 4 ? requested : (profile?.onboarding_passo ?? 1);

  const initial: WizardInitial = {
    step,
    bemvindo: params.bemvindo === "1",
    profile: {
      nome: profile?.nome ?? "",
      empresa: profile?.empresa ?? "",
      oQueVende: profile?.o_que_vende ?? "",
      oferta: profile?.oferta ?? null,
      ticketMedio: profile?.ticket_medio ?? null,
      diferencial: profile?.diferencial ?? "",
    },
    prefs: {
      uf: prefs?.uf ?? null,
      municipioIbge: prefs?.municipio_ibge ?? null,
      bairros: prefs?.bairros ?? [],
      nicho: prefs?.nicho ?? null,
      portes: (prefs?.portes ?? []).filter((p): p is Porte => (PORTES as readonly string[]).includes(p)),
      abertura: prefs?.abertura && prefs.abertura in ABERTURAS ? (prefs.abertura as Abertura) : "qualquer",
      soMatriz: prefs?.so_matriz ?? false,
      soCelular: prefs?.so_celular ?? true,
      excluirAbordadas: prefs?.excluir_abordadas ?? true,
      // Quem vende sites começa com "só sem site" ligado
      semSite: prefs?.sem_site ?? profile?.oferta === "sites",
    },
    cidades,
    estados: estados.map((e) => ({ sigla: e.sigla, nome: e.nome })),
  };

  return (
    <ChannelsProvider userId={user.id} initial={instances}>
      <OnboardingWizard initial={initial} />
      <ConnectDialog />
    </ChannelsProvider>
  );
}
