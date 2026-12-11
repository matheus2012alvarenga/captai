import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle, Info } from "lucide-react";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import { Logo } from "@/features/landing/components/logo";
import { signOut } from "@/features/auth/actions";
import { PlanPicker } from "@/features/billing/components/plan-picker";
import { accessLevel } from "@/features/billing/status";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Assinar", description: "Escolha a forma de pagamento e comece o teste grátis.", robots: { index: false } };

const paramsSchema = z.object({
  plano: z.enum(["pro"]).catch("pro"),
  ciclo: z.enum(["monthly", "yearly"]).catch("monthly"),
  erro: z.string().max(200).optional().catch(undefined),
  cancelado: z.string().optional().catch(undefined),
});

export default async function AssinarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { ciclo, erro, cancelado } = paramsSchema.parse(await searchParams);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?next=/assinar");

  const { data: sub } = await supabase
    .from("subscriptions")
    .select("status, stripe_subscription_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (accessLevel(sub) === "full") redirect("/app");
  const isReturning = Boolean(sub?.stripe_subscription_id);

  return (
    <div className="bg-dot-grid flex min-h-dvh flex-col">
      <header className="px-4 py-5 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-2 rounded-md text-sm font-semibold tracking-tight">
          <Logo />
          {siteConfig.name}
        </Link>
      </header>
      <main className="flex flex-1 justify-center px-4 pt-4 pb-16 sm:pt-10">
        <div className="card-soft w-full max-w-[520px] space-y-5 p-6 sm:p-8">
          <div>
            <h1 className="text-2xl">{isReturning ? "Reative sua assinatura" : "Assine o plano Pro"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {isReturning
                ? "Seus dados continuam aqui. Escolha um plano para voltar a prospectar."
                : `Tudo incluso, sem surpresas. ${siteConfig.trialDays} dias grátis para testar.`}
            </p>
          </div>

          {erro && (
            <div role="alert" className="flex items-start gap-2 rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-[#B4282D]">
              <AlertCircle className="mt-0.5 size-4 shrink-0" /> {erro}
            </div>
          )}
          {cancelado && !erro && (
            <div role="status" className="flex items-start gap-2 rounded-lg bg-surface px-3 py-2.5 text-sm text-ink">
              <Info className="mt-0.5 size-4 shrink-0 text-brand" /> Pagamento não concluído. Quando quiser, é só continuar.
            </div>
          )}

          <PlanPicker defaultInterval={ciclo} withTrial={!isReturning} />

          <form action={signOut} className="text-center text-xs text-ink-muted">
            Logado como {user.email}.{" "}
            <button type="submit" className="underline hover:text-ink">
              Sair
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
