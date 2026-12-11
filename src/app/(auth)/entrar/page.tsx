import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { LoginForm } from "@/features/auth/components/login-form";
import { safeNext } from "@/features/auth/schemas";

export const metadata: Metadata = { title: "Entrar", description: `Entre na sua conta do ${siteConfig.name}.`, robots: { index: false } };

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erro?: string }>;
}) {
  const { next, erro } = await searchParams;
  return <LoginForm next={safeNext(next)} initialError={erro?.slice(0, 200)} />;
}
