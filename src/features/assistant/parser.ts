/**
 * Parser de linguagem natural — gratuito, sem IA.
 * Regex + dicionários (nichos/cnae_aliases, cidades do IBGE, bairros da base) para entender
 * frases como "vendo sites para clínicas odontológicas em BH no Savassi".
 *
 * Funções puras (fáceis de testar). Quem busca dados no banco é o action do assistente.
 */
import { NICHOS, normalizeTerm, type Nicho } from "@/features/companies/nichos";
import { type Abertura, type Porte } from "@/features/companies/schemas";
import { OFERTAS } from "@/features/messages/templates";
import { CAPITAIS, CITY_ALIASES, type CityRef } from "./cities";

export interface ParsedFilters {
  portes?: Porte[];
  abertura?: Abertura;
  soCelular?: boolean;
  soMatriz?: boolean;
  /** true = só empresas sem site; false = tanto faz */
  semSite?: boolean;
}

export interface ParseResult {
  nicho: Nicho | null;
  /** cidade reconhecida (pode estar fora da base) */
  cidade: CityRef | null;
  oferta: string | null;
  filters: ParsedFilters;
  /** texto normalizado sem os trechos já reconhecidos (para procurar bairros) */
  rest: string;
}

interface Span {
  start: number;
  end: number;
}

/** Monta a regex de um termo aceitando plural simples em cada palavra ("clinica odontologica" ↔ "clinicas odontologicas"). */
function termRegex(term: string): RegExp {
  const words = term.split(" ").map((w) => {
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (/(ao)$/.test(w)) return `${esc.slice(0, -2)}(?:ao|oes|aes)`;
    if (/[rz]$/.test(w)) return `${esc}(?:es)?`;
    if (/l$/.test(w)) return `(?:${esc}|${esc.slice(0, -1)}is)`;
    return `${esc}s?`;
  });
  return new RegExp(`(?:^|\\s)(${words.join("\\s+")})(?=\\s|$)`, "g");
}

const NICHO_INDEX = NICHOS.flatMap((n) => [...n.termos, normalizeTerm(n.nome)].map((t) => ({ nicho: n, re: termRegex(normalizeTerm(t)), len: t.length })));
const OFERTA_INDEX = OFERTAS.flatMap((o) => o.termos.map((t) => ({ oferta: o.slug, re: termRegex(t), len: t.length })));

function findAll<T extends { re: RegExp; len: number }>(text: string, index: T[]): (T & Span)[] {
  const found: (T & Span)[] = [];
  for (const item of index) {
    item.re.lastIndex = 0;
    for (const m of text.matchAll(item.re)) {
      const start = (m.index ?? 0) + m[0].indexOf(m[1]);
      found.push({ ...item, start, end: start + m[1].length });
    }
  }
  return found;
}

/** Remove trechos já usados, mantendo as posições (troca por espaços). */
function blank(text: string, spans: Span[]): string {
  let out = text;
  for (const s of spans) out = out.slice(0, s.start) + " ".repeat(s.end - s.start) + out.slice(s.end);
  return out;
}

/** Posição de "para/pra/p/" que separa o que a pessoa vende de quem ela quer abordar. */
function targetBoundary(text: string): number {
  const m = text.match(/\s(?:para|pra|p)\s/);
  return m?.index ?? -1;
}

export interface CityDictionary {
  /** cidades conhecidas (as da base + as das UFs cobertas), já com nomes do IBGE */
  cities: CityRef[];
  /** bairros (normalizados) da cidade que já está na conversa: "em Lourdes" vira bairro, não a cidade de Lourdes/SP */
  bairrosDaCidadeAtual?: Set<string>;
}

/** "sem site", "que não têm site" / "com ou sem site", "incluir quem tem site" */
const COM_SITE_RE = /(com ou sem (site|website)|tanto faz (o )?site|incluir? (quem|empresas que|as que) (ja )?tem (site|website)|com (site|website))/;
const SEM_SITE_RE = /(sem (site|website|pagina na internet)|(que )?nao (tem|tenham|possuem?) (site|website))/;

export function parseQuery(raw: string, dict: CityDictionary): ParseResult {
  let text = ` ${normalizeTerm(raw)} `;
  // "sem site" é filtro, não oferta nem bairro: tira da frase (mantendo as posições)
  let semSite: boolean | undefined;
  for (const [re, v] of [[COM_SITE_RE, false], [SEM_SITE_RE, true]] as const) {
    const m = text.match(re);
    if (m && m.index !== undefined) {
      semSite ??= v;
      text = text.slice(0, m.index) + " ".repeat(m[0].length) + text.slice(m.index + m[0].length);
    }
  }
  const used: Span[] = [];

  // ── Oferta (o que a pessoa vende): só antes do "para" ─────────────
  const boundary = targetBoundary(text);
  let oferta: string | null = null;
  if (/\b(vendo|vende|vendemos|ofereco|oferecemos|trabalho com|trabalhamos com|faco|fazemos|presto|prestamos)\b/.test(text) || boundary > 0) {
    const ofertas = findAll(boundary > 0 ? text.slice(0, boundary) : text, OFERTA_INDEX).sort((a, b) => b.len - a.len);
    if (ofertas[0]) {
      oferta = ofertas[0].oferta;
      used.push(ofertas[0]);
    }
  }

  // ── Cidade ─────────────────────────────────────────────────────────
  let cidade: CityRef | null = null;
  let afterText = blank(text, used);
  const byIbge = new Map<number, CityRef>([...CAPITAIS, ...dict.cities].map((c) => [c.ibge, c]));
  // 1) apelidos (bh, sampa…), aceitos em qualquer posição
  const aliasHits = Object.entries(CITY_ALIASES)
    .map(([alias, ibge]) => {
      const m = termRegex(alias);
      m.lastIndex = 0;
      const hit = m.exec(afterText);
      return hit ? { ibge, start: (hit.index ?? 0) + hit[0].indexOf(hit[1]), end: (hit.index ?? 0) + hit[0].indexOf(hit[1]) + hit[1].length, len: alias.length } : null;
    })
    .filter((h): h is NonNullable<typeof h> => !!h && byIbge.has(h.ibge))
    .sort((a, b) => b.len - a.len);
  // 2) nomes completos de cidades, só depois de "em/de/da/do…" (evita confundir palavras comuns com cidades).
  //    "no/na" indicam bairro ("no Buritis"), então não contam aqui.
  const nameHits = dict.cities
    .map((c) => {
      const norm = normalizeTerm(c.nome);
      if (dict.bairrosDaCidadeAtual?.has(norm)) return null;
      const re = new RegExp(`(?:^|\\s)(?:em|de|do|da|para|pra|perto de|regiao de)\\s+(${norm.replace(/ /g, "\\s+")})(?=\\s|$)`);
      const m = re.exec(afterText);
      if (!m) return null;
      const start = (m.index ?? 0) + m[0].lastIndexOf(m[1]);
      return { ibge: c.ibge, start, end: start + m[1].length, len: norm.length };
    })
    .filter((h): h is NonNullable<typeof h> => !!h)
    .sort((a, b) => b.len - a.len);
  const cityHit = [...nameHits, ...aliasHits].sort((a, b) => b.len - a.len)[0];
  if (cityHit) {
    cidade = byIbge.get(cityHit.ibge) ?? null;
    used.push(cityHit);
  }
  afterText = blank(text, used);

  // ── Nicho (quem abordar): prefere o que vem depois do "para" ──────
  let nicho: Nicho | null = null;
  const nichoHits = findAll(afterText, NICHO_INDEX);
  const afterBoundary = boundary > 0 ? nichoHits.filter((h) => h.start > boundary) : [];
  const pool = (afterBoundary.length ? afterBoundary : nichoHits).sort((a, b) => b.len - a.len || a.start - b.start);
  if (pool[0]) {
    nicho = pool[0].nicho;
    used.push(pool[0]);
  }

  // ── Filtros ────────────────────────────────────────────────────────
  const filters: ParsedFilters = {};
  if (semSite !== undefined) filters.semSite = semSite;
  if (/\b(so|somente|apenas|que tenham?|com)\s+(celular|whats|whatsapp|zap)\b/.test(text)) filters.soCelular = true;
  if (/\b(novas?|recem abertas?|abertas? (ha|a) menos de (um|1) ano|abertas? (este|esse) ano)\b/.test(text)) filters.abertura = "ate-1-ano";
  else if (/\bmais de (10|dez) anos\b/.test(text)) filters.abertura = "mais-10-anos";
  else if (/\bmais de (3|tres) anos\b/.test(text)) filters.abertura = "mais-3-anos";
  if (/\b(so|somente|apenas) (a )?matriz(es)?\b|\bsem filiais\b/.test(text)) filters.soMatriz = true;
  if (/\bsem mei\b|\b(nao|nada de) mei\b/.test(text)) filters.portes = ["ME", "EPP", "DEMAIS"];
  else if (/\b(so|somente|apenas) meis?\b/.test(text)) filters.portes = ["MEI"];
  else if (/\b(pequenas?|micro ?empresas?)\b/.test(text)) filters.portes = ["ME", "EPP"];
  else if (/\b(grandes?|medias?)( empresas?)?\b/.test(text)) filters.portes = ["DEMAIS"];

  return { nicho, cidade, oferta, filters, rest: blank(text, used) };
}

/**
 * Bairros citados na frase. Recebe a lista de bairros da cidade (como estão na base, em MAIÚSCULAS).
 * Procura do nome mais longo para o mais curto e não reaproveita trechos.
 */
export function findBairros(rest: string, bairros: string[]): string[] {
  let text = rest;
  const found: string[] = [];
  const candidates = bairros
    .map((b) => ({ original: b, norm: normalizeTerm(b) }))
    .filter((b) => b.norm.length >= 3)
    .sort((a, b) => b.norm.length - a.norm.length);
  for (const b of candidates) {
    const re = new RegExp(`(?:^|\\s)(${b.norm.replace(/ /g, "\\s+")})(?=\\s|$)`);
    const m = re.exec(text);
    if (!m) continue;
    // nomes curtos e genéricos só valem com "no/na/bairro" antes (evita "boa vista", "esplanada"…)
    const before = text.slice(Math.max(0, (m.index ?? 0) - 12), m.index ?? 0);
    // depois do primeiro bairro, "e"/"," também valem ("em Lourdes e Sion")
    const prefix = found.length ? /(no|na|nos|nas|em|bairro|regiao do|regiao da|e)\s*$/ : /(no|na|nos|nas|em|bairro|regiao do|regiao da)\s*$/;
    if (b.norm.split(" ").length === 1 && b.norm.length < 6 && !prefix.test(before)) continue;
    found.push(b.original);
    const start = (m.index ?? 0) + m[0].indexOf(m[1]);
    text = text.slice(0, start) + " ".repeat(m[1].length) + text.slice(start + m[1].length);
    if (found.length >= 10) break;
  }
  return found;
}
