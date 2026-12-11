import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { z } from "zod";
import { SignUpForm } from "@/features/auth/components/signup-form";

export const metadata: Metadata = { title: "Criar conta", description: `Crie sua conta e teste o ${siteConfig.name} por ${siteConfig.trialDays} dias grátis.`, robots: { index: false } };

const paramsSchema = z.object({
  plano: z.enum(["pro"]).catch("pro"),
  ciclo: z.enum(["monthly", "yearly"]).catch("monthly"),
});

export default async function CadastroPage({
  searchParams,
}: {
  searchParams: Promise<{ plano?: string; ciclo?: string }>;
}) {
  const { plano, ciclo } = paramsSchema.parse(await searchParams);
  return <SignUpForm plano={plano} ciclo={ciclo} />;
}
