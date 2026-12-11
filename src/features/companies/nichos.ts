/**
 * Catálogo de nichos → CNAEs (fonte única).
 *
 * - Vira a tabela `cnae_aliases` no Supabase (npm run nichos:sql gera o SQL).
 * - Define quais CNAEs o import da Receita traz quando import.config.json usa "cnaes": "nichos".
 * - Os `termos` são o que o usuário digita ("dentista", "academia"…), sem acento e em minúsculas.
 *   O parser do assistente (Etapa 6) usa esses termos.
 *
 * CNAEs com 7 dígitos, sem pontuação (8630-5/04 → "8630504"). Conferidos com a tabela
 * oficial de CNAEs da Receita (Cnaes.zip).
 */
export interface Nicho {
  slug: string;
  nome: string;
  categoria: Categoria;
  termos: string[];
  cnaes: string[];
}

export type Categoria =
  | "Saúde"
  | "Beleza e bem-estar"
  | "Alimentação"
  | "Automotivo"
  | "Casa e construção"
  | "Serviços profissionais"
  | "Educação"
  | "Varejo"
  | "Pets"
  | "Turismo e eventos"
  | "Serviços gerais"
  | "Tecnologia e comunicação"
  | "Indústria";

export const NICHOS: Nicho[] = [
  // ── Saúde ─────────────────────────────────────────────────────────────
  { slug: "dentistas", nome: "Dentistas", categoria: "Saúde", termos: ["dentista", "dentistas", "odontologia", "odontologica", "odontologico", "clinica odontologica", "consultorio odontologico", "ortodontia", "ortodontista", "implante dentario"], cnaes: ["8630504"] },
  { slug: "clinicas-medicas", nome: "Clínicas médicas", categoria: "Saúde", termos: ["clinica medica", "clinicas medicas", "consultorio medico", "medico", "medicos", "clinica"], cnaes: ["8630503", "8630501", "8630502"] },
  { slug: "fisioterapia", nome: "Fisioterapia e pilates", categoria: "Saúde", termos: ["fisioterapia", "fisioterapeuta", "pilates", "studio de pilates", "reabilitacao"], cnaes: ["8650004"] },
  { slug: "psicologos", nome: "Psicólogos", categoria: "Saúde", termos: ["psicologo", "psicologa", "psicologos", "psicologia", "terapia", "terapeuta", "psicanalise"], cnaes: ["8650003"] },
  { slug: "nutricionistas", nome: "Nutricionistas", categoria: "Saúde", termos: ["nutricionista", "nutricionistas", "nutricao"], cnaes: ["8650002"] },
  { slug: "fonoaudiologos", nome: "Fonoaudiólogos", categoria: "Saúde", termos: ["fonoaudiologo", "fonoaudiologa", "fonoaudiologia", "fono"], cnaes: ["8650006"] },
  { slug: "laboratorios", nome: "Laboratórios", categoria: "Saúde", termos: ["laboratorio", "laboratorios", "analises clinicas", "exames laboratoriais"], cnaes: ["8640202"] },
  { slug: "clinicas-de-imagem", nome: "Clínicas de imagem", categoria: "Saúde", termos: ["radiologia", "ultrassom", "diagnostico por imagem", "clinica de imagem", "raio x"], cnaes: ["8640205", "8640207"] },
  { slug: "farmacias", nome: "Farmácias", categoria: "Saúde", termos: ["farmacia", "farmacias", "drogaria", "drogarias", "farmacia de manipulacao"], cnaes: ["4771701", "4771702"] },
  { slug: "oticas", nome: "Óticas", categoria: "Saúde", termos: ["otica", "oticas", "optica", "oculos"], cnaes: ["4774100"] },
  { slug: "artigos-medicos", nome: "Artigos médicos e ortopédicos", categoria: "Saúde", termos: ["artigos medicos", "ortopedia", "produtos ortopedicos", "equipamentos medicos"], cnaes: ["4773300"] },
  { slug: "casas-de-repouso", nome: "Casas de repouso", categoria: "Saúde", termos: ["casa de repouso", "asilo", "ilpi", "residencial para idosos"], cnaes: ["8711502"] },

  // ── Beleza e bem-estar ───────────────────────────────────────────────
  { slug: "saloes-de-beleza", nome: "Salões de beleza", categoria: "Beleza e bem-estar", termos: ["salao de beleza", "saloes de beleza", "salao", "cabeleireiro", "cabeleireira", "manicure", "pedicure", "esmalteria", "nail"], cnaes: ["9602501"] },
  { slug: "barbearias", nome: "Barbearias", categoria: "Beleza e bem-estar", termos: ["barbearia", "barbearias", "barbeiro", "barber"], cnaes: ["9602501"] },
  { slug: "estetica", nome: "Clínicas de estética", categoria: "Beleza e bem-estar", termos: ["estetica", "clinica de estetica", "esteticista", "depilacao", "sobrancelha", "design de sobrancelha", "spa", "harmonizacao"], cnaes: ["9602502"] },
  { slug: "academias", nome: "Academias", categoria: "Beleza e bem-estar", termos: ["academia", "academias", "academia de ginastica", "musculacao", "crossfit", "box de crossfit"], cnaes: ["9313100"] },
  { slug: "cosmeticos", nome: "Cosméticos e perfumaria", categoria: "Beleza e bem-estar", termos: ["cosmeticos", "perfumaria", "perfumes", "loja de cosmeticos", "maquiagem"], cnaes: ["4772500"] },
  { slug: "tatuagem", nome: "Estúdios de tatuagem", categoria: "Beleza e bem-estar", termos: ["tatuagem", "tattoo", "estudio de tatuagem", "piercing"], cnaes: ["9609206"] },

  // ── Alimentação ──────────────────────────────────────────────────────
  { slug: "restaurantes", nome: "Restaurantes", categoria: "Alimentação", termos: ["restaurante", "restaurantes", "pizzaria", "pizzarias", "churrascaria", "self service", "comida japonesa", "sushi"], cnaes: ["5611201"] },
  { slug: "lanchonetes", nome: "Lanchonetes e cafeterias", categoria: "Alimentação", termos: ["lanchonete", "lanchonetes", "hamburgueria", "hamburguerias", "cafeteria", "cafe", "casa de sucos", "acai", "pastelaria", "sorveteria"], cnaes: ["5611203"] },
  { slug: "bares", nome: "Bares", categoria: "Alimentação", termos: ["bar", "bares", "boteco", "choperia", "pub"], cnaes: ["5611204", "5611205"] },
  { slug: "padarias", nome: "Padarias", categoria: "Alimentação", termos: ["padaria", "padarias", "panificadora", "panificadoras"], cnaes: ["4721102", "1091102"] },
  { slug: "docerias", nome: "Docerias e confeitarias", categoria: "Alimentação", termos: ["doceria", "docerias", "confeitaria", "bolos", "doces", "brigaderia"], cnaes: ["4721104"] },
  { slug: "marmitarias", nome: "Marmitarias e delivery", categoria: "Alimentação", termos: ["marmitaria", "marmita", "marmitex", "quentinha", "comida caseira", "delivery de comida"], cnaes: ["5620104"] },
  { slug: "buffets", nome: "Buffets", categoria: "Alimentação", termos: ["buffet", "bufe", "buffet infantil", "buffet de festas"], cnaes: ["5620102"] },
  { slug: "supermercados", nome: "Supermercados", categoria: "Alimentação", termos: ["supermercado", "supermercados"], cnaes: ["4711302"] },
  { slug: "mercearias", nome: "Mercearias e minimercados", categoria: "Alimentação", termos: ["mercearia", "mercearias", "minimercado", "mercadinho", "mercado", "emporio"], cnaes: ["4712100"] },
  { slug: "acougues", nome: "Açougues", categoria: "Alimentação", termos: ["acougue", "acougues", "casa de carnes", "boutique de carnes"], cnaes: ["4722901"] },
  { slug: "hortifruti", nome: "Hortifrútis", categoria: "Alimentação", termos: ["hortifruti", "hortifrutis", "sacolao", "verdurao", "quitanda"], cnaes: ["4724500"] },
  { slug: "bebidas", nome: "Distribuidoras de bebidas", categoria: "Alimentação", termos: ["distribuidora de bebidas", "adega", "deposito de bebidas", "bebidas", "loja de vinhos"], cnaes: ["4723700"] },
  { slug: "conveniencia", nome: "Lojas de conveniência", categoria: "Alimentação", termos: ["conveniencia", "loja de conveniencia"], cnaes: ["4729602"] },

  // ── Automotivo ───────────────────────────────────────────────────────
  { slug: "oficinas-mecanicas", nome: "Oficinas mecânicas", categoria: "Automotivo", termos: ["oficina mecanica", "oficinas mecanicas", "oficina", "mecanica", "mecanico", "auto center", "centro automotivo"], cnaes: ["4520001"] },
  { slug: "funilarias", nome: "Funilaria e pintura", categoria: "Automotivo", termos: ["funilaria", "lanternagem", "pintura automotiva", "martelinho de ouro"], cnaes: ["4520002"] },
  { slug: "auto-eletricas", nome: "Auto elétricas", categoria: "Automotivo", termos: ["auto eletrica", "autoeletrica", "eletrica automotiva"], cnaes: ["4520003"] },
  { slug: "borracharias", nome: "Borracharias", categoria: "Automotivo", termos: ["borracharia", "borracharias", "pneus", "loja de pneus"], cnaes: ["4520006", "4530705"] },
  { slug: "lava-jatos", nome: "Lava-jatos e estética automotiva", categoria: "Automotivo", termos: ["lava jato", "lava rapido", "lavajato", "estetica automotiva", "lavagem de carros"], cnaes: ["4520005"] },
  { slug: "autopecas", nome: "Autopeças", categoria: "Automotivo", termos: ["autopecas", "auto pecas", "pecas automotivas"], cnaes: ["4530703"] },
  { slug: "revendas-de-carros", nome: "Revendas de veículos", categoria: "Automotivo", termos: ["revenda de carros", "loja de carros", "seminovos", "concessionaria", "concessionarias", "garagem de carros"], cnaes: ["4511101", "4511102"] },
  { slug: "motos", nome: "Motos e motopeças", categoria: "Automotivo", termos: ["loja de motos", "motopecas", "moto pecas", "oficina de motos", "motos"], cnaes: ["4541203", "4541204", "4541206", "4543900"] },
  { slug: "locadoras-de-veiculos", nome: "Locadoras de veículos", categoria: "Automotivo", termos: ["locadora de veiculos", "locadora de carros", "aluguel de carros"], cnaes: ["7711000"] },
  { slug: "postos", nome: "Postos de combustível", categoria: "Automotivo", termos: ["posto de gasolina", "posto de combustivel", "postos", "posto"], cnaes: ["4731800"] },
  { slug: "estacionamentos", nome: "Estacionamentos", categoria: "Automotivo", termos: ["estacionamento", "estacionamentos", "garagem"], cnaes: ["5223100"] },
  { slug: "autoescolas", nome: "Autoescolas", categoria: "Automotivo", termos: ["autoescola", "auto escola", "autoescolas", "cfc", "centro de formacao de condutores"], cnaes: ["8599601"] },

  // ── Casa e construção ────────────────────────────────────────────────
  { slug: "construtoras", nome: "Construtoras", categoria: "Casa e construção", termos: ["construtora", "construtoras", "construcao civil", "incorporadora"], cnaes: ["4120400"] },
  { slug: "reformas", nome: "Reformas e obras", categoria: "Casa e construção", termos: ["reforma", "reformas", "empreiteira", "pedreiro", "obras", "acabamento"], cnaes: ["4399103", "4330499"] },
  { slug: "pintores", nome: "Pintura predial", categoria: "Casa e construção", termos: ["pintor", "pintura predial", "pintura de paredes"], cnaes: ["4330404"] },
  { slug: "materiais-de-construcao", nome: "Materiais de construção", categoria: "Casa e construção", termos: ["material de construcao", "materiais de construcao", "home center", "deposito de material", "ferragens", "ferramentas"], cnaes: ["4744099", "4744001"] },
  { slug: "tintas", nome: "Lojas de tintas", categoria: "Casa e construção", termos: ["tintas", "loja de tintas"], cnaes: ["4741500"] },
  { slug: "madeireiras", nome: "Madeireiras", categoria: "Casa e construção", termos: ["madeireira", "madeireiras", "madeiras"], cnaes: ["4744002"] },
  { slug: "marmorarias", nome: "Marmorarias", categoria: "Casa e construção", termos: ["marmoraria", "marmorarias", "granito", "marmore"], cnaes: ["2391503"] },
  { slug: "moveis", nome: "Lojas de móveis", categoria: "Casa e construção", termos: ["moveis", "loja de moveis", "colchoes", "loja de colchoes"], cnaes: ["4754701", "4754702"] },
  { slug: "marcenarias", nome: "Marcenarias e planejados", categoria: "Casa e construção", termos: ["marcenaria", "marcenarias", "moveis planejados", "marceneiro", "planejados"], cnaes: ["3101200"] },
  { slug: "vidracarias", nome: "Vidraçarias", categoria: "Casa e construção", termos: ["vidracaria", "vidracarias", "vidraceiro", "box de banheiro", "vidros"], cnaes: ["4743100"] },
  { slug: "serralherias", nome: "Serralherias", categoria: "Casa e construção", termos: ["serralheria", "serralherias", "serralheiro", "portoes", "esquadrias"], cnaes: ["2542000", "2512800"] },
  { slug: "energia-solar", nome: "Energia solar", categoria: "Casa e construção", termos: ["energia solar", "placas solares", "placa solar", "fotovoltaica", "fotovoltaico", "solar"], cnaes: ["4321500", "3511501"] },
  { slug: "eletricistas", nome: "Eletricistas", categoria: "Casa e construção", termos: ["eletricista", "eletricistas", "instalacoes eletricas", "instalacao eletrica"], cnaes: ["4321500"] },
  { slug: "ar-condicionado", nome: "Ar-condicionado e refrigeração", categoria: "Casa e construção", termos: ["ar condicionado", "climatizacao", "refrigeracao", "instalacao de ar"], cnaes: ["4322302"] },
  { slug: "hidraulica", nome: "Encanadores e hidráulica", categoria: "Casa e construção", termos: ["encanador", "encanadores", "hidraulica", "desentupidora"], cnaes: ["4322301"] },
  { slug: "paisagismo", nome: "Jardinagem e paisagismo", categoria: "Casa e construção", termos: ["jardinagem", "paisagismo", "jardineiro", "paisagista"], cnaes: ["8130300"] },
  { slug: "decoracao", nome: "Cortinas e decoração", categoria: "Casa e construção", termos: ["cortinas", "persianas", "decoracao", "tapetes"], cnaes: ["4759801"] },
  { slug: "eletrodomesticos", nome: "Eletrodomésticos e eletrônicos", categoria: "Casa e construção", termos: ["eletrodomesticos", "eletronicos", "loja de eletrodomesticos"], cnaes: ["4753900"] },
  { slug: "gas", nome: "Revendas de gás", categoria: "Casa e construção", termos: ["gas", "revenda de gas", "deposito de gas", "botijao"], cnaes: ["4784900"] },

  // ── Serviços profissionais ───────────────────────────────────────────
  { slug: "imobiliarias", nome: "Imobiliárias", categoria: "Serviços profissionais", termos: ["imobiliaria", "imobiliarias", "corretor de imoveis", "corretora de imoveis", "corretor", "administradora de imoveis"], cnaes: ["6821801", "6821802", "6822600"] },
  { slug: "advocacia", nome: "Escritórios de advocacia", categoria: "Serviços profissionais", termos: ["advocacia", "advogado", "advogados", "advogada", "escritorio de advocacia", "juridico"], cnaes: ["6911701"] },
  { slug: "contabilidade", nome: "Contabilidade", categoria: "Serviços profissionais", termos: ["contabilidade", "contador", "contadores", "contadora", "escritorio contabil", "contabil"], cnaes: ["6920601"] },
  { slug: "arquitetura", nome: "Arquitetura", categoria: "Serviços profissionais", termos: ["arquitetura", "arquiteto", "arquitetos", "arquiteta", "escritorio de arquitetura", "design de interiores"], cnaes: ["7111100"] },
  { slug: "engenharia", nome: "Engenharia", categoria: "Serviços profissionais", termos: ["engenharia", "engenheiro", "engenheiros", "projetos de engenharia"], cnaes: ["7112000"] },
  { slug: "consultorias", nome: "Consultorias empresariais", categoria: "Serviços profissionais", termos: ["consultoria", "consultorias", "consultoria empresarial", "consultor", "gestao empresarial"], cnaes: ["7020400"] },
  { slug: "seguros", nome: "Corretoras de seguros", categoria: "Serviços profissionais", termos: ["corretora de seguros", "corretor de seguros", "seguros", "seguradora"], cnaes: ["6622300"] },
  { slug: "rh", nome: "Recrutamento e RH", categoria: "Serviços profissionais", termos: ["recrutamento", "agencia de emprego", "rh", "recursos humanos", "selecao de pessoal"], cnaes: ["7810800"] },
  { slug: "fotografos", nome: "Fotógrafos", categoria: "Serviços profissionais", termos: ["fotografo", "fotografos", "fotografia", "estudio fotografico"], cnaes: ["7420001"] },
  { slug: "produtoras-de-video", nome: "Produtoras de vídeo", categoria: "Serviços profissionais", termos: ["produtora", "produtora de video", "filmagem", "videomaker"], cnaes: ["5911199"] },
  { slug: "graficas", nome: "Gráficas", categoria: "Serviços profissionais", termos: ["grafica", "graficas", "grafica rapida", "impressao", "comunicacao visual"], cnaes: ["1813001", "1813099"] },
  { slug: "marketing", nome: "Agências de marketing", categoria: "Serviços profissionais", termos: ["agencia de marketing", "agencia de publicidade", "marketing digital", "agencia", "publicidade", "propaganda"], cnaes: ["7311400", "7319004", "7319099"] },

  // ── Tecnologia e comunicação ─────────────────────────────────────────
  { slug: "software", nome: "Empresas de software e TI", categoria: "Tecnologia e comunicação", termos: ["software", "empresa de ti", "ti", "desenvolvimento de sistemas", "sistemas", "tecnologia da informacao"], cnaes: ["6201501", "6202300", "6204000"] },
  { slug: "provedores", nome: "Provedores de internet", categoria: "Tecnologia e comunicação", termos: ["provedor de internet", "provedores", "provedor", "internet fibra"], cnaes: ["6110803", "6190601"] },
  { slug: "informatica", nome: "Lojas de informática", categoria: "Tecnologia e comunicação", termos: ["informatica", "loja de informatica", "computadores", "notebooks"], cnaes: ["4751201"] },
  { slug: "assistencia-tecnica", nome: "Assistência técnica", categoria: "Tecnologia e comunicação", termos: ["assistencia tecnica", "conserto de celular", "conserto de computador", "manutencao de computadores", "reparo de celular"], cnaes: ["9511800", "9512600"] },
  { slug: "lojas-de-celular", nome: "Lojas de celular", categoria: "Tecnologia e comunicação", termos: ["loja de celular", "celulares", "acessorios para celular", "capinhas"], cnaes: ["4752100"] },

  // ── Educação ─────────────────────────────────────────────────────────
  { slug: "escolas", nome: "Escolas particulares", categoria: "Educação", termos: ["escola", "escolas", "colegio", "colegios", "escola particular", "ensino fundamental", "ensino medio"], cnaes: ["8513900", "8520100", "8512100"] },
  { slug: "creches", nome: "Creches e berçários", categoria: "Educação", termos: ["creche", "creches", "bercario", "educacao infantil", "escolinha"], cnaes: ["8511200"] },
  { slug: "idiomas", nome: "Escolas de idiomas", categoria: "Educação", termos: ["escola de idiomas", "idiomas", "escola de ingles", "curso de ingles", "ingles", "espanhol"], cnaes: ["8593700"] },
  { slug: "cursos", nome: "Cursos e treinamentos", categoria: "Educação", termos: ["curso", "cursos", "treinamento", "treinamentos", "curso profissionalizante", "curso de informatica"], cnaes: ["8599604", "8599603", "8599699"] },
  { slug: "esportes", nome: "Escolas de esportes e lutas", categoria: "Educação", termos: ["escola de futebol", "artes marciais", "jiu jitsu", "natacao", "escola de natacao", "luta", "karate"], cnaes: ["8591100"] },
  { slug: "danca", nome: "Escolas de dança", categoria: "Educação", termos: ["escola de danca", "danca", "ballet", "bale"], cnaes: ["8592901"] },

  // ── Varejo ───────────────────────────────────────────────────────────
  { slug: "roupas", nome: "Lojas de roupas", categoria: "Varejo", termos: ["loja de roupas", "lojas de roupas", "roupas", "moda", "boutique", "vestuario", "moda feminina", "moda infantil"], cnaes: ["4781400"] },
  { slug: "calcados", nome: "Lojas de calçados", categoria: "Varejo", termos: ["calcados", "sapataria", "loja de sapatos", "sapatos", "tenis"], cnaes: ["4782201"] },
  { slug: "joalherias", nome: "Joalherias e relojoarias", categoria: "Varejo", termos: ["joalheria", "joalherias", "relojoaria", "joias", "semijoias", "bijuterias"], cnaes: ["4783101", "4783102"] },
  { slug: "floriculturas", nome: "Floriculturas", categoria: "Varejo", termos: ["floricultura", "floriculturas", "flores", "plantas"], cnaes: ["4789002"] },
  { slug: "papelarias", nome: "Papelarias", categoria: "Varejo", termos: ["papelaria", "papelarias", "material escolar"], cnaes: ["4761003"] },
  { slug: "livrarias", nome: "Livrarias", categoria: "Varejo", termos: ["livraria", "livrarias", "livros"], cnaes: ["4761001"] },
  { slug: "brinquedos", nome: "Lojas de brinquedos", categoria: "Varejo", termos: ["brinquedos", "loja de brinquedos"], cnaes: ["4763601"] },
  { slug: "artigos-esportivos", nome: "Artigos esportivos", categoria: "Varejo", termos: ["artigos esportivos", "loja de esportes", "suplementos esportivos"], cnaes: ["4763602"] },
  { slug: "bicicletarias", nome: "Bicicletarias", categoria: "Varejo", termos: ["bicicletaria", "bicicletarias", "bicicletas", "bike"], cnaes: ["4763603"] },
  { slug: "instrumentos-musicais", nome: "Instrumentos musicais", categoria: "Varejo", termos: ["instrumentos musicais", "loja de musica", "loja de instrumentos"], cnaes: ["4756300"] },
  { slug: "tecidos", nome: "Tecidos e armarinhos", categoria: "Varejo", termos: ["tecidos", "armarinho", "aviamentos", "loja de tecidos"], cnaes: ["4755501", "4755502"] },
  { slug: "presentes", nome: "Presentes e utilidades", categoria: "Varejo", termos: ["presentes", "loja de presentes", "utilidades domesticas", "variedades", "bazar"], cnaes: ["4759899"] },

  // ── Pets ─────────────────────────────────────────────────────────────
  { slug: "pet-shops", nome: "Pet shops", categoria: "Pets", termos: ["pet shop", "pet shops", "petshop", "banho e tosa", "racao", "casa de racao", "pet"], cnaes: ["4789004", "9609208"] },
  { slug: "veterinarias", nome: "Clínicas veterinárias", categoria: "Pets", termos: ["veterinario", "veterinaria", "veterinarias", "clinica veterinaria", "hospital veterinario"], cnaes: ["7500100"] },

  // ── Turismo e eventos ────────────────────────────────────────────────
  { slug: "hoteis", nome: "Hotéis e pousadas", categoria: "Turismo e eventos", termos: ["hotel", "hoteis", "pousada", "pousadas", "hospedagem"], cnaes: ["5510801", "5590699"] },
  { slug: "agencias-de-viagem", nome: "Agências de viagem", categoria: "Turismo e eventos", termos: ["agencia de viagem", "agencias de viagem", "turismo", "agencia de turismo"], cnaes: ["7911200"] },
  { slug: "eventos", nome: "Organização de eventos", categoria: "Turismo e eventos", termos: ["eventos", "organizacao de eventos", "cerimonial", "casa de festas", "assessoria de casamento"], cnaes: ["8230001"] },

  // ── Serviços gerais ──────────────────────────────────────────────────
  { slug: "limpeza", nome: "Empresas de limpeza", categoria: "Serviços gerais", termos: ["limpeza", "empresa de limpeza", "faxina", "limpeza predial", "conservacao"], cnaes: ["8121400"] },
  { slug: "dedetizacao", nome: "Dedetizadoras", categoria: "Serviços gerais", termos: ["dedetizacao", "dedetizadora", "controle de pragas", "descupinizacao"], cnaes: ["8122200"] },
  { slug: "seguranca", nome: "Segurança e monitoramento", categoria: "Serviços gerais", termos: ["seguranca", "vigilancia", "monitoramento", "alarmes", "cameras de seguranca", "portaria"], cnaes: ["8011101", "8020001"] },
  { slug: "lavanderias", nome: "Lavanderias", categoria: "Serviços gerais", termos: ["lavanderia", "lavanderias", "lavagem de roupas"], cnaes: ["9601701"] },
  { slug: "chaveiros", nome: "Chaveiros", categoria: "Serviços gerais", termos: ["chaveiro", "chaveiros"], cnaes: ["9529102"] },
  { slug: "transportadoras", nome: "Transportadoras e fretes", categoria: "Serviços gerais", termos: ["transportadora", "transportadoras", "frete", "fretes", "logistica", "mudancas", "carreto"], cnaes: ["4930201", "4930202", "4930204"] },
  { slug: "condominios", nome: "Condomínios", categoria: "Serviços gerais", termos: ["condominio", "condominios", "sindico"], cnaes: ["8112500"] },
  { slug: "funerarias", nome: "Funerárias", categoria: "Serviços gerais", termos: ["funeraria", "funerarias", "servicos funerarios"], cnaes: ["9603304"] },
  { slug: "igrejas", nome: "Igrejas", categoria: "Serviços gerais", termos: ["igreja", "igrejas", "templo", "ministerio"], cnaes: ["9491000"] },

  // ── Indústria ────────────────────────────────────────────────────────
  { slug: "confeccoes", nome: "Confecções", categoria: "Indústria", termos: ["confeccao", "confeccoes", "faccao", "fabrica de roupas"], cnaes: ["1412601"] },
];

/** Normaliza texto para comparar com os termos (minúsculas, sem acento, espaços simples). */
export function normalizeTerm(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
