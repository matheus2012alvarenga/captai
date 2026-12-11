/**
 * Telefones: guardamos E.164 sem "+" (ex.: 5531999998888).
 * No WhatsApp, números brasileiros antigos às vezes estão registrados SEM o 9 extra
 * (553199998888), então comparamos sempre as duas formas.
 */
export function brVariants(digits: string): string[] {
  const d = digits.replace(/\D/g, "");
  if (!d.startsWith("55")) return [d];
  const ddd = d.slice(2, 4);
  const resto = d.slice(4);
  if (resto.length === 9 && resto.startsWith("9")) return [d, `55${ddd}${resto.slice(1)}`];
  if (resto.length === 8 && /^[6-9]/.test(resto)) return [d, `55${ddd}9${resto}`];
  return [d];
}

/** Forma canônica (com o 9 para celulares) */
export function canonicalBR(digits: string): string {
  const d = digits.replace(/\D/g, "");
  if (d.startsWith("55") && d.length === 12 && /^[6-9]/.test(d.slice(4))) return `${d.slice(0, 4)}9${d.slice(4)}`;
  return d;
}

/** "5531999998888@s.whatsapp.net" → "5531999998888" */
export const jidUser = (jid: string) => jid.split("@")[0]!.split(":")[0]!;

/** Mascara para logs: +55 31 9••••-8888 */
export const mask = (digits: string) => `+${digits.slice(0, 2)} ${digits.slice(2, 4)} ${digits.slice(4, 5)}••••-${digits.slice(-4)}`;
