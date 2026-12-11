"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { KeyRound, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { sendMagicLink, signInWithPassword } from "../actions";
import { initialFormState } from "../schemas";
import { Divider, Field, FormMessage, SubmitButton } from "./form-bits";
import { GoogleButton } from "./google-button";

type Mode = "senha" | "link";

export function LoginForm({ next, initialError }: { next: string; initialError?: string }) {
  const [mode, setMode] = useState<Mode>("senha");
  const [pwState, pwAction] = useActionState(signInWithPassword, initialFormState);
  const [linkState, linkAction] = useActionState(sendMagicLink, initialFormState);

  const state = mode === "senha" ? pwState : linkState;
  const shown = state.status === "idle" && initialError ? { status: "error" as const, message: initialError } : state;

  return (
    <div className="card-soft space-y-5 p-6 sm:p-8">
      <div>
        <h1 className="text-2xl">Entrar</h1>
        <p className="mt-1 text-sm text-muted-foreground">Bom te ver de novo.</p>
      </div>

      <GoogleButton next={next} />
      <Divider>ou</Divider>

      <div role="tablist" aria-label="Forma de entrar" className="grid grid-cols-2 rounded-lg bg-surface p-1 text-sm">
        {(
          [
            { id: "senha", label: "Senha", icon: KeyRound },
            { id: "link", label: "Link por e-mail", icon: Mail },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            onClick={() => setMode(id)}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-md py-1.5 font-medium transition-colors duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              mode === id ? "bg-white text-ink shadow-card" : "text-ink-muted hover:text-ink",
            )}
          >
            <Icon className="size-3.5" /> {label}
          </button>
        ))}
      </div>

      <FormMessage state={shown} />

      {mode === "senha" ? (
        <form action={pwAction} className="space-y-4" noValidate>
          <input type="hidden" name="next" value={next} />
          <Field label="E-mail" name="email" type="email" autoComplete="email" required errors={pwState.fieldErrors?.email} />
          <Field
            label="Senha"
            name="senha"
            type="password"
            autoComplete="current-password"
            required
            errors={pwState.fieldErrors?.senha}
          />
          <SubmitButton>Entrar</SubmitButton>
        </form>
      ) : (
        <form action={linkAction} className="space-y-4" noValidate>
          <input type="hidden" name="next" value={next} />
          <Field label="E-mail" name="email" type="email" autoComplete="email" required errors={linkState.fieldErrors?.email} />
          <SubmitButton>Enviar link para entrar</SubmitButton>
          <p className="text-center text-xs text-ink-muted">Você recebe um link e entra sem senha.</p>
        </form>
      )}

      <p className="text-center text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link href="/#planos" className="font-medium text-brand hover:underline">
          Comece 7 dias grátis
        </Link>
      </p>
    </div>
  );
}
