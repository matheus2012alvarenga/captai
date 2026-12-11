"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PLANS, formatBRL, type BillingInterval, type PlanId } from "@/config/plans";
import { siteConfig } from "@/config/site";
import { signUp } from "../actions";
import { initialFormState } from "../schemas";
import { Divider, Field, FormMessage, SubmitButton } from "./form-bits";
import { GoogleButton } from "./google-button";

export function SignUpForm({ plano, ciclo }: { plano: PlanId; ciclo: BillingInterval }) {
  const [state, action] = useActionState(signUp, initialFormState);
  const plan = PLANS[plano];
  const price = ciclo === "yearly" ? plan.yearlyPricePerMonth : plan.monthlyPrice;
  const next = `/app?plano=${plano}&ciclo=${ciclo}`;

  if (state.status === "success") {
    return (
      <div className="card-soft space-y-4 p-6 text-center sm:p-8">
        <h1 className="text-2xl">Confira seu e-mail</h1>
        <FormMessage state={state} />
        <p className="text-sm text-muted-foreground">
          Não chegou? Veja a caixa de spam ou{" "}
          <Link href="/entrar" className="font-medium text-brand hover:underline">
            tente entrar
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="card-soft space-y-5 p-6 sm:p-8">
      <div>
        <h1 className="text-2xl">Crie sua conta</h1>
        <p className="mt-1 text-sm text-muted-foreground">Em 5 minutos sua primeira campanha está rodando.</p>
      </div>

      {/* Plano escolhido */}
      <div className="flex items-center justify-between gap-3 rounded-lg border border-brand/25 bg-brand-soft px-3 py-2.5 text-sm">
        <div>
          <p className="font-medium text-ink">
            Plano {plan.name} · {ciclo === "yearly" ? "Anual" : "Mensal"}
          </p>
          <p className="text-xs text-muted-foreground">
            {formatBRL(price)}/mês depois de {siteConfig.trialDays} dias grátis
          </p>
        </div>
        <Link href="/#planos" className="shrink-0 text-xs font-medium text-brand hover:underline">
          Alterar
        </Link>
      </div>

      <GoogleButton next={next} label="Cadastrar com Google" />
      <Divider>ou com e-mail</Divider>

      <FormMessage state={state} />

      <form action={action} className="space-y-4" noValidate>
        <input type="hidden" name="plano" value={plano} />
        <input type="hidden" name="ciclo" value={ciclo} />
        <Field label="Seu nome" name="nome" autoComplete="name" required errors={state.fieldErrors?.nome} />
        <Field label="E-mail" name="email" type="email" autoComplete="email" required errors={state.fieldErrors?.email} />
        <Field
          label="Senha"
          name="senha"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          errors={state.fieldErrors?.senha}
          hint={<span className="text-xs text-ink-muted">mín. 8 caracteres</span>}
        />
        <SubmitButton className="bg-brand text-white hover:bg-brand-hover">Criar conta e continuar</SubmitButton>
        <p className="flex items-center justify-center gap-1.5 text-xs text-ink-muted">
          <ShieldCheck className="size-3.5" /> Nada é cobrado nos {siteConfig.trialDays} dias de teste
        </p>
      </form>

      <p className="text-center text-xs text-ink-muted">
        Ao criar a conta você concorda com os{" "}
        <Link href="/termos" className="underline hover:text-ink">Termos</Link> e a{" "}
        <Link href="/privacidade" className="underline hover:text-ink">Política de privacidade</Link>.
      </p>
      <p className="text-center text-sm text-muted-foreground">
        Já tem conta?{" "}
        <Link href="/entrar" className="font-medium text-brand hover:underline">
          Entrar
        </Link>
      </p>
    </div>
  );
}
