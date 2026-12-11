/**
 * Gerador de mensagens.
 *
 * Hoje: templates com spintax (custo zero). A interface já está pronta para, no futuro,
 * plugar um LLM (ex.: um modelo local) sem mudar quem usa — basta outra implementação
 * de MessageGenerator e trocar em getMessageGenerator(). Desligado por padrão.
 */
import { titleCase } from "@/features/companies/format";
import { cleanCompanyName } from "./company-name";
import { renderMessage, seededRandom, type Variables } from "./spintax";
import { ofertaBySlug } from "./templates";

export interface MessageContext {
  oferta: string | null;
  nichoNome: string; // ex.: "Dentistas"
  cidade: string;
  meuNome: string;
  minhaEmpresa: string;
}

export interface CompanyForMessage {
  cnpj: string;
  nome_fantasia: string | null;
  razao_social: string | null;
  bairro: string | null;
}

export interface MessageGenerator {
  /** 3 variações de template (com spintax e {variáveis}) para o usuário revisar/editar. */
  variations(ctx: MessageContext): Promise<string[]>;
  /** Mensagem final para uma empresa (sorteia o spintax). `seed` deixa a prévia estável. */
  render(template: string, ctx: MessageContext, company: CompanyForMessage, opts?: { seed?: string; now?: Date }): string;
}

/** "bom dia" / "boa tarde" / "boa noite" no fuso de São Paulo. */
export function saudacao(now = new Date()): string {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(now));
  return h >= 5 && h < 12 ? "Bom dia" : h >= 12 && h < 18 ? "Boa tarde" : "Boa noite";
}

export function buildVariables(ctx: MessageContext, company: CompanyForMessage, now = new Date()): Variables {
  return {
    nome_empresa: cleanCompanyName(company),
    bairro: company.bairro ? titleCase(company.bairro) : ctx.cidade,
    cidade: ctx.cidade,
    nicho: ctx.nichoNome.toLowerCase(),
    meu_nome: ctx.meuNome,
    minha_empresa: ctx.minhaEmpresa,
    saudacao: saudacao(now),
  };
}

class TemplateMessageGenerator implements MessageGenerator {
  async variations(ctx: MessageContext) {
    return [...ofertaBySlug(ctx.oferta).templates];
  }
  render(template: string, ctx: MessageContext, company: CompanyForMessage, opts: { seed?: string; now?: Date } = {}) {
    const rand = opts.seed ? seededRandom(opts.seed) : Math.random;
    const text = renderMessage(template, buildVariables(ctx, company, opts.now), rand);
    // A saudação pode cair no meio da frase ("Oi, Bom dia!") → minúscula fora do começo
    return text.replace(/([,!?] )(Bom dia|Boa tarde|Boa noite)/g, (_m, p: string, s: string) => p + s.toLowerCase());
  }
}

export function getMessageGenerator(): MessageGenerator {
  return new TemplateMessageGenerator();
}
