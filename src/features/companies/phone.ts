/**
 * Normalização de telefones brasileiros para E.164 (+55DDNNNNNNNNN).
 * Usado pelo import da Receita e, depois, por campanhas/opt-out.
 */

/** DDDs válidos no Brasil (Anatel). */
const DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49,
  51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92,
  93, 94, 95, 96, 97, 98, 99,
]);

export interface NormalizedPhone {
  e164: string;
  ddd: number;
  celular: boolean;
}

/**
 * - Celular: 9 dígitos começando com 9 após o DDD.
 * - Números antigos de 8 dígitos começando com 6–9 são celulares sem o nono dígito → acrescenta o 9.
 * - Fixo: 8 dígitos começando com 2–5.
 * Retorna null para números inválidos (DDD inexistente, tamanho errado, repetidos tipo 99999999).
 */
export function normalizePhone(dddRaw: string | null | undefined, numberRaw: string | null | undefined): NormalizedPhone | null {
  const dddDigits = (dddRaw ?? "").replace(/\D/g, "").replace(/^0+/, "");
  let n = (numberRaw ?? "").replace(/\D/g, "");
  if (!dddDigits || !n) return null;
  const ddd = Number(dddDigits);
  if (!DDDS.has(ddd)) return null;

  // Às vezes o DDD vem repetido dentro do número
  if ((n.length === 10 || n.length === 11) && n.startsWith(dddDigits)) n = n.slice(2);

  if (n.length === 8) {
    if (/^[6-9]/.test(n)) n = `9${n}`;
    else if (!/^[2-5]/.test(n)) return null;
  } else if (n.length === 9) {
    if (!n.startsWith("9")) return null;
  } else {
    return null;
  }
  if (/^(\d)\1+$/.test(n.slice(-8))) return null;

  return { e164: `+55${ddd}${n}`, ddd, celular: n.length === 9 };
}

/** Formata E.164 para exibição: +5531987654321 → (31) 98765-4321 */
export function formatPhoneBR(e164: string | null | undefined): string {
  if (!e164) return "";
  const m = e164.match(/^\+55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e164;
}
