/**
 * Classificação das respostas por regras (sem IA paga). Usado pelo worker e pelo site.
 *
 * Ordem importa:
 *  1. Opt-out  — bloqueio permanente e global, então as regras são CONSERVADORAS
 *                ("vou sair mais cedo" não é opt-out; "sair" sozinho é)
 *  2. Sem interesse — vem antes de "interessado" ("não tenho interesse" contém "tenho interesse")
 *  3. Interessado
 *  4. Pediu info
 *  5. Neutro
 */
export const CLASSIFICACOES = ["interessado", "pediu_info", "sem_interesse", "opt_out", "neutro"] as const;
export type Classificacao = (typeof CLASSIFICACOES)[number];

export const CLASSIFICACAO_INFO: Record<Classificacao, { label: string; cls: string; dot: string }> = {
  interessado: { label: "Interessado", cls: "bg-success-soft text-success", dot: "bg-success" },
  pediu_info: { label: "Pediu info", cls: "bg-brand-soft text-brand", dot: "bg-brand" },
  sem_interesse: { label: "Sem interesse", cls: "bg-surface text-ink-muted", dot: "bg-[#A1A1AA]" },
  opt_out: { label: "Opt-out", cls: "bg-danger-soft text-danger", dot: "bg-danger" },
  neutro: { label: "Neutro", cls: "bg-surface text-ink-muted", dot: "bg-[#D4D4D8]" },
};

/** minúsculas, sem acentos, sem pontuação, espaços simples */
export function normalizeReply(text: string): string {
  return ` ${text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9?\s]/g, " ")
    .replace(/\?/g, " ? ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

// Mensagem curta que é SÓ o comando (ex.: "SAIR", "pare", "stop")
const OPT_OUT_SOZINHO = /^ (sair|sai|pare|parar|para|stop|remover|remova|remove|cancelar|descadastrar|bloquear|chega) $/;
const OPT_OUT_FRASES = [
  "nao mande mais",
  "nao me mande",
  "nao envie mais",
  "nao me envie",
  "nao quero receber",
  "para de mandar",
  "pare de mandar",
  "parem de mandar",
  "para de me mandar",
  "pare de me mandar",
  "pare de enviar",
  "parar de mandar",
  "parar de enviar",
  "parem de enviar",
  "para de enviar",
  "me tira da lista",
  "me tire da lista",
  "tira meu numero",
  "tire meu numero",
  "remove meu numero",
  "remova meu numero",
  "remover meu numero",
  "me remove",
  "me remova",
  "me exclui",
  "me exclua",
  "descadastr*",
  "vou denunciar",
  "vou bloquear",
  "isso e spam",
  "e spam",
  "nao autorizei",
  "como conseguiu meu numero e nao",
];

const SEM_INTERESSE = [
  "nao tenho interesse",
  "nao temos interesse",
  "sem interesse",
  "nao estou interessad*",
  "nao estamos interessad*",
  "nao me interessa",
  "nao interessa",
  "nao preciso",
  "nao precisamos",
  "nao quero",
  "nao queremos",
  "ja tenho",
  "ja temos",
  "ja possuo",
  "ja possuimos",
  "ja trabalho com",
  "ja trabalhamos com",
  "nao obrigad*",
  "nao valeu",
  "agora nao",
  "no momento nao",
  "nao no momento",
  "dispenso",
  "obrigado mas nao",
  "obrigada mas nao",
  "fica pra proxima",
  "fica para proxima",
  "nao e o momento",
  "nao faz sentido",
];
const SEM_INTERESSE_SOZINHO = /^ (nao|n|nops|nope|nao obrigad[oa]|nao valeu) $/;

const INTERESSADO = [
  "quanto custa",
  "quanto fica",
  "quanto sai",
  "quanto e",
  "quanto voce cobra",
  "quanto vcs cobram",
  "qual o valor",
  "qual valor",
  "qual o preco",
  "qual preco",
  "valores",
  "preco",
  "orcamento",
  "tenho interesse",
  "temos interesse",
  "me interessa",
  "interessad*",
  "me chama",
  "me liga",
  "pode ligar",
  "pode me ligar",
  "liga pra mim",
  "pode mandar",
  "manda sim",
  "pode enviar",
  "como funciona",
  "vamos conversar",
  "podemos conversar",
  "quero saber mais",
  "quero conhecer",
  "gostaria de saber",
  "gostaria de conhecer",
  "quero sim",
  "pode sim",
  "tenho sim",
  "bora",
  "topo",
  "vamos marcar",
  "pode marcar",
  "agendar",
  "uma reuniao",
  "faz sentido sim",
  "manda o exemplo",
  "manda os exemplos",
  "me manda",
  "me envia",
];
const INTERESSADO_SOZINHO = /^ (sim|s|claro|pode|quero|ok pode|manda|tenho|opa sim|com certeza|beleza pode|show) $/;

const PEDIU_INFO = [
  "quem e",
  "quem fala",
  "quem e voce",
  "quem e vc",
  "de onde",
  "que empresa",
  "qual empresa",
  "como conseguiu",
  "onde conseguiu",
  "onde pegou",
  "mais informac",
  "mais detalhes",
  "detalhes",
  "informacoes",
  "tem site",
  "qual o site",
  "instagram",
  "portfolio",
  "o que voces fazem",
  "o que vcs fazem",
  "o que e isso",
  "do que se trata",
  "explica melhor",
  "como assim",
];

/** Casa palavra inteira (" topo " não pega "topografia", " bora " não pega "embora"); com "*" no fim, casa o radical. */
const has = (t: string, list: string[]) => {
  const hit = list.find((p) => (p.endsWith("*") ? t.includes(` ${p.slice(0, -1)}`) : t.includes(` ${p} `)));
  return hit?.replace(/\*$/, "");
};

export interface ClassResult {
  classificacao: Classificacao;
  /** termo que disparou a regra (mostrado como dica na tela) */
  motivo: string | null;
}

export function classifyReply(text: string): ClassResult {
  const t = normalizeReply(text);
  if (t.trim().length === 0) return { classificacao: "neutro", motivo: null };

  if (OPT_OUT_SOZINHO.test(t)) return { classificacao: "opt_out", motivo: t.trim() };
  const opt = has(t, OPT_OUT_FRASES);
  if (opt) return { classificacao: "opt_out", motivo: opt };

  if (SEM_INTERESSE_SOZINHO.test(t)) return { classificacao: "sem_interesse", motivo: t.trim() };
  const sem = has(t, SEM_INTERESSE);
  if (sem) return { classificacao: "sem_interesse", motivo: sem };

  if (INTERESSADO_SOZINHO.test(t)) return { classificacao: "interessado", motivo: t.trim() };
  const int = has(t, INTERESSADO);
  if (int) return { classificacao: "interessado", motivo: int };

  const info = has(t, PEDIU_INFO);
  if (info) return { classificacao: "pediu_info", motivo: info };
  // Pergunta genérica ("?") sem outra pista → pediu info
  if (t.includes("?")) return { classificacao: "pediu_info", motivo: "pergunta" };

  return { classificacao: "neutro", motivo: null };
}
