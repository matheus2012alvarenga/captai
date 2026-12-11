/**
 * Verificação de site — 100% gratuita (sem API): só DNS + uma requisição HTTP.
 *
 * Para cada empresa:
 *  1. monta domínios prováveis: o domínio do e-mail cadastrado na Receita (se não for
 *     Gmail/Hotmail/contador…) e o nome fantasia sem acentos/espaços (nome.com.br, nome.com)
 *  2. resolve o DNS (descarta IPs internos) e faz GET com timeout de 5s, seguindo até 4 redirecionamentos
 *  3. descarta páginas de domínio estacionado, "em construção", hospedagem suspensa e redirecionamento para rede social
 *  4. domínio vindo do NOME só conta se a página citar a empresa (nome, telefone ou CNPJ) — evita
 *     confundir "sorriso.com.br" de outra pessoa com o site da "Clínica Sorriso"
 *
 * Resultado: has = true (tem site) | false (não achamos) | null (não deu para saber: rede instável etc.)
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export const SITE_CACHE_DIAS = 30;
const TIMEOUT_MS = 5_000;
const MAX_BYTES = 200_000;
const MAX_REDIRECTS = 4;
const UA = "Mozilla/5.0 (compatible; VerificadorDeSite/1.0)";

export interface CompanyForSite {
  cnpj?: string | null;
  nome_fantasia?: string | null;
  razao_social?: string | null;
  email?: string | null;
  telefone?: string | null;
}

export interface SiteResult {
  has: boolean | null;
  url: string | null;
  motivo: string;
}

export interface Candidate {
  host: string;
  fonte: "email" | "nome";
}

/** Provedores de e-mail gratuitos e domínios que não são da empresa. */
const EMAIL_GRATIS = new Set([
  "gmail.com", "googlemail.com", "hotmail.com", "hotmail.com.br", "outlook.com", "outlook.com.br", "live.com", "msn.com",
  "yahoo.com", "yahoo.com.br", "ymail.com", "bol.com.br", "uol.com.br", "terra.com.br", "ig.com.br", "globo.com",
  "globomail.com", "icloud.com", "me.com", "mac.com", "zipmail.com.br", "r7.com", "oi.com.br", "proton.me",
  "protonmail.com", "aol.com", "gmx.com", "mail.com", "yandex.com", "zoho.com", "superig.com.br", "pop.com.br",
  "brturbo.com.br", "veloxmail.com.br", "click21.com.br", "itelefonica.com.br", "sercomtel.com.br", "uai.com.br",
  "ibest.com.br", "live.com.br", "hotmail.es", "outlook.es", "yahoo.es", "email.com", "inbox.com", "tutanota.com",
]);
/** E-mail do escritório de contabilidade (muito comum na Receita) não é o site da empresa. */
const EMAIL_CONTADOR = /contab|contador|contabil|conta\.|assessoria|escritorio|fiscal|consultoria|despachante|auditoria/;
/** Domínios para onde vão os domínios à venda/estacionados. */
const PARKING_HOSTS = /(^|\.)(hugedomains\.com|dan\.com|sedo\.com|afternic\.com|godaddy\.com|bodis\.com|parkingcrew\.net|above\.com|undeveloped\.com|uniregistry\.com|domainmarket\.com|sav\.com)$/;

/** Palavras que não ajudam a montar o domínio. */
const SUFIXOS = /\b(ltda|limitada|eireli|epp|me|mei|s\/?a|sa|slu|ss|cia|companhia|sociedade simples|sociedade unipessoal)\b\.?/g;

export function normalizar(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

function nomeBase(c: CompanyForSite): string {
  let n = normalizar((c.nome_fantasia || "").trim() || (c.razao_social || "").trim());
  n = n.replace(/^[\d.\-/\s]{8,}/, " "); // MEI: CNPJ/CPF no começo da razão social
  n = n.replace(/&/g, " e ").replace(SUFIXOS, " ");
  return n.replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim().replace(/( e)+$/, "");
}

/** Domínios prováveis, do mais confiável ao menos. */
export function candidateDomains(c: CompanyForSite): Candidate[] {
  const out: Candidate[] = [];
  const add = (host: string, fonte: Candidate["fonte"]) => {
    if (host.length <= 253 && !out.some((x) => x.host === host)) out.push({ host, fonte });
  };

  const email = (c.email || "").trim().toLowerCase();
  const dom = email.includes("@") ? email.split("@").pop()!.replace(/[^a-z0-9.-]/g, "") : "";
  if (dom && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dom) && !EMAIL_GRATIS.has(dom) && !EMAIL_CONTADOR.test(dom)) add(dom, "email");

  const nome = nomeBase(c);
  const junto = nome.replace(/ /g, "");
  if (junto.length >= 4 && junto.length <= 40 && /[a-z]/.test(junto)) {
    add(`${junto}.com.br`, "nome");
    add(`${junto}.com`, "nome");
    if (nome.includes(" ")) add(`${nome.replace(/ /g, "-")}.com.br`, "nome");
  }
  return out.slice(0, 4);
}

/** IP interno/privado: nunca acessamos (proteção da rede onde o worker roda). */
export function ipPrivado(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v.startsWith("::ffff:")) return ipPrivado(v.slice(7));
    return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
  }
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => Number.isNaN(n))) return true;
  const [a, b] = p as [number, number, number, number];
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

const SOCIAL = /(^|\.)(instagram\.com|facebook\.com|fb\.com|linktr\.ee|wa\.me|whatsapp\.com|tiktok\.com|youtube\.com|linkedin\.com|twitter\.com|x\.com|bit\.ly|beacons\.ai)$/;
/** Frases que só aparecem em páginas de domínio estacionado/à venda ou hospedagem suspensa. */
const PARKING = [
  "domain is for sale", "this domain is for sale", "buy this domain", "domain may be for sale", "este dominio esta a venda",
  "este dominio pode estar a venda", "compre este dominio", "parked free", "parkingcrew", "sedoparking", "hugedomains",
  "afternic", "godaddy.com/forsale", "domain parking", "parked domain", "this account has been suspended",
  "apache2 ubuntu default page", "default web site page", "future home of",
];
/** Mais genéricas: só contam se estiverem no título da página. */
const TITULO_VAZIO = [
  "em construcao", "under construction", "coming soon", "em breve", "manutencao", "maintenance", "index of", "it works",
  "welcome to nginx", "default page", "pagina padrao", "hostgator", "locaweb", "cpanel", "plesk", "account suspended",
  "conta suspensa", "site suspenso", "iis windows",
];

type Fetched =
  | { ok: true; url: string; status: number; body: string }
  | { ok: false; kind: "dns" | "privado" | "social" | "parking" | "timeout" | "rede" | "http"; url?: string; detalhe?: string };

async function resolvePublico(host: string): Promise<"ok" | "dns" | "privado" | "rede"> {
  try {
    const addrs = await Promise.race([
      lookup(host, { all: true }),
      new Promise<never>((_, rej) => setTimeout(() => rej(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), TIMEOUT_MS)),
    ]);
    if (!addrs.length) return "dns";
    return addrs.some((a) => ipPrivado(a.address)) ? "privado" : "ok";
  } catch (e) {
    const code = (e as { code?: string }).code;
    return code === "ENOTFOUND" || code === "ENODATA" || code === "ESERVFAIL" ? "dns" : "rede";
  }
}

async function lerCorpo(res: Response): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    void reader.cancel().catch(() => undefined);
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(Buffer.concat(chunks).subarray(0, MAX_BYTES));
}

/** GET com redirecionamento manual (cada salto passa pela checagem de IP). */
export async function fetchSite(startUrl: string, fetcher: typeof fetch = fetch): Promise<Fetched> {
  let url = startUrl;
  for (let salto = 0; salto <= MAX_REDIRECTS; salto++) {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      return { ok: false, kind: "http", detalhe: "endereço inválido" };
    }
    if (u.protocol !== "http:" && u.protocol !== "https:") return { ok: false, kind: "http", detalhe: "protocolo" };
    const host = u.hostname.toLowerCase();
    if (SOCIAL.test(host)) return { ok: false, kind: "social", url };
    if (salto > 0 && PARKING_HOSTS.test(host)) return { ok: false, kind: "parking", url };
    if (isIP(host) && ipPrivado(host)) return { ok: false, kind: "privado" };
    if (!isIP(host)) {
      const r = await resolvePublico(host);
      if (r !== "ok") return { ok: false, kind: r };
    }
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), TIMEOUT_MS);
    try {
      const res = await fetcher(u, {
        method: "GET",
        redirect: "manual",
        signal: ac.signal,
        headers: { "user-agent": UA, accept: "text/html,*/*;q=0.5", "accept-language": "pt-BR,pt;q=0.9" },
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        void res.body?.cancel().catch(() => undefined);
        if (!loc) return { ok: false, kind: "http", detalhe: `HTTP ${res.status} sem destino` };
        url = new URL(loc, u).toString();
        continue;
      }
      const body = await lerCorpo(res);
      return { ok: true, url: u.toString(), status: res.status, body };
    } catch (e) {
      const nome = (e as { name?: string }).name;
      return { ok: false, kind: nome === "AbortError" ? "timeout" : "rede", detalhe: e instanceof Error ? e.message : String(e) };
    } finally {
      clearTimeout(t);
    }
  }
  return { ok: false, kind: "http", detalhe: "redirecionamentos demais" };
}

/** Página "de verdade"? (não é estacionamento, página padrão, em construção, suspensa…) */
export function paginaVazia(html: string): string | null {
  const texto = normalizar(html).replace(/\s+/g, " ");
  for (const m of PARKING) if (texto.includes(m)) return "domínio estacionado ou à venda";
  const titulo = (texto.match(/<title[^>]*>([^<]*)<\/title>/)?.[1] ?? "").trim();
  for (const m of TITULO_VAZIO) if (titulo.includes(m)) return `página "${titulo.slice(0, 60)}"`;
  const visivel = texto.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  // Página quase sem conteúdo e sem app (SPA) → não é um site útil
  if (visivel.length < 40 && !/<script[^>]+src=/.test(texto)) return "página sem conteúdo";
  return null;
}

/** A página fala da empresa? (nome, telefone ou CNPJ) */
export function paginaCitaEmpresa(html: string, c: CompanyForSite): boolean {
  const texto = normalizar(html).replace(/<[^>]+>/g, " ").replace(/[^a-z0-9]+/g, " ");
  const nome = nomeBase(c);
  if (nome.length >= 4 && (` ${texto} `.includes(` ${nome} `) || texto.replace(/ /g, "").includes(nome.replace(/ /g, "")))) return true;
  const digitos = html.replace(/\D+/g, "");
  const tel = (c.telefone || "").replace(/\D/g, "").slice(-8);
  if (tel.length === 8 && digitos.includes(tel)) return true;
  const cnpj = (c.cnpj || "").replace(/\D/g, "");
  return cnpj.length === 14 && digitos.includes(cnpj);
}

/** Verifica um domínio: https, depois http; com e sem "www". */
async function checarDominio(cand: Candidate, c: CompanyForSite, fetcher: typeof fetch): Promise<SiteResult & { incerto?: boolean }> {
  // Incerto = só deu tempo esgotado. Conexão recusada, erro de certificado ou "sem DNS" são respostas.
  let timeouts = 0;
  let respondeu = false;
  for (const url of [`https://${cand.host}/`, `http://${cand.host}/`, `https://www.${cand.host}/`]) {
    const r = await fetchSite(url, fetcher);
    if (!r.ok) {
      if (r.kind === "social") return { has: false, url: null, motivo: `${cand.host} leva para rede social` };
      if (r.kind === "parking") return { has: false, url: null, motivo: `${cand.host}: domínio estacionado ou à venda` };
      if (r.kind === "timeout") timeouts++;
      else respondeu = true;
      continue;
    }
    respondeu = true;
    if (r.status >= 500 || r.status === 404 || r.status === 410) continue;
    if (r.status >= 400 && r.status !== 401 && r.status !== 403) continue;
    const vazio = r.status < 400 ? paginaVazia(r.body) : null;
    if (vazio) return { has: false, url: null, motivo: `${cand.host}: ${vazio}` };
    // Domínio do nome: precisa citar a empresa. Domínio do e-mail: se não lembra o nome, também precisa
    // (e-mail de terceiros — contador, provedor — é comum na Receita).
    const pareceDaEmpresa = cand.fonte === "email" && dominioLembraNome(cand.host, c);
    if (!pareceDaEmpresa && !paginaCitaEmpresa(r.body, c)) {
      return { has: false, url: null, motivo: `${cand.host} existe, mas não parece ser desta empresa` };
    }
    const final = new URL(r.url);
    return { has: true, url: `${final.protocol}//${final.host}`, motivo: cand.fonte === "email" ? "domínio do e-mail" : "domínio com o nome da empresa" };
  }
  return { has: false, url: null, motivo: `${cand.host} não responde`, incerto: timeouts > 0 && !respondeu };
}

/** "ciadobrinde.com.br" lembra "CIA. DO BRINDE"? (rótulo do domínio x palavras do nome) */
export function dominioLembraNome(host: string, c: CompanyForSite): boolean {
  const rotulo = host.replace(/^www\./, "").split(".")[0]!.replace(/-/g, "");
  const nome = nomeBase(c);
  const junto = nome.replace(/ /g, "");
  if (rotulo.length >= 3 && (junto.includes(rotulo) || rotulo.includes(junto))) return true;
  return nome.split(" ").some((p) => p.length >= 4 && rotulo.includes(p));
}

/** Verifica se a empresa tem site. Nunca lança erro. */
export async function checkCompanySite(c: CompanyForSite, fetcher: typeof fetch = fetch): Promise<SiteResult> {
  const cands = candidateDomains(c);
  if (!cands.length) return { has: null, url: null, motivo: "sem pistas de domínio (nome muito curto/longo e e-mail gratuito)" };
  let incerto = false;
  const motivos: string[] = [];
  for (const cand of cands) {
    try {
      const r = await checarDominio(cand, c, fetcher);
      if (r.has) return r;
      if (r.incerto) incerto = true;
      motivos.push(r.motivo);
    } catch (e) {
      incerto = true;
      motivos.push(`${cand.host}: ${e instanceof Error ? e.message : "erro"}`);
    }
  }
  if (incerto) return { has: null, url: null, motivo: `não deu para confirmar (${motivos.join("; ")})` };
  return { has: false, url: null, motivo: motivos.join("; ") || "nenhum domínio encontrado" };
}

/** Executa tarefas com limite de concorrência. */
export async function comLimite<T, R>(itens: T[], limite: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(itens.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(limite, itens.length)) }, async () => {
      while (i < itens.length) {
        const k = i++;
        out[k] = await fn(itens[k]!);
      }
    }),
  );
  return out;
}
