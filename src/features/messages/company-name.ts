import { titleCase } from "@/features/companies/format";

/** Sufixos societários que não fazem sentido numa mensagem de WhatsApp. */
const SUFFIXES = /\b(LTDA|LIMITADA|EIRELI|EPP|ME|MEI|S\/?A|SOCIEDADE SIMPLES|SOCIEDADE UNIPESSOAL|SLU|S\/S|SS)\.?\s*$/i;

/**
 * Nome "humano" da empresa para mensagens:
 * - usa o nome fantasia; se não houver, a razão social
 * - tira LTDA, ME, EIRELI… e o CNPJ que os MEIs carregam no começo ("12.345.678 FULANO")
 * - caixa alta → capitalização normal
 */
export function cleanCompanyName(c: { nome_fantasia?: string | null; razao_social?: string | null }): string {
  let name = (c.nome_fantasia || c.razao_social || "").trim();
  name = name.replace(/^[\d.\-/\s]{8,}/, "").trim(); // CNPJ/CPF no começo
  for (let i = 0; i < 3; i++) name = name.replace(/[\s,\-–]+$/, "").replace(SUFFIXES, "").trim();
  name = name.replace(/[\s,\-–]+$/, "").trim();
  return titleCase(name) || "sua empresa";
}
