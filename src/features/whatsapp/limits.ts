/**
 * Aquecimento de número novo (usado pelo site e pelo worker).
 * Começa com 20 mensagens/dia e sobe +10 por dia de conexão, até o teto configurado no número.
 */
export const AQUECIMENTO_INICIAL = 20;
export const AQUECIMENTO_PASSO = 10;

const DIA = 86_400_000;

export function diasConectado(conectadoEm: string | null, now = new Date()): number {
  if (!conectadoEm) return 0;
  return Math.max(0, Math.floor((now.getTime() - new Date(conectadoEm).getTime()) / DIA));
}

/** Limite de mensagens de campanha para hoje */
export function limiteEfetivo(i: { limite_diario: number; conectado_em: string | null }, now = new Date()): number {
  return Math.min(i.limite_diario, AQUECIMENTO_INICIAL + AQUECIMENTO_PASSO * diasConectado(i.conectado_em, now));
}

/** Data de hoje em São Paulo (AAAA-MM-DD) */
export function hojeSP(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
}
