import { z } from "zod";
import { ETAPAS } from "./types";

const tag = z
  .string()
  .trim()
  .min(1)
  .max(24, "Cada tag pode ter até 24 caracteres.")
  .transform((t) => t.toLowerCase());

/** Campos de CRM que o usuário pode editar. */
export const leadPatchSchema = z
  .object({
    etapa_crm: z.enum(ETAPAS, { error: "Etapa inválida." }),
    tags: z.array(tag).max(10, "Use até 10 tags.").transform((l) => [...new Set(l)]),
    valor_estimado: z.number({ error: "Valor inválido." }).min(0, "O valor não pode ser negativo.").max(100_000_000, "Valor alto demais.").nullable(),
    notas: z.string().max(4000, "As notas podem ter até 4.000 caracteres.").transform((s) => s.trim() || null).nullable(),
    proxima_tarefa: z.string().max(200, "Descreva a tarefa em até 200 caracteres.").transform((s) => s.trim() || null).nullable(),
    proxima_tarefa_em: z.iso.datetime({ offset: true, error: "Data inválida." }).nullable(),
    nome_empresa: z.string().trim().min(1, "Dê um nome.").max(120, "Nome com até 120 caracteres."),
    email: z.union([z.literal(""), z.email({ error: "E-mail inválido." }).max(120)]).transform((s) => s || null).nullable(),
  })
  .partial();
export type LeadPatch = z.input<typeof leadPatchSchema>;

/** Linha do CSV importado, já com o telefone normalizado no navegador (de novo validado no servidor). */
export const importRowSchema = z.object({
  telefone: z.string().regex(/^55\d{10,11}$/),
  nome: z.string().trim().max(120).optional(),
  email: z.string().trim().max(120).optional(),
  tags: z.array(z.string().trim().max(24)).max(10).optional(),
});
export const importSchema = z.array(importRowSchema).min(1, "Nenhum contato válido no arquivo.").max(5000, "Importe até 5.000 contatos por vez.");

export const contactsFilterSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  etapa: z.enum(ETAPAS).optional().catch(undefined),
  tag: z.string().trim().max(24).optional().catch(undefined),
  campanha: z.union([z.uuid(), z.literal("importados")]).optional().catch(undefined),
  ordem: z.enum(["recentes", "score", "nome"]).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(1000).optional().catch(undefined),
});
export type ContactsFilter = z.infer<typeof contactsFilterSchema>;
