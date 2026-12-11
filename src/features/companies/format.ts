/** Formatação de dados da Receita (que vêm em MAIÚSCULAS) para exibição. */

const LOWER = new Set(["de", "da", "do", "das", "dos", "e", "em", "na", "no", "a", "o"]);
const UPPER = new Set(["ME", "EPP", "EIRELI", "S/A", "SA", "LTDA-ME", "CIA", "II", "III", "IV", "BH", "SP", "MG", "RJ"]);

/** "ODONTO SAVASSI LTDA" → "Odonto Savassi Ltda" */
export function titleCase(text: string | null | undefined): string {
  if (!text) return "";
  return text
    .toLowerCase()
    .split(" ")
    .map((w, i) => {
      if (!w) return w;
      if (UPPER.has(w.toUpperCase())) return w.toUpperCase();
      if (i > 0 && LOWER.has(w)) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
}

/** Nome para mostrar: nome fantasia, senão a razão social. */
export function displayName(c: { nome_fantasia: string | null; razao_social: string | null }): string {
  return titleCase(c.nome_fantasia || c.razao_social || "Empresa sem nome");
}

/** Iniciais para o avatar (2 letras). */
export function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /^[\p{L}\d]/u.test(w) && !LOWER.has(w.toLowerCase()));
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? words[0]?.[1] ?? "")).toUpperCase() || "?";
}

/** 12345678000190 → 12.345.678/0001-90 */
export function formatCnpj(cnpj: string): string {
  const m = cnpj.match(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/);
  return m ? `${m[1]}.${m[2]}.${m[3]}/${m[4]}-${m[5]}` : cnpj;
}

/** Idade da empresa em texto: "3 meses", "2 anos". */
export function companyAge(isoDate: string | null | undefined, now = new Date()): string {
  if (!isoDate) return "—";
  const d = new Date(`${isoDate}T12:00:00-03:00`);
  const months = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
  if (months < 1) return "este mês";
  if (months < 12) return `${months} ${months === 1 ? "mês" : "meses"}`;
  const years = Math.floor(months / 12);
  return `${years} ${years === 1 ? "ano" : "anos"}`;
}
