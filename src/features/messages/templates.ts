/**
 * Biblioteca de templates por oferta (o que o usuário vende).
 *
 * Tom de WhatsApp: curto, natural, sem cara de propaganda e terminando com uma pergunta.
 * Usa spintax ({a|b}) para cada envio sair diferente e variáveis ({nome_empresa}…).
 * Na Etapa 8 ganham versões por nicho e os follow-ups.
 */
export interface Oferta {
  slug: string;
  nome: string;
  /** termos que indicam essa oferta em frases como "vendo sites para…" */
  termos: string[];
  templates: [string, string, string];
}

export const OFERTAS: Oferta[] = [
  {
    slug: "sites",
    nome: "Sites",
    termos: ["site", "sites", "landing page", "pagina", "paginas", "loja virtual", "ecommerce", "e commerce"],
    templates: [
      "{saudacao}, tudo bem? {Vi|Encontrei} a {nome_empresa} aqui {no|pelo} {bairro} e {não achei|não encontrei} um site de vocês. Sou {meu_nome}, da {minha_empresa}, e faço sites para {nicho} que {trazem|geram} {clientes|pedidos de orçamento} pelo Google. {Faz sentido|Vale} eu te mostrar {um exemplo|alguns exemplos}?",
      "{Oi|Olá}, {saudacao}! {Aqui é|Sou} {meu_nome}, da {minha_empresa}. {Estou|Tô} {ajudando|atendendo} {nicho} em {cidade} a aparecer no Google com um site {simples|rápido} e profissional. A {nome_empresa} {já tem|tem} site ou {ainda não|é algo que vocês estão pensando}?",
      "{saudacao}! {Tudo certo|Tudo bem} por aí? Quem procura {nicho} {no|em} {bairro} {costuma|geralmente} pesquisar no Google antes de {ligar|chamar}. {Faço|Monto} sites que {colocam|deixam} a {nome_empresa} {nessa busca|na frente nessa hora}. Posso te mandar {um modelo|uma ideia de como ficaria}?",
    ],
  },
  {
    slug: "trafego",
    nome: "Tráfego pago",
    termos: ["trafego", "trafego pago", "anuncios", "anuncio", "google ads", "meta ads", "facebook ads", "gestao de trafego", "ads"],
    templates: [
      "{saudacao}, tudo bem? Sou {meu_nome}, da {minha_empresa}. {Trabalho|Ajudo} {nicho} de {cidade} a {conseguir|atrair} {mais clientes|clientes novos todo mês} com anúncios no Google e no Instagram. A {nome_empresa} já {faz|investe em} anúncios hoje?",
      "{Oi|Olá}, {saudacao}! {Vi|Encontrei} a {nome_empresa} {no|pelo} {bairro}. {Tenho rodado|Estou rodando} campanhas para {nicho} {da região|aqui de {cidade}} com {bons resultados|um custo por cliente bem baixo}. {Posso|Quer que eu} te mostrar {como funciona|alguns números}?",
      "{saudacao}! {Uma pergunta rápida|Pergunta rápida}: hoje a maioria dos clientes da {nome_empresa} chega por indicação ou pela internet? {Pergunto porque|É que} {trabalho com|faço} anúncios para {nicho} e {costumo|consigo} {aumentar bastante|dobrar} a procura em poucas semanas.",
    ],
  },
  {
    slug: "social",
    nome: "Social media",
    termos: ["social media", "redes sociais", "instagram", "gestao de redes", "conteudo", "posts", "marketing digital", "marketing"],
    templates: [
      "{saudacao}, tudo bem? Sou {meu_nome}, da {minha_empresa}. Cuido do Instagram de {nicho} {aqui|} em {cidade}: posts, stories e {anúncios|atendimento pelo direct}. Quem cuida das redes da {nome_empresa} hoje?",
      "{Oi|Olá}, {saudacao}! {Dei uma olhada|Passei} {no|pelo} perfil de {alguns|vários} {nicho} {no|do} {bairro} e {lembrei|pensei} da {nome_empresa}. {Faço|Trabalho com} gestão de redes {para esse ramo|focada em trazer clientes}. {Faz sentido|Topa} {conversar|eu te mandar uma proposta}?",
      "{saudacao}! {Tudo certo|Tudo bem}? {Um Instagram|Um perfil} bem {cuidado|feito} {faz muita diferença|ajuda muito} para {nicho} {fechar mais|conquistar clientes}. Sou {meu_nome}, da {minha_empresa}. {Posso te mostrar|Quer ver} {alguns exemplos|o que tenho feito}?",
    ],
  },
  {
    slug: "sistemas",
    nome: "Sistemas e software",
    termos: ["sistema", "sistemas", "software", "aplicativo", "app", "erp", "crm", "automacao", "chatbot"],
    templates: [
      "{saudacao}, tudo bem? Sou {meu_nome}, da {minha_empresa}. {Temos|Fiz} um sistema {pensado|feito} para {nicho} {organizar|cuidar de} agenda, clientes e financeiro {num lugar só|sem planilha}. Como vocês {controlam isso|fazem esse controle} hoje na {nome_empresa}?",
      "{Oi|Olá}, {saudacao}! {Estou falando|Tenho conversado} com {nicho} {de|em} {cidade} sobre {automatizar|facilitar} a rotina, {tipo|como} agendamentos e lembretes pelo WhatsApp. A {nome_empresa} já usa {algum sistema|alguma ferramenta} pra isso?",
      "{saudacao}! {Pergunta rápida|Uma pergunta}: quanto tempo a equipe da {nome_empresa} perde por semana com {tarefas manuais|planilha e anotação}? {Ajudo|Trabalho ajudando} {nicho} a {reduzir isso|automatizar essa parte}. {Vale|Faz sentido} uma conversa de 10 minutos?",
    ],
  },
  {
    slug: "solar",
    nome: "Energia solar",
    termos: ["energia solar", "solar", "placas solares", "placa solar", "fotovoltaico", "fotovoltaica"],
    templates: [
      "{saudacao}, tudo bem? Sou {meu_nome}, da {minha_empresa}. {Estamos|Tenho} {ajudando|atendido} {nicho} {do|no} {bairro} a {cortar|reduzir} {até 90%|boa parte} da conta de luz com energia solar. A conta da {nome_empresa} {pesa|é alta} hoje?",
      "{Oi|Olá}, {saudacao}! {Fiz|Montei} {algumas simulações|um estudo} para {nicho} {de|em} {cidade} e a economia com energia solar {costuma|tende a} {pagar o sistema|se pagar} em poucos anos. {Quer|Topa} {ver|receber} uma simulação {grátis|sem compromisso} para a {nome_empresa}?",
      "{saudacao}! {Uma pergunta rápida|Pergunta rápida}: quanto a {nome_empresa} paga {de luz|de energia} por mês, mais ou menos? {Trabalho com|Instalo} energia solar e {consigo|dá pra} {te mostrar|calcular} quanto {daria|vocês economizariam}.",
    ],
  },
  {
    slug: "consultoria",
    nome: "Consultoria",
    termos: ["consultoria", "consultor", "mentoria", "gestao", "assessoria", "contabilidade", "financeiro"],
    templates: [
      "{saudacao}, tudo bem? Sou {meu_nome}, da {minha_empresa}. {Ajudo|Trabalho ajudando} {nicho} a {organizar|melhorar} {gestão e financeiro|processos e resultados}. {Como está|Como anda} esse lado {aí na|na} {nome_empresa}?",
      "{Oi|Olá}, {saudacao}! {Tenho acompanhado|Atendo} {nicho} {aqui|} em {cidade} e {muitos|vários} {têm o mesmo desafio|passam pelo mesmo problema}: {crescer sem perder o controle|vender mais sem aumentar custo}. {Faz sentido|Topa} {uma conversa rápida|um papo de 15 minutos}?",
      "{saudacao}! {Uma pergunta|Pergunta rápida}: qual o maior {desafio|problema} da {nome_empresa} hoje, {vender mais|atrair clientes} ou {organizar a casa|controlar os custos}? Sou {meu_nome}, da {minha_empresa}, e {trabalho exatamente com isso|ajudo nisso}.",
    ],
  },
  {
    slug: "outro",
    nome: "Outro produto ou serviço",
    termos: [],
    templates: [
      "{saudacao}, tudo bem? Sou {meu_nome}, da {minha_empresa}. {Trabalho|Atendo} {nicho} {aqui|} em {cidade} e {achei|pensei} que a {nome_empresa} {podia gostar|poderia se interessar} do que a gente faz. {Posso|Quer que eu} te {explicar|mandar} {rapidinho|em poucas linhas}?",
      "{Oi|Olá}, {saudacao}! {Vi|Encontrei} a {nome_empresa} {no|pelo} {bairro}. {Ajudo|Tenho ajudado} {nicho} da região {e|} {acho que|creio que} {posso|consigo} ajudar vocês também. {Faz sentido|Topa} {conversar|uma conversa rápida}?",
      "{saudacao}! {Tudo certo|Tudo bem}? Sou {meu_nome}, da {minha_empresa}. {Uma pergunta rápida|Pergunta rápida}: quem {cuida|decide} {dessa parte|das compras e parcerias} na {nome_empresa}? {Queria|Gostaria de} {apresentar|mostrar} uma {ideia|solução} para {nicho}.",
    ],
  },
];

export const OFERTA_PADRAO = "outro";

export function ofertaBySlug(slug: string | null | undefined): Oferta {
  return OFERTAS.find((o) => o.slug === slug) ?? OFERTAS.find((o) => o.slug === OFERTA_PADRAO)!;
}

/** Sugestões do passo 1 do onboarding ("O que você vende?"). */
export const SUGESTOES_OFERTA = [
  { label: "Sites", oferta: "sites", texto: "Sites profissionais" },
  { label: "Tráfego pago", oferta: "trafego", texto: "Gestão de tráfego pago (Google e Meta Ads)" },
  { label: "Social media", oferta: "social", texto: "Gestão de redes sociais" },
  { label: "Sistemas", oferta: "sistemas", texto: "Sistema de gestão" },
  { label: "Energia solar", oferta: "solar", texto: "Energia solar" },
  { label: "Consultoria", oferta: "consultoria", texto: "Consultoria empresarial" },
] as const;

/** Follow-ups padrão: só vão para quem NÃO respondeu (D+2 e D+5). */
export const FOLLOWUPS_PADRAO: { dias: number; template: string }[] = [
  {
    dias: 2,
    template:
      "{Oi|Olá}, {saudacao}! {Conseguiu ver|Deu para ver} minha mensagem {anterior|de outro dia}? {Posso te mandar|Te mando} {um exemplo|alguns exemplos} {rapidinho|sem compromisso}?",
  },
  {
    dias: 5,
    template:
      "{Oi|Olá}! {Última mensagem por aqui|Só passando uma última vez}, {prometo|combinado} 🙂 Se {fizer sentido|tiver interesse} {conversar|bater um papo} sobre {isso|o assunto}, é só responder. {Abraço|Obrigado}, {meu_nome}.",
  },
];
