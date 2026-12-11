import { z } from "zod";
import { NICHOS } from "./nichos";

export const PORTES = ["MEI", "ME", "EPP", "DEMAIS"] as const;
export type Porte = (typeof PORTES)[number];
export const PORTE_LABEL: Record<Porte, string> = { MEI: "MEI", ME: "Microempresa", EPP: "Pequeno porte", DEMAIS: "Médio/grande" };

/** Tempo de abertura → intervalo de datas (aplicado na busca). */
export const ABERTURAS = {
  qualquer: { label: "Qualquer idade", minMonths: null, maxMonths: null },
  "ate-1-ano": { label: "Empresas novas (menos de 1 ano)", minMonths: null, maxMonths: 12 },
  "1-3-anos": { label: "De 1 a 3 anos", minMonths: 12, maxMonths: 36 },
  "mais-3-anos": { label: "Mais de 3 anos", minMonths: 36, maxMonths: null },
  "mais-10-anos": { label: "Mais de 10 anos", minMonths: 120, maxMonths: null },
} as const;
export type Abertura = keyof typeof ABERTURAS;

const NICHO_SLUGS = NICHOS.map((n) => n.slug) as [string, ...string[]];

const csvList = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess((v) => (v == null || v === "" ? [] : Array.isArray(v) ? v : [v]), z.array(item));

const bool = z.preprocess((v) => v === true || v === "1" || v === "on" || v === "true", z.boolean());

export const searchFiltersSchema = z.object({
  municipioIbge: z.coerce.number({ message: "Escolha uma cidade." }).int().positive("Escolha uma cidade."),
  nicho: z.enum(NICHO_SLUGS, { message: "Escolha um tipo de negócio." }),
  bairros: csvList(z.string().trim().min(1).max(80)).default([]),
  portes: csvList(z.enum(PORTES)).default([]),
  abertura: z.enum(Object.keys(ABERTURAS) as [Abertura, ...Abertura[]]).catch("qualquer"),
  soMatriz: bool.default(false),
  soCelular: bool.default(false),
  /** Esconde empresas que COM CERTEZA têm site (verificação gratuita, seção 6) */
  semSite: bool.default(false),
  pagina: z.coerce.number().int().min(1).max(1000).catch(1),
});

export type SearchFilters = z.infer<typeof searchFiltersSchema>;
export const PAGE_SIZE = 50;
