import { redirect } from "next/navigation";
import { PLANS, type PlanId } from "@/config/plans";
import { AppShell, type ShellUser } from "@/features/app-shell/app-shell";
import {
  ReadOnlyBanner,
  TrialEndingBanner,
} from "@/features/billing/components/billing-banners";
import { getMySubscription } from "@/features/billing/queries";
import {
  STATUS_LABEL,
  accessLevel,
  trialDaysLeft,
} from "@/features/billing/status";
import { initials } from "@/features/companies/format";
import { CampaignProgressToast } from "@/features/campaigns/components/campaign-progress-toast";
import { InterestNotifier } from "@/features/crm/components/interest-notifier";
import { ChannelsProvider } from "@/features/whatsapp/components/channels-provider";
import { ConnectDialog } from "@/features/whatsapp/components/connect-dialog";
import { getMyInstances } from "@/features/whatsapp/queries";
import { createClient } from "@/lib/supabase/server";

/** Área logada: sidebar + banners de assinatura. Quem não terminou o onboarding vai para ele. */
export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?next=/app");

  const [{ data: profile }, sub, instances] = await Promise.all([
    supabase
      .from("profiles")
      .select("nome, onboarding_completo")
      .eq("id", user.id)
      .maybeSingle(),
    getMySubscription(supabase, user.id),
    getMyInstances(supabase),
  ]);
  if (!sub) redirect("/assinar");
  if (!profile?.onboarding_completo) redirect("/app/onboarding");

  const nome = profile.nome || user.email?.split("@")[0] || "Você";
  const days = trialDaysLeft(sub);
  const level = accessLevel(sub);
  const shellUser: ShellUser = {
    nome,
    email: user.email ?? "",
    initials: initials(nome),
    planLabel: `Plano ${PLANS[(sub.plano as PlanId) ?? "pro"]?.name ?? "Pro"} · ${sub.cortesia ? "cortesia" : sub.intervalo === "yearly" ? "anual" : "mensal"}`,
    cortesia: sub.cortesia,
    statusLabel: sub.cortesia
      ? "Acesso cortesia · sem cobrança"
      : days !== null
        ? days === 0
          ? "Último dia de teste"
          : `${days} ${days === 1 ? "dia" : "dias"} de teste restantes`
        : sub.cancel_at_period_end
          ? "Cancela no fim do período"
          : (STATUS_LABEL[sub.status] ?? sub.status),
    statusTone:
      level === "read_only"
        ? "danger"
        : days !== null && days <= 2
          ? "warning"
          : "neutral",
  };

  return (
    <ChannelsProvider userId={user.id} initial={instances}>
      <AppShell user={shellUser}>
        {(level === "read_only" || (days !== null && days <= 2)) && (
          <div className="space-y-2 px-4 pt-4 sm:px-6 lg:px-8">
            <TrialEndingBanner sub={sub} />
            <ReadOnlyBanner sub={sub} />
          </div>
        )}
        {children}
      </AppShell>
      <ConnectDialog />
      <CampaignProgressToast userId={user.id} />
      <InterestNotifier userId={user.id} />
    </ChannelsProvider>
  );
}
