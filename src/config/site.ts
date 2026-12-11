/**
 * Configuração central da marca.
 * Troque os placeholders aqui e o nome muda no app inteiro.
 */
export const siteConfig = {
  /** Nome do produto */
  name: "Captaí",
  /** Nome do assistente dentro do app (aparece como "Fale com o Téo") */
  assistantName: "Téo",
  description:
    "Prospecção automática pelo WhatsApp: encontre empresas, envie mensagens personalizadas e organize as respostas num CRM.",
  locale: "pt-BR",
  currency: "BRL",
  timeZone: "America/Sao_Paulo",
  trialDays: 7,
  url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  /**
   * Quem responde pelo produto (aparece nos Termos e na Política de Privacidade).
   * Campos null não aparecem no texto. Quando abrir a empresa (ex.: MEI), preencha
   * responsavel (razão social), cnpj e endereco.
   */
  legal: {
    responsavel: null as string | null,
    cnpj: null as string | null,
    endereco: null as string | null,
    email: "matheus2012.alvarenga@gmail.com",
    /** E-mail do encarregado de dados (DPO) — pode ser o mesmo */
    emailPrivacidade: "matheus2012.alvarenga@gmail.com",
    /** Foro = cidade onde um eventual processo judicial seria julgado (normalmente a cidade do responsável) */
    foro: "Belo Horizonte/MG",
    /** Data da versão dos textos legais */
    atualizadoEm: "19 de novembro de 2026",
  },
} as const;

/** Quem oferece o serviço, em uma frase (usa só os dados legais preenchidos) */
export function operadorLegal(): string {
  const { responsavel, cnpj, endereco } = siteConfig.legal;
  if (!responsavel) return `pela equipe responsável pelo ${siteConfig.name}`;
  return `por ${responsavel}${cnpj ? `, CNPJ ${cnpj}` : ""}${endereco ? `, com sede em ${endereco}` : ""}`;
}

/** Rótulo do item de menu/CTA do assistente: "Fale com o Téo" */
export const talkToAssistantLabel = `Fale com o ${siteConfig.assistantName}`;
