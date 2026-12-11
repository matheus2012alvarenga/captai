import { z } from "zod";
import { ABERTURAS, PORTES, type Abertura } from "@/features/companies/schemas";
import { NICHOS } from "@/features/companies/nichos";
import { OFERTAS } from "@/features/messages/templates";

const NICHO_SLUGS = NICHOS.map((n) => n.slug) as [string, ...string[]];
const OFERTA_SLUGS = OFERTAS.map((o) => o.slug) as [string, ...string[]];

/** "R$ 1.500,00" → 1500 */
function parseBRL(v: unknown): number | null {
  if (typeof v === "number") return v;
  if (typeof v !== "string" || !v.trim()) return null;
  const n = Number(v.replace(/[^\d,]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export const step1Schema = z.object({
  oQueVende: z.string().trim().min(3, "Conte em poucas palavras o que você vende.").max(200, "Use até 200 caracteres."),
  oferta: z.enum(OFERTA_SLUGS).catch("outro"),
  ticketMedio: z.preprocess(parseBRL, z.number().min(0, "Valor inválido.").max(10_000_000, "Valor muito alto.").nullable()),
  diferencial: z.string().trim().max(300, "Use até 300 caracteres.").optional().default(""),
  nome: z.string().trim().min(2, "Como você quer ser chamado?").max(60),
  empresa: z.string().trim().min(2, "Qual o nome da sua empresa?").max(80),
});

export const step2Schema = z.object({
  uf: z.string().regex(/^[A-Z]{2}$/, "Escolha o estado."),
  municipioIbge: z.number({ message: "Escolha a cidade." }).int().positive("Escolha a cidade."),
  bairros: z.array(z.string().trim().min(1).max(80)).max(30, "Escolha até 30 bairros.").default([]),
});

export const step3Schema = z.object({
  nicho: z.enum(NICHO_SLUGS, { message: "Escolha o tipo de negócio." }),
  portes: z.array(z.enum(PORTES)).default([]),
  abertura: z.enum(Object.keys(ABERTURAS) as [Abertura, ...Abertura[]]).default("qualquer"),
  soMatriz: z.boolean().default(false),
  soCelular: z.boolean().default(true),
  excluirAbordadas: z.boolean().default(true),
  semSite: z.boolean().default(false),
});

export type Step1 = z.infer<typeof step1Schema>;
export type Step2 = z.infer<typeof step2Schema>;
export type Step3 = z.infer<typeof step3Schema>;

export type ActionResult = { ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string> };
