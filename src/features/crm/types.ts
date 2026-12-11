import { titleCase } from "@/features/companies/format";

/** Etapas do funil (ordem do kanban). */
export const ETAPAS = ["novo", "abordado", "respondeu", "interessado", "reuniao", "fechado", "perdido"] as const;
export type Etapa = (typeof ETAPAS)[number];

export const ETAPA_INFO: Record<Etapa, { label: string; dot: string; cls: string }> = {
  novo: { label: "Novo", dot: "bg-[#A1A1AA]", cls: "bg-surface text-ink-muted" },
  abordado: { label: "Abordado", dot: "bg-[#71717A]", cls: "bg-surface text-ink" },
  respondeu: { label: "Respondeu", dot: "bg-brand", cls: "bg-brand-soft text-brand" },
  interessado: { label: "Interessado", dot: "bg-success", cls: "bg-success-soft text-success" },
  reuniao: { label: "Reunião marcada", dot: "bg-[#7C3AED]", cls: "bg-[#F1ECFE] text-[#6D28D9]" },
  fechado: { label: "Fechado", dot: "bg-[#15803D]", cls: "bg-[#DCFCE7] text-[#166534]" },
  perdido: { label: "Perdido", dot: "bg-danger", cls: "bg-danger-soft text-danger" },
};

/** Lead/contato como as telas usam. */
export interface LeadView {
  id: string;
  campaign_id: string | null;
  campanha: string | null;
  company_cnpj: string | null;
  telefone: string;
  nome_empresa: string | null;
  bairro: string | null;
  cidade: string | null;
  email: string | null;
  etapa_crm: Etapa;
  score: number;
  score_motivos: string[];
  tags: string[];
  valor_estimado: number | null;
  notas: string | null;
  proxima_tarefa: string | null;
  proxima_tarefa_em: string | null;
  conversation_id: string | null;
  origem: "campanha" | "importado";
  abordado_em: string | null;
  respondeu_em: string | null;
  created_at: string;
  updated_at: string;
}

export const LEAD_COLUMNS =
  "id, campaign_id, company_cnpj, telefone, nome_empresa, bairro, cidade, email, etapa_crm, score, score_motivos, tags, valor_estimado, notas, proxima_tarefa, proxima_tarefa_em, conversation_id, origem, abordado_em, respondeu_em, created_at, updated_at, campaigns(nome)";

type Row = Omit<LeadView, "campanha" | "etapa_crm" | "origem" | "valor_estimado"> & {
  etapa_crm: string;
  origem: string;
  valor_estimado: number | string | null;
  campaigns?: { nome: string } | null;
};

export function toLeadView(r: Row): LeadView {
  const { campaigns, ...rest } = r;
  return {
    ...rest,
    etapa_crm: r.etapa_crm as Etapa,
    origem: r.origem as LeadView["origem"],
    valor_estimado: r.valor_estimado === null ? null : Number(r.valor_estimado),
    campanha: campaigns?.nome ?? null,
  };
}

/** Nome para mostrar (nomes da Receita vêm em MAIÚSCULAS → "Título") */
export const leadName = (l: Pick<LeadView, "nome_empresa" | "telefone">) =>
  l.nome_empresa ? (l.nome_empresa === l.nome_empresa.toUpperCase() ? titleCase(l.nome_empresa) : l.nome_empresa) : `+${l.telefone}`;

export const brl = (n: number | null | undefined, cents = false) =>
  (n ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: cents ? 2 : 0, minimumFractionDigits: cents ? 2 : 0 });

/** Faixa do score para cor do selo */
export function scoreTone(score: number): string {
  if (score >= 60) return "bg-success-soft text-success";
  if (score >= 30) return "bg-amber-50 text-amber-800";
  return "bg-surface text-ink-muted";
}

export function tarefaAtrasada(iso: string | null): boolean {
  return !!iso && new Date(iso).getTime() < Date.now();
}
