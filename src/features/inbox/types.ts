import type { Classificacao } from "./classifier";

/** Conversa como a tela usa (com os dados da empresa/campanha vindos do lead). */
export interface ConversationView {
  id: string;
  instance_id: string;
  telefone: string;
  contato_nome: string | null;
  company_cnpj: string | null;
  ultima_mensagem: string | null;
  ultima_mensagem_em: string | null;
  nao_lidas: number;
  classificacao: Classificacao | null;
  classificacao_manual: boolean;
  classificacao_motivo: string | null;
  assumida: boolean;
  empresa: string | null;
  bairro: string | null;
  cidade: string | null;
  campanha: string | null;
  etapa_crm: string | null;
}

export interface MessageView {
  id: string;
  conversation_id: string;
  direcao: "entrada" | "saida";
  conteudo: string;
  status: "pendente" | "enviada" | "entregue" | "lida" | "falhou" | "recebida";
  classificacao: Classificacao | null;
  erro: string | null;
  created_at: string;
  enviada_em: string | null;
}

export const CONVERSATION_COLUMNS =
  "id, instance_id, telefone, contato_nome, company_cnpj, ultima_mensagem, ultima_mensagem_em, nao_lidas, classificacao, classificacao_manual, classificacao_motivo, assumida, leads(nome_empresa, bairro, cidade, etapa_crm, campaigns(nome))";

export const MESSAGE_COLUMNS = "id, conversation_id, direcao, conteudo, status, classificacao, erro, created_at, enviada_em";

type Row = Omit<ConversationView, "empresa" | "bairro" | "cidade" | "campanha" | "etapa_crm" | "classificacao"> & {
  classificacao: string | null;
  leads?: { nome_empresa: string | null; bairro: string | null; cidade: string | null; etapa_crm: string | null; campaigns: { nome: string } | null }[] | null;
};

export function toConversationView(r: Row): ConversationView {
  const { leads, ...rest } = r;
  const l = leads?.[0];
  return {
    ...rest,
    classificacao: (r.classificacao as Classificacao | null) ?? null,
    empresa: l?.nome_empresa ?? null,
    bairro: l?.bairro ?? null,
    cidade: l?.cidade ?? null,
    campanha: l?.campaigns?.nome ?? null,
    etapa_crm: l?.etapa_crm ?? null,
  };
}

/** Nome para mostrar: empresa > nome no WhatsApp > telefone */
export function displayName(c: Pick<ConversationView, "empresa" | "contato_nome" | "telefone">): string {
  return c.empresa ?? c.contato_nome ?? `+${c.telefone}`;
}

export function initials(name: string): string {
  const parts = name.replace(/[^\p{L}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "#";
}

export const RESPOSTAS_RAPIDAS_PADRAO = [
  { titulo: "Agendar conversa", texto: "Que ótimo! Qual o melhor dia e horário para conversarmos rapidinho por ligação?" },
  { titulo: "Valores", texto: "Os valores dependem do que você precisa. Posso te fazer 2 perguntas rápidas para te passar um orçamento certinho?" },
  { titulo: "Exemplos", texto: "Claro! Vou te mandar alguns exemplos de trabalhos que já fiz. Um minutinho." },
  { titulo: "Agradecer", texto: "Sem problemas, obrigado pelo retorno! Se precisar no futuro, é só chamar. 😊" },
];
