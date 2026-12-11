import { z } from "zod";
import { assistantContextSchema } from "@/features/assistant/types";
import { validateTemplate } from "@/features/messages/spintax";

/** Dias da semana (ISO: 1 = segunda … 7 = domingo) */
export const DIAS_SEMANA = [
  { n: 1, curto: "Seg" },
  { n: 2, curto: "Ter" },
  { n: 3, curto: "Qua" },
  { n: 4, curto: "Qui" },
  { n: 5, curto: "Sex" },
  { n: 6, curto: "Sáb" },
  { n: 7, curto: "Dom" },
] as const;

export const JANELA_PADRAO = { dias: [1, 2, 3, 4, 5], inicio: "09:00", fim: "18:00" };
export const RITMO_PADRAO = { lote: 40, intervaloMin: 45, intervaloMax: 180 };

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido.");
const template = z
  .string()
  .trim()
  .max(1000, "Mensagem muito longa (máx. 1.000 caracteres).")
  .superRefine((t, ctx) => {
    const err = validateTemplate(t);
    if (err) ctx.addIssue({ code: "custom", message: err });
  });

export const newCampaignSchema = z
  .object({
    nome: z.string().trim().min(1, "Dê um nome para a campanha.").max(80, "Nome muito longo."),
    context: assistantContextSchema,
    templates: z.array(template).min(1, "Escreva pelo menos uma mensagem.").max(3),
    followups: z
      .array(z.object({ ativo: z.boolean(), dias: z.number().int().min(1, "Mínimo 1 dia.").max(30, "Máximo 30 dias."), template: z.string() }))
      .max(3),
    janela: z.object({
      dias: z.array(z.number().int().min(1).max(7)).min(1, "Escolha pelo menos um dia da semana."),
      inicio: hora,
      fim: hora,
    }),
    instanceIds: z.array(z.uuid()).min(1, "Escolha pelo menos um número de WhatsApp.").max(5),
    quantidade: z.number().int().min(1, "Escolha pelo menos 1 empresa.").max(5000),
    lote: z.number().int().min(5).max(200),
    intervaloMin: z.number().int().min(20, "Intervalo mínimo de 20s.").max(900),
    intervaloMax: z.number().int().min(20).max(1800),
    excluirAbordadas: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.janela.fim <= v.janela.inicio) ctx.addIssue({ code: "custom", path: ["janela", "fim"], message: "O fim precisa ser depois do início." });
    if (v.intervaloMax < v.intervaloMin) ctx.addIssue({ code: "custom", path: ["intervaloMax"], message: "O máximo precisa ser maior que o mínimo." });
    if (!v.context.nicho || !v.context.municipioIbge) ctx.addIssue({ code: "custom", path: ["context"], message: "Defina o tipo de negócio e a cidade." });
    v.followups.forEach((f, i) => {
      if (!f.ativo) return;
      const err = validateTemplate(f.template);
      if (err) ctx.addIssue({ code: "custom", path: ["followups", i, "template"], message: err });
    });
  });

export type NewCampaignInput = z.input<typeof newCampaignSchema>;

export type CampaignStatus = "rodando" | "pausada" | "concluida" | "cancelada";

export const CAMPAIGN_STATUS: Record<CampaignStatus, { label: string; cls: string }> = {
  rodando: { label: "Rodando", cls: "bg-success-soft text-success" },
  pausada: { label: "Pausada", cls: "bg-amber-50 text-amber-800" },
  concluida: { label: "Concluída", cls: "bg-brand-soft text-brand" },
  cancelada: { label: "Cancelada", cls: "bg-surface text-ink-muted" },
};

export interface CampaignView {
  id: string;
  nome: string;
  status: CampaignStatus;
  pausa_motivo: string | null;
  created_at: string;
  concluida_em: string | null;
  lote_tamanho: number;
  janela: { dias: number[]; inicio: string; fim: string };
  nichoNome: string;
  cidade: string;
  m: {
    total: number;
    processadas: number;
    enviadas: number;
    entregues: number;
    lidas: number;
    respondidas: number;
    interessados: number;
    sem_whatsapp: number;
    com_site: number;
    falhas: number;
    pendentes: number;
    followups_agendados: number;
    proximo_followup: string | null;
    ultimo_envio: string | null;
  };
}

/** "Seg a Sex, 09:00–18:00" */
export function janelaLabel(j: { dias: number[]; inicio: string; fim: string }): string {
  const d = [...j.dias].sort();
  const seq = d.length > 1 && d.every((x, i) => i === 0 || x === d[i - 1]! + 1);
  const nome = (n: number) => DIAS_SEMANA.find((x) => x.n === n)?.curto ?? "";
  const dias = d.length === 7 ? "Todos os dias" : seq ? `${nome(d[0]!)} a ${nome(d[d.length - 1]!)}` : d.map(nome).join(", ");
  return `${dias}, ${j.inicio}–${j.fim}`;
}
