/**
 * Spintax + variáveis.
 *
 *   "{Oi|Olá|Opa}, {nome_empresa}!"  →  "Opa, Odonto Savassi!"
 *
 * - Variáveis: {nome_empresa}, {bairro}, {cidade}, {nicho}, {meu_nome}, {minha_empresa}, {saudacao}
 * - Spintax: {a|b|c} sorteia uma opção; pode ser aninhado: {Oi|{Bom|Ótimo} dia}
 */
export const VARIABLES = ["nome_empresa", "bairro", "cidade", "nicho", "meu_nome", "minha_empresa", "saudacao"] as const;
export type VariableName = (typeof VARIABLES)[number];
export type Variables = Partial<Record<VariableName, string>>;

/** Gerador pseudoaleatório com semente (mesma semente = mesma mensagem, útil para prévias estáveis). */
export function seededRandom(seed: string | number): () => number {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** Troca as variáveis conhecidas. Variáveis vazias somem junto com espaços sobrando. */
export function fillVariables(text: string, vars: Variables): string {
  return text
    .replace(/\{([a-z_]+)\}/g, (match, name: string) =>
      (VARIABLES as readonly string[]).includes(name) ? (vars[name as VariableName] ?? "").trim() : match,
    )
    .replace(/ {2,}/g, " ")
    .replace(/ ([,.!?])/g, "$1");
}

/** Resolve o spintax de dentro para fora. */
export function expandSpintax(text: string, rand: () => number = Math.random): string {
  let out = text;
  const inner = /\{([^{}]*\|[^{}]*)\}/;
  for (let guard = 0; guard < 500 && inner.test(out); guard++) {
    out = out.replace(inner, (_m, body: string) => {
      const opts = body.split("|");
      return opts[Math.floor(rand() * opts.length)] ?? "";
    });
  }
  return out;
}

/** Variáveis primeiro, depois spintax. */
export function renderMessage(template: string, vars: Variables, rand: () => number = Math.random): string {
  return expandSpintax(fillVariables(template, vars), rand).trim();
}

/** Quantas combinações diferentes o spintax gera (para mostrar "N variações"). */
export function countVariations(text: string): number {
  let total = 1;
  const groups = text.match(/\{[^{}]*\|[^{}]*\}/g) ?? [];
  for (const g of groups) total *= g.split("|").length;
  return total;
}

/** Valida chaves balanceadas e variáveis desconhecidas (para o editor). */
export function validateTemplate(text: string): string | null {
  let depth = 0;
  for (const ch of text) {
    if (ch === "{") depth++;
    if (ch === "}") depth--;
    if (depth < 0) return "Tem uma chave } sem abrir.";
  }
  if (depth !== 0) return "Tem uma chave { sem fechar.";
  const unknown = [...text.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1] ?? "").filter((v) => !(VARIABLES as readonly string[]).includes(v));
  if (unknown.length) return `Variável desconhecida: {${unknown[0]}}. Use: ${VARIABLES.map((v) => `{${v}}`).join(", ")}.`;
  if (text.trim().length < 10) return "A mensagem está muito curta.";
  return null;
}
