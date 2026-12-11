/**
 * API de localidades do IBGE (gratuita, sem chave).
 * https://servicodados.ibge.gov.br/api/docs/localidades
 */
export interface IbgeEstado {
  id: number;
  sigla: string;
  nome: string;
}

export interface IbgeMunicipio {
  id: number;
  nome: string;
}

const BASE = "https://servicodados.ibge.gov.br/api/v1/localidades";
const DAY = 60 * 60 * 24;

async function ibgeFetch<T>(path: string): Promise<T> {
  // `next.revalidate` é ignorado fora do Next (ex.: no script de import)
  const res = await fetch(`${BASE}${path}`, { next: { revalidate: DAY * 30 } } as RequestInit);
  if (!res.ok) throw new Error(`IBGE indisponível (HTTP ${res.status}). Tente de novo em instantes.`);
  return (await res.json()) as T;
}

export async function getEstados(): Promise<IbgeEstado[]> {
  const data = await ibgeFetch<IbgeEstado[]>("/estados?orderBy=nome");
  return data.map(({ id, sigla, nome }) => ({ id, sigla, nome }));
}

export async function getMunicipios(uf: string): Promise<IbgeMunicipio[]> {
  const data = await ibgeFetch<IbgeMunicipio[]>(`/estados/${encodeURIComponent(uf)}/municipios?orderBy=nome`);
  return data.map(({ id, nome }) => ({ id, nome }));
}

/** "São João del-Rei" → "SAO JOAO DEL REI" (formato dos nomes na base da Receita). */
export function normalizeCityName(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
