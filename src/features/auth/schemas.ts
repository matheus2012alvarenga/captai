import { z } from "zod";

const email = z.email("Digite um e-mail válido.").trim().toLowerCase();

export const signInSchema = z.object({
  email,
  senha: z.string().min(1, "Digite sua senha."),
  next: z.string().optional(),
});

export const magicLinkSchema = z.object({
  email,
  next: z.string().optional(),
});

export const signUpSchema = z.object({
  nome: z.string().trim().min(2, "Digite seu nome.").max(80, "Nome muito longo."),
  email,
  senha: z
    .string()
    .min(8, "A senha precisa ter pelo menos 8 caracteres.")
    .max(72, "A senha pode ter no máximo 72 caracteres."),
  plano: z.enum(["pro"]).catch("pro"),
  ciclo: z.enum(["monthly", "yearly"]).catch("monthly"),
});

export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export const initialFormState: FormState = { status: "idle" };

/** Aceita só caminhos internos ("/app/..."), evitando redirecionamento aberto. */
export function safeNext(next: string | null | undefined, fallback = "/app"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
