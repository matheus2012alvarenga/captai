import "server-only";
import { displayName, titleCase } from "@/features/companies/format";
import { NICHOS, normalizeTerm } from "@/features/companies/nichos";
import { formatPhoneBR } from "@/features/companies/phone";
import { listBairros, listCidadesDisponiveis, nichoBySlug, searchCompanies, type CidadeDisponivel } from "@/features/companies/queries";
import { getMessageGenerator, type MessageContext } from "@/features/messages/generator";
import { getMunicipios } from "@/lib/ibge";
import { findBairros, parseQuery } from "./parser";
import { EMPTY_CONTEXT, type AssistantContext, type AssistantReply, type Chip } from "./types";

const fmtN = (n: number) => n.toLocaleString("pt-BR");
const NICHO_CHIPS: Chip[] = ["dentistas", "academias", "saloes-de-beleza", "restaurantes", "imobiliarias", "pet-shops"].map((slug) => {
  const n = NICHOS.find((x) => x.slug === slug)!;
  return { label: n.nome, send: n.nome.toLowerCase() };
});

function cityChips(cidades: CidadeDisponivel[]): Chip[] {
  return cidades.slice(0, 6).map((c) => ({ label: `${c.nome} (${c.uf})`, send: `em ${c.nome}` }));
}

function cidadesTexto(cidades: CidadeDisponivel[]) {
  const nomes = cidades.map((c) => `${c.nome} (${c.uf})`);
  return nomes.length <= 1 ? nomes.join("") : `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;
}

export interface Me {
  nome: string;
  empresa: string;
  oferta: string | null;
}

/** Dicionário de cidades: as das UFs que têm base (IBGE, com cache de 30 dias). */
async function cityDictionary(cidades: CidadeDisponivel[]) {
  const ufs = [...new Set(cidades.map((c) => c.uf))];
  const lists = await Promise.all(ufs.map((uf) => getMunicipios(uf).then((ms) => ms.map((m) => ({ ibge: m.id, nome: m.nome, uf })))));
  return lists.flat();
}

/** Processa uma mensagem do usuário e devolve a resposta do assistente. */
export async function runAssistant(text: string, previous: AssistantContext, me: Me): Promise<AssistantReply> {
  const cidades = await listCidadesDisponiveis();
  const t = normalizeTerm(text);

  if (!cidades.length) {
    return { kind: "info", text: "A base de empresas ainda está sendo preparada. Volte em alguns minutos.", chips: [], context: previous };
  }

  // Recomeçar
  if (/^(limpar|recomecar|nova busca|reiniciar|comecar de novo)$/.test(t)) {
    return {
      kind: "question",
      text: "Pronto, começamos do zero. Que tipo de empresa você quer abordar, e em qual cidade?",
      chips: NICHO_CHIPS,
      context: { ...EMPTY_CONTEXT, oferta: previous.oferta },
    };
  }

  // Bairros da cidade atual ajudam a não confundir "em Lourdes" com a cidade de Lourdes/SP
  const bairrosAtuais = previous.municipioIbge ? await listBairros(previous.municipioIbge, undefined, 5000) : [];
  const parsed = parseQuery(text, {
    cities: await cityDictionary(cidades),
    bairrosDaCidadeAtual: new Set(bairrosAtuais.map((b) => normalizeTerm(b.bairro))),
  });

  const ctx: AssistantContext = { ...previous };
  if (parsed.oferta) ctx.oferta = parsed.oferta;
  if (parsed.nicho) ctx.nicho = parsed.nicho.slug;
  if (parsed.filters.portes) ctx.portes = parsed.filters.portes;
  if (parsed.filters.abertura) ctx.abertura = parsed.filters.abertura;
  if (parsed.filters.soCelular) ctx.soCelular = true;
  if (parsed.filters.soMatriz) ctx.soMatriz = true;
  if (parsed.filters.semSite !== undefined) ctx.semSite = parsed.filters.semSite;
  // Quem vende sites quase sempre quer só empresas sem site (dá para desligar no chip)
  else if (parsed.oferta === "sites" && previous.oferta !== "sites") ctx.semSite = true;
  if (/\b(com|tambem|incluir?) (fixo|telefone fixo)\b/.test(t)) ctx.soCelular = false;
  if (/\b(com|incluir?|tambem) filia(l|is)\b/.test(t)) ctx.soMatriz = false;
  if (/\b(qualquer idade|todas as idades)\b/.test(t)) ctx.abertura = "qualquer";
  if (/\b(qualquer porte|todos os portes|com mei)\b/.test(t)) ctx.portes = [];

  // Cidade citada
  if (parsed.cidade) {
    const disponivel = cidades.find((c) => c.ibge === parsed.cidade!.ibge);
    if (!disponivel) {
      return {
        kind: "info",
        text: `Ainda não tenho empresas de ${parsed.cidade.nome} (${parsed.cidade.uf}) na base. Por enquanto, consigo buscar em ${cidadesTexto(cidades)}.`,
        chips: cityChips(cidades),
        context: ctx,
      };
    }
    if (disponivel.ibge !== ctx.municipioIbge) ctx.bairros = [];
    ctx.municipioIbge = disponivel.ibge;
    ctx.cidade = disponivel.nome;
    ctx.uf = disponivel.uf;
  }

  // Bairros citados (da cidade da conversa)
  if (ctx.municipioIbge) {
    const lista = ctx.municipioIbge === previous.municipioIbge ? bairrosAtuais : await listBairros(ctx.municipioIbge, undefined, 5000);
    const achados = findBairros(parsed.rest, lista.map((b) => b.bairro));
    if (achados.length) ctx.bairros = /\b(tambem|e no|e na|adiciona|inclui)\b/.test(t) ? [...new Set([...ctx.bairros, ...achados])] : achados;
    if (/\b(cidade toda|cidade inteira|todos os bairros|qualquer bairro|sem bairro)\b/.test(t)) ctx.bairros = [];
  }

  const understood = parsed.nicho || parsed.cidade || ctx.bairros.join() !== previous.bairros.join() || Object.keys(parsed.filters).length > 0 || parsed.oferta;
  if (!understood && previous.nicho && previous.municipioIbge) {
    return {
      kind: "question",
      text: 'Não entendi muito bem. Me diga o tipo de empresa e o lugar, por exemplo: "academias em BH no Funcionários".',
      chips: [{ label: "Só celular", send: "só celular" }, { label: "Empresas novas", send: "só empresas novas" }, { label: "Cidade toda", send: "cidade toda" }],
      context: ctx,
    };
  }

  // Falta informação → pergunta curta em vez de chutar
  if (!ctx.nicho) {
    return {
      kind: "question",
      text: ctx.cidade ? `Certo, ${ctx.cidade}. Que tipo de empresa você quer abordar?` : "Que tipo de empresa você quer abordar? Pode ser dentistas, academias, pet shops…",
      chips: NICHO_CHIPS,
      context: ctx,
    };
  }
  if (!ctx.municipioIbge) {
    const nicho = nichoBySlug(ctx.nicho)!;
    return {
      kind: "question",
      text: `Boa, ${nicho.nome.toLowerCase()}. Em qual cidade? Hoje tenho ${cidadesTexto(cidades)}.`,
      chips: cityChips(cidades),
      context: ctx,
    };
  }

  return buildResult(ctx, me);
}

/** Busca as empresas e monta o card de resultado com as 3 mensagens. */
export async function buildResult(ctx: AssistantContext, me: Me, intro?: string): Promise<AssistantReply> {
  const nicho = nichoBySlug(ctx.nicho ?? "");
  if (!nicho || !ctx.municipioIbge || !ctx.cidade) return { kind: "question", text: "Que tipo de empresa e em qual cidade?", chips: NICHO_CHIPS, context: ctx };

  const { total, rows, error } = await searchCompanies(
    {
      municipioIbge: ctx.municipioIbge,
      nicho: nicho.slug,
      bairros: ctx.bairros,
      portes: ctx.portes,
      abertura: ctx.abertura,
      soMatriz: ctx.soMatriz,
      soCelular: ctx.soCelular,
      semSite: ctx.semSite,
      pagina: 1,
    },
    { pageSize: 8 },
  );
  if (error) return { kind: "info", text: error, chips: [], context: ctx };

  const onde = ctx.bairros.length ? `${ctx.bairros.map((b) => titleCase(b)).join(", ")} · ${ctx.cidade}` : ctx.cidade;
  const msgCtx: MessageContext = { oferta: ctx.oferta ?? me.oferta, nichoNome: nicho.nome, cidade: ctx.cidade, meuNome: me.nome, minhaEmpresa: me.empresa };
  const gen = getMessageGenerator();
  const templates = await gen.variations(msgCtx);
  const first = rows[0];

  const chips: Chip[] = [];
  if (!ctx.soCelular) chips.push({ label: "Só celular", send: "só celular" });
  if (ctx.abertura !== "ate-1-ano") chips.push({ label: "Só empresas novas", send: "só empresas novas" });
  if (ctx.bairros.length) chips.push({ label: "Cidade toda", send: "cidade toda" });
  if (!ctx.portes.length) chips.push({ label: "Sem MEI", send: "sem mei" });
  chips.push(ctx.semSite ? { label: "Incluir quem tem site", send: "incluir quem tem site" } : { label: "Só sem site", send: "só sem site" });

  return {
    kind: "result",
    text:
      total === 0
        ? `Não encontrei ${nicho.nome.toLowerCase()} em ${onde} com esses filtros. Que tal tirar algum filtro ou buscar a cidade toda?`
        : `${intro ? `${intro} ` : ""}Encontrei ${fmtN(total)} ${total === 1 ? "empresa" : "empresas"} em ${onde}.`,
    context: ctx,
    total,
    cidade: ctx.cidade,
    nichoNome: nicho.nome,
    bairros: ctx.bairros.map((b) => titleCase(b)),
    companies: rows.map((r) => ({
      cnpj: r.cnpj,
      nome: displayName(r),
      bairro: titleCase(r.bairro) || ctx.cidade!,
      telefone: formatPhoneBR(r.telefone),
      isCelular: r.is_celular,
      porte: r.porte,
      temSite: r.has_website,
      siteUrl: r.website_url,
    })),
    templates,
    messageContext: msgCtx,
    sample: first ? { cnpj: first.cnpj, nome_fantasia: first.nome_fantasia, razao_social: first.razao_social, bairro: first.bairro } : null,
    chips,
  };
}
