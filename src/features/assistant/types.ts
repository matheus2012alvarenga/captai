import { z } from "zod";
import { ABERTURAS, PORTES, type Abertura } from "@/features/companies/schemas";
import type { CompanyForMessage, MessageContext } from "@/features/messages/generator";

/** O que o assistente já sabe da conversa (vai e volta entre o navegador e o servidor). */
export const assistantContextSchema = z.object({
  nicho: z.string().max(60).nullable().default(null),
  municipioIbge: z.number().int().nullable().default(null),
  cidade: z.string().max(80).nullable().default(null),
  uf: z.string().max(2).nullable().default(null),
  bairros: z.array(z.string().max(80)).max(30).default([]),
  oferta: z.string().max(30).nullable().default(null),
  portes: z.array(z.enum(PORTES)).default([]),
  abertura: z.enum(Object.keys(ABERTURAS) as [Abertura, ...Abertura[]]).default("qualquer"),
  soCelular: z.boolean().default(true),
  soMatriz: z.boolean().default(false),
  /** Só empresas sem site (verificação gratuita) */
  semSite: z.boolean().default(false),
});
export type AssistantContext = z.infer<typeof assistantContextSchema>;

export const EMPTY_CONTEXT: AssistantContext = assistantContextSchema.parse({});

export interface CompanyCard {
  cnpj: string;
  nome: string;
  bairro: string;
  telefone: string;
  isCelular: boolean;
  porte: string | null;
  temSite: boolean | null;
  siteUrl: string | null;
}

export interface Chip {
  label: string;
  /** texto enviado ao clicar */
  send: string;
}

export type AssistantReply =
  | { kind: "question"; text: string; chips: Chip[]; context: AssistantContext }
  | { kind: "info"; text: string; chips: Chip[]; context: AssistantContext }
  | {
      kind: "result";
      text: string;
      context: AssistantContext;
      total: number;
      cidade: string;
      nichoNome: string;
      bairros: string[];
      companies: CompanyCard[];
      /** 3 variações editáveis (spintax + variáveis) */
      templates: string[];
      /** dados para montar a prévia no navegador (com a 1ª empresa da lista) */
      messageContext: MessageContext;
      sample: CompanyForMessage | null;
      chips: Chip[];
    };
