/**
 * Apelidos de cidades e capitais (para o parser reconhecer "BH", "Sampa", "Floripa"…).
 * Códigos IBGE oficiais.
 */
export interface CityRef {
  ibge: number;
  nome: string;
  uf: string;
}

export const CAPITAIS: CityRef[] = [
  { ibge: 1200401, nome: "Rio Branco", uf: "AC" },
  { ibge: 2704302, nome: "Maceió", uf: "AL" },
  { ibge: 1600303, nome: "Macapá", uf: "AP" },
  { ibge: 1302603, nome: "Manaus", uf: "AM" },
  { ibge: 2927408, nome: "Salvador", uf: "BA" },
  { ibge: 2304400, nome: "Fortaleza", uf: "CE" },
  { ibge: 5300108, nome: "Brasília", uf: "DF" },
  { ibge: 3205309, nome: "Vitória", uf: "ES" },
  { ibge: 5208707, nome: "Goiânia", uf: "GO" },
  { ibge: 2111300, nome: "São Luís", uf: "MA" },
  { ibge: 5103403, nome: "Cuiabá", uf: "MT" },
  { ibge: 5002704, nome: "Campo Grande", uf: "MS" },
  { ibge: 3106200, nome: "Belo Horizonte", uf: "MG" },
  { ibge: 1501402, nome: "Belém", uf: "PA" },
  { ibge: 2507507, nome: "João Pessoa", uf: "PB" },
  { ibge: 4106902, nome: "Curitiba", uf: "PR" },
  { ibge: 2611606, nome: "Recife", uf: "PE" },
  { ibge: 2211001, nome: "Teresina", uf: "PI" },
  { ibge: 3304557, nome: "Rio de Janeiro", uf: "RJ" },
  { ibge: 2408102, nome: "Natal", uf: "RN" },
  { ibge: 4314902, nome: "Porto Alegre", uf: "RS" },
  { ibge: 1100205, nome: "Porto Velho", uf: "RO" },
  { ibge: 1400100, nome: "Boa Vista", uf: "RR" },
  { ibge: 4205407, nome: "Florianópolis", uf: "SC" },
  { ibge: 3550308, nome: "São Paulo", uf: "SP" },
  { ibge: 2800308, nome: "Aracaju", uf: "SE" },
  { ibge: 1721000, nome: "Palmas", uf: "TO" },
];

/** Apelido (normalizado) → código IBGE */
export const CITY_ALIASES: Record<string, number> = {
  bh: 3106200,
  beaga: 3106200,
  "belo horizonte": 3106200,
  "belo hte": 3106200,
  sp: 3550308,
  sampa: 3550308,
  "sao paulo": 3550308,
  "sp capital": 3550308,
  rio: 3304557,
  rj: 3304557,
  "rio de janeiro": 3304557,
  poa: 4314902,
  "porto alegre": 4314902,
  floripa: 4205407,
  florianopolis: 4205407,
  bsb: 5300108,
  brasilia: 5300108,
  cwb: 4106902,
  curitiba: 4106902,
  ssa: 2927408,
  salvador: 2927408,
  recife: 2611606,
  fortaleza: 2304400,
  manaus: 1302603,
  goiania: 5208707,
  belem: 1501402,
  vitoria: 3205309,
  natal: 2408102,
  maceio: 2704302,
  "joao pessoa": 2507507,
  cuiaba: 5103403,
  "campo grande": 5002704,
  teresina: 2211001,
  "sao luis": 2111300,
  aracaju: 2800308,
};

/** Siglas/nomes de UF: "em Contagem, MG", "Campinas/SP" */
export const UF_NAMES: Record<string, string> = {
  ac: "AC", acre: "AC", al: "AL", alagoas: "AL", ap: "AP", amapa: "AP", am: "AM", amazonas: "AM", ba: "BA", bahia: "BA",
  ce: "CE", ceara: "CE", df: "DF", es: "ES", "espirito santo": "ES", go: "GO", goias: "GO", ma: "MA", maranhao: "MA",
  mt: "MT", "mato grosso": "MT", ms: "MS", "mato grosso do sul": "MS", mg: "MG", "minas gerais": "MG", minas: "MG",
  pa: "PA", para: "PA", pb: "PB", paraiba: "PB", pr: "PR", parana: "PR", pe: "PE", pernambuco: "PE", pi: "PI", piaui: "PI",
  rj: "RJ", rn: "RN", rs: "RS", ro: "RO", rondonia: "RO", rr: "RR", roraima: "RR", sc: "SC", "santa catarina": "SC",
  sp: "SP", se: "SE", sergipe: "SE", to: "TO", tocantins: "TO",
};
